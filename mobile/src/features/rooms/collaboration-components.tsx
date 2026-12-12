import { NOT_LOADED } from '@/lib/network-error';
import {useState} from 'react';
import { View,useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import * as Linking from 'expo-linking';
import { Button, Card, Notice, Touch, Txt } from '@/components/ui';
import {MemberAvatar,MemberStack,RoomActions,RoomIconButton,useRoomColors} from './presentation';
import { Icon, type IconName } from '@/components/icon';
import { fonts } from '@/theme/tokens';
import { useStudyTheme } from '@/theme/provider';
import { usePlannerClock } from '../planner/clock';
import { exactDue } from '../planner/time';
import { useRoomCollection } from './collaboration-provider';
import { safeUrl, upcomingReminders, type Reminder } from './collaboration';
import type { Room } from './model';
export function RoomTabs({ room, active }: {
    room: string;
    active: 'Board' | 'Library' | 'Reminders' | 'Chat';
}) {
    const { colors } = useStudyTheme();
    const routes = { Board: ['/room','document'], Library: ['/room-library','folder'], Reminders: ['/room-reminders','calendar'], Chat: ['/room-chat','chat'] } as const;
    const {width}=useWindowDimensions(),compact=width<375;
    return <View style={{flexDirection:'row',gap:6}}>{(Object.keys(routes) as (keyof typeof routes)[]).map(label => <Touch key={label} label={label} selected={label === active} onPress={() => router.navigate({pathname:routes[label][0],params:{id:room}})} style={{flex:label==='Reminders'?1.3:1,borderRadius:12,paddingVertical:12,paddingHorizontal:2,minHeight:47,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:5,borderWidth:active===label?0:1,borderColor:colors.border,backgroundColor:active===label?colors.mint:colors.surface}}>{!compact&&<Icon name={routes[label][1] as IconName} size={17}/>}<Txt variant="small" numberOfLines={1} style={{color:colors.ink,fontSize:12,fontFamily:active===label?fonts.semibold:fonts.regular}}>{label}</Txt></Touch>)}</View>;
}
export function RoomHeader({room,onMenu,variant='library',onCall}:{room:Room;onMenu?:()=>void;variant?:'library'|'reminders'|'chat';onCall?:()=>void}){
 const c=useRoomColors(),[members,setMembers]=useState(false),{width}=useWindowDimensions();
 return <View style={{gap:10}}><View style={{flexDirection:'row',alignItems:'center',gap:4}}><RoomIconButton label="Back to project rooms" icon="back" onPress={()=>router.replace('/rooms')} style={{marginLeft:-13,width:32,minWidth:32}}/><Txt variant="section" accessibilityRole="header" style={{flex:1,fontSize:width<375?23:26,lineHeight:30}}>{room.name}</Txt>{variant==='chat'?<><RoomIconButton label="Project meeting" icon="video" onPress={onCall??(()=>router.push({pathname:'/room-reminders',params:{id:room.id}}))} style={{width:34,minWidth:34}}/><RoomIconButton label="Project information" icon="info" onPress={()=>setMembers(true)} style={{width:34,minWidth:34}}/></>:variant==='reminders'&&<RoomIconButton label="Room actions" icon="more-vertical" onPress={onMenu??(()=>setMembers(true))}/>}</View><View style={{flexDirection:'row',alignItems:'center',gap:6,paddingLeft:23}}><Txt variant="muted" style={{flex:1,fontSize:13}}>{room.subject}  ·  {room.members.length} members</Txt>{variant==='library'&&<><View style={{flexDirection:'row',gap:4}}>{room.members.slice(0,3).map((m,i)=><MemberAvatar key={m.id} name={m.name} index={i} size={28} userId={m.id}/>)}</View><RoomIconButton label="Invite members" icon="user-plus" onPress={()=>setMembers(true)} style={{width:30,minWidth:30,height:34,minHeight:34,borderWidth:1,borderColor:c.border,borderRadius:18}}/></>}</View>{variant==='reminders'&&<Touch label="View project members" onPress={()=>setMembers(true)} style={{flexDirection:'row',alignItems:'center',gap:12,borderWidth:0}}><MemberStack room={room} size={34}/><Txt variant="muted" style={{flex:1,fontSize:13}}>{room.members.map(member=>member.name).join(', ')}</Txt></Touch>}<RoomActions room={room} visible={members} onClose={()=>setMembers(false)}/></View>;
}
export function SafeLink({ url, onError }: {
    url: string;
    onError: (message: string) => void;
}) {
    if (!safeUrl(url))
        return url ? <Notice error>This link is unavailable or unsafe.</Notice> : null;
    return <Button title={`Open ${url}`} secondary onPress={() => { void Linking.openURL(url).catch(() => onError('Could not open this link.')); }}/>;
}
export function NextRoomReminder({ room }: {
    room: Room;
}) {
    const data = useRoomCollection<Reminder>(room.id, 'reminders'), now = usePlannerClock();
    const next = upcomingReminders(data.items, room.tasks, now)[0];
    if (data.error === NOT_LOADED)
        return null;
    if (data.error)
        return <View style={{ gap: 8 }}><Notice error>Room reminders could not load.</Notice><Button title="Retry reminders" secondary onPress={data.refresh}/></View>;
    if (!next)
        return null;
    return <Card><Touch label={`Open reminder ${next.title}`} onPress={() => router.push({ pathname: '/room-reminders', params: { id: room.id, event: next.id } })} style={{ padding: 16, gap: 6 }}><Txt variant="label">{next.title}</Txt><Txt variant="small">{next.kind} · {exactDue(Date.parse(next.due), next.timezone)}</Txt></Touch></Card>;
}
