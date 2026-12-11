import {useCallback,useEffect,useRef,useState} from 'react';
import {ScrollView,Switch,TextInput,View} from 'react-native';
import {router,useFocusEffect} from 'expo-router';
import {randomUUID} from 'expo-crypto';
import {Icon} from '@/components/icon';
import {Button,Card,Dialog,Notice,Touch,Txt} from '@/components/ui';
import {fonts} from '@/theme/tokens';
import {useStudyTheme} from '@/theme/provider';
import {ownPhotoUrl,useUserPhoto} from '@/features/profile/photos';
import {LEVELS,MONTH_NAMES,datesWrong,type AccentId,type Cv,type CvEntry,type CvLink,type MonthYear,type CvLanguage,type CvKind,type LanguageLevel} from './model';
import {ACCENTS,ACCENT_IDS} from './templates';
import {deletePhoto,loadCvs,loadPhoto,savePhoto,saveCvs} from './storage';
import {copyProfilePhoto,pickCvPhoto} from './photo';

export function CvHeader({title,right,onRight,onBack}:{title:string;right?:string;onRight?:()=>void;onBack?:()=>void}){const {colors}=useStudyTheme();return <View style={{flexDirection:'row',alignItems:'center',gap:16,minHeight:60,marginBottom:18}}><Touch label="Back" onPress={onBack??(()=>router.back())}><Icon name="back"/></Touch><Txt variant="section" accessibilityRole="header" numberOfLines={2} style={{flex:1,fontSize:27}}>{title}</Txt>{right&&<Touch label={right} onPress={onRight} style={{paddingHorizontal:4}}><Txt style={{color:colors.ink}}>{right}</Txt></Touch>}</View>;}
export function CvPill({label,selected,onPress}:{label:string;selected:boolean;onPress:()=>void}){const {colors}=useStudyTheme();return <Touch label={label} selected={selected} onPress={onPress} style={{flex:1,minHeight:49,alignItems:'center',backgroundColor:selected?colors.accent:colors.surface,borderColor:colors.border,borderWidth:selected?0:1}}><Txt variant="label" style={{color:selected?colors.onAccent:colors.ink}}>{label}</Txt></Touch>;}

// Loads one CV with its photo, and saves about a second after the last edit (spec §6.2, FR-041).
export function useCvDraft(owner:string,id:string|undefined){
 const [cv,setCv]=useState<Cv|null>(null),[photo,setPhotoState]=useState<string|null>(null),[error,setError]=useState(''),[state,setState]=useState<'idle'|'pending'|'saving'|'saved'|'failed'>('idle');
 const list=useRef<Cv[]>([]),latest=useRef<Cv|null>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null),queue=useRef(Promise.resolve());
 // Reload whenever the screen comes back into view (e.g. after Change look), unless an edit here is still waiting to save.
 useFocusEffect(useCallback(()=>{if(timer.current)return;let active=true;void loadCvs(owner).then(async rows=>{if(!active)return;list.current=rows;const found=rows.find(x=>x.id===id)??null;latest.current=found;setCv(found);if(!found){setError('This CV could not be found.');return;}const p=await loadPhoto(owner,found.id).catch(()=>null);if(active)setPhotoState(p);}).catch(()=>{if(active)setError('Could not read your CVs on this device.');});return()=>{active=false;};},[owner,id]));
 const flush=useCallback(()=>{if(timer.current){clearTimeout(timer.current);timer.current=null;}const next=latest.current;if(!next)return queue.current;
  queue.current=queue.current.then(async()=>{setState('saving');const saved={...next,revision:next.revision+1,updatedAt:Date.now()};const rows=[...list.current.filter(x=>x.id!==saved.id),saved];try{await saveCvs(owner,rows);list.current=rows;if(latest.current===next){latest.current=saved;setCv(saved);}setState('saved');}catch{setState('failed');}});return queue.current;},[owner]);
 const edit=useCallback((change:Partial<Cv>)=>{const base=latest.current;if(!base)return;const next={...base,...change};latest.current=next;setCv(next);setState('pending');if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(()=>void flush(),900);},[flush]);
 useEffect(()=>()=>{if(timer.current){clearTimeout(timer.current);void flush();}},[flush]);
 const setPhoto=useCallback(async(value:string|null)=>{const current=latest.current;if(!current)return;if(value)await savePhoto(owner,current.id,value);else await deletePhoto(owner,current.id);setPhotoState(value);edit({photo:{on:!!value,updatedAt:Date.now()}});},[owner,edit]);
 return {cv,photo,error,state,edit,flush,setPhoto,others:()=>list.current};
}
export function SaveStatus({state,onRetry,compact=false}:{state:string;onRetry:()=>void;compact?:boolean}){const {colors}=useStudyTheme();if(state==='failed'&&compact)return <Touch label="Not saved. Try again" onPress={onRetry} style={{minHeight:24,minWidth:0}}><Txt variant="small" style={{color:colors.danger}}>Not saved · Try again</Txt></Touch>;if(state==='failed')return <Notice error>Could not save. Your changes are still here. <Txt onPress={onRetry} style={{textDecorationLine:'underline'}}>Try again</Txt></Notice>;return <Txt variant="small" accessibilityLiveRegion="polite" style={{minHeight:18}}>{state==='saved'?'Saved':state==='saving'||state==='pending'?'Saving…':' '}</Txt>;}

