import * as LegacyFileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { sharedTarget, shareKept, discardShared } from '@/lib/share-file';
import type { DocumentPickerAsset } from 'expo-document-picker';
// Native previews use the system's document viewer / Open in chooser.
export const previewDownloaded=(bytes:Uint8Array,filename:string,type:string)=>openDownloaded(bytes,filename,type);
export async function readPicked(asset: DocumentPickerAsset) {
    const info = await LegacyFileSystem.getInfoAsync(asset.uri);
    if (!info.exists)
        throw new Error('The selected file is no longer available. Choose it again.');
    if (info.size === 0)
        throw new Error('The selected file is empty.');
    return LegacyFileSystem.readAsStringAsync(asset.uri, { encoding: LegacyFileSystem.EncodingType.Base64 });
}
export async function openDownloaded(bytes: Uint8Array, filename: string, type: string, title = 'Open Library file') {
    if (!await Sharing.isAvailableAsync())
        throw new Error('No file-opening service is available on this device.');
    const file = await sharedTarget(`${Date.now()}-${filename.replace(/[^a-zA-Z0-9._-]/g, '_')}`);
    try { file.write(bytes); } catch (error) { discardShared(file); throw error; }
    await shareKept(file, { mimeType: type, dialogTitle: title });
}
