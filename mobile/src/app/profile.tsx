// Profile (spec 027, previews/profile.png): header with photo, name, "Degree · Semester N" and bio → Edit profile
// sheet → This week (2×2) → Achievements → My spaces → Kaivo AI can use. Gear opens Settings.
// Route params: edit=1 opens the edit sheet; section=ai scrolls to "Kaivo AI can use".
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { Avatar, Button, Card, Dialog, Field, Notice, PageHeader, Screen, Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { StripBar } from '@/components/offline-strip';
import { useFoundation } from '@/features/foundation/provider';
import { normalizeProfileDetails, validateProfile, type Profile, type ProfileDraft, type ProfileErrors } from '@/features/foundation/model';
import { useStudyTheme } from '@/theme/provider';
import { layout } from '@/theme/tokens';
import { changeProfilePhoto, myPhoto, removeProfilePhoto, setGooglePhoto, type MyPhoto } from '@/features/profile/photos';
import { Achievements, AiUsageSection, MySpaces, SectionTitle, WeekStats } from '@/features/profile/sections';
import { profileLine } from '@/features/profile/week-stats';

const commonZones=['UTC','America/Los_Angeles','America/New_York','America/Chicago','America/Toronto','America/Sao_Paulo','Europe/London','Europe/Paris','Europe/Berlin','Africa/Cairo','Africa/Lagos','Asia/Karachi','Asia/Kolkata','Asia/Dhaka','Asia/Dubai','Asia/Singapore','Asia/Tokyo','Australia/Sydney','Pacific/Auckland'];
function zones(){try{return [...new Set(['UTC',...Intl.supportedValuesOf('timeZone'),...commonZones])].sort();}catch{return commonZones.sort();}}
const timezones=zones();
const semesters=[1,2,3,4,5,6,7,8,9,10,11,12];
const fromProfile=(profile:Profile|null|undefined):ProfileDraft=>({name:profile?.name??'',university:profile?.university??'',timezone:profile?.timezone??'UTC',degree:profile?.degree??null,semester:profile?.semester??null,bio:profile?.bio??null});

export default function ProfileScreen(){
  const {profile,account,saveProfile,refresh}=useFoundation();const {colors}=useStudyTheme();const navigation=useNavigation();const insets=useSafeAreaInsets();
  const params=useLocalSearchParams<{edit?:string;section?:string}>();
  const [draft,setDraft]=useState<ProfileDraft>(()=>fromProfile(profile));
  const [baseline,setBaseline]=useState(draft);const [revision,setRevision]=useState(profile?.revision??0);
  const [errors,setErrors]=useState<ProfileErrors>({});const [error,setError]=useState('');const [saving,setSaving]=useState(false);const [saved,setSaved]=useState(false);
  const [sheet,setSheet]=useState(false);
  const [picker,setPicker]=useState(false);const [query,setQuery]=useState('');
  const [leave,setLeave]=useState<(()=>void)|null>(null);
  const [photo,setPhoto]=useState<MyPhoto|null>(null),[photoMenu,setPhotoMenu]=useState(false),[photoBusy,setPhotoBusy]=useState(false),[photoError,setPhotoError]=useState('');
  useEffect(()=>{if(account?.kind==='google')void myPhoto().then(setPhoto).catch(()=>{});},[account?.id,account?.kind]);
  async function photoAction(work:()=>Promise<unknown>){
    if(!account)return;setPhotoBusy(true);setPhotoError('');
    try{await work();setPhoto(await myPhoto());setPhotoMenu(false);}catch(e){setPhotoError(e instanceof Error?e.message:'Your photo could not be changed.');}
    finally{setPhotoBusy(false);}
  }
  const nameRef=useRef<TextInput>(null);const universityRef=useRef<TextInput>(null);const degreeRef=useRef<TextInput>(null);const bioRef=useRef<TextInput>(null);
  const scrollRef=useRef<ScrollView>(null);const scrolled=useRef(false);const opened=useRef(false);
  const dirty=JSON.stringify(draft)!==JSON.stringify(baseline);
  usePreventRemove(dirty&&!saving,({data})=>setLeave(()=>()=>navigation.dispatch(data.action)));
  useEffect(()=>{
    if(Platform.OS!=='web'||!dirty)return;
    const handler=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};
    window.addEventListener('beforeunload',handler);return()=>window.removeEventListener('beforeunload',handler);
  },[dirty]);
  function openSheet(){const fresh=fromProfile(profile);setDraft(fresh);setBaseline(fresh);setRevision(r=>Math.max(r,profile?.revision??0));setErrors({});setError('');setSaved(false);setSheet(true);}
  // Settings opens the sheet with /profile?edit=1 (REQ-SET-001); deferred so state is not set synchronously in the effect.
  const wantsEdit=params.edit==='1'&&!!profile;
  useEffect(()=>{
    if(!wantsEdit||opened.current)return;opened.current=true;let active=true;
    void Promise.resolve().then(()=>{if(active)openSheet();});
    return()=>{active=false;};
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[wantsEdit]);
  function closeSheet(){if(saving)return;if(dirty)setLeave(()=>()=>setSheet(false));else setSheet(false);}
  function back(){if(router.canGoBack())router.back();else router.replace('/settings');}
  async function save(){
    const next=validateProfile(draft);setErrors(next);setError('');setSaved(false);
    if(Object.keys(next).length){if(next.name)nameRef.current?.focus();else if(next.university)universityRef.current?.focus();else if(next.degree)degreeRef.current?.focus();else if(next.bio)bioRef.current?.focus();return;}
    setSaving(true);
    try{
      const details=normalizeProfileDetails(draft);
      await saveProfile({...draft,...details},revision);
      const clean={...draft,...details,name:draft.name.trim(),university:draft.university.trim()};setDraft(clean);setBaseline(clean);setRevision(revision+1);setSaved(true);setSheet(false);
    }
    catch(e){setError(e instanceof Error?e.message:'Your profile could not be saved.');}
    finally{setSaving(false);}
  }
  const filtered=!picker?[]:timezones.filter(zone=>zone.replaceAll('_',' ').toLowerCase().includes(query.toLowerCase())).slice(0,70);
  const shown=profile??null,name=shown?.name.trim()||'',line=profileLine(shown?.degree,shown?.semester),bio=shown?.bio?.trim()||'';
  const discard=<Dialog visible={!!leave} title="Discard your changes?" onClose={()=>setLeave(null)} actions={<><Button title="Keep editing" onPress={()=>setLeave(null)}/><Button title="Discard changes" secondary onPress={()=>{const go=leave;setBaseline(draft);setLeave(null);setTimeout(()=>go?.(),0);}}/></>}>Your profile has changes that haven’t been saved.</Dialog>;

  return <View style={{flex:1,backgroundColor:colors.background}}>
    <View style={{flex:1,width:'100%',maxWidth:layout.maxWidth,alignSelf:'center',paddingTop:insets.top}}>
      <View style={{flexDirection:'row',alignItems:'center',minHeight:48,paddingHorizontal:layout.inset,paddingTop:8}}>
        <Touch label="Back" onPress={back} style={{marginLeft:-12}}><Icon name="back"/></Touch>
        <Txt variant="section" accessibilityRole="header" style={{flex:1,textAlign:'center'}}>Profile</Txt>
        <Touch label="Open settings" onPress={()=>router.push('/settings')} style={{marginRight:-12,alignItems:'center'}}><Icon name="settings"/></Touch>
      </View>
      <ScrollView ref={scrollRef} onScrollBeginDrag={()=>{scrolled.current=true;}} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{paddingHorizontal:layout.inset,paddingTop:4,paddingBottom:Math.max(28,insets.bottom+16)}}>

        <View style={{alignItems:'center',gap:6,marginTop:8}}>
          <Touch label="Change profile photo" disabled={account?.kind!=='google'} onPress={()=>{setPhotoError('');setPhotoMenu(true);}} style={{borderRadius:52}}><Avatar name={name} size={96} userId={account?.id}/>{account?.kind==='google'&&<View style={{position:'absolute',right:-2,bottom:-2,width:30,height:30,borderRadius:15,backgroundColor:colors.accent,alignItems:'center',justifyContent:'center',borderWidth:2,borderColor:colors.background}}><Icon name="edit" size={14} color={colors.onAccent}/></View>}</Touch>
          <Txt variant="title" style={{textAlign:'center',fontSize:26}}>{name||'Your name'}</Txt>
          {!!line&&<Txt variant="muted" style={{textAlign:'center'}}>{line}</Txt>}
          {!!bio&&<Txt numberOfLines={1} style={{textAlign:'center'}}>{bio}</Txt>}
          <Touch label="Edit profile" onPress={openSheet} style={{marginTop:6,borderRadius:22,borderWidth:1,borderColor:colors.ink,paddingHorizontal:20,paddingVertical:8}}>
            <View style={{flexDirection:'row',alignItems:'center',gap:8}}><Icon name="edit" size={16}/><Txt variant="label">Edit profile</Txt></View>
          </Touch>
          {saved&&<View style={{alignSelf:'stretch',marginTop:8}}><Notice>Your profile is saved.</Notice></View>}
        </View>

        <SectionTitle>This week</SectionTitle>
        <WeekStats/>
        <SectionTitle>Achievements</SectionTitle>
        <Achievements/>
        <MySpaces/>
        {/* section=ai: re-scroll whenever content above settles (its y moves), until the student scrolls by hand. */}
        <View onLayout={e=>{if(params.section!=='ai'||scrolled.current)return;const y=e.nativeEvent.layout.y;setTimeout(()=>scrollRef.current?.scrollTo({y:Math.max(0,y-8),animated:true}),0);}}>
          <SectionTitle>Kaivo AI can use</SectionTitle>
          <AiUsageSection/>
        </View>
      </ScrollView>
    </View>

    <Dialog visible={photoMenu} title="Profile photo" onClose={()=>setPhotoMenu(false)} actions={<View style={{gap:10}}>
      <Button needsInternet title="Choose photo" busy={photoBusy} onPress={()=>void photoAction(()=>changeProfilePhoto(account!.id,false))}/>
      {Platform.OS!=='web'&&<Button needsInternet title="Take photo" secondary disabled={photoBusy} onPress={()=>void photoAction(()=>changeProfilePhoto(account!.id,true))}/>}
      {!!photo?.googleUrl&&<Button needsInternet title={photo.useGoogle?'Don’t use my Google photo':'Use my Google photo'} secondary disabled={photoBusy} onPress={()=>void photoAction(async()=>{if(!photo.useGoogle&&photo.photoPath)await removeProfilePhoto(account!.id);await setGooglePhoto(account!.id,!photo.useGoogle);})}/>}
      {!!photo?.photoPath&&<Button needsInternet title="Remove my photo" danger disabled={photoBusy} onPress={()=>void photoAction(()=>removeProfilePhoto(account!.id))}/>}
      {!!photoError&&<Notice error>{photoError}</Notice>}
      <Button title="Close" secondary onPress={()=>setPhotoMenu(false)}/>
    </View>}>{photo?.photoPath?'You are using your own photo.':photo?.useGoogle&&photo.googleUrl?'You are using your Google photo. Choose your own photo any time.':'No photo yet. Your initials are shown.'} Only people in your clubs and project rooms can see it.</Dialog>
    {!sheet&&discard}

    <Modal visible={sheet} transparent animationType="slide" onRequestClose={closeSheet}>
      <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':'height'} style={{flex:1,justifyContent:'flex-end',backgroundColor:colors.scrim}}>
        <View accessibilityViewIsModal style={{width:'100%',maxWidth:layout.maxWidth,alignSelf:'center',maxHeight:'92%',borderTopLeftRadius:22,borderTopRightRadius:22,backgroundColor:colors.background,paddingTop:12}}>
          <View style={{paddingHorizontal:layout.inset}}><PageHeader title="Edit profile" back={closeSheet}/></View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingHorizontal:layout.inset,paddingBottom:16,gap:20}}>
            <Field ref={nameRef} label="Your name" value={draft.name} onChangeText={name=>{setDraft({...draft,name});setSaved(false);}} placeholder="How should we call you?" autoComplete="name" textContentType="name" error={errors.name} editable={!saving}/>
            <Field ref={universityRef} label="University (optional)" value={draft.university} onChangeText={university=>{setDraft({...draft,university});setSaved(false);}} placeholder="Add your university" error={errors.university} hint="This won’t choose grading rules for you." editable={!saving}/>
            <Field ref={degreeRef} label="Degree (optional)" value={draft.degree??''} onChangeText={degree=>{setDraft({...draft,degree});setSaved(false);}} placeholder="For example, BS Computer Science" maxLength={80} error={errors.degree} editable={!saving}/>
            <View style={{gap:7}}>
              <Txt variant="label">Semester (optional)</Txt>
              <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
                {[null,...semesters].map(n=>{const on=draft.semester===n||(n===null&&draft.semester==null);return <Touch key={n??'none'} label={n?`Semester ${n}`:'Semester not set'} selected={on} disabled={saving} onPress={()=>{setDraft({...draft,semester:n});setSaved(false);}} style={{paddingHorizontal:12,borderWidth:1,borderColor:on?colors.accent:colors.border,backgroundColor:on?colors.mint:colors.surface,alignItems:'center'}}><Txt style={{fontSize:15}}>{n??'Not set'}</Txt></Touch>;})}
              </View>
              {!!errors.semester&&<Notice error>{errors.semester}</Notice>}
            </View>
            <Field ref={bioRef} label="Bio (optional)" value={draft.bio??''} onChangeText={bio=>{setDraft({...draft,bio});setSaved(false);}} placeholder="One line about you" maxLength={80} error={errors.bio} hint={`${Array.from(draft.bio??'').length}/80`} editable={!saving}/>
            <View style={{gap:7}}><Txt variant="label">Study timezone</Txt><Card><Touch label="Choose study timezone" disabled={saving} onPress={()=>{setQuery('');setPicker(true);}}><View style={{padding:13,flexDirection:'row',alignItems:'center',gap:10}}><Icon name="globe" size={20}/><Txt style={{flex:1}}>{draft.timezone.replaceAll('_',' ')}</Txt><Icon name="chevron" size={18}/></View></Touch></Card><Txt variant="small">Your study day and class times use this timezone.</Txt>{errors.timezone&&<Notice error>{errors.timezone}</Notice>}</View>
            {!!error&&<><Notice error>{error}</Notice>{error.includes('changed')&&<Button title="Reload saved profile" secondary onPress={()=>{setBaseline(draft);void refresh();}}/>}</>}
            <Notice>Your profile belongs to your Google-linked Kaivo account.</Notice>
          </ScrollView>
          <View style={{paddingHorizontal:layout.inset,paddingTop:10,paddingBottom:Math.max(insets.bottom,16)}}><Button title={saving?'Saving profile…':'Save profile'} busy={saving} disabled={!dirty} onPress={()=>void save()}/></View>
        </View>
      </KeyboardAvoidingView>
      {sheet&&discard}
      <Modal visible={picker} animationType="none" onRequestClose={()=>setPicker(false)}>
        <Screen><PageHeader title="Study timezone" back={()=>setPicker(false)}/><Field label="Search timezones" value={query} onChangeText={setQuery} placeholder="City or region" autoCapitalize="none" autoCorrect={false}/><ScrollView keyboardShouldPersistTaps="handled" style={{marginTop:16}}>{filtered.length?filtered.map(zone=><Touch key={zone} label={zone.replaceAll('_',' ')} selected={zone===draft.timezone} onPress={()=>{setDraft({...draft,timezone:zone});setSaved(false);setPicker(false);}} style={{paddingVertical:14,borderBottomColor:colors.border,borderBottomWidth:1}}><View style={{flexDirection:'row',gap:12,alignItems:'center'}}><Txt style={{flex:1}}>{zone.replaceAll('_',' ')}</Txt>{zone===draft.timezone&&<Icon name="check" color={colors.success}/>}</View></Touch>):<Txt variant="muted" style={{marginTop:20}}>No timezone matches. Try another city or region.</Txt>}</ScrollView></Screen><StripBar/>
      </Modal>
    </Modal>
  </View>;
}
