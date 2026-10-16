import type { SyncDomain } from './sync-model';
let owner: string | null=null;
let generation=0;
const listeners=new Set<(owner:string,domain:SyncDomain|null)=>void>();
export function setOfflineOwner(next: string | null){if(owner!==next){owner=next;generation++;}}
export function offlineLease(expected: string){const ticket=generation;return ()=>owner===expected&&generation===ticket;}
export function onOfflineChange(listener:(owner:string,domain:SyncDomain|null)=>void){listeners.add(listener);return ()=>{listeners.delete(listener);};}
export function emitOfflineChange(id:string,domain:SyncDomain|null){for(const listener of listeners)listener(id,domain);}
