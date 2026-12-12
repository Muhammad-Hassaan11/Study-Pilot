import { useNotifications } from '@/features/rooms/notifications';
import type { FeatureKey } from '@/features/rooms/notification-model';
import { useEffect, useState, type ReactNode } from 'react';
import { PermissionsAndroid, Platform, Switch, View } from 'react-native';
import { isAvailable as activityAvailable } from '../../modules/activity-recognition';
import { clearAutoDetect } from '@/features/activities/use-auto-detect';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import { Avatar, Card, Notice, PageHeader, Row, Screen, Touch, Txt, styles } from '@/components/ui';
import { Icon, type IconName } from '@/components/icon';
import { useFoundation } from '@/features/foundation/provider';
import { SignOutButton } from '@/features/foundation/sign-out';
import { useSpokenReplies } from '@/features/ai/spoken';
import { useSmartSettings } from '@/features/smart/use-smart-settings';
import { clearMood } from '@/features/insights/use-mood';
import type { SmartKey } from '@/features/smart/preferences';
import { shortcuts, useNavigationPreferences } from '@/features/navigation/preferences';
import { usePlannerClock } from '@/features/planner/clock';
import { getSyncState, lastUploadedAt, subscribeSync } from '@/lib/offline/sync-runtime';
import { useStudyTheme, type TextSize } from '@/theme/provider';
import { accents } from '@/theme/tokens';
import { offsetLabel } from '@/features/rooms/reminder-offset';
import { type Appearance } from '@/features/foundation/model';

const textSizes:{value:TextSize;label:string}[]=[{value:'default',label:'Default'},{value:'large',label:'Large'}];
const themes:{value:Appearance;label:string}[]=[{value:'system',label:'System'},{value:'light',label:'Light'},{value:'dark',label:'Dark'}];
const featureRows:{key:FeatureKey;label:string;icon:IconName}[]=[
 {key:'classes',label:'Classes',icon:'cap'},{key:'deadlines',label:'Deadlines & exams',icon:'calendar'},{key:'hisaabEvening',label:'Hisaab evening report',icon:'chart'},
 {key:'workout',label:'Workout reminder',icon:'target'},{key:'clubs',label:'Clubs & rooms',icon:'people'},
];

const smartRows:{key:SmartKey;label:string;icon:IconName;androidOnly?:boolean}[]=[
 {key:'hisaab',label:'Hisaab category suggestions',icon:'chart'},{key:'effort',label:'Deadline estimates',icon:'calendar'},{key:'reminderTime',label:'Reminder time tips',icon:'clock'},
 {key:'mood',label:'Mood insights',icon:'sparkle'},{key:'photoScan',label:'Offline photo scan',icon:'document'},{key:'activity',label:'Activity auto-detect',icon:'target',androidOnly:true},
];

function Section({title,children}:{title:string;children:ReactNode}){
 return <View style={styles.section}><Txt variant="section" accessibilityRole="header">{title}</Txt><Card>{children}</Card></View>;
}
function Segmented<T extends string>({items,value,onChange,label,disabled}:{items:{value:T;label:string}[];value:T|undefined;onChange:(v:T)=>void;label:string;disabled?:boolean}){
 const {colors}=useStudyTheme();
 return <View style={{flexDirection:'row',flexWrap:'wrap',gap:2,backgroundColor:colors.background,borderRadius:12,padding:2}}>{items.map(item=>
  <Touch key={item.value} label={`${item.label} ${label}`} selected={value===item.value} disabled={disabled} onPress={()=>onChange(item.value)} style={{flexGrow:1,paddingHorizontal:12,backgroundColor:value===item.value?colors.mint:'transparent'}}><Txt style={{fontSize:14,textAlign:'center'}}>{item.label}</Txt></Touch>)}</View>;
}
function Block({icon,title,children,last=false}:{icon:IconName;title:string;children:ReactNode;last?:boolean}){
 const {colors}=useStudyTheme();
 return <View style={{paddingVertical:10,paddingHorizontal:15,gap:10,borderBottomWidth:last?0:1,borderBottomColor:colors.border}}><View style={{flexDirection:'row',alignItems:'center',gap:16,minHeight:38}}><Icon name={icon} size={23}/><Txt style={{fontSize:15,flex:1}}>{title}</Txt></View>{children}</View>;
}

