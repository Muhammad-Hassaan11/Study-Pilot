export async function recordingBase64(uri:string){const response=await fetch(uri),blob=await response.blob();if(blob.size>10485760)throw new Error('Recording exceeds 10 MB.');const bytes=new Uint8Array(await blob.arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(binary);}
export function discardRecording(uri:string){URL.revokeObjectURL(uri);}
export async function playbackFile(bytes:Uint8Array,type:string){const uri=URL.createObjectURL(new Blob([bytes as BlobPart],{type}));return {uri,dispose:()=>URL.revokeObjectURL(uri)};}
export function cleanupAudio(){}
