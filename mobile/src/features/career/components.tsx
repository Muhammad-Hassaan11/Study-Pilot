import {useState} from 'react';
import {ScrollView,View} from 'react-native';
import {router} from 'expo-router';
import {Button,Card,Dialog,Touch,Txt} from '@/components/ui';
import {Icon} from '@/components/icon';
import {fonts} from '@/theme/tokens';
import {useStudyTheme} from '@/theme/provider';
import {careerStatuses,type CareerApplication,type CareerStatus} from './model';
import {COLUMNS,columns,dayOf,nudges,responseRate,snoozeUntil,weekStats,type Column} from './progress';
import {useCareer} from './provider';
// Board, follow-up nudges and the progress panel (spec mobile/023 Part B).

// Moving out of Saved needs an application date; today is the honest default.
export function useMove(){const career=useCareer();return async(app:CareerApplication,status:CareerStatus)=>{if(app.status===status)return;await career.save({...app,status,applicationDate:status!=='Saved'&&!app.applicationDate?dayOf(Date.now()):app.applicationDate},app.id);};}

export function NudgeCards({apps}:{apps:CareerApplication[]}){
 const career=useCareer(),{colors}=useStudyTheme(),[now]=useState(Date.now),list=nudges(apps,now);
 if(!list.length)return null;
 const quiet=(app:CareerApplication,nudge:CareerApplication['nudge'])=>void career.save({...app,nudge:{...app.nudge,...nudge}},app.id,false,true);
 return <View style={{gap:8}}>{list.map(n=><Card key={n.id} style={{padding:14,gap:10,backgroundColor:n.kind==='deadline'?colors.warningMuted:colors.mint}}>
  <View style={{flexDirection:'row',gap:10,alignItems:'flex-start'}}><Icon name={n.kind==='deadline'?'clock':'bell'} size={20} color={n.kind==='deadline'?colors.warningLabel:colors.ink}/>
   <View style={{flex:1,gap:2}}><Txt variant="label" style={{color:n.kind==='deadline'?colors.warningLabel:colors.ink}}>{n.kind==='deadline'?'Deadline soon':'Time to follow up'}</Txt><Txt style={{fontSize:14,color:n.kind==='deadline'?colors.warningLabel:colors.ink}}>{n.text}</Txt></View></View>
  <View style={{flexDirection:'row',gap:8}}>
   <View style={{flex:1}}><Button title="Open" secondary onPress={()=>router.push({pathname:'/career/[id]' as never,params:{id:n.app.id}})}/></View>
   <View style={{flex:1}}><Button title="Later" secondary onPress={()=>quiet(n.app,{snoozedUntil:snoozeUntil(Date.now())})}/></View>
   <View style={{flex:1}}><Button title="Done" secondary onPress={()=>quiet(n.app,{done:true})}/></View>
  </View>
 </Card>)}</View>;
}

export function ProgressPanel({apps}:{apps:CareerApplication[]}){
 const career=useCareer(),{colors}=useStudyTheme(),[now]=useState(Date.now),week=weekStats(apps,now,career.goal),rate=responseRate(apps);
 const pct=Math.min(100,Math.round(week.applied/week.goal*100));
 return <Card style={{padding:16,gap:12}}>
  <View style={{flexDirection:'row',alignItems:'center'}}><Txt variant="label" style={{flex:1}}>This week</Txt>
   <View style={{flexDirection:'row',alignItems:'center',gap:4}}>
    <Touch label="Lower weekly goal" disabled={week.goal<=1} onPress={()=>void career.setGoal(week.goal-1)} style={{alignItems:'center',opacity:week.goal<=1?.4:1}}><Txt style={{fontSize:18}}>−</Txt></Touch>
    <Txt variant="small" accessibilityLabel={`Weekly goal ${week.goal}`}>Goal {week.goal}</Txt>
    <Touch label="Raise weekly goal" disabled={week.goal>=30} onPress={()=>void career.setGoal(week.goal+1)} style={{alignItems:'center',opacity:week.goal>=30?.4:1}}><Txt style={{fontSize:18}}>+</Txt></Touch>
   </View></View>
  <Txt style={{fontFamily:fonts.display,fontSize:24}}>{week.applied} of {week.goal} applications{week.reached?' ✓':''}</Txt>
  <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{height:8,borderRadius:4,backgroundColor:colors.border,overflow:'hidden'}}><View style={{height:8,width:`${pct}%`,backgroundColor:colors.success}}/></View>
  <Txt variant="small">{week.reached?'Goal reached ✓ Keep going if you like.':`${week.goal-week.applied} more to reach your goal this week.`}</Txt>
  <View style={{height:1,backgroundColor:colors.border}}/>
  <Txt variant="small">{rate?`Replies: ${rate.reached} of ${rate.left} applications reached an assessment, interview or offer (${Math.round(rate.rate*100)}%). From your own records.`:'Apply to a few more jobs to see how many get a reply.'}</Txt>
 </Card>;
}

