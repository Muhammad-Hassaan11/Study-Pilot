// Career (owner redesign 2026-12-10): actions and Applications (List/Board) first, a compact 3-stage
// filter instead of the full pipeline, the weekly-goal panel removed, and the CV maker reachable from here.
import {useCallback,useMemo,useState} from 'react';
import {TextInput,View} from 'react-native';
import {router,useFocusEffect} from 'expo-router';
import {Brand,Button,Card,ListScreen,Notice,Touch,Txt} from '@/components/ui';
import {Icon} from '@/components/icon';
import {careerStatuses,filterCareer,type CareerApplication,type CareerStatus} from '@/features/career/model';
import {useCareer} from '@/features/career/provider';
import {Board,NudgeCards} from '@/features/career/components';
import {loadCvs} from '@/features/cv/storage';
import {useFoundation} from '@/features/foundation/provider';
import {useStudyTheme} from '@/theme/provider';

const MAIN_STAGES:CareerStatus[]=['Saved','Applied','Interview'];

export default function Career(){const career=useCareer(),{colors}=useStudyTheme();const [query,setQuery]=useState(''),[status,setStatus]=useState<CareerStatus|null>(null),[showAll,setShowAll]=useState(false),[view,setView]=useState<'List'|'Board'>('List');const active=career.applications.filter(x=>!x.archived&&!['Rejected','Withdrawn'].includes(x.status));const rows=useMemo(()=>filterCareer(career.applications,query,status),[career.applications,query,status]);const interviews=active.filter(x=>x.status==='Interview').length,awaiting=active.filter(x=>x.status==='Applied').length,followups=active.filter(x=>x.nextStep?.kind==='Follow-up'&&!x.nextStep.complete).length;
 const stages=showAll?careerStatuses:MAIN_STAGES;
 const count=(s:CareerStatus)=>career.applications.filter(x=>!x.archived&&x.status===s).length;
 const header=<View style={{gap:16}}><Brand/>
  <View><Txt variant="small" style={{letterSpacing:2}}>YOUR CAREER</Txt><Txt variant="title" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>Applications, in motion.</Txt><Txt variant="muted">Track every opportunity in one place.</Txt></View>
  <Card style={{padding:18,gap:14,backgroundColor:colors.accent}}><Txt variant="label" style={{color:colors.onAccent}}>{active.length} active application{active.length===1?'':'s'}</Txt><View style={{flexDirection:'row'}}>{[[interviews,'Interviews'],[awaiting,'Awaiting reply'],[followups,'Follow-up due']].map(([n,label])=><View key={label} style={{flex:1}}><Txt variant="section" style={{color:colors.onAccent}}>{n}</Txt><Txt variant="small" style={{color:colors.onAccent}}>{label}</Txt></View>)}</View></Card>
  <Button title="Add application" onPress={()=>router.push('/career-editor' as never)}/>
  <View style={{flexDirection:'row',gap:8}}>
   <View style={{flex:1}}><Button title="Find jobs" secondary icon={<Icon name="search" size={17}/>} onPress={()=>router.push('/career-search' as never)}/></View>
   <View style={{flex:1}}><Button title="Paste a job" secondary icon={<Icon name="document" size={17}/>} onPress={()=>router.push('/career-import' as never)}/></View>
  </View>
  <MyCvCard/>
  <NudgeCards apps={career.applications}/>
  <View style={{flexDirection:'row',alignItems:'center'}}><Txt variant="section" style={{flex:1}}>Applications</Txt><View accessibilityRole="radiogroup" accessibilityLabel="View" style={{flexDirection:'row',padding:3,borderRadius:10,backgroundColor:colors.muted}}>{(['List','Board'] as const).map(v=><Touch key={v} label={`${v} view`} selected={view===v} onPress={()=>setView(v)} style={{paddingHorizontal:14,borderRadius:8,backgroundColor:view===v?colors.surface:'transparent'}}><Txt variant="small" style={{color:colors.ink}}>{v}</Txt></Touch>)}</View></View>
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:7}}>
   {stages.map(s=><Touch key={s} label={`Filter ${s}`} selected={status===s} onPress={()=>setStatus(status===s?null:s)} style={{paddingVertical:8,paddingHorizontal:12,borderRadius:999,backgroundColor:status===s?colors.accent:colors.surface,borderColor:colors.border}}><Txt variant="small" style={{color:status===s?colors.onAccent:colors.ink}}>{s} {count(s)}</Txt></Touch>)}
   <Touch label={showAll?'Show main stages':'Show all stages'} onPress={()=>{setShowAll(x=>!x);if(showAll&&status&&!MAIN_STAGES.includes(status))setStatus(null);}} style={{paddingVertical:8,paddingHorizontal:12,borderRadius:999}}><Txt variant="small" style={{color:colors.accent}}>{showAll?'Less':'All'}</Txt></Touch>
  </View>
  <TextInput accessibilityLabel="Search companies or roles" placeholder="Search companies or roles" placeholderTextColor={colors.secondary} value={query} onChangeText={setQuery} style={{minHeight:50,borderWidth:1,borderColor:colors.border,borderRadius:13,paddingHorizontal:14,color:colors.ink,backgroundColor:colors.surface}}/>
  {!!career.error&&<Notice error>{career.error}</Notice>}{career.pending>0&&<Notice>Saved on this device. We’ll sync when you’re online.</Notice>}
  {view==='Board'&&<Board apps={career.applications}/>}
 </View>;
 const footer=<View style={{gap:10,paddingTop:5}}>{!rows.length&&<Card style={{padding:20,gap:10,backgroundColor:colors.mint}}><Txt variant="section">Your career journey starts here.</Txt><Txt variant="muted">Add an opportunity and keep every application, interview and follow-up organized.</Txt><Button title="Add with AI" secondary onPress={()=>router.push({pathname:'/career-editor' as never,params:{mode:'ai'}})}/></Card>}</View>;
 return <ListScreen data={view==='Board'?[]:rows} keyExtractor={x=>x.id} renderItem={x=><ApplicationRow item={x}/>} header={header} footer={footer} tab="Careers"/>;}

