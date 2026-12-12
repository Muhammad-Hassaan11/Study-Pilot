import { applyChange, parseAcademics, type AcademicData, type Change } from '../../features/courses/model.ts';
import { applyPlannerChange, parsePlanner, type PlannerChange, type PlannerData } from '../../features/planner/model.ts';
import { applyGradingChange, parseGrading, type GradingChange, type GradingData } from '../../features/grading/model.ts';
import { SyncError, type SyncDomain, type SyncOperation } from './sync-model.ts';
import { profileDocument, studyDocument, applyProfile, applyStudy, type ProfileDocument, type StudyDocument, type ProfileChange, type StudyChange } from './personal-domain.ts';

export type SyncDocument = AcademicData | PlannerData | GradingData | ProfileDocument | StudyDocument;
export function canonical(value: unknown): string {
  if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
  if(value && typeof value==='object')return '{'+Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>JSON.stringify(k)+':'+canonical(v)).join(',')+'}';
  return JSON.stringify(value) ?? 'null';
}
export function targetUnchanged(op: SyncOperation, remote: SyncDocument): boolean {
  if(!op.base_document_json)return false;
  const base=parseSyncDocument(op.owner,op.domain,JSON.parse(op.base_document_json));
  const select=(doc: SyncDocument): unknown=>{
    if(op.domain==='profile'){
      // Everything this change would overwrite. Values it does not contain are kept by the server, so they cannot conflict.
      const p=doc as ProfileDocument,draft=(JSON.parse(op.payload_json) as ProfileChange).draft;
      const carried=(['degree','semester','bio','role','roleContext','interests','onboarded'] as const).filter(key=>draft[key]!==undefined);
      return [p.name,p.university,p.timezone,p.appearance,...carried.map(key=>p[key])];
    }
    if(op.domain==='study'){
      const d=doc as StudyDocument;
      return op.operation_kind==='preferences'?{goal:d.goal,reminder:d.reminder,revision:d.preferenceRevision}:d.sessions.find(s=>s.id===op.entity_id);
    }
    if(op.domain==='academics'){
      const d=doc as AcademicData;
      return op.operation_kind==='defaultAttendance'?d.defaultAttendance:
        op.operation_kind==='period'?d.periods.find(p=>p.id===op.entity_id):d.courses.find(c=>c.id===op.entity_id);
    }
    if(op.domain==='planner'){
      const d=doc as PlannerData;
      if(['deadline','complete'].includes(op.operation_kind))return d.deadlines.find(v=>v.id===op.entity_id);
      // Attendance is intentionally conservative: any attendance change needs review.
      return {series:d.series.find(v=>v.id===op.entity_id),attendance:d.attendance};
    }
    const d=doc as GradingData;
    return op.operation_kind==='goal'?d.goals[op.entity_id]:d.courses[op.entity_id];
  };
  if(op.domain==='grading'&&op.operation_kind==='rule')return false;
  return canonical(select(base))===canonical(select(remote));
}
export function parseSyncDocument(owner: string, domain: SyncDomain, value: unknown): SyncDocument {
  try {
    const json=JSON.stringify(value);
    if(!json || value===null)throw new Error();
    if(domain==='profile')return profileDocument(value,owner);
    if(domain==='study')return studyDocument(value,owner);
    return domain==='academics'?parseAcademics(json,owner):domain==='planner'?parsePlanner(json,owner):parseGrading(json,owner);
  } catch { throw new SyncError('PROTOCOL','The downloaded study document is invalid. Local work was kept.'); }
}
export function replayOperation(document: SyncDocument, op: SyncOperation, academics: AcademicData, now: number): SyncDocument {
  const change=JSON.parse(op.payload_json) as Change | PlannerChange | GradingChange | ProfileChange | StudyChange;
  if(change.operation!==op.operation_id || change.id!==op.entity_id || change.kind!==op.operation_kind)
    throw new SyncError('22023','Saved operation identity is inconsistent.');
  // A projection uses the current local revision; the durable transport payload
  // is immutable. Stale server submissions require a new operation ID.
  const projected={...change,revision:document.revision};
  if(document.receipts[op.operation_id]) {
    if(canonical(JSON.parse(document.receipts[op.operation_id]))!==canonical(change))throw new SyncError('22023','An operation ID has conflicting receipts.');
    return document;
  }
  if(op.domain==='academics')return applyChange(document as AcademicData,projected as Change);
  if(op.domain==='planner')return applyPlannerChange(document as PlannerData,projected as PlannerChange,academics,now);
  if(op.domain==='profile')return applyProfile(document as ProfileDocument,projected as ProfileChange);
  if(op.domain==='study')return applyStudy(document as StudyDocument,projected as StudyChange);
  return applyGradingChange(document as GradingData,projected as GradingChange,academics);
}
