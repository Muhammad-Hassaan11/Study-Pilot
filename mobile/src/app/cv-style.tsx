import {useEffect,useMemo,useRef,useState} from 'react';
import {FlatList,Switch,View} from 'react-native';
import {router,useLocalSearchParams} from 'expo-router';
import {Button,Notice,Screen,Touch,Txt} from '@/components/ui';
import {Icon} from '@/components/icon';
import {fonts} from '@/theme/tokens';
import {useStudyTheme} from '@/theme/provider';
import {useFoundation} from '@/features/foundation/provider';
import {AccentDots,CvHeader,KindToggle,PhotoSheet,useCvDraft} from '@/features/cv/components';
import {CvDocument} from '@/features/cv/document';
import {setKind,type AccentId,type CvKind} from '@/features/cv/model';
import {TEMPLATES,renderCv,type TemplateInfo} from '@/features/cv/templates';

type Filter='all'|'photo'|'ats';
const FILTERS:[Filter,string][]=[['all','All'],['photo','With photo'],['ats','ATS-friendly']];

// Choose your look (spec §6.1): kind, photo, template and accent, previewed with the student's own details.
export default function CvStyle(){
 const {account}=useFoundation(),owner=account?.id??'',{id,return:back}=useLocalSearchParams<{id:string;return?:string}>(),{colors}=useStudyTheme();
 const draft=useCvDraft(owner,id),cv=draft.cv;
 const [filter,setFilter]=useState<Filter>('all'),[width,setWidth]=useState(0),[sheet,setSheet]=useState(false),[busy,setBusy]=useState(false);
 const list=useRef<FlatList<TemplateInfo>>(null);
 const shown=useMemo(()=>TEMPLATES.filter(t=>filter==='all'||(filter==='photo'?t.photoSlot:t.ats)),[filter]);
 const item=Math.round(width*0.7),side=(width-item)/2;
 // Keep the saved template selected when the screen opens or the filter changes.
 const selected=cv?shown.findIndex(t=>t.id===cv.design.template):-1,index=Math.max(0,selected);
 useEffect(()=>{if(!cv)return;if(selected<0)draft.edit({design:{...cv.design,template:shown[0].id}});requestAnimationFrame(()=>list.current?.scrollToOffset({offset:index*item,animated:false}));},[shown,item,!!cv]);// eslint-disable-line react-hooks/exhaustive-deps
 if(!cv)return <Screen decorated={false}><CvHeader title="Choose your look"/>{draft.error?<Notice error>{draft.error}</Notice>:<Notice>Loading…</Notice>}</Screen>;
 const go=(i:number)=>{const n=Math.max(0,Math.min(shown.length-1,i));list.current?.scrollToOffset({offset:n*item,animated:true});draft.edit({design:{...cv.design,template:shown[n].id}});};
 const togglePhoto=(on:boolean)=>{if(on&&!draft.photo){setSheet(true);return;}draft.edit({photo:{on,updatedAt:Date.now()}});};
 const done=async()=>{setBusy(true);await draft.flush();setBusy(false);if(back)router.back();else router.replace({pathname:'/cv-builder',params:{id:cv.id}});};
 const current=shown[index]??shown[0];
 return <Screen decorated={false} footer={<Button title="Use this template" busy={busy} onPress={()=>void done()}/>}>
  <CvHeader title="Choose your look"/>
  <View style={{gap:16}}>
   <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12}}>
    <KindToggle kind={cv.kind} onChange={(k:CvKind)=>draft.edit(setKind(cv,k))}/>
    <View style={{flexDirection:'row',alignItems:'center',gap:8}}><Txt style={{fontSize:15}}>Photo</Txt><Switch accessibilityLabel="Photo" value={cv.photo.on} onValueChange={togglePhoto} trackColor={{true:colors.accent,false:colors.border}} thumbColor={colors.surface}/></View>
   </View>
   {cv.photo.on&&!!draft.photo&&<Touch label="Change photo" onPress={()=>setSheet(true)} style={{alignSelf:'flex-end',marginTop:-10}}><Txt variant="small" style={{color:colors.accent,fontFamily:fonts.semibold}}>Change photo</Txt></Touch>}
   <View onLayout={e=>setWidth(e.nativeEvent.layout.width)}>
    {width>0&&<FlatList ref={list} data={shown} horizontal keyExtractor={t=>t.id} showsHorizontalScrollIndicator={false} snapToInterval={item} decelerationRate="fast" // Keep every template mounted: Android blanks a WebView that is detached or remounted while swiping.
     initialNumToRender={TEMPLATES.length} windowSize={21} removeClippedSubviews={false}
     contentContainerStyle={{paddingHorizontal:side}} getItemLayout={(_,i)=>({length:item,offset:item*i,index:i})}
     onMomentumScrollEnd={e=>{const i=Math.round(e.nativeEvent.contentOffset.x/item);if(i!==index)go(i);}}
     renderItem={({item:t,index:i})=><View style={{width:item,paddingHorizontal:8}}>
      <CvDocument html={renderCv({...cv,design:{...cv.design,template:t.id}},{photo:draft.photo,sample:true}).html} width={item-16} firstPageOnly label={`${t.name}, template ${i+1} of ${shown.length}${i===index?', selected':''}`} style={{borderRadius:8,backgroundColor:'#FFFFFF',borderWidth:1,borderColor:colors.border}}/>
      {/* Dim the side templates with an overlay: changing a WebView's own opacity blanks it on Android. */}
      {i!==index&&<View pointerEvents="none" style={{position:'absolute',top:0,bottom:0,left:8,right:8,borderRadius:8,backgroundColor:colors.background,opacity:.45}}/>}
     </View>}/>}
    {width>0&&<><Arrow side="left" disabled={index===0} onPress={()=>go(index-1)}/><Arrow side="right" disabled={index===shown.length-1} onPress={()=>go(index+1)}/></>}
   </View>
   <View style={{alignItems:'center',gap:8}}>
    <Txt style={{fontFamily:fonts.semibold,fontSize:16}}>{current.name}{current.ats?' · ATS-friendly':''}</Txt>
    <View style={{flexDirection:'row',gap:6}} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>{shown.map((t,i)=><View key={t.id} style={{width:i===index?16:6,height:6,borderRadius:3,backgroundColor:i===index?colors.ink:colors.border}}/>)}</View>
   </View>
   <View accessibilityRole="radiogroup" accessibilityLabel="Filter templates" style={{flexDirection:'row',justifyContent:'center',gap:8,flexWrap:'wrap'}}>
    {FILTERS.map(([f,label])=>{const on=filter===f;return <Touch key={f} label={label} selected={on} onPress={()=>setFilter(f)} style={{paddingHorizontal:16,borderRadius:999,backgroundColor:on?colors.accent:colors.mint}}><Txt style={{fontSize:14,fontFamily:fonts.medium,color:on?colors.onAccent:colors.ink}}>{label}</Txt></Touch>;})}
   </View>
   <AccentDots value={cv.design.accent} onChange={(accent:AccentId)=>draft.edit({design:{...cv.design,accent}})}/>
  </View>
  <PhotoSheet visible={sheet} userId={owner} hasPhoto={!!draft.photo} onClose={()=>setSheet(false)} onPick={draft.setPhoto}/>
 </Screen>;
}

function Arrow({side,disabled,onPress}:{side:'left'|'right';disabled:boolean;onPress:()=>void}){const {colors}=useStudyTheme();return <Touch label={side==='left'?'Previous template':'Next template'} disabled={disabled} onPress={onPress} style={{position:'absolute',top:'45%',[side]:0,width:44,height:44,borderRadius:22,alignItems:'center',backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border,opacity:disabled?.35:1}}><View style={{transform:[{rotate:side==='left'?'0deg':'180deg'}]}}><Icon name="back" size={18}/></View></Touch>;}