export function CvField({label,value,onChange,multiline=false,keyboard}:{label:string;value:string;onChange:(v:string)=>void;multiline?:boolean;keyboard?:'email-address'|'phone-pad'|'url'}){const {colors}=useStudyTheme();return <View style={{gap:4}}><Txt variant="small">{label}</Txt><TextInput accessibilityLabel={label} value={value} onChangeText={onChange} multiline={multiline} keyboardType={keyboard} autoCapitalize={keyboard?'none':'sentences'} placeholder={label} placeholderTextColor={colors.secondary} style={{minHeight:multiline?86:46,borderWidth:1,borderRadius:10,borderColor:colors.border,backgroundColor:colors.surface,color:colors.ink,padding:10,textAlignVertical:multiline?'top':'center'}}/></View>;}

const ENTRY_LABELS={education:['Qualification','Institution','Education'],experience:['Job title','Company','Experience'],projects:['Project title','','Project'],certificates:['Certificate title','Issued by','Certificate'],awards:['Award','Given by','Award'],references:['Name','Role and organisation','Reference']} as const;
export type EntryKey=keyof typeof ENTRY_LABELS;
const blank=():CvEntry=>({id:randomUUID(),title:'',subtitle:'',dates:'',location:'',bullets:[]});
const linkBlank:CvLink={on:false,url:''};

// A switch with a label, used for "Still studying", "Project is live" and similar.
export function ToggleRow({label,value,onChange}:{label:string;value:boolean;onChange:(v:boolean)=>void}){const {colors}=useStudyTheme();return <View style={{flexDirection:'row',alignItems:'center',gap:10,minHeight:44}}><Txt style={{flex:1,fontSize:15}}>{label}</Txt><Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{true:colors.accent,false:colors.border}} thumbColor={colors.surface}/></View>;}
// A switch that reveals a link field when on (live project, GitHub repo, certificate link).
export function LinkToggle({label,value,onChange}:{label:string;value:CvLink|undefined;onChange:(v:CvLink)=>void}){const v=value??linkBlank;return <View style={{gap:4}}><ToggleRow label={label} value={v.on} onChange={on=>onChange({...v,on})}/>{v.on&&<CvField label={`${label} link (https://…)`} value={v.url} keyboard="url" onChange={url=>onChange({...v,url})}/>}</View>;}

