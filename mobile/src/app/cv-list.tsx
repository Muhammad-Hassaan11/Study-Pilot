import {useEffect,useState} from 'react';
import {View} from 'react-native';
import {router} from 'expo-router';
import {randomUUID} from 'expo-crypto';
import {Button,Card,Dialog,Notice,Screen,Touch,Txt} from '@/components/ui';
import {CvHeader} from '@/features/cv/components';
import {cvCompletion,emptyCv,type Cv} from '@/features/cv/model';
import {loadCvs,saveCvs} from '@/features/cv/storage';
import {useFoundation} from '@/features/foundation/provider';
import {useStudyTheme} from '@/theme/provider';
export default function CvList(){const {account}=useFoundation(),owner=account?.id??'',{colors}=useStudyTheme();const [rows,setRows]=useState<Cv[]>([]),[ready,setReady]=useState(false),[error,setError]=useState(''),[remove,setRemove]=useState<Cv|null>(null);
 useEffect(()=>{let active=true;void loadCvs(owner).then(data=>{if(active){setRows(data);setReady(true);}}).catch(()=>{if(active)setError('Could not load your CVs.');});return()=>{active=false;};},[owner]);
 async function create(){const cv=emptyCv(randomUUID());try{await saveCvs(owner,[...rows,cv]);router.push({pathname:'/cv-builder',params:{id:cv.id}});}catch{setError('Could not create a CV.');}}
 async function duplicate(cv:Cv){const copy={...cv,id:randomUUID(),title:cv.title+' (copy)',revision:0,updatedAt:Date.now()};try{await saveCvs(owner,[...rows,copy]);setRows([...rows,copy]);}catch{setError('Could not duplicate the CV.');}}
 async function discard(){if(!remove)return;try{const next=rows.filter(x=>x.id!==remove.id);await saveCvs(owner,next);setRows(next);setRemove(null);}catch{setError('Could not delete the CV.');}}
 return <Screen decorated={false}><CvHeader title="Your CVs"/><View style={{gap:12}}><Txt variant="muted">Create a CV, preview it, and export a PDF for an application.</Txt>{rows.map(cv=><Card key={cv.id} style={{padding:13,gap:10}}><Touch label={`Edit ${cv.title}`} onPress={()=>router.push({pathname:'/cv-builder',params:{id:cv.id}})}><Txt variant="section">{cv.title}</Txt><Txt variant="small">{cvCompletion(cv).percent}% complete · {cv.template} · Version {cv.revision}</Txt></Touch><View style={{flexDirection:'row',gap:10}}><Touch label={`Preview ${cv.title}`} onPress={()=>router.push({pathname:'/cv-preview',params:{id:cv.id}})} style={{flex:1,alignItems:'center',borderWidth:1,borderColor:colors.border}}><Txt>Preview</Txt></Touch><Touch label={`Duplicate ${cv.title}`} onPress={()=>void duplicate(cv)} style={{flex:1,alignItems:'center',borderWidth:1,borderColor:colors.border}}><Txt>Duplicate</Txt></Touch><Touch label={`Delete ${cv.title}`} onPress={()=>setRemove(cv)} style={{flex:1,alignItems:'center',borderWidth:1,borderColor:colors.border}}><Txt>Delete</Txt></Touch></View></Card>)}{ready&&!rows.length&&<Notice>No CV yet. Create your first draft.</Notice>}{!owner&&<Notice>Sign in to create a private CV.</Notice>}<Button title="Create CV" disabled={!owner||!ready} onPress={()=>void create()}/>{!!error&&<Notice error>{error}</Notice>}</View><Dialog visible={!!remove} title="Delete CV?" onClose={()=>setRemove(null)} actions={<View style={{gap:8}}><Button title="Delete CV" danger onPress={()=>void discard()}/><Button title="Cancel" secondary onPress={()=>setRemove(null)}/></View>}>{remove?.title??''}</Dialog></Screen>;
}
