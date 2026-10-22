// Web Crypto keys are non-extractable and stored separately from encrypted content.
import AsyncStorage from '@react-native-async-storage/async-storage';
import {legacyPrivateText} from './private-format';
function database():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const request=indexedDB.open('studypilot-private-keys',1);request.onupgradeneeded=()=>request.result.createObjectStore('keys');request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});}
const keys=new Map<string,Promise<CryptoKey>>();
function key(owner:string){let pending=keys.get(owner);if(!pending){pending=(async()=>{const db=await database();try{const existing=await new Promise<CryptoKey|undefined>((resolve,reject)=>{const r=db.transaction('keys').objectStore('keys').get(owner);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});if(existing)return existing;const generated=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);await new Promise<void>((resolve,reject)=>{const tx=db.transaction('keys','readwrite');tx.objectStore('keys').put(generated,owner);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});return generated;}finally{db.close();}})();keys.set(owner,pending);pending.catch(()=>keys.delete(owner));}return pending;}
export async function readPrivate(owner:string,name:string){
 if(!owner)return null;
 const raw=await AsyncStorage.getItem(name);if(!raw)return null;
 const value=JSON.parse(raw);
 if(!Array.isArray(value.iv)||!Array.isArray(value.data))return legacyPrivateText(raw)??Promise.reject(new Error('Private data format is invalid.'));
 return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(value.iv)},await key(owner),new Uint8Array(value.data)));
}
export async function writePrivate(owner:string,name:string,value:string){const iv=crypto.getRandomValues(new Uint8Array(12)),data=await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(owner),new TextEncoder().encode(value));await AsyncStorage.setItem(name,JSON.stringify({iv:Array.from(iv),data:Array.from(new Uint8Array(data))}));}
