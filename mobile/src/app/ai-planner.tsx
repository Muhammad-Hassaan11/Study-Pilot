import { AIUnavailable } from '@/features/ai/unavailable';
import { isOnline, useOffline } from '@/lib/network';
import { UNREACHABLE } from '@/lib/network-error';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Keyboard, KeyboardAvoidingView, ScrollView, Switch, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { randomUUID } from 'expo-crypto';
import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import * as Speech from 'expo-speech';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BottomTabs, Button, Card, Dialog, Notice, Touch, Txt } from '@/components/ui';
import { Icon, type IconName } from '@/components/icon';
import { useFoundation } from '@/features/foundation/provider';
import { useCourses } from '@/features/courses/provider';
import { usePlanner } from '@/features/planner/provider';
import { useNotifications } from '@/features/rooms/notifications';
import { AIServiceUnavailable, aiCapabilities, aiRequest, aiState, mediaBytes, type Conversation, type Message, type Turn } from '@/features/ai/client';
import { subscribeSpokenReplies, writeSpokenReplies } from '@/features/ai/spoken';
import { cleanupAudio, discardRecording, playbackFile, recordingBase64 } from '@/features/ai/audio-files';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';

const categories:{name:string;icon:IconName;prompt:string}[]=[
 {name:'Classes',icon:'book',prompt:'Add Physics every Monday from 10 to 11 AM in room 204, starting next week.'},
 {name:'Tasks',icon:'check',prompt:'Add a task to revise chapter 3 tomorrow.'},
 {name:'Exams',icon:'cap',prompt:'Add an exam for '},
 {name:'Reminders',icon:'bell',prompt:'Remind me tomorrow at 7 PM to revise chapter 3.'},
];
export default function AIPlanner(){const {account}=useFoundation();return <Chat key={account?.id??'none'} owner={account?.id??''}/>;}
function Chat({owner}:{owner:string}){
 const {colors}=useStudyTheme(),insets=useSafeAreaInsets(),courses=useCourses(),planner=usePlanner(),notifications=useNotifications();
 const [conversation,setConversation]=useState<Conversation>({revision:0,messages:[],pending:null}),[draft,setDraft]=useState(''),[stage,setStage]=useState(''),[error,setError]=useState(''),[ready,setReady]=useState(false);
 const [caps,setCaps]=useState({enabled:false,voice:false,writes:false}),[keyboard,setKeyboard]=useState(false),[category,setCategory]=useState(''),[spoken,setSpoken]=useState(false),[clear,setClear]=useState(false),[micDisclosure,setMicDisclosure]=useState(false),[capped,setCapped]=useState(false),[slow,setSlow]=useState(false);
 const [pending,setPending]=useState<Turn|null>(null),[playing,setPlaying]=useState(''),[voicePending,setVoicePending]=useState('');
 const alive=useRef(true),busy=useRef(false),scroll=useRef<ScrollView>(null),nearBottom=useRef(true),[newReply,setNewReply]=useState(false);
 const playback=useRef<{dispose:()=>void}|null>(null),recording=useRef(false),recordUri=useRef(''),revision=useRef(0),spokenRef=useRef(false);
 const recorder=useAudioRecorder(RecordingPresets.HIGH_QUALITY),recorderState=useAudioRecorderState(recorder,200),player=useAudioPlayer(null),playerState=useAudioPlayerStatus(player);
 const offline=useOffline();
 const [serviceFailed,setServiceFailed]=useState(false),[checking,setChecking]=useState(false);
 const retrying=useRef(false);
 const unavailable=offline||serviceFailed||(ready&&!caps.enabled);
 const base='studypilot.ai.'+owner;
 useEffect(()=>subscribeSpokenReplies((who,value)=>{if(who!==owner)return;setSpoken(value);spokenRef.current=value;}),[owner]);
 const stopAudio=useCallback(()=>{player.pause();void Speech.stop();setPlaying('');},[player]);
 const reload=useCallback(async()=>{const c=await aiState<Conversation>('read');if(alive.current){revision.current=c.revision;setConversation(c);}return c;},[]);
 useEffect(()=>{
  alive.current=true;cleanupAudio();
  void AsyncStorage.getItem(base+'.audioTemp').then(uri=>{if(uri)discardRecording(uri);return AsyncStorage.removeItem(base+'.audioTemp');}).catch(()=>{});
  // Restore local recovery data even when the service cannot be reached.
  void AsyncStorage.multiGet([base+'.draft',base+'.pending',base+'.spoken',base+'.voicePending']).then(stored=>{
   if(!alive.current)return;setVoicePending(stored[3][1]??'');setDraft(stored[0][1]??'');if(stored[1][1])setPending(JSON.parse(stored[1][1]));setSpoken(stored[2][1]==='true');spokenRef.current=stored[2][1]==='true';setReady(true);
  }).catch(()=>{if(alive.current)setError('Your saved draft could not be loaded. Reopen AI to try again.');});
  void Promise.all([reload(),aiCapabilities<typeof caps>()]).then(([,cap])=>{if(alive.current){setCaps(cap);setServiceFailed(false);}}).catch(()=>{if(alive.current)setServiceFailed(true);});
  const show=Keyboard.addListener('keyboardDidShow',()=>setKeyboard(true)),hide=Keyboard.addListener('keyboardDidHide',()=>setKeyboard(false));
  return()=>{alive.current=false;show.remove();hide.remove();playback.current?.dispose();};
 },[base,reload]);
 useEffect(()=>{if(ready)void AsyncStorage.setItem(base+'.draft',draft).catch(()=>{if(alive.current)setError('Your draft could not be saved on this device.');});},[base,draft,ready]);
 useEffect(()=>{const timer=setTimeout(()=>setSlow(Boolean(stage)),stage?20000:0);return()=>clearTimeout(timer);},[stage]);
 const interrupt=useCallback(()=>{stopAudio();if(recording.current){recording.current=false;void recorder.stop().then(()=>{if(recorder.uri)discardRecording(recorder.uri);}).catch(()=>{});setCapped(false);setError('Recording interrupted. Please record again or type your instruction.');}},[recorder,stopAudio]);
 useFocusEffect(useCallback(()=>{const sub=AppState.addEventListener('change',state=>{if(state!=='active')interrupt();});return()=>{sub.remove();interrupt();};},[interrupt]));
 useEffect(()=>{if(recorderState.isRecording&&recorderState.durationMillis>=60000){recording.current=false;void recorder.stop().then(()=>{recordUri.current=recorder.uri??'';setCapped(true);});}},[recorder,recorderState.durationMillis,recorderState.isRecording]);
 useEffect(()=>{
  if(!pending||unavailable)return;let active=true;
  const timer=setInterval(()=>{if(busy.current)return;void aiState<{status:string;result:Message|null}>('status',{id:pending.id}).then(async status=>{
   if(!active||!alive.current)return;
   if(status.result){await AsyncStorage.removeItem(base+'.pending');setPending(null);setDraft('');await reload();await Promise.all([courses.refresh(),planner.refresh()]);}
   else if(status.status==='expired'||status.status==='cancelled'){await AsyncStorage.removeItem(base+'.pending');setPending(null);await reload();setError('This request expired without a save. Send your instruction again.');}
  }).catch(()=>{});},5000);return()=>{active=false;clearInterval(timer);};
 },[pending,base,reload,courses,planner,unavailable]);
 async function retryService(){
  if(retrying.current)return;retrying.current=true;setChecking(true);
  try{if(!(await isOnline()))throw new Error(UNREACHABLE);const [,cap]=await Promise.all([reload(),aiCapabilities<typeof caps>()]);if(alive.current){setCaps(cap);setServiceFailed(false);setError('');}}
  catch{if(alive.current)setServiceFailed(true);}finally{retrying.current=false;if(alive.current)setChecking(false);}
 }
 // Back online: a first load that failed for lack of a connection is tried again by itself.
 const retryLatest=useRef(retryService);
 useEffect(()=>{retryLatest.current=retryService;});
 useEffect(()=>{if(!offline&&serviceFailed)void retryLatest.current();
  // Only a change of connection starts this, not every failure.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[offline]);
 async function refreshRecords(){await Promise.all([courses.refresh(),planner.refresh()]);}
 async function complete(result:Message){
  await AsyncStorage.removeItem(base+'.pending');if(!alive.current)return;setPending(null);setDraft('');await reload();await refreshRecords();
  if(spokenRef.current&&result.text&&AppState.currentState==='active')Speech.speak(result.text,{language:'en'});
 }
 async function checkStatus(){
  if(!pending||busy.current)return;busy.current=true;setStage('Checking save status');setError('');
  try{const status=await aiState<{status:string;result:Message|null}>('status',{id:pending.id});if(status.result)await complete(status.result);else if(status.status==='missing')await sendTurn(pending,true);else if(status.status==='expired'||status.status==='cancelled'){await AsyncStorage.removeItem(base+'.pending');setPending(null);await reload();setError('The request expired without a save. Send your instruction again.');}else setError('Your request is still processing. Check its status again shortly.');}
  catch(e){if(alive.current)setError((e as Error).message);}finally{busy.current=false;if(alive.current)setStage('');}
 }
 async function sendTurn(turn:Turn,resume=false){
  if(busy.current&&!resume)return;if(unavailable){setError('Needs internet. Your text is kept.');return;}
  busy.current=true;setStage('Interpreting');setError('');
  try{
   await AsyncStorage.setItem(base+'.pending',JSON.stringify(turn));setPending(turn);
   const result=await aiRequest<Message&{status?:string;result?:Message}>({action:'turn',...turn});
   if(!alive.current)return;if(result.status&&!result.result){await reload();setError('This instruction is processing. Check its save status.');return;}await complete(result.result??result);
  }catch(e){if(alive.current){setError((e as Error).message);if(e instanceof AIServiceUnavailable)setServiceFailed(true);}}finally{busy.current=false;if(alive.current)setStage('');}
 }
 async function startRecording(){
  if(unavailable)return;
  if(draft.trim()){setError('Send or clear your typed draft before recording.');return;}if(busy.current||pending||voicePending)return;
  try{stopAudio();const permission=await AudioModule.requestRecordingPermissionsAsync();if(!permission.granted)throw new Error('Microphone permission is needed. You can still type, or enable access in device settings.');await setAudioModeAsync({allowsRecording:true,playsInSilentMode:true,shouldPlayInBackground:false});await recorder.prepareToRecordAsync();if(recorder.uri)await AsyncStorage.setItem(base+'.audioTemp',recorder.uri);recording.current=true;recorder.record();setError('');setCapped(false);}
  catch(e){setError((e as Error).message);}
 }
 async function microphone(){if(await AsyncStorage.getItem(base+'.mic-disclosed')!=='true'){setMicDisclosure(true);return;}await startRecording();}
 async function stopRecording(send:boolean){
  if(busy.current)return;busy.current=true;setStage(send?'Transcribing':'');recording.current=false;
  try{
   if(recorder.isRecording)await recorder.stop();const uri=recorder.uri??recordUri.current;if(!uri)throw new Error('No recording was captured.');
   if(!send){discardRecording(uri);await AsyncStorage.removeItem(base+'.audioTemp');setCapped(false);return;}
   const id=randomUUID();await AsyncStorage.setItem(base+'.voicePending',id);setVoicePending(id);const base64=await recordingBase64(uri);discardRecording(uri);await AsyncStorage.removeItem(base+'.audioTemp');setCapped(false);
   const result=await aiRequest<{id:string;text:string;duration:number}>({action:'transcribe',id,base64});
   if(!alive.current)return;
   await AsyncStorage.removeItem(base+'.voicePending');setVoicePending('');
   await sendTurn({id,text:result.text,source:'voice',mediaId:result.id,revision:revision.current,selectedPeriod:courses.selectedPeriod},true);
  }catch(e){if(alive.current){setError((e as Error).message);if(e instanceof AIServiceUnavailable)setServiceFailed(true);}}finally{busy.current=false;if(alive.current)setStage('');}
 }
 async function recoverVoice(){
  if(!voicePending||busy.current)return;busy.current=true;setStage('Checking transcript');setError('');
  try{const result=await aiRequest<{status:string;id:string;text:string}>({action:'transcription-status',id:voicePending});if(!alive.current)return;
   if(result.status==='ready'){await AsyncStorage.removeItem(base+'.voicePending');setVoicePending('');await sendTurn({id:result.id,text:result.text,source:'voice',mediaId:result.id,revision:revision.current,selectedPeriod:courses.selectedPeriod},true);}
   else if(result.status==='expired'){await AsyncStorage.removeItem(base+'.voicePending');setVoicePending('');setError('The recording could not be transcribed. Record again or type your instruction.');}
   else setError('Your recording is still processing. Check its transcript again shortly.');
  }catch(e){if(alive.current){setError((e as Error).message);if(e instanceof AIServiceUnavailable)setServiceFailed(true);}}finally{busy.current=false;if(alive.current)setStage('');}
 }
 async function play(id:string){try{if(playing===id&&playerState.playing){player.pause();return;}stopAudio();playback.current?.dispose();const data=await mediaBytes(id),file=await playbackFile(data.bytes,data.type);if(!alive.current){file.dispose();return;}playback.current=file;await setAudioModeAsync({allowsRecording:false,playsInSilentMode:true,shouldPlayInBackground:false});player.replace(file.uri);player.play();setPlaying(id);}catch(e){setError((e as Error).message);}}
 async function undo(id:string){if(busy.current)return;busy.current=true;setStage('Undoing');try{await aiState('undo',{id});await reload();await refreshRecords();}catch(e){setError((e as Error).message);}finally{busy.current=false;setStage('');}}
 const back=()=>router.canGoBack()?router.back():router.replace('/overview');
 return <View style={{flex:1,backgroundColor:colors.background,paddingTop:insets.top}}><View style={{flex:1,width:'100%',maxWidth:540,alignSelf:'center'}}>
  <View style={{paddingHorizontal:16,paddingTop:12,paddingBottom:10,flexDirection:'row',alignItems:'center',gap:8}}><Touch label="Back" onPress={back}><Icon name="back"/></Touch><View style={{flex:1}}><Txt variant="label" accessibilityRole="header" style={{fontFamily:fonts.bold,fontSize:22}}>Kaivo AI</Txt><Txt style={{fontSize:13,color:colors.success}}>Your study assistant</Txt></View><Touch label="Clear conversation" onPress={()=>setClear(true)} disabled={unavailable||!!stage}><Icon name="more"/></Touch></View>
  <KeyboardAvoidingView style={{flex:1}} behavior="padding">
   <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingHorizontal:18,paddingBottom:20,gap:14}} onScroll={e=>{const {layoutMeasurement,contentOffset,contentSize}=e.nativeEvent;nearBottom.current=contentOffset.y+layoutMeasurement.height>=contentSize.height-80;}} scrollEventThrottle={100} onContentSizeChange={()=>{if(unavailable)scroll.current?.scrollTo({y:0,animated:false});else if(nearBottom.current)scroll.current?.scrollToEnd({animated:false});else setNewReply(true);}}>
    {!unavailable&&<Txt variant="label" style={{fontSize:14}}>Tell me what to plan.</Txt>}
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{categories.map(c=><Touch key={c.name} label={c.name} selected={category===c.name} disabled={unavailable} onPress={()=>{setCategory(c.name);if(!draft.trim())setDraft(c.prompt);}} style={{flexDirection:'row',alignItems:'center',gap:5,backgroundColor:unavailable||category===c.name?colors.mint:colors.surface,borderColor:colors.border,borderWidth:1,paddingHorizontal:8,borderRadius:24}}><Icon name={c.icon} size={16}/><Txt style={{fontSize:12}}>{c.name}</Txt></Touch>)}</View>
    {offline?<Txt variant="muted">Connect to the internet to use Kaivo AI.</Txt>:unavailable?<AIUnavailable busy={checking} retry={()=>void retryService()} timetable={()=>router.push('/timetable')}/>:<>
    {!conversation.messages.length&&<Card style={{padding:18,gap:12}}><Txt variant="section">Make a little plan.</Txt><Txt variant="muted">Add classes, tasks, exams and reminders in your own words. Clear instructions save automatically.</Txt><Txt variant="small">Your instructions and relevant planning details are sent to our AI service. Voice recordings are kept privately with this conversation for up to 30 days. Clear the conversation to remove them.</Txt></Card>}
    {!caps.enabled&&ready&&<Notice>AI planner is not available yet. You can use your timetable and deadlines while the service is configured.</Notice>}
    {!ready&&<ActivityIndicator color={colors.accent}/>}
    {conversation.messages.map((m,i)=>m.role==='user'?<View key={'user-'+(m.id??i)} style={{alignSelf:'flex-end',maxWidth:'94%',backgroundColor:m.source==='voice'?colors.mint:colors.accent,borderRadius:17,padding:14,gap:8}}>
     {m.source==='voice'&&<><View style={{flexDirection:'row',alignItems:'center',gap:10}}><Touch label={playing===m.mediaId&&playerState.playing?'Pause voice message':'Play voice message'} onPress={()=>void play(m.mediaId!)} disabled={!m.mediaId||!!stage||recorderState.isRecording}><Icon name={playing===m.mediaId&&playerState.playing?'pause':'play'} color={colors.ink}/></Touch><View style={{flex:1,gap:3}}><Txt variant="small">Voice message</Txt><View style={{height:4,backgroundColor:colors.border,borderRadius:4}}><View style={{height:4,width:playing===m.mediaId&&playerState.duration?`${Math.min(100,100*playerState.currentTime/playerState.duration)}%`:'0%',backgroundColor:colors.success}}/></View></View><Txt variant="small">{playing===m.mediaId?`${Math.floor(playerState.currentTime)} / `:''}{Math.ceil(m.duration??playerState.duration??0)}s</Txt></View></>}
     <Txt style={{color:m.source==='voice'?colors.ink:colors.onAccent,fontSize:15}}>{m.text}</Txt><Txt style={{color:m.source==='voice'?colors.secondary:colors.onAccent,fontSize:10,textAlign:'right'}}>{new Date(m.createdAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})} · Received</Txt>
    </View>:<Card key={'assistant-'+(m.operation??'message')+'-'+i} style={{padding:15,gap:12,alignSelf:'flex-start',width:'100%'}}><View style={{flexDirection:'row',gap:9,alignItems:'center'}}><Icon name={m.kind==='saved'?'check':'sparkle'} color={colors.success} size={21}/><Txt variant="label" accessibilityLiveRegion="polite" style={{flex:1}}>{m.text}</Txt></View>
     {m.items?.map(item=><View key={item.kind+item.id} style={{gap:3}}><Txt style={{fontSize:14}}>{item.title}</Txt><Txt variant="small">{item.detail}</Txt></View>)}
     {m.kind==='saved'&&<><View style={{flexDirection:'row',gap:8}}><View style={{flex:1}}><Button title={m.items?.some(it=>it.kind==='class')?'View timetable':'View items'} onPress={()=>{const item=m.items?.find(it=>it.kind==='class');if(item)router.push({pathname:'/timetable',params:{date:item.date}});else router.push({pathname:'/ai-items',params:{operation:m.operation}});}}/></View><Button title="Undo" secondary disabled={!!stage||!m.undoUntil||Date.parse(m.undoUntil)<Date.now()||m.undone} onPress={()=>void undo(m.operation!)}/></View>{(m.items?.filter(it=>it.kind==='item').length??0)>0&&m.items?.some(it=>it.kind==='class')&&<Button title="View all saved items" secondary onPress={()=>router.push({pathname:'/ai-items',params:{operation:m.operation}})}/>}</>}
    </Card>)}
    {!!stage&&<View style={{flexDirection:'row',gap:10}}><ActivityIndicator color={colors.accent}/><Txt accessibilityLiveRegion="polite">{stage}…</Txt></View>}
    {slow&&<Txt variant="small">This is taking longer than usual. Your request can be recovered by checking its save status.</Txt>}
    {!!error&&<Notice error>{error}</Notice>}
    {!!voicePending&&!stage&&<Button title="Check transcript" secondary onPress={()=>void recoverVoice()}/>}
    {pending&&!stage&&<Button title="Check save status" secondary onPress={()=>void checkStatus()}/>}
    <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Txt variant="small">Spoken replies</Txt><Switch accessibilityLabel="Spoken replies" value={spoken} onValueChange={value=>{setSpoken(value);spokenRef.current=value;void writeSpokenReplies(owner,value);if(!value)void Speech.stop();}}/></View>
    <Touch label="Notification settings" onPress={()=>router.push('/notification-settings')}><Txt variant="small">Reminders: {notifications.preferences.device&&notifications.permission==='granted'?'device alerts enabled':'enable alerts in notification settings'} ↗</Txt></Touch>
    </>}
   </ScrollView>
   {newReply&&<Button title="New reply" secondary onPress={()=>{scroll.current?.scrollToEnd({animated:false});nearBottom.current=true;setNewReply(false);}}/>}
   <View style={{paddingHorizontal:16,paddingTop:10,paddingBottom:keyboard?10:12,borderTopWidth:1,borderColor:colors.border,gap:6}}>
    {recorderState.isRecording||capped?<><Txt accessibilityLiveRegion="polite">{capped?'Recording limit reached. Send the captured instruction or discard it.':`Recording · ${Math.floor(recorderState.durationMillis/1000)}s`}</Txt><View style={{flexDirection:'row',gap:8}}><Button needsInternet title="Stop and send" disabled={unavailable||!!stage} onPress={()=>void stopRecording(true)}/><Button title="Discard" secondary disabled={!!stage} onPress={()=>void stopRecording(false)}/></View></>:<View style={{flexDirection:'row',alignItems:'center',gap:7}}>
     <TextInput accessibilityLabel="Your instruction" placeholder={unavailable&&!offline?"AI will be back shortly":"Tell me what to plan..."} placeholderTextColor={colors.secondary} multiline maxLength={4000} value={draft} editable={!unavailable&&ready&&!stage&&!pending&&!voicePending} onChangeText={setDraft} style={{flex:1,minHeight:48,maxHeight:130,borderRadius:24,borderWidth:1,borderColor:colors.border,paddingHorizontal:14,paddingVertical:12,color:colors.ink,fontFamily:fonts.regular,backgroundColor:colors.surface}}/>
     <Touch label="Record instruction" disabled={unavailable||!ready||!caps.voice||!!stage||!!pending||!!voicePending} onPress={()=>void microphone()} style={{height:48,width:48,borderRadius:24,alignItems:'center',backgroundColor:'#FFC35C',opacity:!unavailable&&caps.voice?1:0.35}}><Icon name="mic" color="#103747"/></Touch>
     <Touch label="Send instruction" disabled={unavailable||!draft.trim()||!!stage||!!pending||!!voicePending||!caps.enabled||!ready} onPress={()=>void sendTurn({id:randomUUID(),text:draft.trim(),revision:revision.current,source:'typed',selectedPeriod:courses.selectedPeriod})} style={{height:48,width:48,borderRadius:24,alignItems:'center',backgroundColor:colors.accent,opacity:!unavailable&&draft.trim()&&caps.enabled?1:0.35}}><Icon name="send" color={colors.onAccent}/></Touch>
    </View>}
    <Txt variant="small" style={{fontSize:10}}>{offline?'Needs internet. Your text is kept.':unavailable?'Voice and chat will return together.':'Type or speak naturally'}{!unavailable&&draft.length?` · ${draft.length}/4,000`:''}</Txt>
   </View>
  </KeyboardAvoidingView>
  {!keyboard&&<BottomTabs active="AI"/>}
 </View><Dialog visible={clear} title="Clear this conversation?" onClose={()=>setClear(false)} actions={<><Button needsInternet title="Clear conversation" danger onPress={()=>{setClear(false);stopAudio();void aiState<Conversation>('clear').then(c=>{revision.current=c.revision;setConversation(c);setDraft('');setPending(null);setVoicePending('');return AsyncStorage.multiRemove([base+'.draft',base+'.pending',base+'.voicePending']);}).catch(e=>setError(e.message));}}/><Button title="Keep conversation" secondary onPress={()=>setClear(false)}/></>}>Messages and voice recordings will be removed. Saved classes, tasks, exams and reminders stay in your planner.</Dialog>
 <Dialog visible={micDisclosure} title="Speak your instruction" onClose={()=>setMicDisclosure(false)} actions={<><Button title="Continue to microphone" onPress={()=>{setMicDisclosure(false);void AsyncStorage.setItem(base+'.mic-disclosed','true').then(startRecording);}}/><Button title="Use text instead" secondary onPress={()=>setMicDisclosure(false)}/></>}>Stop and send sends your recording for transcription, then saves clear instructions automatically. You can discard before sending. Recordings remain private with this conversation for up to 30 days.</Dialog></View>;
}
