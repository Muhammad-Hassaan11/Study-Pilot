import { Platform, View } from 'react-native';
import { router } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { Button, Card, LoadError, Notice, Touch, Txt } from '@/components/ui';
import { NOT_LOADED } from '@/lib/network-error';
import { useStudyTheme } from '@/theme/provider';
import { useStudy } from './provider';

export function StudyNotice(){const study=useStudy();return <>{!study.historyReady&&!study.error&&<Txt variant="muted">Loading study history…</Txt>}{study.error===NOT_LOADED?<LoadError error={study.error} loaded={study.historyReady}/>:!!study.error&&<View style={{gap:8}}><Notice error>{study.error}</Notice><Button title="Try again" secondary onPress={()=>void study.refresh()}/></View>}</>;}
export function StreakCard({compact=false}:{compact?:boolean}) {
  const study=useStudy(),{colors}=useStudyTheme(),s=study.summary;
  return <Card style={{backgroundColor:colors.mint,padding:compact?18:16,gap:compact?14:10}}>
    <View style={{flexDirection:'row',gap:compact?12:8,alignItems:'center'}}><Svg width={compact?38:20} height={compact?46:24} viewBox="0 0 38 46" {...(Platform.OS==='web'?{'aria-hidden':true as const}:{accessible:false})}><Path d="M21 2C25 15 34 18 34 29C34 39 27 44 19 44C9 44 4 37 4 29C4 21 10 17 12 10C14 18 17 19 18 23C24 18 22 10 21 2Z" fill={colors.accent}/><Path d="M20 24C25 29 26 31 25 35C23 41 13 40 13 34C13 30 17 29 20 24Z" fill={colors.mintStrong}/></Svg><View style={{flex:1,gap:3}}>{compact?<><Txt variant={compact?'section':'title'} style={{fontSize:compact?25:29}}>{!study.historyReady?(study.error?'Study history unavailable':'Loading study streak?'):study.error&&!study.data.credits.length?'Study history unavailable':s.streak?`${s.streak} day${s.streak===1?'':'s'} streak`:'Start your study streak.'}</Txt><Txt variant="small">Daily study streak</Txt></>:<Txt variant="label">Daily study streak</Txt>}</View></View>
    {!compact&&study.historyReady&&!study.error&&s.streak===0&&<Txt variant="small">Start your study streak.</Txt>}
    {study.historyReady&&<View style={{flexDirection:'row',justifyContent:'space-between',flexWrap:'wrap',gap:5}}>{s.days.map(day=><View key={day.date} accessible accessibilityLabel={`${day.date}${day.today?', today':''}, ${day.qualified?'study completed':'not qualified'}`} style={{alignItems:'center',gap:5}}><View style={{width:30,height:30,borderRadius:15,borderWidth:day.today?2:1,borderColor:colors.accent,backgroundColor:day.qualified?colors.accent:'transparent',alignItems:'center',justifyContent:'center'}}><Txt style={{color:day.qualified?colors.onAccent:colors.ink}}>{day.qualified?'✓':day.today?'·':''}</Txt></View><Txt variant="small">{new Date(day.date+'T12:00:00Z').toLocaleDateString(undefined,{weekday:'narrow',timeZone:'UTC'})}</Txt></View>)}</View>}
    {!compact&&<Touch label={study.session?'Resume focus':'Start focus'} onPress={()=>router.push('/focus')} style={{minHeight:48}}><Txt variant="label">{study.session?'Resume focus':'Start focus'} ↗</Txt></Touch>}
  </Card>;
}
