import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { DocumentPickerAsset } from 'expo-document-picker';
export async function readPicked(asset: DocumentPickerAsset) { const file = new File(asset.uri); try {
    return await file.base64();
}
finally {
    if (file.exists)
        file.delete();
} }
export async function openDownloaded(bytes: Uint8Array, filename: string, type: string) {
    if (!await Sharing.isAvailableAsync())
        throw new Error('No file-opening service is available on this device.');
    const file = new File(Paths.cache, `${Date.now()}-${filename.replace(/[^a-zA-Z0-9._-]/g, '_')}`);
    try {
        file.write(bytes);
        await Sharing.shareAsync(file.uri, { mimeType: type, dialogTitle: 'Open Library file' });
    }
    finally {
        if (file.exists)
            file.delete();
    }
}
