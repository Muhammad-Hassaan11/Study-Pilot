import {useEffect} from 'react';
import {router} from 'expo-router';
import {useShareIntent} from 'expo-share-intent';
import {handOffShared} from './import';
// Share → Kaivo (spec mobile/023 Part A2): text or a link shared from Indeed, LinkedIn, Chrome or
// WhatsApp opens Paste a job with it filled in. The package is off on the web and on builds without it.
export function ShareToCareer(){
 const {hasShareIntent,shareIntent,resetShareIntent}=useShareIntent();
 useEffect(()=>{
  if(!hasShareIntent)return;
  const text=shareIntent.text??'',link=shareIntent.webUrl&&!text.includes(shareIntent.webUrl)?shareIntent.webUrl:'',title=shareIntent.meta?.title&&!text.includes(shareIntent.meta.title)?shareIntent.meta.title:'';
  const shared=[title,text,link].filter(Boolean).join('\n').trim();
  if(shared){handOffShared(shared);router.push({pathname:'/career-import' as never,params:{shared:'1'}});}
  resetShareIntent();
 },[hasShareIntent,shareIntent,resetShareIntent]);
 return null;
}
