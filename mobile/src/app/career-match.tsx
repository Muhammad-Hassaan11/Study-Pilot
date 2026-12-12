import {useEffect,useState} from 'react';
import {View} from 'react-native';
import {router,useLocalSearchParams} from 'expo-router';
import {randomUUID} from 'expo-crypto';
import {Button,Card,Notice,Screen,Touch,Txt} from '@/components/ui';
import {Icon} from '@/components/icon';
import {fonts} from '@/theme/tokens';
import {useStudyTheme} from '@/theme/provider';
import {useFoundation} from '@/features/foundation/provider';
import {useCareer} from '@/features/career/provider';
import {cvText} from '@/features/career/match';
import {jobText} from '@/features/career/jobs';
import {loadCvs} from '@/features/cv/storage';
import type {Cv} from '@/features/cv/model';
import {aiRequest} from '@/features/ai/client';

type Result={have:string[];missing:string[];suggestions:string[]};

// Check my CV (spec mobile/023 Part C): what the job asks for that the chosen CV shows, and what it doesn't.
// The CV is never changed here; contact details, links and the photo are not sent (FR-040, FR-041).
export default function CareerMatch(){
 const {id}=useLocalSearchParams<{id:string}>(),{account}=useFoundation(),owner=account?.id??'',career=useCareer(),app=career.applications.find(x=>x.id===id),{colors}=useStudyTheme();
 const [cvs,setCvs]=useState<Cv[]|null>(null),[cvId,setCvId]=useState(''),[result,setResult]=useState<Result|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{let active=true;void loadCvs(owner).then(rows=>{if(!active)return;const sorted=[...rows].sort((a,b)=>b.updatedAt-a.updatedAt);setCvs(sorted);setCvId(app?.match?.cvId&&sorted.some(c=>c.id===app.match?.cvId)?app.match.cvId:sorted[0]?.id??'');}).catch(()=>{if(active)setError('Your CVs could not be loaded.');});return()=>{active=false;};},[owner,app?.match?.cvId]);
 if(!app)return <Screen decorated={false}><Notice error>This application is no longer available.</Notice></Screen>;
 const job=jobText(app),cv=cvs?.find(c=>c.id===cvId),cached=app.match&&app.match.cvId===cvId?app.match:null,shown=result??(cached?{have:cached.have,missing:cached.missing,suggestions:[]}:null);
 async function check(){
  if(!app||!cv||busy)return;setBusy(true);setError('');
  try{const r=await aiRequest<Result>({action:'cv-match',id:randomUUID(),job,cv:cvText(cv)});setResult(r);
   await career.save({...app,match:{cvId:cv.id,cvRevision:cv.revision,have:r.have,missing:r.missing,at:Date.now()}},app.id,true,true);}
  catch(e){setError(e instanceof Error?e.message:'AI is unavailable. Try again later.');}
  finally{setBusy(false);}
 }
 const tooShort=job.length<40;
 return <Screen decorated={false}>
  <View style={{gap:14}}>
   <View style={{flexDirection:'row',alignItems:'center',minHeight:44,gap:8}}><Touch label="Back" onPress={()=>router.back()}><Icon name="back"/></Touch><Txt variant="section" accessibilityRole="header" style={{flex:1,fontSize:24}}>Check my CV</Txt></View>
   <Txt variant="muted">{app.title} at {app.company}</Txt>
   {tooShort&&<Notice>Add the job description first, so there is something to compare. <Txt onPress={()=>router.push({pathname:'/career-editor' as never,params:{id:app.id}})} style={{textDecorationLine:'underline'}}>Edit the application</Txt></Notice>}
   {cvs&&!cvs.length&&<Notice>Make a CV first in CV Maker. <Txt onPress={()=>router.push('/cv-list')} style={{textDecorationLine:'underline'}}>Open CV Maker</Txt></Notice>}
   {!!cvs?.length&&<View style={{gap:8}}><Txt variant="label">Which CV?</Txt>
    {cvs.map(c=>{const on=c.id===cvId;return <Touch key={c.id} label={`Use ${c.title}`} selected={on} onPress={()=>{setCvId(c.id);setResult(null);}} style={{flexDirection:'row',alignItems:'center',gap:10,padding:12,borderWidth:1,borderRadius:12,borderColor:on?colors.success:colors.border,backgroundColor:on?colors.mint:colors.surface}}>
     <Txt style={{flex:1,fontFamily:on?fonts.semibold:fonts.regular}}>{c.name.trim()||c.title} · {c.kind==='cv'?'CV':'Resume'}</Txt>{on&&<Icon name="check" size={18}/>}</Touch>;})}</View>}
   <Button needsInternet title={shown?'Check again':'Check my CV'} busy={busy} disabled={!cv||tooShort} onPress={()=>void check()}/>
   {!!error&&<Notice error>{error}</Notice>}
   {shown&&<>
    <Card style={{padding:16,gap:6,backgroundColor:colors.mint}}><Txt style={{fontFamily:fonts.display,fontSize:20}}>Your CV shows {shown.have.length} of {shown.have.length+shown.missing.length} key skills</Txt><Txt variant="small">Only skills that really appear in your CV are counted.</Txt></Card>
    <SkillList title="In your CV" icon="check" items={shown.have} empty="None of the job’s key skills were found in this CV."/>
    <SkillList title="Not in your CV yet" icon="info" items={shown.missing} empty="Nothing important is missing."/>
    {!!shown.suggestions.length&&<Card style={{padding:14,gap:8}}><Txt variant="label">Worth asking yourself</Txt>{shown.suggestions.map((s,i)=><Txt key={i} style={{fontSize:14}}>• {s}</Txt>)}<Txt variant="small">Add something only if it is true.</Txt></Card>}
    {cv&&<Button title="Tailor my summary for this job" secondary icon={<Icon name="sparkle" size={17}/>} onPress={()=>router.push({pathname:'/cv-improve',params:{id:cv.id,job:app.id}})}/>}
   </>}
  </View>
 </Screen>;
}

function SkillList({title,icon,items,empty}:{title:string;icon:'check'|'info';items:string[];empty:string}){const {colors}=useStudyTheme();
 return <Card style={{padding:14,gap:8}}><View style={{flexDirection:'row',alignItems:'center',gap:8}}><Icon name={icon} size={18}/><Txt variant="label">{title} ({items.length})</Txt></View>
  {items.length?<View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{items.map(s=><View key={s} style={{paddingHorizontal:10,paddingVertical:5,borderRadius:999,borderWidth:1,borderColor:colors.border,backgroundColor:icon==='check'?colors.mint:colors.surface}}><Txt style={{fontSize:13}}>{s}</Txt></View>)}</View>:<Txt variant="small">{empty}</Txt>}</Card>;}