// CV maker lives inside Career now: one card that opens the CV list (or starts the first CV).
function MyCvCard(){const {account}=useFoundation(),{colors}=useStudyTheme(),owner=account?.id??'';const [info,setInfo]=useState<{n:number;title:string}|null>(null);
 useFocusEffect(useCallback(()=>{let live=true;void loadCvs(owner).then(list=>{if(live)setInfo({n:list.length,title:list[0]?.title||list[0]?.name||''});}).catch(()=>{if(live)setInfo({n:0,title:''});});return()=>{live=false;};},[owner]));
 const n=info?.n??0;
 return <Card><Touch label={n?`My CV, ${n} saved. Open`:'Create your first CV'} onPress={()=>router.push('/cv-list' as never)} style={{padding:14}}><View style={{flexDirection:'row',alignItems:'center',gap:12}}>
  <View style={{width:42,height:42,borderRadius:12,backgroundColor:colors.mint,alignItems:'center',justifyContent:'center'}}><Icon name="document" size={21}/></View>
  <View style={{flex:1}}><Txt variant="label">My CV</Txt><Txt variant="small" numberOfLines={1}>{n?`${n} CV${n===1?'':'s'}${info?.title?' · '+info.title:''}`:'Build a CV in minutes, then attach it to applications'}</Txt></View>
  <Txt variant="small" style={{color:colors.accent}}>{n?'Open':'Create'}</Txt><Icon name="chevron" size={18}/></View></Touch></Card>;}
function ApplicationRow({item}:{item:CareerApplication}){const {colors}=useStudyTheme();return <Card><Touch label={`Open ${item.title} at ${item.company}`} onPress={()=>router.push({pathname:'/career/[id]' as never,params:{id:item.id}})} style={{padding:14}}><View style={{flexDirection:'row',alignItems:'center',gap:12}}><View style={{width:42,height:42,borderRadius:10,backgroundColor:colors.mint,alignItems:'center',justifyContent:'center'}}><Txt variant="label">{item.company.slice(0,1).toUpperCase()}</Txt></View><View style={{flex:1}}><Txt variant="label">{item.title}</Txt><Txt variant="small">{item.company}{item.location?' · '+item.location:''}</Txt><Txt variant="small">{item.draft?'Draft':item.status}{item.nextStep?.at?` · ${item.nextStep.title} ${new Date(item.nextStep.at).toLocaleDateString()}`:''}</Txt></View><Icon name="chevron" size={18}/></View></Touch></Card>}
