import { useCallback, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { useFocusEffect } from 'expo-router';
// Planner times are minute-precision. No ticking on hidden routes or in background.
export function usePlannerClock(){
 const [now,setNow]=useState(Date.now);
 useFocusEffect(useCallback(()=>{
  let timer:ReturnType<typeof setTimeout>|undefined;
  const stop=()=>{if(timer)clearTimeout(timer);timer=undefined;};
  const update=()=>{stop();setNow(Date.now());if(AppState.currentState==='active'||AppState.currentState===null)timer=setTimeout(update,60000-Date.now()%60000);};
  update();const listener=AppState.addEventListener('change',state=>state==='active'?update():stop());
  if(Platform.OS==='web')window.addEventListener('focus',update);
  return()=>{stop();listener.remove();if(Platform.OS==='web')window.removeEventListener('focus',update);};
 },[]));return now;
}