// Month and year from two dropdowns. Days are not asked for: CVs show month and year.
export function MonthYearField({label,value,onChange,future=false}:{label:string;value:MonthYear|null|undefined;onChange:(v:MonthYear|null)=>void;future?:boolean}){
 const {colors}=useStudyTheme(),[open,setOpen]=useState<'m'|'y'|null>(null),now=new Date().getFullYear();
 const years=Array.from({length:40+(future?7:1)},(_,i)=>now+(future?6:0)-i);
 const box=(text:string,placeholder:boolean,which:'m'|'y',name:string)=><Touch label={`${label} ${name}: ${text}`} onPress={()=>setOpen(which)} style={{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:12,borderWidth:1,borderRadius:10,borderColor:colors.border,backgroundColor:colors.surface}}><Txt style={{color:placeholder?colors.secondary:colors.ink}}>{text}</Txt><Icon name="down" size={16} color={colors.secondary}/></Touch>;
 const pickMonth=(m:number|null)=>{onChange({y:value?.y??now,m});setOpen(null);};
 const pickYear=(y:number)=>{onChange({y,m:value?.m??null});setOpen(null);};
 return <View style={{gap:4}}><Txt variant="small">{label}</Txt><View style={{flexDirection:'row',gap:8}}>{box(value?.m?MONTH_NAMES[value.m-1]:'Month',!value?.m,'m','month')}{box(value?String(value.y):'Year',!value,'y','year')}</View>
  <Dialog visible={open==='m'} title={`${label}: month`} onClose={()=>setOpen(null)} actions={<Button title="Cancel" secondary onPress={()=>setOpen(null)}/>}><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{MONTH_NAMES.map((m,i)=>{const on=value?.m===i+1;return <Touch key={m} label={m} selected={on} onPress={()=>pickMonth(i+1)} style={{width:'30%',alignItems:'center',borderWidth:1,borderColor:on?colors.accent:colors.border,backgroundColor:on?colors.mint:colors.surface}}><Txt>{m}</Txt></Touch>;})}<Touch label="Year only" onPress={()=>pickMonth(null)} style={{width:'100%',alignItems:'center'}}><Txt variant="small">Year only</Txt></Touch></View></Dialog>
  <Dialog visible={open==='y'} title={`${label}: year`} onClose={()=>setOpen(null)} actions={<View style={{gap:8}}>{!!value&&<Button title="Clear date" secondary onPress={()=>{onChange(null);setOpen(null);}}/>}<Button title="Cancel" secondary onPress={()=>setOpen(null)}/></View>}><ScrollView style={{maxHeight:300}}><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{years.map(y=>{const on=value?.y===y;return <Touch key={y} label={String(y)} selected={on} onPress={()=>pickYear(y)} style={{width:'30%',alignItems:'center',borderWidth:1,borderColor:on?colors.accent:colors.border,backgroundColor:on?colors.mint:colors.surface}}><Txt>{y}</Txt></Touch>;})}</View></ScrollView></Dialog>
 </View>;
}

