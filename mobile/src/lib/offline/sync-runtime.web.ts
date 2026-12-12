import type { SyncState, SyncDomain, SyncOperation } from './sync-model';
import type { SyncDocument } from './sync-domain';
import type { StoredStudy } from './study-storage';
import type { Operation } from '../../features/study/model';
import type { ArchiveReview } from './archive-review';
export async function previewOfflineArchive(_owner:string,_target:string,_archived:boolean):Promise<{review:ArchiveReview;impact:Record<string,unknown>}>{throw new Error('Use the native app for offline actions.');}
export async function saveOfflineArchive(_owner:string,_target:string,_archived:boolean,_operation:string,_review:ArchiveReview):Promise<void>{throw new Error('Use the native app for offline actions.');}
export async function loadOfflineStudy(_owner:string,_legacy:string|null):Promise<StoredStudy|null>{return null;}
export async function saveOfflineStudy(_owner:string,_op:Operation):Promise<void>{throw new Error('Offline saves require the native app.');}
export function getSyncState():SyncState{return {status:'idle',pending:0};}
export function subscribeSync(_listener:(state:SyncState)=>void){return ()=>{};}
export function stopSync(){}
export async function requestSync(_owner:string,_retryNow=false):Promise<void>{}
export async function saveOfflineChange(_owner:string,_domain:SyncDomain,_change:{operation:string;id:string;kind:string;revision:number}):Promise<SyncDocument>{throw new Error('Offline saves require the native app.');}
export async function refreshOfflineDomain(_owner:string,_domain:SyncDomain):Promise<SyncDocument>{throw new Error('Offline storage requires the native app.');}
export async function pendingOperations(_owner:string):Promise<SyncOperation[]>{return [];}
export async function lastUploadedAt(_owner:string):Promise<number|null>{return null;}
export async function reviewSyncChange(_owner:string,_id:string):Promise<SyncDocument>{throw new Error('Offline storage requires the native app.');}
export async function resolveSyncReview(_owner:string,_id:string,_choice:'local'|'remote',_expectedRemote:unknown):Promise<void>{throw new Error('Offline storage requires the native app.');}
