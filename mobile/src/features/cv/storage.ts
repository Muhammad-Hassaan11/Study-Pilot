import {readPrivate,writePrivate} from '@/features/writing/private-storage';
import {parseCvs,type Cv} from './model';
export const cvKey=(owner:string)=>`studypilot.cv.v2.${owner}`;
export async function loadCvs(owner:string){if(!owner)return [] as Cv[];const [saved,legacy]=await Promise.all([readPrivate(owner,cvKey(owner)),readPrivate(owner,`studypilot.cv.v1.${owner}`)]);return parseCvs(saved,legacy);}
export async function saveCvs(owner:string,cvs:Cv[]){if(!owner)throw new Error('Sign in to save a private CV.');await writePrivate(owner,cvKey(owner),JSON.stringify(cvs));}