// Entry cards. Each kind asks only for what its section shows (spec change 2026-11-09).
export function EntryList({items,kind,onChange,onImprove}:{items:CvEntry[];kind:EntryKey;onChange:(items:CvEntry[])=>void;onImprove?:()=>void}){
 const {colors}=useStudyTheme(),[title,sub,noun]=ENTRY_LABELS[kind];
 const ranged=kind==='education'||kind==='experience',single=kind==='certificates'||kind==='awards',bullets=kind==='education'||kind==='experience'||kind==='projects';
 const change=(id:string,update:Partial<CvEntry>)=>onChange(items.map(x=>x.id===id?{...x,...update}:x));
 const move=(i:number,d:-1|1)=>{const next=[...items];[next[i],next[i+d]]=[next[i+d],next[i]];onChange(next);};
 return <View style={{gap:10}}>{items.map((item,index)=><Card key={item.id} style={{padding:12,gap:8,backgroundColor:colors.mint}}>
  <View style={{flexDirection:'row',alignItems:'center',gap:4}}><Txt variant="label" style={{flex:1}}>{noun} {index+1}</Txt>
   <Touch label={`Move ${noun} ${index+1} up`} disabled={!index} onPress={()=>move(index,-1)} style={{alignItems:'center',opacity:index?1:.35}}><Txt>↑</Txt></Touch>
   <Touch label={`Move ${noun} ${index+1} down`} disabled={index===items.length-1} onPress={()=>move(index,1)} style={{alignItems:'center',opacity:index===items.length-1?.35:1}}><Txt>↓</Txt></Touch>
   <Touch label={`Remove ${noun} ${index+1}`} onPress={()=>onChange(items.filter(x=>x.id!==item.id))} style={{alignItems:'center'}}><Icon name="trash" size={18}/></Touch></View>
  <CvField label={title} value={item.title} onChange={v=>change(item.id,{title:v})}/>
  {!!sub&&<CvField label={sub} value={item.subtitle} onChange={v=>change(item.id,{subtitle:v})}/>}
  {ranged&&<>
   {!item.start&&!!item.dates.trim()&&<Notice>Old dates: {item.dates}. Pick the month and year below to replace them.</Notice>}
   <MonthYearField label="Start" value={item.start} onChange={start=>change(item.id,{start,dates:start?'':item.dates})}/>
   <ToggleRow label={kind==='education'?'Still studying':'I work here now'} value={!!item.current} onChange={current=>change(item.id,{current})}/>
   {item.current?(kind==='education'&&<MonthYearField label="Expected graduation (optional)" future value={item.expected} onChange={expected=>change(item.id,{expected})}/>)
    :<MonthYearField label="End" future={kind==='education'} value={item.end} onChange={end=>change(item.id,{end})}/>}
   {datesWrong(item)&&<Notice error>The end date is before the start date.</Notice>}
  </>}
  {single&&<MonthYearField label="Date" value={item.start} onChange={start=>change(item.id,{start,dates:start?'':item.dates})}/>}
  {kind==='education'&&<CvField label="CGPA or grade (optional), for example 3.6 / 4.0" value={item.grade??''} onChange={grade=>change(item.id,{grade})}/>}
  {kind==='experience'&&<CvField label="Location, for example Lahore or Remote" value={item.location} onChange={v=>change(item.id,{location:v})}/>}
  {kind==='projects'&&<><LinkToggle label="Project is live" value={item.live} onChange={live=>change(item.id,{live})}/><LinkToggle label="Code on GitHub" value={item.repo} onChange={repo=>change(item.id,{repo})}/>
   <ToggleRow label="Show the skills used" value={item.tech!==undefined} onChange={on=>change(item.id,{tech:on?[]:undefined})}/>{item.tech!==undefined&&<ChipsField label="Add a skill used" items={item.tech} onChange={tech=>change(item.id,{tech})}/>}</>}
  {kind==='certificates'&&<LinkToggle label="Certificate link" value={item.link} onChange={link=>change(item.id,{link})}/>}
  {kind==='references'&&<CvField label="Email or phone" value={item.dates} onChange={v=>change(item.id,{dates:v})}/>}
  {bullets&&<>{item.bullets.map((b,i)=><View key={i} style={{gap:2}}><CvField label={`Point ${i+1}`} value={b} multiline onChange={v=>change(item.id,{bullets:item.bullets.map((x,n)=>n===i?v:x)})}/><Touch label={`Remove point ${i+1}`} onPress={()=>change(item.id,{bullets:item.bullets.filter((_,n)=>n!==i)})} style={{alignSelf:'flex-start'}}><Txt variant="small">Remove point</Txt></Touch></View>)}
   <View style={{flexDirection:'row',gap:14}}><Touch label="Add a point" onPress={()=>change(item.id,{bullets:[...item.bullets,'']})}><Txt style={{fontFamily:fonts.semibold,color:colors.accent}}>+ Add a point</Txt></Touch>{onImprove&&item.bullets.some(b=>b.trim())&&<Touch label="Improve with AI" onPress={onImprove}><Txt style={{fontFamily:fonts.semibold,color:colors.accent}}>Improve with AI</Txt></Touch>}</View></>}
 </Card>)}<Button title={`Add ${noun.toLowerCase()}`} secondary onPress={()=>onChange([...items,blank()])}/></View>;
}

