import { Icon } from '@/components/icon';
import { useOffline } from '@/lib/network';
import { NOT_LOADED } from '@/lib/network-error';
import { View, type TextInput } from 'react-native';
import { NextRoomReminder } from './collaboration-components';
import { router } from 'expo-router';
import { Avatar, Button, Card, LoadError, Notice, Touch, Txt } from '@/components/ui';
import { useStudyTheme } from '@/theme/provider';
import { useRooms } from './provider';
import { boardSummary, type Room, type TimeDraft } from './model';
import {DatePickerField,TimePickerField} from '@/components/date-time-picker';

export function RoomProgress({ room }: { room: Room }) {
  const { colors } = useStudyTheme(), progress = boardSummary(room.tasks);
  return <View style={{ gap: 10 }}><Txt variant="label">Progress</Txt>{progress.percent === null ? <Txt variant="muted">No tasks yet</Txt> : <>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}><Txt>{progress.done} of {progress.total} tasks done</Txt><Txt>{progress.percent}%</Txt></View>
    <View accessibilityRole="progressbar" accessibilityLabel="Room progress" accessibilityValue={{ min: 0, max: progress.total, now: progress.done, text: `${progress.done} of ${progress.total} tasks done` }} style={{ height: 8, borderRadius: 8, backgroundColor: colors.border, overflow: 'hidden' }}><View style={{ height: 8, width: `${progress.percent}%`, backgroundColor: colors.mintStrong }}/></View>
  </>}</View>;
}
export function RoomsNotice() {
  const rooms = useRooms();
  if (!rooms.available) return <Notice>Private rooms need a connected Google account. Sign in to use shared rooms.</Notice>;
  return <>
    <LoadError error={rooms.error} loaded={!!rooms.rooms.length}/>
    {!!rooms.error&&rooms.error!==NOT_LOADED&&<Button title={rooms.loading?'Retrying...':'Retry'} secondary disabled={rooms.loading} onPress={()=>void rooms.refresh()}/>}
    {!!rooms.storageError&&<Notice error>{rooms.storageError}</Notice>}
  </>;
}
export function RoomPreview({ room }: { room: Room }) {
  const {cached}=useRooms(),offline=useOffline(),{colors}=useStudyTheme();
  const stale=cached||offline;
  return <View style={{gap:8}}><Card style={{backgroundColor:colors.surface}}><Touch label={`Open ${room.name}${stale?', saved copy':''}`} onPress={() => router.push({ pathname: '/room', params: { id: room.id } })} style={{ padding: 18, gap: 16 }}>
    <View style={{flexDirection:'row',gap:12,alignItems:'center'}}><View style={{padding:12,borderRadius:12,backgroundColor:colors.mint}}><Icon name="people"/></View><Txt variant="section" style={{flex:1}}>{room.name}</Txt>{!stale&&<Icon name="chevron" size={18}/>}</View>
    <View style={{flexDirection:'row',gap:6,flexWrap:'wrap'}}>{room.members.slice(0,4).map(member=><Avatar key={member.id} name={member.name} size={34} userId={member.id}/>)}{room.members.length>4&&<Avatar name={`+${room.members.length-4}`} size={34}/>}</View>
    <RoomProgress room={room}/><Txt variant="muted">{room.subject}</Txt>
  </Touch></Card>{!stale&&<NextRoomReminder room={room}/>}</View>;
}
export function RoomsOverview() {
  const { rooms, available, error } = useRooms();
  if (!available) return null;
  return <View style={{ gap: 12 }}><Txt variant="section">Project rooms</Txt>{!!error && <RoomsNotice/>}{rooms.slice(0, 2).map(room => <RoomPreview key={room.id} room={room}/>)}<Button title="View project rooms" secondary onPress={() => router.push('/rooms')}/></View>;
}
export function TimeFields({ value, onChange, disabled, errors, register }: { value: TimeDraft; onChange: (value: TimeDraft) => void; disabled: boolean; errors:Record<string,string>; register:(name:string,input:TextInput|null)=>void }) {
  return <><DatePickerField label="Due date" value={value.date} disabled={disabled} error={errors.date} onChange={date => onChange({ ...value, date, fold: 'earlier' })}/>
    <TimePickerField label="Due time" value={value.time} disabled={disabled} error={errors.time || errors.timezone || errors.fold} onChange={time => onChange({ ...value, time, fold: 'earlier' })}/></>;
}
