import {useEffect,useState} from 'react';
import {View} from 'react-native';
import {Brand,Button,Field,Notice,Screen,Txt} from '@/components/ui';
import {useFoundation} from '@/features/foundation/provider';
import {readPrivate,writePrivate} from '@/features/writing/private-storage';
import {openDownloaded} from '@/features/rooms/file-device';
export default function CVBuilder(){const {account}=useFoundation();return <Editor key={account?.id} owner={account?.id||''}/>;}
function Editor({owner}:{owner:string}){const [text,setText]=useState(''),[ready,setReady]=useState(false),[status,setStatus]=useState(''),[error,setError]=useState('');const key=`studypilot.cv.v1.${owner}`;
 useEffect(()=>{let active=true;void readPrivate(owner,key).then(value=>{if(active){setText(value||'');setReady(true);}}).catch(()=>setError('Could not open your saved CV. Restart to retry.'));return()=>{active=false;};},[key,owner]);
 async function save(){try{await writePrivate(owner,key,text);setStatus('Saved on this device.');}catch{setError('Could not save. Your text is still here.');}}
 return <Screen tab="More" decorated={false}><Brand back/><View style={{gap:18}}><Txt variant="title">CV Builder</Txt><Txt variant="muted">Create and manage your CV.</Txt><Field label="Your CV" placeholder={'Name and contact details\n\nProfile\n\nEducation\n\nExperience\n\nSkills'} value={text} onChangeText={setText} editable={ready} multiline style={{minHeight:420,textAlignVertical:'top'}}/><Button title="Save CV" disabled={!ready} onPress={()=>void save()}/><Button title="Export text" secondary disabled={!ready} onPress={()=>void openDownloaded(new TextEncoder().encode(text),'StudyPilot-CV.txt','text/plain').catch(()=>setError('Could not export the CV.'))}/>{!!status&&<Notice>{status}</Notice>}{!!error&&<Notice error>{error}</Notice>}<Txt variant="small">This private CV draft is stored on this device. Export a copy to use with your applications.</Txt></View></Screen>;
}
