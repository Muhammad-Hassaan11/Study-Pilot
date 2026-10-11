import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { router } from 'expo-router';
import { Brand, Button, Notice, Screen, Txt } from '@/components/ui';
import { useFoundation } from '@/features/foundation/provider';
import { useRooms } from '@/features/rooms/provider';
import { RoomPreview, RoomsNotice } from '@/features/rooms/components';
export default function RoomsScreen() {
  const rooms = useRooms(), { profile, visit } = useFoundation();
  useEffect(() => { visit('rooms'); }, [visit]);
  return <Screen tab="Rooms"><Brand/><View style={{ gap: 18 }}><Txt variant="title">Project rooms</Txt><Txt variant="muted">A private place to plan together. Everyone can edit.</Txt><RoomsNotice/>
    {rooms.loading && <ActivityIndicator/>}
    {rooms.available && <>{!profile?.name.trim() && <><Notice>Add your name before creating or joining a room.</Notice><Button title="Add your name" onPress={() => router.push('/profile')}/></>}
      <Button title="Create room" disabled={!profile?.name.trim()} onPress={() => router.push('/room-editor')}/><Button title="Join with an invite" secondary onPress={() => router.push('/join-room')}/></>}
    {rooms.ready && !rooms.rooms.length && <Notice>No rooms yet. Create one or join with an invitation. You do not need to add a course first.</Notice>}
    {rooms.rooms.map(room => <RoomPreview key={room.id} room={room}/>)}</View></Screen>;
}
