import { type ReactNode, forwardRef, useState } from 'react';
import { Image } from 'expo-image';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextStyle, type TextInputProps, type ViewStyle } from 'react-native';
import { Modal } from '@/components/modal';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, usePathname } from 'expo-router';
import { useStudyTheme } from '@/theme/provider';
import { fonts, layout } from '@/theme/tokens';
import { useFoundation } from '@/features/foundation/provider';
import { initials } from '@/features/foundation/model';
import { CapLogo, Icon, Orbit, type IconName } from './icon';
import { BottomTabs, useBarHide, useBarSpace, type TabName } from './bottom-bar';
import { useScrollFrames } from '@/lib/perf';
import { useOffline } from '@/lib/network';
import { canPull, refreshAll } from '@/lib/refresh';
import { isNetworkMessage, NOT_LOADED, quietText } from '@/lib/network-error';
import { useUserPhoto } from '@/features/profile/photos';

export function Txt({ children, variant='body', style, ...props }: React.ComponentProps<typeof Text> & { variant?: 'body'|'muted'|'small'|'label'|'title'|'section'|'brand'|'hero' }) {
  const { colors, textScale } = useStudyTheme();
  const serif = ['title','section','brand','hero'].includes(variant);
  // Headings use Plus Jakarta Sans, which is wider and has deeper descenders than a serif display face.
  const sizes = { body:16, muted:15, small:12, label:16, title:32, section:21, brand:24, hero:38 };
  const size = sizes[variant] * textScale;
  // Sizes a screen sets itself follow the text size setting too.
  const own = StyleSheet.flatten(style) ?? {};
  const fontSize = own.fontSize ? own.fontSize * textScale : size;
  const ownLine = own.lineHeight ? own.lineHeight * textScale : undefined;
  // A heading's line height never drops below what its descenders need, even if a screen sets less.
  const lineHeight = serif ? Math.max(ownLine ?? fontSize * 1.28, fontSize * 1.25) : ownLine ?? (own.fontSize ? undefined : size * 1.45);
  return <Text {...props} style={[{ color: variant === 'muted' || variant === 'small' ? colors.secondary : colors.ink, fontFamily: serif ? fonts.display : variant === 'label' ? fonts.semibold : fonts.regular, fontSize:size, lineHeight: serif ? size*1.28 : size*1.45, flexShrink:1 }, style, { fontSize, ...(lineHeight ? { lineHeight } : null) }]}>{children}</Text>;
}
// In a browser a mouse click also gives focus; the ring is only for the keyboard. Phones give focus only to a keyboard.
const byKeyboard = (target: unknown) => {
  if (Platform.OS !== 'web') return true;
  // Older Safari does not know :focus-visible and throws; then always show the ring.
  try { return !!(target as { matches?: (s: string) => boolean } | null)?.matches?.(':focus-visible'); } catch { return true; }
};
// role 'radio' and 'checkbox' are read with `checked`.
export function Touch({ children, onPress, onLongPress, label, hint, style, disabled, selected, expanded, testID, role='button', checked }: {children:ReactNode; onPress?:()=>void; onLongPress?:()=>void; label:string; hint?:string; style?:StyleProp<ViewStyle>; disabled?:boolean; selected?:boolean; expanded?:boolean; testID?:string; role?:'button'|'radio'|'checkbox'; checked?:boolean}) {
  const { colors }=useStudyTheme(); const [focus,setFocus]=useState(false);
  return <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{disabled:!!disabled, selected, expanded, checked}} aria-checked={checked} aria-selected={selected} aria-expanded={expanded} aria-disabled={!!disabled} disabled={disabled} onPress={onPress} onLongPress={onLongPress} onFocus={e=>setFocus(byKeyboard(e.target))} onBlur={()=>setFocus(false)} style={({pressed})=>[{minHeight:44,minWidth:44,borderRadius:12,justifyContent:'center',borderWidth:2,borderColor:focus?colors.focus:'transparent',opacity:pressed?.72:1},style]}>{children}</Pressable>;
}
// needsInternet: off while the phone is offline, with a small grey line under it (spec 030). Pass text to replace the default line.
export function Button({title,onPress,secondary=false,danger=false,busy=false,disabled:off=false,icon,needsInternet,style}: {title:string;onPress:()=>void;secondary?:boolean;danger?:boolean;busy?:boolean;disabled?:boolean;icon?:ReactNode;needsInternet?:boolean|string;style?:StyleProp<ViewStyle>}) {
  const { colors }=useStudyTheme(),offline=useOffline(),blocked=!!needsInternet&&offline,disabled=off||blocked;
  const button=<Touch label={title} onPress={onPress} disabled={disabled||busy} style={[{minHeight:50,backgroundColor:danger?colors.danger:secondary?colors.surface:colors.accent,borderColor:secondary?colors.border:'transparent',borderWidth:1,opacity:disabled?.55:1,paddingHorizontal:16,paddingVertical:12},style]}>
    <View style={styles.buttonContent}>{busy?<ActivityIndicator color={secondary?colors.ink:colors.onAccent}/>:icon}<Txt variant="label" style={{color:danger?'#FFFFFF':secondary?colors.ink:colors.onAccent,textAlign:'center'}}>{title}</Txt></View>
  </Touch>;
  return needsInternet?<View style={{gap:6}}>{button}{blocked&&<NeedsInternet text={typeof needsInternet==='string'?needsInternet:undefined}/>}</View>:button;
}
export function NeedsInternet({text='Needs internet.'}: {text?:string}) { return <Txt variant="small" style={{textAlign:'center'}}>{text}</Txt>; }
export function Card({children,style}: {children:ReactNode;style?:StyleProp<ViewStyle>}) {
  const {colors}=useStudyTheme();
  return <View style={[{borderColor:colors.border,borderWidth:1,borderRadius:layout.radius,backgroundColor:colors.surface,overflow:'hidden'},style]}>{children}</View>;
}
// With a userId, shows that student's photo when they have one and you may see it; initials otherwise.
export function Avatar({name,size=42,userId}: {name:string;size?:number;userId?:string|null}) {
  const {colors}=useStudyTheme();const value=initials(name),photo=useUserPhoto(userId);
  return <View style={{height:size,width:size,borderRadius:size/2,backgroundColor:colors.mint,alignItems:'center',justifyContent:'center',flexShrink:0,overflow:'hidden'}}>{value?<Txt style={{fontSize:size*.34,fontFamily:fonts.medium}}>{value}</Txt>:<Icon name="user" size={size*.48}/>}{!!photo&&<Image source={{uri:photo}} style={{position:'absolute',width:size,height:size}} contentFit="cover" transition={120} accessibilityIgnoresInvertColors/>}</View>;
}
export function Brand({back=false}: {back?:boolean}) {
  const {profile,account}=useFoundation();
  return <View style={styles.brand}>
    {back&&<Touch label="Back to Overview" onPress={()=>router.navigate('/overview')} style={{marginLeft:-12}}><Icon name="back"/></Touch>}
    <View style={{flexDirection:'row',gap:11,alignItems:'center',flex:1}}><CapLogo/><Txt variant="brand" accessibilityRole="header">Kaivo</Txt></View>
    <Touch label="Open profile" onPress={()=>router.push('/profile')}><Avatar name={profile?.name??''} userId={account?.id}/></Touch>
  </View>;
}
export function PageHeader({title,back,onCancel}: {title:string;back:()=>void;onCancel?:()=>void}) {
  return <View style={[styles.brand,{marginBottom:25}]}><Touch label="Back" onPress={back} style={{marginLeft:-12}}><Icon name="back"/></Touch><Txt variant="section" accessibilityRole="header" style={{flex:1}}>{title}</Txt>{onCancel&&<Touch label="Cancel" onPress={onCancel}><Txt>Cancel</Txt></Touch>}</View>;
}
export { BottomTabs } from './bottom-bar';
/** The star in its dark circle: the sign of Kaivo AI on the tab bar and on its own pages. */
export function AIStar({ size, off = false }: { size: number; off?: boolean }) {
  const { colors, isDark } = useStudyTheme();
  return <View style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: off ? colors.muted : colors.accent }}>
    <Icon name="sparkle" size={Math.round(size / 2)} color={off ? colors.secondary : isDark ? colors.onAccent : colors.mintStrong} filled />
  </View>;
}