// Skills or interests typed as chips.
export function ChipsField({label,items,onChange}:{label:string;items:string[];onChange:(v:string[])=>void}){const {colors}=useStudyTheme(),[draft,setDraft]=useState('');const add=()=>{const parts=draft.split(',').map(s=>s.trim()).filter(Boolean);if(parts.length)onChange([...items,...parts.filter(p=>!items.includes(p))]);setDraft('');};
 return <View style={{gap:8}}><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{items.map(s=><Touch key={s} label={`Remove ${s}`} onPress={()=>onChange(items.filter(x=>x!==s))} style={{flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:12,borderRadius:999,backgroundColor:colors.mint}}><Txt style={{fontSize:14}}>{s}</Txt><Icon name="close" size={14}/></Touch>)}</View>
  <View style={{flexDirection:'row',gap:8,alignItems:'flex-end'}}><View style={{flex:1}}><TextInput accessibilityLabel={label} value={draft} onChangeText={setDraft} onSubmitEditing={add} blurOnSubmit={false} returnKeyType="done" placeholder={label} placeholderTextColor={colors.secondary} style={{minHeight:46,borderWidth:1,borderRadius:10,borderColor:colors.border,backgroundColor:colors.surface,color:colors.ink,padding:10}}/></View><Touch label={`Add ${label}`} onPress={add} style={{alignItems:'center',paddingHorizontal:14,backgroundColor:colors.accent}}><Txt style={{color:colors.onAccent,fontFamily:fonts.semibold}}>Add</Txt></Touch></View></View>;}

export function LanguagesField({items,onChange}:{items:CvLanguage[];onChange:(v:CvLanguage[])=>void}){const {colors}=useStudyTheme();
 return <View style={{gap:10}}>{items.map(l=><View key={l.id} style={{gap:6}}><View style={{flexDirection:'row',gap:8,alignItems:'flex-end'}}><View style={{flex:1}}><CvField label="Language" value={l.name} onChange={name=>onChange(items.map(x=>x.id===l.id?{...x,name}:x))}/></View><Touch label={`Remove ${l.name||'language'}`} onPress={()=>onChange(items.filter(x=>x.id!==l.id))} style={{alignItems:'center'}}><Icon name="trash" size={18}/></Touch></View>
  <View accessibilityRole="radiogroup" accessibilityLabel={`${l.name||'Language'} level`} style={{flexDirection:'row',gap:6}}>{(Object.keys(LEVELS) as LanguageLevel[]).map(level=><Touch key={level} label={LEVELS[level]} selected={l.level===level} onPress={()=>onChange(items.map(x=>x.id===l.id?{...x,level}:x))} style={{flex:1,alignItems:'center',borderWidth:1,borderColor:l.level===level?colors.accent:colors.border,backgroundColor:l.level===level?colors.mint:colors.surface}}><Txt style={{fontSize:13,fontFamily:l.level===level?fonts.semibold:fonts.regular}}>{LEVELS[level]}</Txt></Touch>)}</View></View>)}
  <Button title="Add language" secondary onPress={()=>onChange([...items,{id:randomUUID(),name:'',level:'good'}])}/></View>;}

export function KindToggle({kind,onChange}:{kind:CvKind;onChange:(k:CvKind)=>void}){const {colors}=useStudyTheme();return <View accessibilityRole="radiogroup" accessibilityLabel="Document type" style={{flexDirection:'row',padding:3,borderRadius:12,backgroundColor:colors.muted}}>{(['resume','cv'] as CvKind[]).map(k=>{const on=kind===k;return <Touch key={k} label={k==='cv'?'CV':'Resume'} selected={on} onPress={()=>onChange(k)} style={{minWidth:76,alignItems:'center',borderRadius:10,backgroundColor:on?colors.surface:'transparent'}}><Txt style={{fontSize:14,fontFamily:on?fonts.semibold:fonts.regular}}>{k==='cv'?'CV':'Resume'}</Txt></Touch>;})}</View>;}