export default function Settings(){
 const {features,setFeature,preferences,permission}=useNotifications();
 const {profile,account,setAppearance,visit}=useFoundation();const {colors,textSize,setTextSize,accent,setAccent}=useStudyTheme();
 const nav=useNavigationPreferences();const now=usePlannerClock();
 const [spoken,setSpoken]=useSpokenReplies(account?.id??'');const smart=useSmartSettings();const [smartNote,setSmartNote]=useState('');
 const [error,setError]=useState('');const [saving,setSaving]=useState(false);
 const [sync,setSync]=useState(getSyncState);const [syncedAt,setSyncedAt]=useState<number|null>(null);const owner=account?.id??'';
 useEffect(()=>visit('settings'),[visit]);
 // Last-sync time comes from lastUploadedAt, the same source the Sync status screen uses.
 useEffect(()=>{let alive=true;const load=()=>{if(owner)void lastUploadedAt(owner).then(at=>{if(alive)setSyncedAt(at);}).catch(()=>{});};load();
  const off=subscribeSync(next=>{setSync(next);load();});return()=>{alive=false;off();};},[owner]);
 // REQ-ACT-002: ask for activity permission only when the student turns auto-detect on; denied → stays off.
 async function enableActivity(){setSmartNote('');let ok=false;
  if(!activityAvailable()){void smart.set('activity',false);setSmartNote('Activity auto-detect needs Google Play services, which this phone does not have.');return;}
  try{ok=Number(Platform.Version)<29||await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACTIVITY_RECOGNITION)===PermissionsAndroid.RESULTS.GRANTED;}catch{ok=false;}
  if(ok)void smart.set('activity',true);else{void smart.set('activity',false);setSmartNote('Activity auto-detect stays off because activity permission was denied.');}}
 async function theme(value:Appearance){setError('');setSaving(true);try{await setAppearance(value);}catch(e){setError(e instanceof Error?e.message:'Appearance could not be saved.');}finally{setSaving(false);}}
 async function toggle(key:FeatureKey,on:boolean){setError('');try{await setFeature(key,on);}catch(e){setError(e instanceof Error?e.message:'Reminder setting could not be saved.');}}

 // Waiting or failed changes are named only on the Sync status page (spec 030); here the line is the way to it.
 const syncLine=(()=>{
  const mins=syncedAt===null||sync.pending>0||!['idle','synced'].includes(sync.status)?null:Math.max(0,Math.floor((now-syncedAt)/60000));
  return mins===null?'':mins<1?'Synced just now':mins<60?`Synced ${mins} min ago`:mins<1440?`Synced ${Math.floor(mins/60)} h ago`:`Synced ${Math.floor(mins/1440)} d ago`;
 })();
 const device=!preferences.device?'Off':permission==='granted'?'On':'Not enabled';
 const tabNames=['Overview',shortcuts[nav.value[0]].name,'AI',shortcuts[nav.value[1]].name,'More'].join(', ');
 const version=Constants.expoConfig?.version;

 return <Screen tab="More"><PageHeader title="Settings" back={()=>router.canGoBack()?router.back():router.replace('/workspace')}/>
  <Card><View style={{flexDirection:'row',gap:14,alignItems:'center',padding:14,flexWrap:'wrap'}}>
   <Avatar name={profile?.name??''} size={64} userId={account?.id}/>
   <View style={{flex:1,minWidth:150,gap:2}}>
    <Txt variant="label">{profile?.name||'Add your name'}</Txt>
    {!!account?.email&&<Txt variant="muted" style={{fontSize:13}}>{account.email}</Txt>}
    {Platform.OS!=='web'?<Touch label={syncLine?`${syncLine}. Open sync status`:'Open sync status'} onPress={()=>router.push('/sync-status')} style={{alignSelf:'flex-start'}}><View style={{flexDirection:'row',alignItems:'center',gap:6}}><Icon name={syncLine?'check':'refresh'} size={15} color={syncLine?colors.success:colors.muted}/><Txt style={{fontSize:13}}>{syncLine||'Sync status'}</Txt></View></Touch>:null}
   </View>
   <Touch label="Edit profile" onPress={()=>router.push({pathname:'/profile',params:{edit:'1'}})} style={{paddingHorizontal:6}}><View style={{flexDirection:'row',alignItems:'center',gap:4}}><Txt style={{fontSize:14}}>Edit profile</Txt><Icon name="chevron" size={16}/></View></Touch>
  </View></Card>

  <Section title="Appearance">
   <Block icon="sun" title="Theme"><Segmented items={themes} value={profile?.appearance} label="theme" disabled={saving} onChange={v=>void theme(v)}/>{saving&&<Txt variant="small" accessibilityLiveRegion="polite">Saving…</Txt>}</Block>
   <Block icon="edit" title="Accent color"><View style={{flexDirection:'row',flexWrap:'wrap',gap:4}}>{accents.map(item=><Touch key={item.value} label={`${item.label} accent color`} selected={accent===item.value} onPress={()=>void setAccent(item.value)} style={{alignItems:'center',justifyContent:'center',borderRadius:22}}><View style={{width:34,height:34,borderRadius:17,backgroundColor:item.swatch,alignItems:'center',justifyContent:'center',borderWidth:3,borderColor:accent===item.value?colors.ink:'transparent'}}>{accent===item.value&&<Icon name="check" size={16} color="#FFFFFF"/>}</View></Touch>)}</View></Block>
   <Block icon="document" title="Text size" last><Segmented items={textSizes} value={textSize} label="text size" onChange={v=>void setTextSize(v)}/><Txt variant="small">Applies on top of the font size set on your phone.</Txt></Block>
  </Section>

  <Section title="Notifications">
   <Row icon="bell" title={Platform.OS==='web'?'Browser notifications':'Device notifications'} value={device} onPress={()=>router.push('/notification-settings')}/>
   <Row icon="clock" title="Default reminder" value={offsetLabel(preferences.offsets)} onPress={()=>router.push('/notification-settings')}/>
   <Row icon="bell" title="In-app reminders" value={preferences.inApp?'On':'Off'} onPress={()=>router.push('/notification-settings')}/>
   {featureRows.map(row=><Row key={row.key} icon={row.icon} title={row.label} trailing={<Switch accessibilityLabel={`${row.label} reminders`} value={features[row.key]} onValueChange={on=>void toggle(row.key,on)}/>}/>)}
   <View style={{paddingHorizontal:15,paddingVertical:10}}><Txt variant="small">{"Turning a switch off silences that feature's reminders, even ones you set up."}</Txt></View>
  </Section>

  <Section title="Study">
   <Row icon="globe" title="Study timezone" value={profile?.timezone.replaceAll('_',' ')} onPress={()=>router.push({pathname:'/profile',params:{edit:'1'}})}/>
   <Row icon="more" title="Bottom tabs" value={tabNames} onPress={()=>router.push('/customize-navigation' as never)}/>
   <Row icon="cap" title="University LMS" onPress={()=>router.push('/lms' as never)} last/>
  </Section>

  <Section title="Kaivo AI">
   <Row icon="mic" title="Spoken replies" trailing={<Switch accessibilityLabel="Spoken replies" value={spoken} disabled={!account} onValueChange={setSpoken}/>}/>
   <Row icon="sparkle" title="What Kaivo AI can use" onPress={()=>router.push({pathname:'/profile',params:{section:'ai'}})} last/>
  </Section>

  <Section title="Smart suggestions">
   {smartRows.filter(r=>!r.androidOnly||Platform.OS==='android').map((r,i,list)=><Row key={r.key} icon={r.icon} title={r.label} last={i===list.length-1} trailing={<Switch accessibilityLabel={r.label} value={smart.value?.[r.key]??false} disabled={!smart.ready} onValueChange={on=>{if(r.key==='activity'){setSmartNote('');if(on){void enableActivity();return;}void clearAutoDetect(owner);}void smart.set(r.key,on);if(r.key==='mood'&&!on)void clearMood(owner);}}/>}/>)}
   <View style={{paddingHorizontal:15,paddingVertical:10}}><Txt variant="small">These run on your phone only. Mood insights stay off until you turn them on, and turning them off deletes the saved weekly summary. Offline photo scan takes effect in a later update.</Txt>{!!smartNote&&<Txt variant="small" accessibilityLiveRegion="polite">{smartNote}</Txt>}</View>
  </Section>

  <Section title="Privacy & data">
   {Platform.OS!=='web'&&<Row icon="refresh" title="Sync status" value={syncLine} onPress={()=>router.push('/sync-status')}/>}
   <Row icon="shield" title="Where your data lives" value="Account and data" onPress={()=>router.push('/account')}/>
   <Touch label="Delete account and personal data. Destructive action" onPress={()=>router.push('/account')}><View style={{flexDirection:'row',alignItems:'center',gap:16,paddingVertical:13,paddingHorizontal:15,minHeight:58}}><Icon name="trash" size={23} color={colors.danger}/><Txt style={{flex:1,fontSize:15,color:colors.danger}}>Delete account and personal data</Txt><Icon name="chevron" size={18}/></View></Touch>
  </Section>

  {!!error&&<View style={{marginTop:14}}><Notice error>{error}</Notice></View>}
  <View style={{marginTop:22,gap:12}}><SignOutButton/>{!!version&&<Txt variant="small" style={{textAlign:'center'}}>Kaivo {version}</Txt>}</View>
 </Screen>;
}
