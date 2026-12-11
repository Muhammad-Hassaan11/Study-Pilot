import {useEffect,useState} from 'react';
import {Animated,Image,Keyboard,KeyboardAvoidingView,PanResponder,Platform,ScrollView,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {router,useLocalSearchParams} from 'expo-router';
import {randomUUID} from 'expo-crypto';
import {Button,Card,Notice,Screen,Touch,Txt} from '@/components/ui';
import {Icon} from '@/components/icon';
import {fonts,layout} from '@/theme/tokens';
import {useStudyTheme} from '@/theme/provider';
import {useFoundation} from '@/features/foundation/provider';
import {ChipsField,CvField,CvHeader,EntryList,ToggleRow,LanguagesField,PhotoSheet,SaveStatus,useCvDraft,type EntryKey} from '@/features/cv/components';
import {CvDocument} from '@/features/cv/document';
import {cvCompletion,hiddenWithContent,sectionsFor,type Cv,type CvSection} from '@/features/cv/model';
import {renderCv} from '@/features/cv/templates';

// Height of the sheet's header (handle, progress, tabs): what stays visible when it is pulled all the way down.
const HEADER=120;
// The sheet's motion: its top edge (0 = full form) follows the finger, then springs to the nearest stop,
// helped by the flick speed. Kept outside render so the gesture never reads render state.
function sheetMotion(){
 const top=new Animated.Value(0),box={pos:0,from:0,stops:[0,0,0],placed:false,before:-1};
 const clamp=(v:number)=>Math.max(box.stops[0],Math.min(box.stops[2],v));
 const settle=(target:number,animate=true)=>{box.pos=target;if(animate)Animated.spring(top,{toValue:target,useNativeDriver:false,bounciness:0,speed:16}).start();else top.setValue(target);};
 const drag=PanResponder.create({
  onStartShouldSetPanResponder:()=>false,
  // Take over from the tabs once the finger clearly moves up or down.
  onMoveShouldSetPanResponderCapture:(_,g)=>Math.abs(g.dy)>5&&Math.abs(g.dy)>Math.abs(g.dx),
  onPanResponderGrant:()=>{top.stopAnimation(v=>{box.from=v;});return true;},
  onPanResponderMove:(_,g)=>top.setValue(clamp(box.from+g.dy)),
  onPanResponderTerminationRequest:()=>false,onShouldBlockNativeResponder:()=>true,
  onPanResponderRelease:(_,g)=>{const aim=clamp(box.from+g.dy+g.vy*160);settle(box.stops.reduce((a,b)=>Math.abs(b-aim)<Math.abs(a-aim)?b:a));},
 });
 // The first measure puts the sheet halfway; later size changes (the keyboard) keep where it is.
 const setStops=(stops:number[])=>{box.stops=stops;if(!box.placed&&stops[2]>0){box.placed=true;settle(stops[1],false);}else if(box.pos>stops[2])settle(stops[2],false);};
 // While typing the form takes the whole area; closing the keyboard puts the sheet back where it was.
 const keyboard=(open:boolean)=>{if(open){if(box.before<0)box.before=box.pos;settle(0);}else if(box.before>=0){settle(box.before);box.before=-1;}};
 const position=()=>box.pos;
 return {top,drag,settle,setStops,position,keyboard};
}
const TABS=['Personal','Education','Experience','Skills','More'] as const;
type Tab=typeof TABS[number];
const MORE_LABELS:Partial<Record<CvSection,string>>={projects:'Projects',certificates:'Certificates',awards:'Awards',interests:'Interests',references:'References',custom:'Other sections'};

// Your details (spec §6.2): the live document behind a bottom sheet of tabs. The sheet follows the
// finger and settles at the nearest of three heights: full form, half, or down to its header so the
// whole document shows. Saves about a second after each edit.
export default function CvBuilder(){
 const {account}=useFoundation(),owner=account?.id??'',{id,tab:start}=useLocalSearchParams<{id:string;tab?:string}>(),{colors}=useStudyTheme(),insets=useSafeAreaInsets();
 const draft=useCvDraft(owner,id),cv=draft.cv;
 const [tab,setTab]=useState<Tab>(start==='education'?'Education':'Personal'),[area,setArea]=useState({w:0,h:0}),[sheet,setSheet]=useState(false);
 // Sheet top, measured from the top of the area: 0 = full form, max = only the sheet header shows.
 const [{top,drag,settle,setStops,position,keyboard}]=useState(sheetMotion),[typing,setTyping]=useState(false);
 const max=Math.max(0,area.h-HEADER),mid=Math.round(area.h*0.42);
 useEffect(()=>{setStops([0,mid,max]);},[mid,max,setStops]);
 useEffect(()=>{const show=Keyboard.addListener('keyboardDidShow',()=>{setTyping(true);keyboard(true);}),hide=Keyboard.addListener('keyboardDidHide',()=>{setTyping(false);keyboard(false);});return()=>{show.remove();hide.remove();};},[keyboard]);
 if(!cv)return <Screen decorated={false}><CvHeader title="Your details"/>{draft.error?<Notice error>{draft.error}</Notice>:<Notice>Loading…</Notice>}</Screen>;
 const at=TABS.indexOf(tab),progress=cvCompletion(cv),word=cv.kind==='cv'?'CV':'resume';
 const leave=async(path:'back'|'/cv-style'|'/cv-preview'|'/cv-improve')=>{await draft.flush();if(path==='back')router.back();else if(path==='/cv-style')router.push({pathname:path,params:{id:cv.id,return:'1'}});else router.push({pathname:path,params:{id:cv.id}});};
 const move=(d:-1|1)=>{void draft.flush();const n=at+d;if(n<0)void leave('/cv-style');else if(n>=TABS.length)void leave('/cv-preview');else setTab(TABS[n]);};
 // Tapping the handle steps: down → half → full → half.
 const cycle=()=>settle(position()>=max-1||position()<=1?mid:0);
 const docWidth=Math.min(area.w-24,460);
 return <View style={{flex:1,backgroundColor:colors.background,paddingTop:insets.top}}>
  <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={{flex:1,width:'100%',maxWidth:layout.maxWidth,alignSelf:'center'}}>
   <View style={{paddingHorizontal:layout.inset,paddingTop:18}}><CvHeader title="Your details" onBack={()=>void leave('back')} right="Look" onRight={()=>void leave('/cv-style')}/></View>
   <View style={{flex:1,overflow:'hidden'}} onLayout={e=>setArea({w:e.nativeEvent.layout.width,h:e.nativeEvent.layout.height})}>
    <View style={{flex:1}}>
     <ScrollView contentContainerStyle={{alignItems:'center',paddingTop:4,paddingBottom:HEADER+24}} showsVerticalScrollIndicator={false}>
      {docWidth>0&&<CvDocument html={renderCv(cv,{photo:draft.photo,placeholders:true}).html} width={docWidth} gap={12} label={`Live preview of your ${word}`}/>}
     </ScrollView>
     {/* The document is dimmed with an overlay, never by fading the WebView itself (that blanks it on Android). */}
     {area.h>0&&<Animated.View pointerEvents="none" style={{position:'absolute',top:0,bottom:0,left:0,right:0,backgroundColor:colors.background,opacity:top.interpolate({inputRange:[0,mid,max||1],outputRange:[.65,.45,0],extrapolate:'clamp'})}}/>}
    </View>
    {area.h>0&&<Animated.View style={{position:'absolute',left:8,right:8,bottom:0,top,backgroundColor:colors.surface,borderTopLeftRadius:24,borderTopRightRadius:24,borderWidth:1,borderBottomWidth:0,borderColor:colors.border,shadowColor:'#000',shadowOpacity:.14,shadowRadius:14,shadowOffset:{width:0,height:-2},elevation:8,overflow:'hidden'}}>
     <View {...drag.panHandlers}>
      <Touch label="Resize the form" onPress={cycle} style={{alignItems:'center',justifyContent:'center',minHeight:34,borderRadius:0}}><View style={{width:56,height:6,borderRadius:3,backgroundColor:colors.secondary,opacity:.5}}/></Touch>
      <View style={{paddingHorizontal:16}}><View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8}}><Txt variant="small">{progress.percent}% complete</Txt><SaveStatus compact state={draft.state} onRetry={()=>void draft.flush()}/></View><View style={{height:6,borderRadius:3,backgroundColor:colors.border,marginTop:5,overflow:'hidden'}}><View style={{height:6,width:`${progress.percent}%`,backgroundColor:colors.success}}/></View></View>
      <View accessibilityRole="tablist" style={{flexDirection:'row',borderBottomWidth:1,borderBottomColor:colors.border,marginTop:6}}>{TABS.map(t=>{const on=t===tab;return <Touch key={t} label={t} selected={on} onPress={()=>{void draft.flush();setTab(t);if(position()>=max-1)settle(mid);}} style={{flex:1,alignItems:'center',borderRadius:0,borderBottomWidth:2,borderBottomColor:on?colors.accent:'transparent'}}><Txt numberOfLines={1} adjustsFontSizeToFit style={{fontSize:13,fontFamily:on?fonts.semibold:fonts.regular,color:on?colors.ink:colors.secondary}}>{t}</Txt></Touch>;})}</View>
     </View>
     <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:16,gap:12,paddingBottom:40}}>
      {tab==='Personal'&&<Personal cv={cv} photo={draft.photo} edit={draft.edit} onPhoto={()=>setSheet(true)} onImprove={()=>void leave('/cv-improve')}/>}
      {tab==='Education'&&<EntryList kind="education" items={cv.education} onChange={education=>draft.edit({education})}/>}
      {tab==='Experience'&&<EntryList kind="experience" items={cv.experience} onChange={experience=>draft.edit({experience})} onImprove={()=>void leave('/cv-improve')}/>}
      {tab==='Skills'&&<><Txt variant="label">Skills</Txt><ChipsField label="Add a skill" items={cv.skills} onChange={skills=>draft.edit({skills})}/><Txt variant="label" style={{marginTop:8}}>Languages</Txt><LanguagesField items={cv.languages} onChange={languages=>draft.edit({languages})}/></>}
      {tab==='More'&&<More cv={cv} edit={draft.edit} onImprove={()=>void leave('/cv-improve')}/>}
     </ScrollView>
    </Animated.View>}
   </View>
   {/* Hidden while typing so the form gets the room; Android already resizes the window for the keyboard. */}
   {!typing&&<View style={{gap:6,paddingHorizontal:layout.inset,paddingTop:10,paddingBottom:Math.max(insets.bottom,16),backgroundColor:colors.background,borderTopWidth:1,borderTopColor:colors.border}}>
    <View style={{flexDirection:'row',gap:10}}><View style={{flex:1}}><Button title="Back" secondary onPress={()=>move(-1)}/></View><View style={{flex:1}}><Button title={at===TABS.length-1?'Preview':'Next'} onPress={()=>move(1)}/></View></View>
   </View>}
  </KeyboardAvoidingView>
  <PhotoSheet visible={sheet} userId={owner} hasPhoto={!!draft.photo} onClose={()=>setSheet(false)} onPick={draft.setPhoto}/>
 </View>;
}

