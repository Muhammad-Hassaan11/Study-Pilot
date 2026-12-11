import type { ScheduledReminder } from './reminder-schedule';
export const supported=false;
export function onOpen(_open:(owner:string,target:string)=>void){return()=>{};}
export async function reconcile(_owner:string,_desired:ScheduledReminder[],_current:()=>boolean){return {deferred:0};}
export async function cancelOwner(_owner:string){}

export async function reconcileWorkouts(_owner:string,_desired:unknown[],_current:()=>boolean){return {deferred:0,scheduled:[] as string[]};}
