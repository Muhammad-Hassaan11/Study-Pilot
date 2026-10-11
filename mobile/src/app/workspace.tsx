import { useStudy } from '@/features/study/provider';
import { View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Avatar, Brand, Card, Screen, Touch, Txt } from '@/components/ui';
import { Icon, Orbit } from '@/components/icon';
import { destinations } from '@/features/foundation/model';
import { useFoundation } from '@/features/foundation/provider';
import { useStudyTheme } from '@/theme/provider';

export default function Workspace(){
  const study=useStudy();
  const {profile,lastDestination,academicDestination}=useFoundation();const {colors}=useStudyTheme();
  return <Screen tab="More"><Brand back/><View style={{marginTop:7,marginBottom:25,gap:7}}><Txt variant="title" accessibilityRole="header">Your workspace</Txt><Txt variant="muted" style={{fontSize:18}}>All your study tools in one place.</Txt></View>
    <View style={{gap:8}}>{destinations.map(item=>{
      const selected=lastDestination===item.id;
      const title=item.id==='focus'?(study.session?'Resume focus':'Start focus'):item.title;
      const content=<View style={{flexDirection:'row',alignItems:'center',gap:20,paddingVertical:15,paddingHorizontal:18,minHeight:62}}><Icon name={item.icon} size={28}/><Txt variant="label" style={{flex:1,fontSize:18}}>{title}</Txt>{item.available?<>{selected&&<View style={{height:8,width:8,borderRadius:4,backgroundColor:colors.ink}}/>}<Icon name="chevron" size={19}/></>:<Txt variant="small" style={{fontSize:10}}>SOON</Txt>}</View>;
      return <Card key={item.id} style={{backgroundColor:selected?colors.mint:colors.surface,opacity:item.available?1:.58}}>{item.available?<Touch label={title} selected={selected} onPress={()=>router.navigate((item.id==='attendance'?'/'+academicDestination:item.href) as Href)}>{content}</Touch>:<View accessibilityLabel={item.title+', coming soon'}>{content}</View>}</Card>;
    })}</View>
    <View style={{marginTop:22,borderTopWidth:1,borderColor:colors.border,paddingTop:16}}><Touch label="Open profile" onPress={()=>router.push('/profile')}><View style={{flexDirection:'row',gap:16,alignItems:'center',paddingVertical:3}}><Avatar name={profile?.name??''} size={56}/><View style={{flex:1,gap:2}}><Txt variant="label">{profile?.name||'Your profile'}</Txt><Txt variant="muted">Student workspace</Txt></View></View></Touch></View>
    <View style={{flex:1,minHeight:35}}><Orbit bottom/></View>
  </Screen>;
}
