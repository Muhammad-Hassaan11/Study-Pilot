import type {DocumentPickerAsset} from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import {randomUUID} from 'expo-crypto';
export async function preserveCv(asset:DocumentPickerAsset){
 const info=await FileSystem.getInfoAsync(asset.uri);
 if(!info.exists||info.size===0)throw new Error('The selected PDF could not be read. Choose it again.');
 const directory=`${FileSystem.documentDirectory}career-files/`;
 await FileSystem.makeDirectoryAsync(directory,{intermediates:true});
 const safeName=asset.name.replace(/[^a-zA-Z0-9._-]/g,'_'),uri=`${directory}${randomUUID()}-${safeName}`;
 await FileSystem.copyAsync({from:asset.uri,to:uri});
 const saved=await FileSystem.getInfoAsync(uri);
 if(!saved.exists)throw new Error('The CV could not be saved on this device.');
 return {uri,size:saved.size};
}
