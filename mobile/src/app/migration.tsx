import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Button, Card, Notice, PageHeader, Screen, Txt } from '@/components/ui';
import { academicKey, emptyAcademics, parseAcademics } from '@/features/courses/model';
import { DEVICE_KEY, parseDeviceProfile } from '@/features/foundation/model';
import { useFoundation } from '@/features/foundation/provider';
import { emptyGrading, gradingKey, parseGrading } from '@/features/grading/model';
import { emptyPlanner, parsePlanner, plannerKey } from '@/features/planner/model';
import { validateStudy, type Study } from '@/features/study/model';
import { supabase } from '@/lib/supabase';
import { serverError } from '@/lib/network-error';
import { snapshotLegacyDevice } from '@/lib/offline/legacy';

const CLAIM = 'studypilot.migration.claim';
const deviceReceipt = (id:string) => `studypilot.migration.device.${id}`;
type DevicePayload = { deviceId:string; academics:unknown; planner:unknown; grading:unknown; study:unknown };

async function readDevice():Promise<DevicePayload|null> {
  const profile=parseDeviceProfile(await AsyncStorage.getItem(DEVICE_KEY));
  if(!profile)return null;
  const [academicsRaw,plannerRaw,gradingRaw,studyRaw]=await Promise.all([
    AsyncStorage.getItem(academicKey(profile.id)),AsyncStorage.getItem(plannerKey(profile.id)),
    AsyncStorage.getItem(gradingKey(profile.id)),AsyncStorage.getItem(`studypilot.study.v1.${profile.id}`),
  ]);
  const academics=academicsRaw?parseAcademics(academicsRaw,profile.id):emptyAcademics(profile.id);
  const planner=plannerRaw?parsePlanner(plannerRaw,profile.id):emptyPlanner(profile.id);
  const grading=gradingRaw?parseGrading(gradingRaw,profile.id):emptyGrading(profile.id);
  const storedStudy=studyRaw?JSON.parse(studyRaw) as {data:unknown;pending:unknown;checked:unknown}:null;
  const study=storedStudy?validateStudy(storedStudy.data as Study,profile.id):null;
  if(storedStudy && (!Array.isArray(storedStudy.pending) ||
    storedStudy.pending.some(op=>!op || typeof op!=='object' || op.owner!==profile.id || typeof op.id!=='string') ||
    !Number.isFinite(storedStudy.checked)))throw new Error('Saved Focus operations could not be read. Original data has not been changed.');
  await snapshotLegacyDevice({owner:profile.id,profileJson:JSON.stringify(profile),
    academicsJson:JSON.stringify(academics),plannerJson:JSON.stringify(planner),
    gradingJson:JSON.stringify(grading),studyJson:storedStudy?JSON.stringify(storedStudy):null});
  return {deviceId:profile.id,academics,planner,grading,study};
}

export default function Migration(){
  const {legacy,account,google}=useFoundation();
  const [inventory,setInventory]=useState<Record<string,unknown>|null>(null);
  const [claim,setClaim]=useState('');
  const [device,setDevice]=useState<DevicePayload|null>(null);
  const [previewed,setPreviewed]=useState<'legacy'|'device'|null>(null);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [done,setDone]=useState(false);
  useEffect(()=>{let alive=true;void(async()=>{
    try{
      const saved=await AsyncStorage.getItem(CLAIM);if(alive&&saved)setClaim(saved);
      if(legacy?.kind==='anonymous'){
        if(!supabase)throw new Error('Google sign-in is not configured.');
        const result=await supabase.rpc('mobile_legacy_inventory');
        if(result.error)throw serverError(result.error,result.status);
        await AsyncStorage.setItem(CLAIM,result.data.claim);
        if(alive){setClaim(result.data.claim);setInventory(result.data.inventory);}
      }
      const payload=await readDevice();
      if(alive&&payload){setDevice(payload);if(!saved)setInventory({deviceCourses:(payload.academics as {courses:unknown[]}).courses.length,message:'Device records are available for preview after Google sign-in.'});}
    }catch(e){if(alive)setError((e as Error).message);}
  })();return()=>{alive=false;};},[legacy?.id,legacy?.kind]);
  async function act(work:()=>Promise<void>){setBusy(true);setError('');try{await work();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
  async function importLegacy(preview:boolean){
    if(!supabase)throw new Error('Google sign-in is not configured.');
    const result=await supabase.rpc('mobile_import_legacy',{claim,preview_only:preview});
    if(result.error)throw serverError(result.error,result.status);
    setInventory(result.data);if(preview)setPreviewed('legacy');else setDone(true);
  }
  async function importDevice(preview:boolean){
    if(!supabase||!device)throw new Error('Device records are unavailable.');
    const key=deviceReceipt(device.deviceId);
    let id=await AsyncStorage.getItem(key);
    if(!id){id=randomUUID();await AsyncStorage.setItem(key,id);}
    const result=await supabase.rpc('mobile_import_device',{payload:device,import_id:id,preview_only:preview});
    if(result.error)throw serverError(result.error,result.status);
    setInventory(result.data);if(preview)setPreviewed('device');else setDone(true);
  }
  return <Screen><PageHeader title="Keep your existing data" back={()=>router.replace(account?'/account':'/')}/><View style={{gap:18}}>
    <Txt variant="title">Continue with Google.</Txt>
    <Notice>Legacy access is limited to this migration screen. Linking Google to the original identity keeps its records and room relationships. Original records remain recoverable.</Notice>
    {inventory&&<Card style={{padding:18,gap:8}}>{Object.entries(inventory).map(([key,value])=><Txt key={key}>{key}: {String(value)}</Txt>)}</Card>}
    {!!error&&<Notice error>{error}</Notice>}
    {!account?<>
      <Button needsInternet title="Continue with Google to keep your data" busy={busy} onPress={()=>void act(()=>google())}/>
      {legacy?.kind==='anonymous'&&claim&&<Button title="Use an existing Google account instead" secondary disabled={busy} onPress={()=>void act(()=>google(true))}/>}
    </>:!done?<>
      {claim&&<><Button needsInternet title="Preview legacy import" busy={busy} onPress={()=>void act(()=>importLegacy(true))}/><Button title="Import previewed legacy records" disabled={busy||previewed!=='legacy'} onPress={()=>void act(()=>importLegacy(false))}/></>}
      {device&&<><Button needsInternet title="Preview device import" secondary busy={busy} onPress={()=>void act(()=>importDevice(true))}/><Button title="Import previewed device records" disabled={busy||previewed!=='device'} onPress={()=>void act(()=>importDevice(false))}/></>}
      {!claim&&!device&&<Notice>No original session or device workspace is available. Reopen the original guest session to prove ownership; a lost session cannot be recovered by an email guess.</Notice>}
    </>:<Notice>Import completed. Original records remain recoverable; the receipt prevents duplicate imports. Reopen your workspace to load the imported records.</Notice>}
    {account&&<Button title="Open workspace" secondary onPress={()=>router.replace('/overview')}/>}
  </View></Screen>;
}
