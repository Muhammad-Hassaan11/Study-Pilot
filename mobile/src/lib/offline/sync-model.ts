import { quietDelay } from './sync-retry.ts';
import { isNetworkError, UNREACHABLE } from '../network-error.ts';

export const syncDomains = ['academics', 'planner', 'grading', 'profile', 'study'] as const;
export type SyncDomain = (typeof syncDomains)[number];
export type SyncOperation = {
  owner: string; operation_id: string; domain: SyncDomain; entity_id: string;
  operation_kind: string; payload_version: number; payload_json: string;
  base_revision: number; base_document_json: string | null; local_sequence: number;
  dependencies_json: string; state: 'pending' | 'sending' | 'rejected' | 'conflict';
  attempts: number; next_retry_at: number | null; last_error: string | null;
};
export type SyncFailure = 'auth' | 'protocol' | 'conflict' | 'rejected' | 'retry';
export type SyncState = { status: 'idle' | 'syncing' | 'offline' | 'auth' | 'protocol' | 'review' | 'waiting' | 'synced' | 'error'; pending: number; retryAt?: number; message?: string;
  /** The saved queue was read and is empty, unlike the resting state before anything was read. */
  empty?: true };
export class SyncError extends Error {
  code: string;
  retryAfterMs?: number;
  constructor(code: string, message: string, retryAfterMs?: number) {
    super(message); this.code=code; this.retryAfterMs=retryAfterMs;
  }
}
export function failureKind(error: unknown): SyncFailure {
  const code=error instanceof SyncError ? error.code : '';
  if (['28000','28P01','PGRST301','PGRST302','401'].includes(code)) return 'auth';
  if (['0A000','PGRST202','42883','PROTOCOL'].includes(code)) return 'protocol';
  if (code==='40001') return 'conflict';
  if (['22023','22P02','23503','23505','23514','42501','P0001','P0002'].includes(code)) return 'rejected';
  return 'retry';
}
/** Throws unless this login can be used now. Renewing an expired login can fail for lack of an answer, which is not a reason to sign in again. */
export function assertLogin(owner: string, session: { user: { id: string }; expires_at?: number } | null, error: unknown, now: number) {
  if (isNetworkError(error)) throw new SyncError('NETWORK', UNREACHABLE);
  if (error || session?.user.id !== owner || !session.expires_at || session.expires_at <= now / 1000)
    throw new SyncError('28000', 'Sign in to sync. Your local work is kept.');
}
/** 'auth' only for a real login problem. No answer is thrown on, so the worker plans a quiet retry. */
export async function loginAccess(authorized: () => Promise<void>): Promise<'online' | 'auth'> {
  try { await authorized(); return 'online'; }
  catch (error) { if (failureKind(error) === 'auth') return 'auth'; throw error; }
}
export function dependencies(op: SyncOperation): string[] {
  const ids: unknown=JSON.parse(op.dependencies_json);
  if (!Array.isArray(ids) || ids.some(id=>typeof id!=='string'||!id||id===op.operation_id))
    throw new SyncError('22023','Invalid operation dependencies.');
  return ids;
}
export interface SyncStore {
  list(): Promise<SyncOperation[]>;
  accepted(): Promise<Set<string>>;
  acknowledge(op: SyncOperation, document: unknown): Promise<void>;
  fail(op: SyncOperation, kind: 'retry' | 'rejected', message: string, retryAt?: number): Promise<void>;
  conflict(op: SyncOperation, remote: unknown, reason: string): Promise<void>;
  merge(domain: SyncDomain, document: unknown): Promise<void>;
}
export interface SyncTransport {
  access(): Promise<'online' | 'offline' | 'auth'>;
  push(op: SyncOperation): Promise<unknown>;
  pull(domain: SyncDomain): Promise<unknown>;
}

export function acceptedDocument(response: unknown, op: SyncOperation): unknown {
  const r=response as Record<string,unknown> | null;
  if (!r || r.protocolVersion!==1 || r.owner!==op.owner || r.operationId!==op.operation_id || r.domain!==op.domain || !r.document)
    throw new SyncError('PROTOCOL','The server response could not be verified. Pending work was kept.');
  return r.document;
}

