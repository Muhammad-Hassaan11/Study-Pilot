import {useState} from 'react';
import {View} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import {Button,Notice,Txt} from '@/components/ui';
import {readPicked,openDownloaded} from '@/features/rooms/file-device';
type Attachment={name:string;type:string;base64:string};
export function Attachments({value,onChange}:{value:Attachment[];onChange:(value:Attachment[])=>void}){
 const [error,setError]=useState('');
 async function add(){try{const result=await DocumentPicker.getDocumentAsync({copyToCacheDirectory:true,multiple:false});if(result.canceled)return;const asset=result.assets[0];if((asset.size??0)>1000000)throw new Error('Choose a file smaller than 1 MB.');const base64=await readPicked(asset);if(value.reduce((n,a)=>n+a.base64.length,base64.length)>2800000)throw new Error('Keep attachments under 2 MB per entry.');onChange([...value,{name:asset.name,type:asset.mimeType||'application/octet-stream',base64}]);setError('');}catch(e){setError(e instanceof Error?e.message:'The attachment could not be saved.');}}
 return <View style={{gap:8}}><Txt variant="label">Photos or attachments (optional)</Txt>{value.map((file,i)=><View key={i} style={{gap:5}}><Button title={file.name} secondary onPress={()=>void openDownloaded(Uint8Array.from(atob(file.base64),c=>c.charCodeAt(0)),file.name,file.type).catch(()=>setError('Could not open the attachment.'))}/><Button title={`Remove ${file.name}`} secondary onPress={()=>onChange(value.filter((_,index)=>index!==i))}/></View>)}<Button title="Add attachment" secondary onPress={()=>void add()}/>{!!error&&<Notice error>{error}</Notice>}</View>;
}
