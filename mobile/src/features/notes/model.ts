import { notePlainText } from './rich-content.ts';
export const noteCategories = ['Lecture', 'Revision', 'Other'] as const;
export type NoteCategory = typeof noteCategories[number];
export type CourseNote = {
  id:string; owner:string; courseId:string; title:string; content:string;
  category:NoteCategory; pinned:boolean; draft:boolean; aiAssisted:boolean;
  attachments?:{name:string;type:string;base64:string}[]; relatedTopic?:string;
  noteDate:string;
  createdAt:number; updatedAt:number; revision:number; deleted?:boolean;
};
export type NoteDraft = Pick<CourseNote,'courseId'|'title'|'content'|'category'|'pinned'|'draft'|'aiAssisted'|'noteDate'|'attachments'|'relatedTopic'>;
export type PendingNote = {operation:string;note:CourseNote;baseRevision?:number};
export type NoteStore = {owner:string;notes:CourseNote[];pending:PendingNote[];conflicts?:{id:string;local:CourseNote;remote:CourseNote}[]};
export const notesKey=(owner:string)=>`studypilot.notes.v1.${owner}`;
export const emptyNotes=(owner:string):NoteStore=>({owner,notes:[],pending:[]});
export function parseNotes(raw:string|null,owner:string):NoteStore{
  if(!raw)return emptyNotes(owner);
  const value=JSON.parse(raw) as NoteStore;
  if(value.owner!==owner||!Array.isArray(value.notes)||!Array.isArray(value.pending))throw new Error('Saved course notes could not be read.');
  return value;
}
export const notePreview=(text:string)=>notePlainText(text).slice(0,150);
