import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, Card, LoadError, Notice, PageHeader, Screen, Txt } from '@/components/ui';
import { useRooms } from '@/features/rooms/provider';
import { RoomsNotice } from '@/features/rooms/components';
import { loadError, onReconnect, useOffline } from '@/lib/network';
import { NOT_LOADED } from '@/lib/network-error';
import { type Activity } from '@/features/rooms/model';
import { exactDue } from '@/features/planner/time';
export default function RoomActivity(){
  const {id}=useLocalSearchParams<{id:string}>(),rooms=useRooms(),room=rooms.rooms.find(r=>r.id===id);
  const [items,setItems]=useState<Activity[]>([]),[error,setError]=useState(''),[loading,setLoading]=useState(true),[retry,setRetry]=useState(0),[hasMore,setHasMore]=useState(false),[moreBusy,setMoreBusy]=useState(false);
  const allowed=!!room,request=rooms.request,offline=useOffline(),empty=!items.length;
  // While nothing is on screen, load again when the connection returns.
  useEffect(()=>empty?onReconnect(()=>setRetry(v=>v+1)):undefined,[empty]);
  useEffect(()=>{
    let alive=true;
    const initial=setTimeout(()=>{
      if(!allowed){setItems([]);return;}
      setLoading(true);
      request<Activity[]>('activity',{room:id}).then(value=>{if(alive){setItems(value);setHasMore(value.length===50);setError('');}}).catch(e=>{if(alive){setItems([]);setError(loadError(e));}}).finally(()=>{if(alive)setLoading(false);});
    },0);
    return()=>{alive=false;clearTimeout(initial);};
  },[id,allowed,request,retry]);
  async function loadMore(){if(!id||!items.length||!hasMore||moreBusy)return;setMoreBusy(true);try{const last=items[items.length-1],page=await request<Activity[]>('activity',{room:id,beforeAt:new Date(last.at).toISOString(),beforeId:last.id});setItems(current=>[...current,...page.filter(item=>!current.some(old=>old.id===item.id))]);setHasMore(page.length===50);setError('');}catch(e){setError((e as Error).message);}finally{setMoreBusy(false);}}
  return <Screen tab="Rooms"><PageHeader title="Room activity" back={()=>router.back()}/><View style={{gap:14}}><RoomsNotice/>{!room?<Notice>This room is unavailable.</Notice>:<>{loading&&<ActivityIndicator/>}<LoadError error={error} loaded={!!items.length}/>{!!error&&(error!==NOT_LOADED||(empty&&!offline))&&<Button title="Retry activity" onPress={()=>setRetry(v=>v+1)}/>}{!loading&&!error&&<Txt variant="muted">Latest {items.length} events</Txt>}{items.map(item=><Card key={item.id} style={{padding:16,gap:8}}><Txt variant="label">{item.action} · {item.title}</Txt><Txt>{item.actor}</Txt><Txt variant="small">{exactDue(item.at,room.timezone)}</Txt></Card>)}{hasMore&&<Button title={moreBusy?'Loading more?':'Load older activity'} secondary busy={moreBusy} onPress={()=>void loadMore()}/>}</>}</View></Screen>;
}
