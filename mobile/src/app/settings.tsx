import { useGrading } from '@/features/grading/provider';
import { useNotifications } from '@/features/rooms/notifications';
import { useCourses } from '@/features/courses/provider';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { router } from 'expo-router';
import { Avatar, Brand, Card, Notice, Row, Screen, Touch, Txt, styles } from '@/components/ui';
import { Icon, type IconName } from '@/components/icon';
import { useFoundation } from '@/features/foundation/provider';
import { useStudyTheme } from '@/theme/provider';
import { type Appearance } from '@/features/foundation/model';
const themes:{value:Appearance;label:string;icon:IconName}[]=[{value:'light',label:'Light',icon:'sun'},{value:'dark',label:'Dark',icon:'moon'},{value:'system',label:'System',icon:'monitor'}];
export default function Settings(){
  const notifications=useNotifications();
  const {profile,account,setAppearance,visit}=useFoundation();const {colors}=useStudyTheme();
  const {data: academic, ready: coursesReady, selectedPeriod}=useCourses();const grading=useGrading();const rule=grading.data.rules.find(r=>r.id===grading.data.defaultRule);
  const [error,setError]=useState('');const [saving,setSaving]=useState(false);
  useEffect(()=>visit('settings'),[visit]);
  async function theme(value:Appearance){setError('');setSaving(true);try{await setAppearance(value);}catch(e){setError(e instanceof Error?e.message:'Appearance could not be saved.');}finally{setSaving(false);}}
  return <Screen tab="More"><Brand/><Txt variant="title" accessibilityRole="header" style={{marginBottom:16}}>Settings</Txt>
    <Card><Touch label="Edit profile" onPress={()=>router.push('/profile')}><View style={{flexDirection:'row',gap:15,alignItems:'center',padding:14}}><Avatar name={profile?.name??''} size={50}/><View style={{flex:1,gap:2}}><Txt variant="label">{profile?.name||'Add your name'}</Txt><Txt variant="muted">{profile?.university||'University not added'}</Txt></View><Icon name="chevron" size={18}/></View></Touch></Card>
    <View style={styles.section}><Txt variant="section">Study preferences</Txt><Card>
      <Row icon="globe" title="Study timezone" detail={profile?.timezone.replaceAll('_',' ')} onPress={()=>router.push('/profile')}/>
      <Row icon="cap" title="University grading system" detail={rule ? rule.name + ' - Version ' + rule.version : 'Not configured'} onPress={()=>router.push('/grading-rules')}/>
      <Row icon="chart" title="Target semester GPA" detail={grading.data.goals[selectedPeriod]?.value || 'Not set'} onPress={()=>router.push({pathname:'/semester-goal',params:{period:selectedPeriod}})}/>
      <Row icon="calendar" title="Default attendance" detail="Applies only to newly created courses" trailing={<Txt variant="small">{coursesReady ? academic.defaultAttendance ? academic.defaultAttendance + '%' : 'Not set' : 'Loading...'}</Txt>} onPress={()=>router.push('/attendance-requirement')} last/>
    </Card></View>
    <View style={styles.section}><Txt variant="section">Reminders</Txt><Card>
      <Row icon="bell" title="In-app reminders" detail={notifications.preferences.inApp?'On':'Off'} onPress={()=>router.push('/notification-settings')}/>
      <Row icon="monitor" title={Platform.OS==='web'?'Browser notifications':'Device notifications'} detail={`${notifications.permission} · ${notifications.preferences.device&&notifications.permission==='granted'?'Foreground only':'Not enabled'}`} onPress={()=>router.push('/notification-settings')}/>
      <Row icon="clock" title="Reminder timing" detail="Defaults for new deadlines" onPress={()=>router.push('/notification-settings')} last/>
    </Card></View>
    <View style={styles.section}><Txt variant="section">Appearance</Txt><Card style={{padding:4}}><View style={{flexDirection:'row',flexWrap:'wrap',gap:2}}>{themes.map(item=><Touch key={item.value} label={item.label+' appearance'} selected={profile?.appearance===item.value} disabled={saving} onPress={()=>void theme(item.value)} style={{flex:1,minWidth:82,paddingVertical:9,paddingHorizontal:5,backgroundColor:profile?.appearance===item.value?colors.mint:'transparent'}}><View style={{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,flexWrap:'wrap'}}><Icon name={item.icon} size={21}/><Txt style={{fontSize:14}}>{item.label}</Txt></View></Touch>)}</View></Card>{saving&&<Txt variant="small" accessibilityLiveRegion="polite">Saving…</Txt>}</View>
    {!!error&&<View style={{marginTop:14}}><Notice error>{error}</Notice></View>}
    <Card style={{marginTop:17,padding:13,gap:12}}><Txt variant="label">Google account</Txt><Txt variant="muted">{account?.email}</Txt>
      <Touch label="Account and data" onPress={()=>router.push('/account')}><Txt style={{textAlign:'center',fontSize:14,color:colors.success}}>Account and data</Txt></Touch>
    </Card>
    <Touch label="Delete account and personal data" onPress={()=>router.push('/account')} style={{marginTop:5}}><View style={{flexDirection:'row',gap:10,alignItems:'center'}}><Icon name="trash" size={18} color={colors.danger}/><Txt style={{fontSize:13,color:colors.danger}}>Delete account and personal data</Txt></View></Touch>
  </Screen>;
}