const LABEL:Record<Column,string>={Saved:'Saved',Applied:'Applied',Assessment:'Assessment',Interview:'Interview',Offer:'Offer',Closed:'Closed'};
export function Board({apps}:{apps:CareerApplication[]}){
 const {colors}=useStudyTheme(),cols=columns(apps),move=useMove();
 const [closedOpen,setClosedOpen]=useState(false),[moving,setMoving]=useState<CareerApplication|null>(null);
 return <>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:10,paddingRight:8}}>
   {COLUMNS.map(c=>{const list=cols[c],hidden=c==='Closed'&&!closedOpen;return <View key={c} style={{width:230,gap:8,padding:10,borderRadius:16,backgroundColor:colors.muted}}>
    <Touch label={c==='Closed'?`${closedOpen?'Hide':'Show'} closed applications`:`${LABEL[c]}, ${list.length}`} disabled={c!=='Closed'} onPress={()=>setClosedOpen(v=>!v)} style={{flexDirection:'row',alignItems:'center',minHeight:32}}>
     <Txt variant="label" style={{flex:1}}>{LABEL[c]}</Txt><Txt variant="small">{list.length}{c==='Closed'?(closedOpen?' ▲':' ▼'):''}</Txt></Touch>
    {!hidden&&list.map(a=><Card key={a.id} style={{padding:0}}>
     <Touch label={`Open ${a.title} at ${a.company}`} onPress={()=>router.push({pathname:'/career/[id]' as never,params:{id:a.id}})} style={{padding:10,borderRadius:0}}>
      <Txt variant="label" numberOfLines={2} style={{fontSize:14}}>{a.title||'Untitled job'}</Txt><Txt variant="small" numberOfLines={1}>{a.company}{c==='Closed'?` · ${a.status}`:''}</Txt>
      {!!a.deadline&&a.status==='Saved'&&<Txt variant="small">Closes {a.deadline}</Txt>}</Touch>
     <Touch label={`Move ${a.title}`} onPress={()=>setMoving(a)} style={{flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:10,borderTopWidth:1,borderTopColor:colors.border,borderRadius:0}}><Icon name="swap" size={15}/><Txt variant="small">Move to…</Txt></Touch>
    </Card>)}
    {!hidden&&!list.length&&<Txt variant="small" style={{paddingVertical:6}}>Nothing here yet.</Txt>}
   </View>;})}
  </ScrollView>
  <Dialog visible={!!moving} title={moving?`Move “${moving.title||'this job'}”`:''} onClose={()=>setMoving(null)} actions={<View style={{gap:6}}>{careerStatuses.map(s=><Touch key={s} label={s} selected={moving?.status===s} onPress={()=>{const app=moving;setMoving(null);if(app)void move(app,s);}} style={{padding:12,borderWidth:1,borderColor:moving?.status===s?colors.success:colors.border,backgroundColor:moving?.status===s?colors.mint:colors.surface}}><Txt>{s}{moving?.status===s?' (now)':''}</Txt></Touch>)}<Button title="Cancel" secondary onPress={()=>setMoving(null)}/></View>}>Choose the new stage.</Dialog>
 </>;
}
