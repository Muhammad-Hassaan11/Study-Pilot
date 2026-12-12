import { readProfileDetails, validTimezone, type Profile, type RoleDetails } from '../../features/foundation/model.ts';
import { validateStudy, applyOperation, type Operation, type Study } from '../../features/study/model.ts';

export type ProfileDocument = Profile & { owner: string; receipts: Record<string,string> };
export type StudyDocument = Study & { revision: number; syncRevision:number; receipts: Record<string,string> };
export type ProfileChange = { operation:string; id:string; kind:'profile'; revision:number; draft:Omit<Profile,'id'|'revision'|keyof RoleDetails>&Partial<RoleDetails> };
export type StudyChange = { operation:string; id:string; kind:Operation['kind']; revision:number; study:Operation };
function receipts(value:unknown):Record<string,string>{
  if(value===undefined)return {};
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.values(value).some(v=>typeof v!=='string'))throw new Error('Saved receipts are invalid.');
  return value as Record<string,string>;
}

export function profileDocument(value:unknown,owner:string):ProfileDocument {
  const raw=value as Record<string,unknown>;
  const p:Profile={id:String(raw?.id??''),name:(raw?.name??raw?.display_name) as string,
    university:raw?.university as string,timezone:(raw?.timezone??raw?.study_timezone) as string,
    appearance:raw?.appearance as Profile['appearance'],revision:raw?.revision as number,...readProfileDetails(raw)};
  if(p.id!==owner||typeof p.name!=='string'||p.name.length>80||typeof p.university!=='string'||p.university.length>160||
    typeof p.timezone!=='string'||!validTimezone(p.timezone)||!['light','dark','system'].includes(p.appearance)||
    !Number.isSafeInteger(p.revision)||p.revision<0)throw new Error('Saved profile is invalid.');
  return {...p,owner,receipts:receipts(raw.receipts)};
}
export function studyDocument(value:unknown,owner:string):StudyDocument {
  const data=validateStudy(value as Study,owner),raw=value as Record<string,unknown>;
  const revision=(raw.syncRevision??raw.revision??0) as number;
  if(!Number.isSafeInteger(revision)||revision<0)throw new Error('Saved Focus revision is invalid.');
  return {...data,revision,syncRevision:revision,receipts:receipts(raw.receipts)};
}
export function applyProfile(doc:ProfileDocument,change:ProfileChange):ProfileDocument {
  const next=profileDocument({...doc,...change.draft,id:doc.id,revision:doc.revision+1},doc.owner);
  return {...next,receipts:{...doc.receipts,[change.operation]:JSON.stringify(change)}};
}
export function applyStudy(doc:StudyDocument,change:StudyChange):StudyDocument {
  if(change.study.id!==change.operation||change.study.sessionId!==change.id||change.study.kind!==change.kind)
    throw new Error('Saved Focus operation identity is invalid.');
  const data=applyOperation(doc,change.study);
  return {...data,revision:doc.revision+1,syncRevision:doc.revision+1,receipts:{...doc.receipts,[change.operation]:JSON.stringify(change)}};
}
