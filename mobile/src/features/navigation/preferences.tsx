import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext,useContext,useEffect,useState,type ReactNode } from 'react';
import { useFoundation } from '@/features/foundation/provider';
import type { IconName } from '@/components/icon';

export const shortcutIds=['courses','focus','timetable','rooms','clubs','exams','deadlines','notes','journal','career','hisaab','activities','classroom','wellness','settings'] as const;
/** What the Customize page offers (owner, 2026-12-12). The other ids still work, so a choice saved earlier stays. */
export const offeredShortcuts:ShortcutId[]=['journal','classroom','clubs','wellness','career','rooms','hisaab','settings'];
export type ShortcutId=typeof shortcutIds[number];
export type Shortcut={id:ShortcutId;name:string;icon:IconName;href:string};
export const shortcuts:Record<ShortcutId,Shortcut>={
 activities:{id:'activities',name:'Activities',icon:'pin',href:'/activities'},
 courses:{id:'courses',name:'My Courses',icon:'book',href:'/courses'},focus:{id:'focus',name:'Focus',icon:'clock',href:'/focus'},
 timetable:{id:'timetable',name:'Timetable',icon:'calendar',href:'/timetable'},rooms:{id:'rooms',name:'Project Rooms',icon:'people',href:'/rooms'},clubs:{id:'clubs',name:'Clubs',icon:'smile',href:'/clubs'},
 exams:{id:'exams',name:'Exam Datesheet',icon:'document',href:'/exams'},deadlines:{id:'deadlines',name:'Deadlines',icon:'bell',href:'/deadlines'},
 notes:{id:'notes',name:'Study Notes',icon:'document',href:'/notes'},
 journal:{id:'journal',name:'Daily Journal',icon:'document',href:'/journal'},
 career:{id:'career',name:'Careers',icon:'briefcase',href:'/career'},
 hisaab:{id:'hisaab',name:'Hisaab',icon:'wallet',href:'/hisaab'},
 classroom:{id:'classroom',name:'Classroom',icon:'cap',href:'/classroom'},
 wellness:{id:'wellness',name:'Wellness',icon:'target',href:'/wellness'},
 settings:{id:'settings',name:'Settings',icon:'settings',href:'/settings'},
};
export const defaultShortcuts:[ShortcutId,ShortcutId]=['courses','focus'];
type Value={value:[ShortcutId,ShortcutId];ready:boolean;save:(next:[ShortcutId,ShortcutId])=>Promise<void>};
const Context=createContext<Value|null>(null);
export function NavigationPreferencesProvider({children}:{children:ReactNode}){
 const {account}=useFoundation();return <OwnedPreferences key={account?.id??'none'} owner={account?.id??''}>{children}</OwnedPreferences>;
}
function OwnedPreferences({owner,children}:{owner:string;children:ReactNode}){
 const key=`studypilot.navigation.v1.${owner}`,[value,setValue]=useState<[ShortcutId,ShortcutId]>(defaultShortcuts),[ready,setReady]=useState(false);
 useEffect(()=>{let active=true;void AsyncStorage.getItem(key).then(raw=>{if(!active)return;try{const parsed:unknown=JSON.parse(raw??'null');if(Array.isArray(parsed)&&parsed.length===2&&parsed[0]!==parsed[1]&&parsed.every(v=>typeof v==='string'&&shortcutIds.includes(v as ShortcutId)))setValue(parsed as [ShortcutId,ShortcutId]);else setValue(defaultShortcuts);}catch{setValue(defaultShortcuts);}setReady(true);});return()=>{active=false;};},[key]);
 async function save(next:[ShortcutId,ShortcutId]){if(next[0]===next[1]||!next.every(v=>shortcutIds.includes(v)))throw new Error('Choose two different shortcuts.');await AsyncStorage.setItem(key,JSON.stringify(next));setValue(next);}
 return <Context.Provider value={{value,ready,save}}>{children}</Context.Provider>;
}
export function useNavigationPreferences(){const value=useContext(Context);if(!value)throw new Error('NavigationPreferencesProvider is missing.');return value;}
