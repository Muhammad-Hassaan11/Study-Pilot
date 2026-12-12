import { AIUnavailable } from '@/features/ai/unavailable';
import { isOnline, useOffline } from '@/lib/network';
import { UNREACHABLE } from '@/lib/network-error';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, ScrollView, Switch, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { randomUUID } from 'expo-crypto';
import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import * as Speech from 'expo-speech';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AIStar, BottomTabs, Button, Card, Dialog, Notice, Touch, Txt, usePull } from '@/components/ui';
import { Icon, type IconName } from '@/components/icon';
import { MicButton, TypeSheet, Waves } from '@/features/ai/voice-ui';
import { useFoundation } from '@/features/foundation/provider';
import { useCourses } from '@/features/courses/provider';
import { usePlanner } from '@/features/planner/provider';
import { usePlannerClock } from '@/features/planner/clock';
import { useNotifications } from '@/features/rooms/notifications';
import { AIServiceUnavailable, aiCapabilities, aiRequest, aiState, mediaBytes, type Conversation, type Message, type Turn } from '@/features/ai/client';
import { subscribeSpokenReplies, writeSpokenReplies } from '@/features/ai/spoken';
import { cleanupAudio, discardRecording, playbackFile, recordingBase64 } from '@/features/ai/audio-files';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';