function Personal({cv,photo,edit,onPhoto,onImprove}:{cv:Cv;photo:string|null;edit:(c:Partial<Cv>)=>void;onPhoto:()=>void;onImprove:()=>void}){const {colors}=useStudyTheme();
 return <>{cv.photo.on&&<View style={{flexDirection:'row',alignItems:'center',gap:12}}>{photo?<Image source={{uri:photo}} accessibilityLabel="Your CV photo" style={{width:56,height:56,borderRadius:28}}/>:<View style={{width:56,height:56,borderRadius:28,backgroundColor:colors.mint,alignItems:'center',justifyContent:'center'}}><Icon name="user" size={22}/></View>}<Touch label={photo?'Change photo':'Add a photo'} onPress={onPhoto}><Txt style={{fontFamily:fonts.semibold,color:colors.accent}}>{photo?'Change photo':'Add a photo'}</Txt></Touch></View>}
  <CvField label="Full name" value={cv.name} onChange={name=>edit({name})}/>
  <CvField label="Headline, for example BS Computer Science student" value={cv.headline} onChange={headline=>edit({headline})}/>
  <CvField label="Email" value={cv.email} keyboard="email-address" onChange={email=>edit({email})}/>
  <CvField label="Phone" value={cv.phone} keyboard="phone-pad" onChange={phone=>edit({phone})}/>
  <CvField label="Location" value={cv.location} onChange={location=>edit({location})}/>
  <CvField label="LinkedIn profile" value={cv.linkedin} keyboard="url" onChange={linkedin=>edit({linkedin})}/>
  <CvField label="GitHub profile (optional)" value={cv.github} keyboard="url" onChange={github=>edit({github})}/>
  <ToggleRow label="Portfolio website" value={cv.portfolioOn} onChange={portfolioOn=>edit({portfolioOn})}/>
  {cv.portfolioOn&&<CvField label="Portfolio website (https://…)" value={cv.website} keyboard="url" onChange={website=>edit({website})}/>}
  <CvField label="Summary" value={cv.summary} multiline onChange={summary=>edit({summary})}/>
  {!!cv.summary.trim()&&<Touch label="Improve summary with AI" onPress={onImprove} style={{alignSelf:'flex-start'}}><Txt style={{fontFamily:fonts.semibold,color:colors.accent}}>Improve with AI</Txt></Touch>}
  <CvField label="Document name (only you see this)" value={cv.title} onChange={title=>edit({title})}/></>;}