export function AccentDots({value,onChange}:{value:AccentId;onChange:(a:AccentId)=>void}){const {colors}=useStudyTheme();return <View accessibilityRole="radiogroup" accessibilityLabel="Accent colour" style={{flexDirection:'row',justifyContent:'center',gap:6}}>{ACCENT_IDS.map(id=>{const on=value===id;return <Touch key={id} label={`${ACCENTS[id].name} accent`} selected={on} onPress={()=>onChange(id)} style={{alignItems:'center',borderRadius:22}}><View style={{width:32,height:32,borderRadius:16,borderWidth:2,borderColor:on?colors.ink:'transparent',alignItems:'center',justifyContent:'center'}}><View style={{width:22,height:22,borderRadius:11,backgroundColor:ACCENTS[id].fill,borderWidth:1,borderColor:'rgba(0,0,0,.12)'}}/></View></Touch>;})}</View>;}

export function StatusBadge({tone,text,onPress}:{tone:'ready'|'better'|'missing';text:string;onPress?:()=>void}){const {colors}=useStudyTheme();const missing=tone==='missing';const body=<View style={{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,padding:12,borderRadius:12,backgroundColor:missing?colors.warningMuted:colors.mint}}><Icon name={missing?'info':'check'} size={18} color={missing?colors.warningLabel:colors.success}/><Txt style={{fontSize:14,color:missing?colors.warningLabel:colors.ink,flexShrink:1}}>{text}</Txt></View>;return onPress?<Touch label={text} onPress={onPress}>{body}</Touch>:body;}

// Add a photo: gallery, camera, or a copy of the profile photo (spec §6.5).
export function PhotoSheet({visible,userId,hasPhoto,onClose,onPick}:{visible:boolean;userId:string;hasPhoto:boolean;onClose:()=>void;onPick:(value:string|null)=>Promise<void>}){
 const profile=useUserPhoto(visible?userId:null),[busy,setBusy]=useState(''),[error,setError]=useState('');
 const run=async(label:string,get:()=>Promise<string|null>)=>{setBusy(label);setError('');try{const value=await get();if(value!==null||label==='Remove photo'){await onPick(value);onClose();}}catch(e){setError(e instanceof Error?e.message:'The photo could not be added.');}finally{setBusy('');}};
 return <Dialog visible={visible} title="Add a photo" onClose={onClose} actions={<View style={{gap:8}}>
  <Button title="Choose from gallery" busy={busy==='gallery'} disabled={!!busy} onPress={()=>void run('gallery',()=>pickCvPhoto(false))}/>
  <Button title="Take photo" secondary busy={busy==='camera'} disabled={!!busy} onPress={()=>void run('camera',()=>pickCvPhoto(true))}/>
  <Button title="Use my profile photo" secondary busy={busy==='profile'} disabled={!!busy} onPress={()=>void run('profile',async()=>{const url=profile??await ownPhotoUrl(userId).catch(()=>{throw new Error('Connect to the internet to copy your profile photo.');});if(!url)throw new Error('You have no profile photo yet. Add one in Profile, or choose one from your gallery.');return copyProfilePhoto(url);})}/>
  {hasPhoto&&<Button title="Remove photo" danger disabled={!!busy} onPress={()=>void run('Remove photo',async()=>null)}/>}
  <Button title="Cancel" secondary disabled={!!busy} onPress={onClose}/>
  {!!error&&<Notice error>{error}</Notice>}</View>}>Pakistan and the Gulf often expect a photo. Many international employers prefer none.</Dialog>;
}
