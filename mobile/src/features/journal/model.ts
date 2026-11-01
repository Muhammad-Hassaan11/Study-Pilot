import {notePlainText} from '../notes/rich-content.ts';
export type JournalEntry = {
 id:string; owner:string; date:string; title:string; body:string; tags:string[];
 mood:string; courseId:string; attachments:{name:string;type:string;base64:string}[];
 draft:boolean; aiAssisted:boolean; createdAt:number; updatedAt:number; revision:number; deleted?:boolean;
};
export type JournalDraft=Omit<JournalEntry,'id'|'owner'|'createdAt'|'updatedAt'|'revision'|'deleted'>;
export type JournalStore={owner:string;entries:JournalEntry[];pending:{operation:string;entry:JournalEntry;baseRevision:number}[];conflicts:{id:string;local:JournalEntry;remote:JournalEntry}[]};
export const emptyJournal=(owner:string):JournalStore=>({owner,entries:[],pending:[],conflicts:[]});
export function parseJournal(raw:string|null,owner:string):JournalStore{
 if(!raw)return emptyJournal(owner);
 const value=JSON.parse(raw) as JournalStore;
 if(value.owner!==owner||!Array.isArray(value.entries)||!Array.isArray(value.pending)||!Array.isArray(value.conflicts))throw new Error('Your saved journal could not be read. It has not been changed.');
 return value;
}
export function queueEntry(store:JournalStore,entry:JournalEntry,operation:string):JournalStore{
 const previous=store.pending.find(p=>p.entry.id===entry.id);
 return {...store,entries:[...store.entries.filter(e=>e.id!==entry.id),entry],pending:[...store.pending.filter(p=>p.entry.id!==entry.id),{operation,entry,baseRevision:previous?.baseRevision??store.entries.find(e=>e.id===entry.id)?.revision??0}]};
}
export function mergeJournal(store:JournalStore,remote:JournalEntry[]):JournalStore{
 const protectedIds=new Set([...store.pending.map(p=>p.entry.id),...store.conflicts.map(c=>c.id)]);
 const entries=new Map(store.entries.map(e=>[e.id,e]));
 for(const entry of remote)if(!protectedIds.has(entry.id))entries.set(entry.id,entry);
 return {...store,entries:[...entries.values()]};
}
export function validJournal(draft:JournalDraft){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(draft.date)||Number.isNaN(Date.parse(draft.date+'T12:00:00'))||new Date(draft.date+'T12:00:00Z').toISOString().slice(0,10)!==draft.date)throw new Error('Choose a valid entry date.');
 if(draft.title.length>160||draft.body.length>50000)throw new Error('Use a title under 160 characters and an entry under 50,000 characters.');
 if(!draft.draft&&!notePlainText(draft.body))throw new Error('Write a little before saving your entry.');
}
