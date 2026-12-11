import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { router } from 'expo-router';
import { Brand, Button, Card, Notice, Screen, Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { useFoundation } from '@/features/foundation/provider';
import { useRooms } from '@/features/rooms/provider';
import { RoomPreview, RoomsNotice } from '@/features/rooms/components';
import { useOffline } from '@/lib/offline/connectivity';
import { useStudyTheme } from '@/theme/provider';
export default function RoomsScreen() {
  const rooms = useRooms(), { profile, visit } = useFoundation(), offline=useOffline(), {colors}=useStudyTheme();
  useEffect(() => { visit('rooms'); }, [visit]);
  return <Screen tab="Rooms"><Brand/><View style={{ gap: 20 }}>
    <Txt variant="title" accessibilityRole="header">Project rooms</Txt><Txt variant="muted" style={{fontSize:17}}>Plan together. Everyone can contribute.</Txt><RoomsNotice/>
    {rooms.loading && <ActivityIndicator/>}
    <Txt variant="section" accessibilityRole="header">Your rooms</Txt>
    {rooms.rooms.map(room => <RoomPreview key={room.id} room={room}/>)}
    {rooms.draft&&<Card><Touch label="Continue saved room draft" onPress={()=>router.push('/room-editor')} style={{padding:18,gap:14}}><Txt variant="section">{rooms.draft.value.name.trim()||'Untitled room'}</Txt><View style={{flexDirection:'row',gap:8,alignItems:'center'}}><Icon name="document"/><Txt style={{flex:1}}>Draft saved on this device</Txt></View><View style={{alignSelf:'flex-start',backgroundColor:'#FFE1A3',borderRadius:12,padding:9}}><Txt style={{color:'#49320C',fontSize:13}}>Waiting to publish online</Txt></View></Touch></Card>}
    {rooms.ready && !rooms.rooms.length && !rooms.draft && <Notice>{offline?'No saved rooms on this device. You can still prepare a room draft.':'No rooms yet. Create one or join with an invitation.'}</Notice>}
    {rooms.available&&<>
      {!profile?.name.trim()&&<Button title="Add your name" secondary onPress={()=>router.push({pathname:'/profile',params:{edit:'1'}})}/>}
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:10}}><View style={{flex:1,minWidth:145}}><Button title={rooms.draft?'Continue draft':'Create room'} disabled={!rooms.localReady} onPress={()=>router.push('/room-editor')}/></View><View style={{flex:1,minWidth:145}}><Button title="Join with invite" secondary disabled={offline} onPress={()=>router.push('/join-room')}/></View></View>
      <View style={{flexDirection:'row',alignItems:'center',gap:10,padding:8}}><Icon name="shield" color={colors.success}/><Txt variant="small">New room drafts stay on this device. Reconnect to publish them or join a room.</Txt></View>
    </>}
  </View></Screen>;
}