const recordingOptions={...RecordingPresets.HIGH_QUALITY,isMeteringEnabled:true};
const itemIcons:Record<string,IconName>={class:'calendar',item:'document'};
export default function AIPlanner(){const {account}=useFoundation();return <Chat key={account?.id??'none'} owner={account?.id??''}/>;}
function Chat({owner}:{owner:string}){
 const {profile}=useFoundation(),now=usePlannerClock(),{colors}=useStudyTheme(),insets=useSafeAreaInsets(),courses=useCourses(),planner=usePlanner(),notifications=useNotifications();
 const [conversation,setConversation]=useState<Conversation>({revision:0,messages:[],pending:null}),[draft,setDraft]=useState(''),[stage,setStage]=useState(''),[error,setError]=useState(''),[ready,setReady]=useState(false);
 const [caps,setCaps]=useState({enabled:false,voice:false,writes:false}),[sheet,setSheet]=useState(false),[menu,setMenu]=useState(false),[privacy,setPrivacy]=useState(false),[spoken,setSpoken]=useState(false),[clear,setClear]=useState(false),[micDisclosure,setMicDisclosure]=useState(false),[capped,setCapped]=useState(false),[slow,setSlow]=useState(false);
 const [pending,setPending]=useState<Turn|null>(null),[playing,setPlaying]=useState(''),[voicePending,setVoicePending]=useState('');
 const alive=useRef(true),busy=useRef(false),scroll=useRef<ScrollView>(null),nearBottom=useRef(true),[newReply,setNewReply]=useState(false);
 const playback=useRef<{dispose:()=>void}|null>(null),recording=useRef(false),recordUri=useRef(''),revision=useRef(0),spokenRef=useRef(false);
 const recorder=useAudioRecorder(recordingOptions),recorderState=useAudioRecorderState(recorder,200),player=useAudioPlayer(null),playerState=useAudioPlayerStatus(player);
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
  return()=>{alive.current=false;playback.current?.dispose();};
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
  if(draft.trim()){setError('Save or clear what you typed before you record.');return;}if(busy.current||pending||voicePending)return;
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
 const pull=usePull(async()=>{await retryService();});
 const back=()=>router.canGoBack()?router.back():router.replace('/overview');
 const level=useCallback(()=>{try{return recorder.getStatus().metering;}catch{return undefined;}},[recorder]);
 const listening=recorderState.isRecording||capped,waiting=!!stage||!!pending||!!voicePending;
 const canWrite=ready&&!waiting,canMic=canWrite&&!unavailable&&caps.voice&&!draft.trim();
 const started=conversation.messages.length>0,lastUser=conversation.messages.reduce((last,m,i)=>m.role==='user'?i:last,-1);
 const name=(profile?.name??'').trim().split(/\s+/)[0]??'';
 const typeTitle=draft.trim()?'Continue writing':'Type instead';
 const save=()=>{setSheet(false);void sendTurn({id:randomUUID(),text:draft.trim(),revision:revision.current,source:'typed',selectedPeriod:courses.selectedPeriod});};
 const seconds=Math.floor(recorderState.durationMillis/1000);
 return <View style={{flex:1,backgroundColor:colors.background,paddingTop:insets.top}}><View style={{flex:1,width:'100%',maxWidth:540,alignSelf:'center'}}>
  <View style={{paddingHorizontal:10,paddingTop:8,flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Touch label="Back" onPress={back} style={{alignItems:'center'}}><Icon name="back"/></Touch><Txt variant="section" accessibilityRole="header" style={{fontSize:18}}>Kaivo AI</Txt><Touch label="Kaivo AI options" onPress={()=>setMenu(true)} disabled={listening} style={{alignItems:'center'}}><Icon name="more"/></Touch></View>
  {listening?<>
   <View style={{flex:1,alignItems:'center',justifyContent:'center',gap:14,paddingHorizontal:22}}>
    <AIStar size={52}/><Txt variant="title" accessibilityLiveRegion="polite" style={{fontSize:27}}>{capped?'One minute is up':'Listening…'}</Txt>
    {!capped&&<Waves level={level}/>}
    <Txt variant="label" style={{fontSize:17}}>{capped?'1:00':`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`}</Txt>
    <Txt variant="muted" style={{textAlign:'center',fontSize:14}}>{capped?'Send what you said, or discard it.':`Say it in your own words.\nYou can stop any time.`}</Txt>
   </View>
   <View style={{paddingHorizontal:20,paddingBottom:Math.max(24,insets.bottom+12),gap:10}}><Button needsInternet title="Stop and send" disabled={unavailable||!!stage} onPress={()=>void stopRecording(true)}/><Button title="Discard" secondary disabled={!!stage} onPress={()=>void stopRecording(false)}/></View>
  </>:<>
   <ScrollView ref={scroll} refreshControl={pull} contentContainerStyle={{flexGrow:1,paddingHorizontal:20,paddingTop:14,paddingBottom:16,gap:14}} onScroll={e=>{const {layoutMeasurement,contentOffset,contentSize}=e.nativeEvent;nearBottom.current=contentOffset.y+layoutMeasurement.height>=contentSize.height-80;}} scrollEventThrottle={100} onContentSizeChange={()=>{if(unavailable||!started)scroll.current?.scrollTo({y:0,animated:false});else if(nearBottom.current)scroll.current?.scrollToEnd({animated:false});else setNewReply(true);}}>
    {offline?<View style={{flex:1,alignItems:'center',justifyContent:'center',gap:12}}><AIStar size={52} off/><Txt variant="title" style={{fontSize:23,textAlign:'center'}}>Kaivo AI needs internet</Txt><Txt variant="muted" style={{textAlign:'center',fontSize:14}}>You can write now. Your text stays here until you are back online.</Txt></View>
    :unavailable?<AIUnavailable busy={checking} retry={()=>void retryService()} timetable={()=>router.push('/timetable')}/>:<>
    {!started&&<View style={{flex:1,alignItems:'center',justifyContent:'center',gap:8}}>
     <Txt variant="title" style={{fontSize:26,textAlign:'center'}}>{name?`Just say it, ${name}`:'Just say it'}</Txt><Txt variant="muted" style={{fontSize:14,textAlign:'center'}}>Classes, tasks, exams and reminders</Txt>
     <View style={{marginTop:22,marginBottom:6}}><MicButton size={140} disabled={!canMic} onPress={()=>void microphone()}/></View>
     <Txt variant="label" style={{fontSize:16}}>{!ready?'Opening…':caps.voice?'Tap to speak':'Voice is not available now'}</Txt>
     <Txt variant="muted" style={{marginTop:12,textAlign:'center',fontSize:15,lineHeight:24}}>{'Try “Lab report due Sunday,\nremind me one day before”'}</Txt>
    </View>}
    {conversation.messages.map((m,i)=>m.role==='user'?<View key={'user-'+(m.id??i)} style={{gap:4,marginTop:i?14:0}}>
     <View style={{flexDirection:'row',alignItems:'center',gap:8}}><Txt variant="muted" style={{fontSize:13.5}}>{m.source==='voice'?'You said':'You wrote'} · {new Date(m.createdAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</Txt>
      {m.source==='voice'&&!!m.mediaId&&<Touch label={playing===m.mediaId&&playerState.playing?'Pause voice message':'Play voice message'} onPress={()=>void play(m.mediaId!)} disabled={!!stage} style={{paddingHorizontal:8}}><View style={{flexDirection:'row',alignItems:'center',gap:5}}><Icon name={playing===m.mediaId&&playerState.playing?'pause':'play'} size={17} color={colors.success}/><Txt style={{fontSize:13,color:colors.success}}>{playing===m.mediaId?`${Math.floor(playerState.currentTime)} / `:''}{Math.ceil(m.duration??(playing===m.mediaId?playerState.duration:0)??0)}s</Txt></View></Touch>}</View>
     <Txt style={i===lastUser?{fontFamily:fonts.display,fontSize:20,lineHeight:28}:{fontSize:15.5,lineHeight:23}}>{`“${m.text}”`}</Txt>
    </View>:m.kind==='saved'?<View key={'assistant-'+(m.operation??'message')+'-'+i} style={{backgroundColor:colors.mint,borderRadius:22,padding:13,gap:11}}>
     <View style={{flexDirection:'row',gap:9,alignItems:'center',paddingHorizontal:3}}><Icon name="check" color={colors.success} size={22}/><Txt variant="label" accessibilityLiveRegion="polite" style={{flex:1,fontSize:16}}>{m.text}</Txt></View>
     <Card style={{padding:0}}>
      {m.items?.map(item=><View key={item.kind+item.id} style={{flexDirection:'row',alignItems:'center',gap:13,paddingHorizontal:14,paddingVertical:11,minHeight:60,borderBottomWidth:1,borderBottomColor:colors.border}}><Icon name={itemIcons[item.kind]??'document'} size={22}/><View style={{flex:1,gap:2}}><Txt variant="label" style={{fontSize:15}}>{item.title}</Txt><Txt variant="small">{item.detail}</Txt></View></View>)}
      <View style={{flexDirection:'row'}}>
       <View style={{flex:1}}><Touch label={m.items?.some(it=>it.kind==='class')?'View timetable':'View items'} onPress={()=>{const item=m.items?.find(it=>it.kind==='class');if(item)router.push({pathname:'/timetable',params:{date:item.date}});else router.push({pathname:'/ai-items',params:{operation:m.operation}});}} style={{alignItems:'center',minHeight:50}}><Txt variant="label" style={{fontSize:14.5}}>View</Txt></Touch></View>
       <View style={{width:1,backgroundColor:colors.border}}/>
       <View style={{flex:1}}><Touch label="Undo" disabled={!!stage||!m.undoUntil||Date.parse(m.undoUntil)<now||m.undone} onPress={()=>void undo(m.operation!)} style={{alignItems:'center',minHeight:50,opacity:!!stage||!m.undoUntil||Date.parse(m.undoUntil)<now||m.undone?0.45:1}}><Txt variant="label" style={{fontSize:14.5,color:colors.success}}>Undo</Txt></Touch></View>
      </View>
     </Card>
     {(m.items?.filter(it=>it.kind==='item').length??0)>0&&m.items?.some(it=>it.kind==='class')&&<Button title="View all saved items" secondary onPress={()=>router.push({pathname:'/ai-items',params:{operation:m.operation}})}/>}
    </View>:<View key={'assistant-'+(m.operation??'message')+'-'+i} style={{flexDirection:'row',gap:10}}><AIStar size={30}/><View style={{flex:1,gap:8,paddingTop:4}}><Txt accessibilityLiveRegion="polite" style={{fontSize:15.5,lineHeight:23}}>{m.text}</Txt>{m.items?.map(item=><View key={item.kind+item.id} style={{gap:2}}><Txt style={{fontSize:14}}>{item.title}</Txt><Txt variant="small">{item.detail}</Txt></View>)}</View></View>)}
    {!!stage&&<View style={{flexDirection:'row',gap:10,alignItems:'center',justifyContent:started?'flex-start':'center'}}><ActivityIndicator color={colors.accent}/><Txt accessibilityLiveRegion="polite">{stage}…</Txt></View>}
    {slow&&<Txt variant="small">This is taking longer than usual. Your request can be recovered by checking its save status.</Txt>}
    {!!voicePending&&!stage&&<Button title="Check transcript" secondary onPress={()=>void recoverVoice()}/>}
    {pending&&!stage&&<Button title="Check save status" secondary onPress={()=>void checkStatus()}/>}
    </>}
    {!!error&&!unavailable&&<Notice error>{error}</Notice>}
   </ScrollView>
   {newReply&&<View style={{paddingHorizontal:20,paddingBottom:8}}><Button title="New reply" secondary onPress={()=>{scroll.current?.scrollToEnd({animated:false});nearBottom.current=true;setNewReply(false);}}/></View>}
   {started&&!unavailable?<View style={{alignItems:'center',paddingTop:6,paddingBottom:8,gap:2}}><MicButton size={64} disabled={!canMic} onPress={()=>void microphone()}/><View style={{flexDirection:'row',alignItems:'center'}}><Txt variant="small">Tap to add more · </Txt><Touch label={typeTitle} disabled={!canWrite} onPress={()=>setSheet(true)}><Txt style={{fontSize:13.5,fontFamily:fonts.semibold,color:colors.success}}>{typeTitle}</Txt></Touch></View></View>
   :<View style={{paddingHorizontal:20,paddingBottom:12,gap:4}}>
    {!unavailable&&<View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'center'}}><Txt variant="small">Your words are sent to our AI service. </Txt><Touch label="Learn more about your data" onPress={()=>setPrivacy(true)}><Txt style={{fontSize:13,fontFamily:fonts.semibold,color:colors.success}}>Learn more</Txt></Touch></View>}
    <Button title={offline&&!draft.trim()?'Write now':typeTitle} secondary disabled={!canWrite} onPress={()=>setSheet(true)}/>
   </View>}
   <BottomTabs active="AI"/>
  </>}
 </View>
 <TypeSheet visible={sheet&&canWrite} draft={draft} onDraft={setDraft} onClose={()=>setSheet(false)} onSave={save} canSave={!unavailable&&caps.enabled&&!!draft.trim()} canMic={canMic}
  onMic={()=>{setSheet(false);setTimeout(()=>void microphone(),350);}} line={unavailable?<Txt variant="small">{offline?'Needs internet. Your text is kept.':'Kaivo AI is not available now. Your text is kept.'}</Txt>:draft.length>3500?<Txt variant="small">{draft.length}/4,000</Txt>:null}/>
 <Dialog visible={menu} title="Kaivo AI" onClose={()=>setMenu(false)} actions={<View style={{gap:10}}>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',minHeight:48}}><Txt>Spoken replies</Txt><Switch accessibilityLabel="Spoken replies" value={spoken} onValueChange={value=>{setSpoken(value);spokenRef.current=value;void writeSpokenReplies(owner,value);if(!value)void Speech.stop();}}/></View>
  <Button title="Reminder settings" secondary onPress={()=>{setMenu(false);router.push('/notification-settings');}}/>
  <Button title="How your data is used" secondary onPress={()=>{setMenu(false);setTimeout(()=>setPrivacy(true),50);}}/>
  <Button title="Clear conversation" secondary disabled={unavailable||!!stage||!started} onPress={()=>{setMenu(false);setTimeout(()=>setClear(true),50);}}/>
  <Button title="Close" onPress={()=>setMenu(false)}/>
 </View>}>{notifications.preferences.device&&notifications.permission==='granted'?'Device alerts are on.':'Device alerts are off. Turn them on in Reminder settings.'}</Dialog>
 <Dialog visible={privacy} title="How your data is used" onClose={()=>setPrivacy(false)} actions={<Button title="Close" onPress={()=>setPrivacy(false)}/>}>Your instructions and relevant planning details are sent to our AI service. Clear instructions are saved automatically. Voice recordings are kept privately with this conversation for up to 30 days. Clear the conversation to remove them.</Dialog>
<Dialog visible={clear} title="Clear this conversation?" onClose={()=>setClear(false)} actions={<><Button needsInternet title="Clear conversation" danger onPress={()=>{setClear(false);stopAudio();void aiState<Conversation>('clear').then(c=>{revision.current=c.revision;setConversation(c);setDraft('');setPending(null);setVoicePending('');return AsyncStorage.multiRemove([base+'.draft',base+'.pending',base+'.voicePending']);}).catch(e=>setError(e.message));}}/><Button title="Keep conversation" secondary onPress={()=>setClear(false)}/></>}>Messages and voice recordings will be removed. Saved classes, tasks, exams and reminders stay in your planner.</Dialog>
 <Dialog visible={micDisclosure} title="Speak your instruction" onClose={()=>setMicDisclosure(false)} actions={<><Button title="Continue to microphone" onPress={()=>{setMicDisclosure(false);void AsyncStorage.setItem(base+'.mic-disclosed','true').then(startRecording);}}/><Button title="Use text instead" secondary onPress={()=>{setMicDisclosure(false);setTimeout(()=>setSheet(true),50);}}/></>}>Stop and send sends your recording for transcription, then saves clear instructions automatically. You can discard before sending. Recordings remain private with this conversation for up to 30 days.</Dialog></View>;
}
