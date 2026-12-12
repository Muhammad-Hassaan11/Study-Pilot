import {useEffect,useRef,useState} from 'react';
import {View} from 'react-native';
import {AudioModule,RecordingPresets,setAudioModeAsync,useAudioRecorder,useAudioRecorderState} from 'expo-audio';
import {randomUUID} from 'expo-crypto';
import {Button,Dialog,Notice,Txt} from '@/components/ui';
import {aiRequest} from '@/features/ai/client';
import {recordingBase64,discardRecording} from '@/features/ai/audio-files';
import {RoomIconButton} from './presentation';
export function VoiceDraft({onText,disabled}:{onText:(text:string)=>void;disabled:boolean}){
 const recorder=useAudioRecorder(RecordingPresets.HIGH_QUALITY),recording=useAudioRecorderState(recorder,250),[open,setOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const alive=useRef(true),working=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;void recorder.stop().catch(()=>{}).finally(()=>{if(recorder.uri)discardRecording(recorder.uri);});};},[recorder]);
 async function record(){if(working.current)return;working.current=true;setError('');try{const permission=await AudioModule.requestRecordingPermissionsAsync();if(!permission.granted)throw new Error('Microphone permission is needed. You can also type your message.');await setAudioModeAsync({allowsRecording:true,playsInSilentMode:true});await recorder.prepareToRecordAsync();recorder.record({forDuration:60});}catch(e){setError((e as Error).message);}finally{working.current=false;}}
 async function transcribe(){if(working.current)return;working.current=true;setBusy(true);setError('');try{if(recording.isRecording)await recorder.stop();if(!recorder.uri)throw new Error('Record a message first.');const result=await aiRequest<{text:string}>({action:'transcribe',id:randomUUID(),base64:await recordingBase64(recorder.uri)});if(alive.current){onText(result.text);setOpen(false);}discardRecording(recorder.uri);}catch(e){if(alive.current)setError((e as Error).message);}finally{working.current=false;if(alive.current)setBusy(false);}}
 function close(){if(busy)return;void recorder.stop().catch(()=>{}).finally(()=>{if(recorder.uri)discardRecording(recorder.uri);});setOpen(false);}
 return <><RoomIconButton label="Dictate message" icon="mic" onPress={()=>setOpen(true)} disabled={disabled}/><Dialog visible={open} title="Dictate your message" onClose={close} actions={<View style={{gap:12}}><Txt>{recording.isRecording?`Recording · ${Math.floor(recording.durationMillis/1000)}s / 60s`:'Up to 60 seconds. Review the text before sending.'}</Txt>{!!error&&<Notice error>{error}</Notice>}<Button needsInternet title={recording.isRecording?'Stop and transcribe':'Transcribe recording'} busy={busy} onPress={()=>void transcribe()}/>{!recording.isRecording&&<Button title="Start recording" secondary disabled={busy} onPress={()=>void record()}/>}<Button title="Cancel" secondary disabled={busy} onPress={close}/></View>}>Your recording is sent for transcription. Text is added to your draft; it is not sent to the group until you tap Send.</Dialog></>;
}
