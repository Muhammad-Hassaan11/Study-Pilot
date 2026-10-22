import {View} from 'react-native';
import {router} from 'expo-router';
import {Icon} from '@/components/icon';
import {Touch,Txt} from '@/components/ui';
import {useStudyTheme} from '@/theme/provider';
export function CvHeader({title,right,onRight,onBack}:{title:string;right?:string;onRight?:()=>void;onBack?:()=>void}){const {colors}=useStudyTheme();return <View style={{flexDirection:'row',alignItems:'center',gap:16,minHeight:60,marginBottom:18}}><Touch label="Back" onPress={onBack??(()=>router.back())}><Icon name="back"/></Touch><Txt variant="section" accessibilityRole="header" numberOfLines={2} style={{flex:1,fontSize:27}}>{title}</Txt>{right&&<Touch label={right} onPress={onRight} style={{paddingHorizontal:4}}><Txt style={{color:colors.ink}}>{right}</Txt></Touch>}</View>;}
export function CvPill({label,selected,onPress}:{label:string;selected:boolean;onPress:()=>void}){const {colors}=useStudyTheme();return <Touch label={label} selected={selected} onPress={onPress} style={{flex:1,minHeight:49,alignItems:'center',backgroundColor:selected?colors.accent:colors.surface,borderColor:colors.border,borderWidth:selected?0:1}}><Txt variant="label" style={{color:selected?colors.onAccent:colors.ink}}>{label}</Txt></Touch>;}
