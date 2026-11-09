import AsyncStorage from '@react-native-async-storage/async-storage';
import {readPrivate,writePrivate} from '@/features/writing/private-storage';
import {parseCvs,type Cv} from './model';
export const cvKey=(owner:string)=>`studypilot.cv.v2.${owner}`;
// The photo (a JPEG data URI) lives under its own key so the CV list stays small (plan §3).
export const photoKey=(owner:string,cv:string)=>`studypilot.cv.photo.v1.${owner}.${cv}`;
export async function loadCvs(owner:string){if(!owner)return [] as Cv[];const [saved,legacy]=await Promise.all([readPrivate(owner,cvKey(owner)),readPrivate(owner,`studypilot.cv.v1.${owner}`)]);return parseCvs(saved,legacy);}
export async function saveCvs(owner:string,cvs:Cv[]){if(!owner)throw new Error('Sign in to save a private CV.');await writePrivate(owner,cvKey(owner),JSON.stringify(cvs));}
export async function loadPhoto(owner:string,cv:string){if(!owner)return null;const value=await readPrivate(owner,photoKey(owner,cv));return value?.startsWith('data:image/jpeg;base64,')?value:null;}
export async function savePhoto(owner:string,cv:string,dataUri:string){if(!owner)throw new Error('Sign in to save a private CV.');await writePrivate(owner,photoKey(owner,cv),dataUri);}
export async function deletePhoto(owner:string,cv:string){if(owner)await AsyncStorage.removeItem(photoKey(owner,cv));}
export async function copyPhoto(owner:string,from:string,to:string){const photo=await loadPhoto(owner,from);if(photo)await savePhoto(owner,to,photo);}
