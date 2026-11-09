import { View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Brand, Card, Screen, Touch, Txt } from '@/components/ui';
import { Icon, type IconName } from '@/components/icon';
import { useStudyTheme } from '@/theme/provider';
const groups: { title:string; rows:[string,string,IconName,string][] }[] = [
 {title:'Study',rows:[['My Courses','View and manage your courses','book','/courses'],['Study Notes','Lecture material by course','book','/notes'],['Daily Journal','Your private daily record','document','/journal'],['Exam Datesheet','View upcoming exams and preparation','calendar','/exams'],['Focus','Focus timer and study sessions','clock','/focus']]},
 {title:'Plan',rows:[['Deadlines','Tasks, assignments, and due dates','bell','/deadlines'],['Timetable','Classes and weekly schedule','calendar','/timetable']]},
 {title:'Wellness',rows:[['Wellness','Log workouts and how you feel','smile','/wellness']]},
 {title:'Money',rows:[['Hisaab','Plan your pocket money','wallet','/hisaab']]},
 {title:'Together',rows:[['Project Rooms','Work together on group projects','people','/rooms'],['Clubs','Your hobbies, together','smile','/clubs']]},
 {title:'Career',rows:[['Career Tracker','Track applications and opportunities','briefcase','/career'],['CV Maker','Create and manage CVs','document','/cv-list']]},
 {title:'Preferences',rows:[['Customize Navigation','Choose your bottom-navigation shortcuts','more','/customize-navigation'],['Settings','Account, notifications, privacy, and app preferences','settings','/settings']]},
];
export default function Workspace(){
 const {colors}=useStudyTheme();
 return <Screen tab="More" decorated={false}><Brand/><View style={{gap:7,marginBottom:24}}><Txt variant="title">Your workspace</Txt><Txt variant="muted" style={{fontSize:18}}>Everything else, in one place.</Txt></View>
  <View style={{gap:22}}>{groups.map(group=><View key={group.title} style={{gap:10}}><Txt variant="section">{group.title}</Txt><Card>{group.rows.map(([title,description,icon,href],index)=><Touch key={href} label={title} onPress={()=>router.navigate(href as Href)} style={{borderRadius:0,backgroundColor:['/notes','/journal'].includes(href)?colors.mint:colors.surface}}><View style={{flexDirection:'row',alignItems:'center',gap:14,padding:14,borderBottomWidth:index<group.rows.length-1?1:0,borderColor:colors.border}}><View style={{width:44,height:44,borderRadius:22,backgroundColor:colors.muted,alignItems:'center',justifyContent:'center'}}><Icon name={icon} size={25}/></View><View style={{flex:1,gap:3}}><Txt variant="section" style={{fontSize:20}}>{title}</Txt><Txt variant="muted" style={{fontSize:13}}>{description}</Txt></View><Icon name="chevron" size={18}/></View></Touch>)}</Card></View>)}</View>
 </Screen>;
}
