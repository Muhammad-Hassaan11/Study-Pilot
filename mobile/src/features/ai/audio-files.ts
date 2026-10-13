import { File, Paths } from 'expo-file-system';
export async function recordingBase64(uri:string){const file=new File(uri);if(file.size>10485760)throw new Error('Recording exceeds 10 MB.');return file.base64();}
export function discardRecording(uri:string){const f=new File(uri);if(f.exists)f.delete();}
export async function playbackFile(bytes:Uint8Array,type:string){const file=new File(Paths.cache,`studypilot-ai-${Date.now()}.${type.includes('webm')?'webm':'m4a'}`);file.write(bytes);return {uri:file.uri,dispose:()=>{if(file.exists)file.delete();}};}
export function cleanupAudio(){for(const entry of Paths.cache.list())if(entry instanceof File&&entry.name.startsWith('studypilot-ai-'))entry.delete();}