// UI, storage and transport are injected so the same state machine is exercised
// by failure-injection tests without mocking React Native.
export function createSyncWorker(ports: {
  owner: string; store: SyncStore; transport: SyncTransport;
  validate: (domain: SyncDomain, value: unknown) => unknown;
  now?: () => number; publish?: (state: SyncState) => void;
}) {
  let stopped=false;
  let failures=0;
  let running: Promise<void> | undefined;
  const now=ports.now ?? Date.now;
  const publish=(state: SyncState)=>{if(!stopped)ports.publish?.(state);};
  // retryNow: the phone just came back online, so each waiting change gets one attempt without its remaining delay.
  async function work(retryNow: boolean) {
    const tried=new Set<string>();
    let queue=await ports.store.list();
    if(stopped)return;
    if(!queue.length){publish({status:'idle',pending:0,empty:true});return;}
    const access=await ports.transport.access();
    if(stopped)return;
    if(access!=='online'){publish({status:access,pending:queue.length});return;}
    publish({status:'syncing',pending:queue.length});
    for(let count=0;count<50;count++) {
      queue=await ports.store.list();
      const receipts=await ports.store.accepted();
      if(stopped)return;
      const seen=new Set<string>();
      const op=queue.find(item=>{
        if(seen.has(item.domain))return false;
        seen.add(item.domain);
        return ['pending','sending'].includes(item.state) &&
          ((item.next_retry_at??0)<=now() || (retryNow&&!tried.has(item.operation_id))) && dependencies(item).every(id=>receipts.has(id));
      });
      if(!op)break;
      tried.add(op.operation_id);
      if(op.owner!==ports.owner)throw new SyncError('28000','Local operation owner mismatch.');
      if(op.payload_version!==1 || !syncDomains.includes(op.domain)){
        publish({status:'protocol',pending:queue.length,message:'This app cannot send this saved operation version.'});return;
      }
      try {
        const access=await ports.transport.access();
        if(stopped)return;
        if(access!=='online'){publish({status:access,pending:queue.length});return;}
        const response=await ports.transport.push(op);
        if(stopped)return;
        const document=ports.validate(op.domain,acceptedDocument(response,op));
        await ports.store.acknowledge(op,document);
      } catch(error) {
        if(stopped)return;
        const kind=failureKind(error);
        const message=error instanceof Error?error.message:'Sync failed. Pending work was kept.';
        if(kind==='auth'||kind==='protocol'){publish({status:kind,pending:queue.length,message,retryAt:kind==='protocol'?now()+60_000:undefined});return;}
        if(kind==='conflict') {
          const remote=ports.validate(op.domain,await ports.transport.pull(op.domain));
          if(stopped)return;
          await ports.store.conflict(op,remote,message);
        } else {
          const retryAt=kind==='retry'?now()+Math.max(quietDelay(op.attempts),error instanceof SyncError?error.retryAfterMs??0:0):undefined;
          await ports.store.fail(op,kind,message,retryAt);
        }
      }
      if(stopped)return;
    }
    // Reconcile complete snapshots, including server-side deletion. The store
    // replays pending intent atomically instead of overwriting it.
    for(const domain of syncDomains){
      const remote=ports.validate(domain,await ports.transport.pull(domain));
      if(stopped)return;
      await ports.store.merge(domain,remote);
    }
    failures=0;
    queue=await ports.store.list();
    if(stopped)return;
    const review=queue.some(op=>op.state==='conflict'||op.state==='rejected');
    const receipts=await ports.store.accepted();
    const heads=new Set<string>();
    const times=queue.filter(op=>{
      if(heads.has(op.domain))return false;
      heads.add(op.domain);
      return (op.state==='pending'||op.state==='sending')&&dependencies(op).every(id=>receipts.has(id));
    }).map(op=>op.next_retry_at??now()+1000);
    publish({status:queue.length?(review?'review':'waiting'):'synced',pending:queue.length,
      retryAt:times.length?Math.max(now()+1000,Math.min(...times)):undefined});
  }
  return {
    stop(){stopped=true;},
    run(retryNow=false): Promise<void> {
      if(stopped)return Promise.resolve();
      if(running)return running;
      running=work(retryNow).catch(async error=>{
        if(stopped)return;
        const kind=failureKind(error);
        const pending=await ports.store.list().then(items=>items.length).catch(()=>0);
        publish({status:kind==='auth'||kind==='protocol'?kind:'error',pending,
          message:error instanceof Error?error.message:'Sync failed.',retryAt:kind==='auth'||kind==='protocol'?undefined:now()+quietDelay(failures++)});
      }).finally(()=>{running=undefined;});
      return running;
    },
  };
}
