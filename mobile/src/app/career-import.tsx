import {useEffect,useState} from 'react';
import {Linking,TextInput,View} from 'react-native';
import {router,useLocalSearchParams} from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import {Button,Card,Dialog,Notice,Screen,Touch,Txt} from '@/components/ui';
import {Icon} from '@/components/icon';
import {fonts} from '@/theme/tokens';
import {useStudyTheme} from '@/theme/provider';
import {useCareer} from '@/features/career/provider';
import {findDuplicate,indeedSearchUrl,MAX_INPUT} from '@/features/career/jobs';
import {handOff,readJob,takeShared,type Imported} from '@/features/career/import';

// Paste a job (spec mobile/023 Part A): link and/or text in, the usual application form out for review.
export default function CareerImport(){
 const career=useCareer(),{colors}=useStudyTheme(),{shared}=useLocalSearchParams<{shared?:string}>();
 // A job shared into Kaivo arrives filled in; the student still taps Read this job.
 const [fromShare]=useState(()=>shared==='1'?takeShared():null);
 const [text,setText]=useState(fromShare?.slice(0,MAX_INPUT)??''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[copied,setCopied]=useState(false),[duplicate,setDuplicate]=useState<{found:{id:string;title:string;company:string};job:Imported}|null>(null);
 const [role,setRole]=useState(''),[city,setCity]=useState('');
 // Offer the clipboard without reading it until the student taps (no surprise paste notices).
 useEffect(()=>{let active=true;void Clipboard.hasStringAsync().then(has=>{if(active)setCopied(has);}).catch(()=>{});return()=>{active=false;};},[]);
 const pastePrevious=async()=>{try{const value=await Clipboard.getStringAsync();if(value.trim())setText(value.slice(0,MAX_INPUT));}catch{setMessage('Could not read what you copied. Long-press the box and paste.');}};
 const review=(job:Imported)=>{handOff(job);router.replace({pathname:'/career-editor' as never,params:{mode:'import'}});};
 async function read(){
  if(!text.trim()||busy)return;setBusy(true);setMessage('');
  try{const result=await readJob(text,fromShare?'share':'paste');
   if('needText' in result){setMessage(result.needText);return;}
   const found=findDuplicate(career.applications,result.draft);
   if(found)setDuplicate({found,job:result});else review(result);
  }finally{setBusy(false);}
 }
 return <Screen decorated={false} footer={<Button needsInternet="Needs internet. Your text is kept." title={busy?'Reading the job…':'Read this job'} busy={busy} disabled={!text.trim()} onPress={()=>void read()}/>}>
  <View style={{gap:14}}>
   <View style={{flexDirection:'row',alignItems:'center',minHeight:44,gap:8}}><Touch label="Back" onPress={()=>router.back()}><Icon name="back"/></Touch><Txt variant="section" accessibilityRole="header" style={{flex:1,fontSize:24}}>Paste a job</Txt></View>
   <Txt variant="muted">Copy a job from Indeed, LinkedIn, Rozee.pk, a company site or WhatsApp, and paste the link and the job text here. Kaivo fills in the form for you to check.</Txt>
   {!!fromShare&&<Notice>Shared to Kaivo. Check the text, then tap Read this job.</Notice>}
   {copied&&!text&&<Touch label="Use what you copied" onPress={()=>void pastePrevious()} style={{flexDirection:'row',alignItems:'center',gap:8,padding:12,borderRadius:12,backgroundColor:colors.mint}}><Icon name="document" size={18}/><Txt style={{fontFamily:fonts.semibold}}>Use what you copied</Txt></Touch>}
   <TextInput accessibilityLabel="Job link or text" value={text} onChangeText={v=>setText(v.slice(0,MAX_INPUT))} multiline placeholder="Paste the job link and text here" placeholderTextColor={colors.secondary}
    style={{minHeight:200,maxHeight:360,borderWidth:1,borderRadius:12,borderColor:colors.border,backgroundColor:colors.surface,color:colors.ink,padding:12,textAlignVertical:'top',fontFamily:fonts.regular,fontSize:14}}/>
   {text.length>=MAX_INPUT&&<Txt variant="small">Only the first 20,000 characters are used.</Txt>}
   {!!message&&<Notice>{message}</Notice>}
   <Card style={{padding:14,gap:10}}>
    <Txt variant="label">Looking for jobs?</Txt>
    <Txt variant="small">Search on Indeed in your browser, then copy a job back here.</Txt>
    <View style={{flexDirection:'row',gap:8}}>
     <TextInput accessibilityLabel="Role" value={role} onChangeText={setRole} placeholder="Role, e.g. React developer" placeholderTextColor={colors.secondary} style={{flex:1,minHeight:44,borderWidth:1,borderRadius:10,borderColor:colors.border,paddingHorizontal:10,color:colors.ink,backgroundColor:colors.surface}}/>
     <TextInput accessibilityLabel="City" value={city} onChangeText={setCity} placeholder="City" placeholderTextColor={colors.secondary} style={{width:110,minHeight:44,borderWidth:1,borderRadius:10,borderColor:colors.border,paddingHorizontal:10,color:colors.ink,backgroundColor:colors.surface}}/>
    </View>
    <Button title="Open Indeed search" secondary icon={<Icon name="external" size={16}/>} onPress={()=>void Linking.openURL(indeedSearchUrl(role,city))}/>
   </Card>
  </View>
  <Dialog visible={!!duplicate} title="You already saved this job" onClose={()=>setDuplicate(null)} actions={<View style={{gap:8}}>
   <Button title="Open it" onPress={()=>{const id=duplicate?.found.id;setDuplicate(null);if(id)router.replace({pathname:'/career/[id]' as never,params:{id}});}}/>
   <Button title="Save anyway" secondary onPress={()=>{const job=duplicate?.job;setDuplicate(null);if(job)review(job);}}/>
   <Button title="Cancel" secondary onPress={()=>setDuplicate(null)}/></View>}>{duplicate?`${duplicate.found.title} at ${duplicate.found.company} is already in your tracker.`:''}</Dialog>
 </Screen>;
}
