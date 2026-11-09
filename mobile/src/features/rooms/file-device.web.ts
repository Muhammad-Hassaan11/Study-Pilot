import type { DocumentPickerAsset } from 'expo-document-picker';
export async function previewDownloaded(bytes:Uint8Array,filename:string,type:string){
 const url=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type}));
 const link=document.createElement('a');link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.click();
 setTimeout(()=>URL.revokeObjectURL(url),60000);
}
export async function readPicked(asset: DocumentPickerAsset) {
    if (!asset.file)
        throw new Error('Please choose the file again.');
    const bytes = new Uint8Array(await asset.file.arrayBuffer());
    let binary = '';
    for (const byte of bytes)
        binary += String.fromCharCode(byte);
    return btoa(binary);
}
export async function openDownloaded(bytes: Uint8Array, filename: string, type: string, _title?: string) {
    const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type })), link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
