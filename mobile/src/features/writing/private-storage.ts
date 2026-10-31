import AsyncStorage from '@react-native-async-storage/async-storage';
import { AESEncryptionKey,AESSealedData,aesEncryptAsync,aesDecryptAsync } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import {legacyPrivateText} from './private-format';
function base64ToBytes(b64:string){const bin=atob(b64);const out=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);return out;}
async function loadKey(owner:string){
 const name=`studypilot.private-key.${owner}`;const saved=await SecureStore.getItemAsync(name);
 if(saved)return AESEncryptionKey.import(saved,'hex');
 const generated=await AESEncryptionKey.generate();
 await SecureStore.setItemAsync(name,await generated.encoded('hex'),{keychainAccessible:SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY});return generated;
}
const keys=new Map<string,Promise<AESEncryptionKey>>();
function key(owner:string){let pending=keys.get(owner);if(!pending){pending=loadKey(owner);keys.set(owner,pending);pending.catch(()=>keys.delete(owner));}return pending;}
export async function readPrivate(owner:string,name:string){
 if(!owner)return null;
 const raw=await AsyncStorage.getItem(name);if(!raw)return null;
 const legacy=legacyPrivateText(raw);if(legacy!==null)return legacy;
 return new TextDecoder().decode(await aesDecryptAsync(AESSealedData.fromCombined(base64ToBytes(raw)),await key(owner)));
}
export async function writePrivate(owner:string,name:string,value:string){const encrypted=await aesEncryptAsync(new TextEncoder().encode(value),await key(owner));await AsyncStorage.setItem(name,await encrypted.combined('base64'));}