/** Pull down to refresh. Every page has it, except where the student is writing (see canPull). Offline it ends at once. */
export function usePull(own?:()=>Promise<void>){
  const {colors}=useStudyTheme(),path=usePathname(),offline=useOffline(),[pulling,setPulling]=useState(false);
  // On Android the control is switched off, never taken away: ScrollView would rebuild the page and lose its place.
  const can=!!own||canPull(path);
  if(Platform.OS==='web'||(!can&&Platform.OS!=='android'))return undefined;
  const run=async()=>{setPulling(true);try{if(own)await own();else if(!offline)await refreshAll();}finally{setPulling(false);}};
  return <RefreshControl enabled={can} refreshing={pulling} tintColor={colors.ink} colors={[colors.accent]} progressBackgroundColor={colors.surface} onRefresh={()=>void run()}/>;
}
export function Screen({children,tab,footer,overlay,navigation,decorated=true,scrollPerf,onRefresh}: {children:ReactNode;onRefresh?:()=>Promise<void>;tab?:TabName;footer?:ReactNode;overlay?:ReactNode;navigation?:ReactNode;decorated?:boolean;scrollPerf?:string}) {
  const {colors}=useStudyTheme();const insets=useSafeAreaInsets();const frames=useScrollFrames(scrollPerf);
  // Buttons fixed at the bottom need the bar in its own place under them; everywhere else the page scrolls behind it.
  const pull=usePull(onRefresh),bar=useBarHide(),space=useBarSpace(),floats=!!tab&&!footer&&!navigation;
  return <View style={{flex:1,backgroundColor:colors.background,overflow:'hidden'}}>
    <View style={{flex:1,width:'100%',maxWidth:layout.maxWidth,alignSelf:'center',paddingTop:insets.top}}>
      {decorated&&<Orbit/>}
      <KeyboardAvoidingView style={{flex:1}} behavior="padding">
        <ScrollView {...frames} onScroll={floats?bar.onScroll:undefined} onContentSizeChange={bar.onSize} scrollEventThrottle={16} refreshControl={pull} keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingHorizontal:layout.inset,paddingTop:18,paddingBottom:floats?space+16:Math.max(28,insets.bottom+16),flexGrow:1}} showsVerticalScrollIndicator={false}>{children}</ScrollView>
        {footer&&<View style={{paddingHorizontal:layout.inset,paddingTop:10,paddingBottom:Math.max(insets.bottom,16),backgroundColor:colors.background}}>{footer}</View>}
        {overlay&&<View pointerEvents="box-none" style={{position:'absolute',top:0,left:0,right:0,bottom:floats?space:0}}>{overlay}</View>}
      </KeyboardAvoidingView>
      {navigation??(tab&&<BottomTabs active={tab} shift={floats?bar.shift:undefined}/>)}
    </View>
  </View>;
}
export function ListScreen<T>({data,renderItem,keyExtractor,header,footer,tab}: {data:readonly T[];renderItem:(item:T)=>ReactNode;keyExtractor:(item:T)=>string;header:ReactNode;footer?:ReactNode;tab:TabName}) {
  const {colors}=useStudyTheme();const insets=useSafeAreaInsets(),pull=usePull(),bar=useBarHide(),space=useBarSpace();
  return <View style={{flex:1,backgroundColor:colors.background,overflow:'hidden'}}><View style={{flex:1,width:'100%',maxWidth:layout.maxWidth,alignSelf:'center',paddingTop:insets.top}}><Orbit/><FlatList onScroll={bar.onScroll} onContentSizeChange={bar.onSize} scrollEventThrottle={16} refreshControl={pull} data={data} keyExtractor={keyExtractor} renderItem={({item})=><View style={{marginBottom:16}}>{renderItem(item)}</View>} ListHeaderComponent={<View style={{paddingBottom:16}}>{header}</View>} ListFooterComponent={footer?<View>{footer}</View>:null} contentContainerStyle={{paddingHorizontal:layout.inset,paddingTop:18,paddingBottom:space+16}} keyboardShouldPersistTaps="handled" initialNumToRender={8} maxToRenderPerBatch={10} windowSize={7}/><BottomTabs active={tab} shift={bar.shift}/></View></View>;
}
export function Row({icon,title,detail,trailing,onPress,last=false,disabled=false,value}: {icon?:IconName;title:string;detail?:string;trailing?:ReactNode;onPress?:()=>void;last?:boolean;disabled?:boolean;value?:string}) {
  const {colors}=useStudyTheme();
  const content=<View style={{flexDirection:'row',alignItems:'center',gap:16,paddingVertical:13,paddingHorizontal:15,minHeight:58}}>
    {icon&&<Icon name={icon} size={23}/>}<View style={{flex:1,gap:2}}><Txt style={{fontSize:15}}>{title}</Txt>{detail&&<Txt variant="muted" style={{fontSize:13}}>{detail}</Txt>}</View>{!!value&&<Txt variant="muted" numberOfLines={1} style={{fontSize:14,textAlign:'right',flexShrink:1,maxWidth:'50%'}}>{value}</Txt>}{trailing??(onPress?<Icon name="chevron" size={18}/>:null)}
  </View>;
  return <View style={{borderBottomWidth:last?0:1,borderBottomColor:colors.border}}>{onPress?<Touch label={value?`${title}, ${value}`:title} onPress={onPress} disabled={disabled}>{content}</Touch>:content}</View>;
}
export const Field=forwardRef<TextInput,TextInputProps & {label:string;error?:string;hint?:string}>(function Field({label,error,hint,style,...props},ref) {
  const {colors,textScale}=useStudyTheme();const [focus,setFocus]=useState(false);
  return <View style={{gap:7}}><Txt variant="label">{label}</Txt><TextInput ref={ref} accessibilityLabel={label} {...props} onFocus={e=>{setFocus(true);props.onFocus?.(e);}} onBlur={e=>{setFocus(false);props.onBlur?.(e);}} placeholderTextColor={colors.secondary} selectionColor={colors.mintStrong} style={[{minHeight:52,borderWidth:1,borderColor:error?colors.danger:focus?colors.focus:colors.border,borderRadius:11,paddingHorizontal:14,paddingVertical:12,fontSize:17*textScale,fontFamily:fonts.regular,color:colors.ink,backgroundColor:colors.surface},style]}/>{error?<Txt accessibilityRole="alert" style={{fontSize:13,color:colors.danger}}>{error}</Txt>:hint?<Txt variant="small">{hint}</Txt>:null}</View>;
});
// A connection problem is never a red box: it becomes one small grey line, so a failed action is still visible (spec 030).
export function Notice({children,error=false}: {children:ReactNode;error?:boolean}) {
  const {colors}=useStudyTheme();
  if(isNetworkMessage(children))return <Txt variant="small" accessibilityLiveRegion="polite">{quietText(children as string)}</Txt>;
  return <View style={{padding:13,borderRadius:12,backgroundColor:error?colors.dangerSurface:colors.mint,flexDirection:'row',gap:10,alignItems:'flex-start'}}><Icon name={error?'bell':'shield'} size={19} color={error?colors.danger:colors.success}/><Txt accessibilityRole={error?'alert':undefined} style={{flex:1,fontSize:13,color:error?colors.danger:colors.ink}}>{children}</Txt></View>;
}
/** Where a screen shows both load and action errors. A load that only lacked a connection (NOT_LOADED) is silent over older content and one quiet sentence without it. */
export function LoadError({error,loaded}: {error:string;loaded:boolean}) {
  if(!error)return null;
  if(error!==NOT_LOADED)return <Notice error>{error}</Notice>;
  return loaded?null:<Txt variant="muted">{NOT_LOADED}</Txt>;
}
export function Dialog({visible,title,children,onClose,actions}: {visible:boolean;title:string;children:ReactNode;onClose:()=>void;actions:ReactNode}) {
  const {colors}=useStudyTheme();
  return <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}><View style={{flex:1,backgroundColor:'#06152188',justifyContent:'center',padding:22}}><View accessibilityViewIsModal style={{width:'100%',maxWidth:420,alignSelf:'center',maxHeight:'90%',borderRadius:20,backgroundColor:colors.surface}}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:22,gap:16}}><Txt variant="section" accessibilityRole="header">{title}</Txt><Txt variant="muted">{children}</Txt>{actions}</ScrollView></View></View></Modal>;
}
export const styles=StyleSheet.create({
  brand:{flexDirection:'row',alignItems:'center',gap:8,marginBottom:24,minHeight:44},
  buttonContent:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:11},
  stack:{gap:18}, section:{gap:8,marginTop:18}, row:{flexDirection:'row',alignItems:'center',gap:12},
});
export const titleStyle:TextStyle={marginBottom:18};