// Projects and the extra sections. Resumes show fewer; the rest are one tap away and never deleted (FR-003).
function More({cv,edit,onImprove}:{cv:Cv;edit:(c:Partial<Cv>)=>void;onImprove:()=>void}){
 const {colors}=useStudyTheme(),kindShows=sectionsFor(cv.kind),[open,setOpen]=useState<CvSection|null>('projects'),hidden=hiddenWithContent(cv);
 const available=(Object.keys(MORE_LABELS) as CvSection[]).filter(s=>kindShows.includes(s)||cv.extra.includes(s));
 const extraOptions=(Object.keys(MORE_LABELS) as CvSection[]).filter(s=>!available.includes(s));
 const body=(s:CvSection)=>s==='interests'?<ChipsField label="Add an interest" items={cv.interests} onChange={interests=>edit({interests})}/>
  :s==='references'?<View style={{gap:10}}><ToggleRow label="Show references on my CV" value={cv.references.on} onChange={on=>edit({references:{...cv.references,on}})}/>{cv.references.on&&<ToggleRow label="Just say “Available on request”" value={cv.references.onRequest} onChange={onRequest=>edit({references:{...cv.references,onRequest}})}/>}{cv.references.on&&!cv.references.onRequest&&<EntryList kind="references" items={cv.references.entries} onChange={entries=>edit({references:{...cv.references,entries}})}/>}</View>
  :s==='custom'?<View style={{gap:10}}>{cv.custom.map(item=><Card key={item.id} style={{padding:10,gap:8}}><CvField label="Section title" value={item.title} onChange={title=>edit({custom:cv.custom.map(x=>x.id===item.id?{...x,title}:x)})}/><CvField label="Section text" value={item.body} multiline onChange={b=>edit({custom:cv.custom.map(x=>x.id===item.id?{...x,body:b}:x)})}/><Button title={`Remove ${item.title||'section'}`} secondary onPress={()=>edit({custom:cv.custom.filter(x=>x.id!==item.id)})}/></Card>)}<Button title="Add a section" secondary onPress={()=>edit({custom:[...cv.custom,{id:randomUUID(),title:'',body:''}]})}/></View>
  :<EntryList kind={s as EntryKey} items={cv[s as 'projects']} onChange={items=>edit({[s]:items})} onImprove={s==='projects'?onImprove:undefined}/>;
 return <View style={{gap:10}}>
  {hidden.map(s=><Notice key={s}>{MORE_LABELS[s]??s} is hidden in a resume. <Txt onPress={()=>edit({extra:[...cv.extra,s]})} style={{textDecorationLine:'underline'}}>Show it anyway</Txt></Notice>)}
  {available.map(s=><Card key={s} style={{padding:0}}><Touch label={`${MORE_LABELS[s]}, ${open===s?'collapse':'expand'}`} onPress={()=>setOpen(open===s?null:s)} style={{flexDirection:'row',alignItems:'center',padding:12,borderRadius:0}}><Txt style={{flex:1,fontFamily:fonts.semibold,fontSize:15}}>{MORE_LABELS[s]}</Txt><View style={{transform:[{rotate:open===s?'180deg':'0deg'}]}}><Icon name="down" size={18} color={colors.secondary}/></View></Touch>{open===s&&<View style={{padding:12,paddingTop:0}}>{body(s)}</View>}</Card>)}
  {extraOptions.length>0&&<View style={{gap:6}}><Txt variant="small">Show more sections</Txt><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{extraOptions.map(s=><Touch key={s} label={`Show ${MORE_LABELS[s]}`} onPress={()=>{edit({extra:[...cv.extra,s]});setOpen(s);}} style={{paddingHorizontal:12,borderRadius:999,borderWidth:1,borderColor:colors.border}}><Txt style={{fontSize:13}}>+ {MORE_LABELS[s]}</Txt></Touch>)}</View></View>}
 </View>;
}
