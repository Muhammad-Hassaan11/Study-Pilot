import { useEffect, useRef, useState } from 'react';
import { Modal, Platform, ScrollView, TextInput, View } from 'react-native';
import { router, useNavigation } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { Avatar, Button, Card, Dialog, Field, Notice, PageHeader, Screen, Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { useFoundation } from '@/features/foundation/provider';
import { validateProfile, type ProfileDraft, type ProfileErrors } from '@/features/foundation/model';
import { useStudyTheme } from '@/theme/provider';

const commonZones=['UTC','America/Los_Angeles','America/New_York','America/Chicago','America/Toronto','America/Sao_Paulo','Europe/London','Europe/Paris','Europe/Berlin','Africa/Cairo','Africa/Lagos','Asia/Karachi','Asia/Kolkata','Asia/Dhaka','Asia/Dubai','Asia/Singapore','Asia/Tokyo','Australia/Sydney','Pacific/Auckland'];
function zones(){try{return [...new Set(['UTC',...Intl.supportedValuesOf('timeZone'),...commonZones])].sort();}catch{return commonZones.sort();}}
const timezones=zones();
export default function ProfileScreen(){
  const {profile,saveProfile,refresh}=useFoundation();const {colors}=useStudyTheme();const navigation=useNavigation();
  const [draft,setDraft]=useState<ProfileDraft>({name:profile?.name??'',university:profile?.university??'',timezone:profile?.timezone??'UTC'});
  const [baseline,setBaseline]=useState(draft);const [revision,setRevision]=useState(profile?.revision??0);
  const [errors,setErrors]=useState<ProfileErrors>({});const [error,setError]=useState('');const [saving,setSaving]=useState(false);const [saved,setSaved]=useState(false);
  const [picker,setPicker]=useState(false);const [query,setQuery]=useState('');
  const [leave,setLeave]=useState<(()=>void)|null>(null);
  const nameRef=useRef<TextInput>(null);const universityRef=useRef<TextInput>(null);
  const dirty=JSON.stringify(draft)!==JSON.stringify(baseline);
  usePreventRemove(dirty&&!saving,({data})=>setLeave(()=>()=>navigation.dispatch(data.action)));
  useEffect(()=>{
    if(Platform.OS!=='web'||!dirty)return;
    const handler=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};
    window.addEventListener('beforeunload',handler);return()=>window.removeEventListener('beforeunload',handler);
  },[dirty]);
  function back(){if(router.canGoBack())router.back();else router.replace('/settings');}
  async function save(){
    const next=validateProfile(draft);setErrors(next);setError('');setSaved(false);
    if(Object.keys(next).length){if(next.name)nameRef.current?.focus();else if(next.university)universityRef.current?.focus();return;}
    setSaving(true);
    try{await saveProfile(draft,revision);const clean={...draft,name:draft.name.trim(),university:draft.university.trim()};setDraft(clean);setBaseline(clean);setRevision(revision+1);setSaved(true);}
    catch(e){setError(e instanceof Error?e.message:'Your profile could not be saved.');}
    finally{setSaving(false);}
  }
  const filtered=timezones.filter(zone=>zone.replaceAll('_',' ').toLowerCase().includes(query.toLowerCase())).slice(0,70);
  return <Screen footer={<Button title={saving?'Saving profile…':'Save profile'} busy={saving} disabled={!dirty} onPress={()=>void save()}/>}>
    <PageHeader title="Your profile" back={back} onCancel={back}/>
    <View style={{alignItems:'center',gap:10,marginBottom:28}}><Avatar name={draft.name} size={76}/><Txt variant="section">Make yourself at home.</Txt><Txt variant="muted" style={{textAlign:'center'}}>A few details to make this space yours.</Txt></View>
    <View style={{gap:23}}>
      <Field ref={nameRef} label="Your name" value={draft.name} onChangeText={name=>{setDraft({...draft,name});setSaved(false);}} placeholder="How should we call you?" autoComplete="name" textContentType="name" error={errors.name} editable={!saving}/>
      <Field ref={universityRef} label="University (optional)" value={draft.university} onChangeText={university=>{setDraft({...draft,university});setSaved(false);}} placeholder="Add your university" error={errors.university} hint="This won’t choose grading rules for you." editable={!saving}/>
      <View style={{gap:7}}><Txt variant="label">Study timezone</Txt><Card><Touch label="Choose study timezone" disabled={saving} onPress={()=>{setQuery('');setPicker(true);}}><View style={{padding:13,flexDirection:'row',alignItems:'center',gap:10}}><Icon name="globe" size={20}/><Txt style={{flex:1}}>{draft.timezone.replaceAll('_',' ')}</Txt><Icon name="chevron" size={18}/></View></Touch></Card><Txt variant="small">Your study day and class times use this timezone.</Txt>{errors.timezone&&<Notice error>{errors.timezone}</Notice>}</View>
      {saved&&<Notice>Your profile is saved.</Notice>}
      {!!error&&<><Notice error>{error}</Notice>{error.includes('changed')&&<Button title="Reload saved profile" secondary onPress={()=>{setBaseline(draft);void refresh();}}/>}</>}
      <View style={{marginTop:8}}><Notice>Your profile belongs to your Google-linked StudyPilot account.</Notice></View>
    </View>
    <Dialog visible={!!leave} title="Discard your changes?" onClose={()=>setLeave(null)} actions={<><Button title="Keep editing" onPress={()=>setLeave(null)}/><Button title="Discard changes" secondary onPress={()=>{const go=leave;setBaseline(draft);setLeave(null);setTimeout(()=>go?.(),0);}}/></>}>Your profile has changes that haven’t been saved.</Dialog>
    <Modal visible={picker} animationType="none" onRequestClose={()=>setPicker(false)}>
      <Screen><PageHeader title="Study timezone" back={()=>setPicker(false)}/><Field label="Search timezones" value={query} onChangeText={setQuery} placeholder="City or region" autoCapitalize="none" autoCorrect={false}/><ScrollView keyboardShouldPersistTaps="handled" style={{marginTop:16}}>{filtered.length?filtered.map(zone=><Touch key={zone} label={zone.replaceAll('_',' ')} selected={zone===draft.timezone} onPress={()=>{setDraft({...draft,timezone:zone});setSaved(false);setPicker(false);}} style={{paddingVertical:14,borderBottomColor:colors.border,borderBottomWidth:1}}><View style={{flexDirection:'row',gap:12,alignItems:'center'}}><Txt style={{flex:1}}>{zone.replaceAll('_',' ')}</Txt>{zone===draft.timezone&&<Icon name="check" color={colors.success}/>}</View></Touch>):<Txt variant="muted" style={{marginTop:20}}>No timezone matches. Try another city or region.</Txt>}</ScrollView></Screen>
    </Modal>
  </Screen>;
}
