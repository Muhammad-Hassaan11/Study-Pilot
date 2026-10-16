import type {DocumentPickerAsset} from 'expo-document-picker';
export async function preserveCv(asset:DocumentPickerAsset){
 if(!asset.file||asset.file.size===0)throw new Error('The selected PDF could not be read. Choose it again.');
 return {uri:URL.createObjectURL(asset.file),size:asset.file.size};
}
