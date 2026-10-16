import { Icon } from '@/components/icon';
import { useOffline } from '@/lib/offline/connectivity';
import { View, type TextInput } from 'react-native';
import { NextRoomReminder } from './collaboration-components';
import { router } from 'expo-router';
import { Avatar, Button, Card, Field, Notice, Touch, Txt } from '@/components/ui';
import { useStudyTheme } from '@/theme/provider';
import { Choices } from '../planner/components';
import { useRooms } from './provider';
import { boardSummary, type Room, type TimeDraft } from './model';

export function RoomProgress({ room }: { room: Room }) {
  const { colors } = useStudyTheme(), progress = boardSummary(room.tasks);
  return <View style={{ gap: 10 }}><Txt variant="label">Progress</Txt>{progress.percent === null ? <Txt variant="muted">No tasks yet</Txt> : <>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}><Txt>{progress.done} of {progress.total} tasks done</Txt><Txt>{progress.percent}%</Txt></View>
    <View accessibilityRole="progressbar" accessibilityLabel="Room progress" accessibilityValue={{ min: 0, max: progress.total, now: progress.done, text: `${progress.done} of ${progress.total} tasks done` }} style={{ height: 8, borderRadius: 8, backgroundColor: colors.border, overflow: 'hidden' }}><View style={{ height: 8, width: `${progress.percent}%`, backgroundColor: colors.mintStrong }}/></View>
  </>}</View>;
}
export function RoomsNotice() {
  const rooms = useRooms(), offline=useOffline(), {colors}=useStudyTheme();
  if (!rooms.available) return <Notice>Private rooms need a connected Google account. Sign in to use shared rooms.</Notice>;
  return <>
    {(offline||!!rooms.error)&&<View style={{padding:16,borderRadius:14,backgroundColor:colors.dangerSurface,flexDirection:'row',alignItems:'center',gap:12,flexWrap:'wrap'}}>
      <Icon name="cloud-off" size={28} color={colors.danger}/><View style={{flex:1,minWidth:160,gap:4}}><Txt variant="label">{"Can't refresh rooms"}</Txt><Txt style={{fontSize:13}}>{!rooms.ready&&rooms.error?rooms.error:rooms.rooms.length?'Showing your saved rooms.':'Connect to load your rooms.'} Saved drafts stay on this device.</Txt></View><Touch label="Retry" disabled={rooms.loading} onPress={()=>void rooms.refresh()} style={{paddingHorizontal:8}}><Txt variant="label" style={{color:colors.success}}>{rooms.loading?'Retrying...':'Retry'}</Txt></Touch>
    </View>}
    {!!rooms.storageError&&<Notice error>{rooms.storageError}</Notice>}
  </>;
}
export function RoomPreview({ room }: { room: Room }) {
  const {cached}=useRooms(),offline=useOffline(),{colors}=useStudyTheme();
  const stale=cached||offline;
  return <View style={{gap:8}}><Card style={{backgroundColor:colors.surface}}><Touch label={`${stale?'Saved preview of':'Open'} ${room.name}`} disabled={stale} onPress={() => router.push({ pathname: '/room', params: { id: room.id } })} style={{ padding: 18, gap: 16 }}>
    <View style={{flexDirection:'row',gap:12,alignItems:'center'}}><View style={{padding:12,borderRadius:12,backgroundColor:colors.mint}}><Icon name="people"/></View><Txt variant="section" style={{flex:1}}>{room.name}</Txt>{!stale&&<Icon name="chevron" size={18}/>}</View>
    <View style={{flexDirection:'row',gap:6,flexWrap:'wrap'}}>{room.members.slice(0,4).map(member=><Avatar key={member.id} name={member.name} size={34}/>)}{room.members.length>4&&<Avatar name={`+${room.members.length-4}`} size={34}/>}</View>
    <RoomProgress room={room}/><Txt variant="muted">{room.subject}</Txt>
    {stale&&<Txt variant="small">Saved preview - Read-only until reconnected</Txt>}
  </Touch></Card>{!stale&&<NextRoomReminder room={room}/>}</View>;
}
export function RoomsOverview() {
  const { rooms, available, error } = useRooms();
  if (!available) return null;
  return <View style={{ gap: 12 }}><Txt variant="section">Project rooms</Txt>{!!error && <RoomsNotice/>}{rooms.slice(0, 2).map(room => <RoomPreview key={room.id} room={room}/>)}<Button title="View project rooms" secondary onPress={() => router.push('/rooms')}/></View>;
}
export function TimeFields({ value, onChange, disabled, errors, register }: { value: TimeDraft; onChange: (value: TimeDraft) => void; disabled: boolean; errors:Record<string,string>; register:(name:string,input:TextInput|null)=>void }) {
  return <><Field ref={input=>register('date',input)} label="Due date" value={value.date} placeholder="YYYY-MM-DD" editable={!disabled} error={errors.date} onChangeText={date => onChange({ ...value, date, fold: '' })}/>
    <Field ref={input=>register('time',input)} label="Due time" value={value.time} placeholder="HH:MM (24-hour)" editable={!disabled} onChangeText={time => onChange({ ...value, time, fold: '' })} error={errors.time}/>
    <Field ref={input=>register('timezone',input)} label="Timezone" value={value.timezone} autoCapitalize="none" editable={!disabled} error={errors.timezone} onChangeText={timezone => onChange({ ...value, timezone, fold: '' })} hint="IANA timezone, for example Asia/Karachi"/>
    <Choices label="Repeated clock time" value={value.fold} options={[{ id: '', name: 'Choose only if clocks repeat' }, { id: 'earlier', name: 'Earlier occurrence' }, { id: 'later', name: 'Later occurrence' }]} disabled={disabled} onChange={fold => onChange({ ...value, fold: fold as TimeDraft['fold'] })}/></>;
}
