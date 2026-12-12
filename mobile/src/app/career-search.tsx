import {useState} from 'react';
import {Linking,TextInput,View} from 'react-native';
import {router} from 'expo-router';
import {Button,Card,Dialog,Notice,Screen,Touch,Txt} from '@/components/ui';
import {Icon} from '@/components/icon';
import {fonts} from '@/theme/tokens';
import {useStudyTheme} from '@/theme/provider';
import {supabase} from '@/lib/supabase';
import {isNetworkError,UNREACHABLE} from '@/lib/network-error';
import {useCareer} from '@/features/career/provider';
import {findDuplicate,toDraft} from '@/features/career/jobs';
import {handOff,type Imported} from '@/features/career/import';

type Job={id:string;title:string;company:string;location:string;snippet:string;salary:string;type:string;updated:string;url:string;source:string};
type Page={total:number;jobs:Job[];source:string;cached?:boolean};

async function search(keywords:string,location:string,page:number):Promise<Page>{
 if(!supabase)throw new Error('Sign in to search jobs.');
 const {data,error}=await supabase.functions.invoke('mobile-job-search',{body:{keywords,location,page}});
 if(error){let message=isNetworkError(error)?UNREACHABLE:'Job search is not available right now. Paste a job instead.';try{const detail=await error.context?.json();if(detail?.error)message=detail.error;}catch{}throw new Error(message);}
 return data as Page;
}
const posted=(iso:string)=>{const t=Date.parse(iso);if(Number.isNaN(t))return '';const days=Math.floor((Date.now()-t)/86400000);return days<=0?'Today':days===1?'Yesterday':`${days} days ago`;};

// Find jobs (spec mobile/023 Part D): results come from Jooble through Kaivo's server. Applying
// happens on the original posting; Save to tracker opens the usual form to check first.
export default function CareerSearch(){
 const career=useCareer(),{colors}=useStudyTheme();
 const [keywords,setKeywords]=useState(''),[location,setLocation]=useState('Pakistan'),[jobs,setJobs]=useState<Job[]>([]),[total,setTotal]=useState(0),[page,setPage]=useState(1),[busy,setBusy]=useState(false),[error,setError]=useState(''),[searched,setSearched]=useState(false);
 const [duplicate,setDuplicate]=useState<{id:string;job:Imported}|null>(null);
 async function run(next:number){
  if(keywords.trim().length<2||busy)return;setBusy(true);setError('');
  try{const r=await search(keywords.trim(),location.trim(),next);setJobs(j=>next===1?r.jobs:[...j,...r.jobs]);setTotal(r.total);setPage(next);setSearched(true);}
  catch(e){setError(e instanceof Error?e.message:'Job search is not available right now.');}
  finally{setBusy(false);}
 }
 const review=(job:Imported)=>{handOff(job);router.push({pathname:'/career-editor' as never,params:{mode:'import'}});};
 function save(j:Job){
  const jobType=/intern/i.test(`${j.type} ${j.title}`)?'Internship':/part/i.test(j.type)?'Part-time':/full/i.test(j.type)?'Full-time':'';
  const made=toDraft({company:j.company,title:j.title,location:j.location,compensation:j.salary,description:j.snippet,jobType,arrangement:/remote/i.test(j.location)?'Remote':''},j.url,'search');
  const imported:Imported={...made,notice:`From a Jooble search. Open the posting to read the full job, then check every field before saving.`,cut:false};
  const found=findDuplicate(career.applications,made.draft);
  if(found)setDuplicate({id:found.id,job:imported});else review(imported);
 }
 const field={minHeight:46,borderWidth:1,borderRadius:12,borderColor:colors.border,paddingHorizontal:12,color:colors.ink,backgroundColor:colors.surface};
 return <Screen decorated={false}>
  <View style={{gap:14}}>
   <View style={{flexDirection:'row',alignItems:'center',minHeight:44,gap:8}}><Touch label="Back" onPress={()=>router.back()}><Icon name="back"/></Touch><Txt variant="section" accessibilityRole="header" style={{flex:1,fontSize:24}}>Find jobs</Txt></View>
   <TextInput accessibilityLabel="Role or skill" value={keywords} onChangeText={setKeywords} placeholder="Role or skill, e.g. React intern" placeholderTextColor={colors.secondary} returnKeyType="search" onSubmitEditing={()=>void run(1)} style={field}/>
   <TextInput accessibilityLabel="Location" value={location} onChangeText={setLocation} placeholder="City or country" placeholderTextColor={colors.secondary} returnKeyType="search" onSubmitEditing={()=>void run(1)} style={field}/>
   <Button needsInternet title="Search" busy={busy&&page===1} disabled={keywords.trim().length<2} onPress={()=>void run(1)} icon={<Icon name="search" size={17} color={colors.onAccent}/>}/>
   {!!error&&<Notice error>{error}</Notice>}
   {searched&&!error&&<Txt variant="small">{jobs.length?`${total.toLocaleString()} jobs found · via Jooble`:'No jobs found. Try other words or a bigger area.'}</Txt>}
   {jobs.map(j=><Card key={`${j.id}-${j.url}`} style={{padding:14,gap:6}}>
    <Txt style={{fontFamily:fonts.semibold,fontSize:15}}>{j.title}</Txt>
    <Txt variant="small">{[j.company,j.location].filter(Boolean).join(' · ')}</Txt>
    {!!(j.salary||j.type||posted(j.updated))&&<Txt variant="small">{[j.salary,j.type,posted(j.updated)].filter(Boolean).join(' · ')}</Txt>}
    {!!j.snippet&&<Txt style={{fontSize:13}} numberOfLines={3}>{j.snippet}</Txt>}
    <Txt variant="small" style={{color:colors.secondary}}>via {j.source}</Txt>
    <View style={{flexDirection:'row',gap:8}}>
     <View style={{flex:1}}><Button title="Open" secondary icon={<Icon name="external" size={16}/>} onPress={()=>void Linking.openURL(j.url)}/></View>
     <View style={{flex:1.3}}><Button title="Save to tracker" onPress={()=>save(j)}/></View>
    </View>
   </Card>)}
   {jobs.length>0&&jobs.length<total&&page<5&&<Button needsInternet title="Show more" secondary busy={busy&&page>0} onPress={()=>void run(page+1)}/>}
   <Txt variant="small">Applying happens on the job’s own website. Kaivo doesn’t host these jobs.</Txt>
  </View>
  <Dialog visible={!!duplicate} title="You already saved this job" onClose={()=>setDuplicate(null)} actions={<View style={{gap:8}}>
   <Button title="Open it" onPress={()=>{const id=duplicate?.id;setDuplicate(null);if(id)router.push({pathname:'/career/[id]' as never,params:{id}});}}/>
   <Button title="Save anyway" secondary onPress={()=>{const job=duplicate?.job;setDuplicate(null);if(job)review(job);}}/>
   <Button title="Cancel" secondary onPress={()=>setDuplicate(null)}/></View>}>It is already in your tracker.</Dialog>
 </Screen>;
}
