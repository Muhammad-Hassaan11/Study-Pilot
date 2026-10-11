import AsyncStorage from '@react-native-async-storage/async-storage';
import { inviteToken } from './model';
const key='studypilot.pending-room-invite';
// Only an explicit authentication attempt persists invite context. Never auto-join.
export async function rememberInvite(token:string){
  if(inviteToken(token))await AsyncStorage.setItem(key,JSON.stringify({token,at:Date.now()}));
}
export async function takePendingInvite(){
  const raw=await AsyncStorage.getItem(key);
  if(!raw)return '';
  await AsyncStorage.removeItem(key);
  try{const value=JSON.parse(raw);return Date.now()-value.at<3600000?inviteToken(value.token):'';}catch{return '';}
}
