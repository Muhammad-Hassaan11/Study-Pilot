import {useState} from 'react';
import {View} from 'react-native';
import {router,useLocalSearchParams} from 'expo-router';
import {randomUUID} from 'expo-crypto';
import {Button,Card,Notice,Screen,Touch,Txt} from '@/components/ui';
import {Icon} from '@/components/icon';
import {fonts} from '@/theme/tokens';
import {useStudyTheme} from '@/theme/provider';
import {useCareer} from '@/features/career/provider';
import {jobText} from '@/features/career/jobs';
import {aiRequest} from '@/features/ai/client';

type Question={question:string;tip:string};

// Interview prep (spec mobile/023 FR-042): 8 likely questions with a tip each, saved to notes on request.
export default function CareerPrep(){
 const {id}=useLocalSearchParams<{id:string}>(),career=useCareer(),app=career.applications.find(x=>x.id===id),{colors}=useStudyTheme();
 const [questions,setQuestions]=useState<Question[]|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false);
 if(!app)return <Screen decorated={false}><Notice error>This application is no longer available.</Notice></Screen>;
 const job=jobText(app),tooShort=job.length<40;
 async function prepare(){
  if(busy)return;setBusy(true);setError('');setSaved(false);
  try{const r=await aiRequest<{questions:Question[]}>({action:'interview-prep',id:randomUUID(),job});setQuestions(r.questions);}
  catch(e){setError(e instanceof Error?e.message:'AI is unavailable. Try again later.');}
  finally{setBusy(false);}
 }
 async function saveToNotes(){
  if(!app||!questions)return;
  const text=`Interview prep for ${app.title}\n\n${questions.map((q,i)=>`${i+1}. ${q.question}\n   Tip: ${q.tip}`).join('\n')}`;
  await career.save({...app,notes:[...app.notes,{id:randomUUID(),text,createdAt:Date.now(),aiAssisted:true}]},app.id,true);setSaved(true);
 }
 return <Screen decorated={false} footer={questions?<Button title={saved?'Saved to notes ✓':'Save to notes'} disabled={saved} onPress={()=>void saveToNotes()}/>:undefined}>
  <View style={{gap:14}}>
   <View style={{flexDirection:'row',alignItems:'center',minHeight:44,gap:8}}><Touch label="Back" onPress={()=>router.back()}><Icon name="back"/></Touch><Txt variant="section" accessibilityRole="header" style={{flex:1,fontSize:24}}>Interview prep</Txt></View>
   <Txt variant="muted">{app.title} at {app.company}</Txt>
   {tooShort?<Notice>Add the job description first, so the questions fit this job. <Txt onPress={()=>router.push({pathname:'/career-editor' as never,params:{id:app.id}})} style={{textDecorationLine:'underline'}}>Edit the application</Txt></Notice>
    :<Button needsInternet title={questions?'Try other questions':'Get 8 likely questions'} busy={busy} onPress={()=>void prepare()}/>}
   {!!error&&<Notice error>{error}</Notice>}
   {questions?.map((q,i)=><Card key={i} style={{padding:14,gap:6}}>
    <Txt style={{fontFamily:fonts.semibold,fontSize:15}}>{i+1}. {q.question}</Txt>
    <View style={{flexDirection:'row',gap:8,padding:10,borderRadius:10,backgroundColor:colors.mint}}><Icon name="sparkle" size={16}/><Txt style={{flex:1,fontSize:13}}>{q.tip}</Txt></View>
   </Card>)}
   {questions&&<Txt variant="small">Answer with your own real examples.</Txt>}
  </View>
 </Screen>;
}
