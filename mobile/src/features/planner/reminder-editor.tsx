import { useState } from 'react';
import { View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { Button,Field,Notice,Txt } from '@/components/ui';
import { Choices } from './components';
import { DatePickerField, TimePickerField } from '@/components/date-time-picker';
import { validReminderRules,type ReminderRule } from './model';
export function ReminderRulesEditor({value=[],onChange,timezone,disabled=false,timed=true}:{value?:ReminderRule[];onChange:(r:ReminderRule[])=>void;timezone:string;disabled?:boolean;timed?:boolean}){
 const [selectedKind,setKind]=useState('relative'),[minutes,setMinutes]=useState('30'),[date,setDate]=useState(''),[time,setTime]=useState(''),[error,setError]=useState('');
 const kind=timed?selectedKind:'absolute';
 function add(){const rule:ReminderRule={id:randomUUID(),kind:kind as ReminderRule['kind'],minutes:kind==='relative'?Number(minutes):0,date:kind==='absolute'?date:'',time:kind==='absolute'?time:'',timezone:kind==='absolute'?timezone:'',fold:kind==='absolute'?'earlier':''};if(!validReminderRules([...value,rule])||(!timed&&kind!=='absolute')){setError('Use a valid trigger. Relative reminders need a timed item; at most eight rules.');return;}onChange([...value,rule]);setError('');}
 return <View style={{gap:10}}><Txt variant="label">Reminder rules</Txt>{value.map(r=><View key={r.id} style={{flexDirection:'row',gap:8,alignItems:'center'}}><Txt style={{flex:1,fontSize:14}}>{r.kind==='relative'?`${r.minutes} minutes before`:r.kind==='at-due'?'At start / due time':`${r.date} · ${r.time}`}</Txt><Button title="Remove" secondary disabled={disabled} onPress={()=>onChange(value.filter(v=>v.id!==r.id))}/></View>)}
 <Choices label="New reminder" options={[...(timed?[{id:'relative',name:'Minutes before'},{id:'at-due',name:'At start / due'}]:[]),{id:'absolute',name:'Exact date and time'}]} value={kind} onChange={setKind} disabled={disabled}/>
 {kind==='relative'&&<Field label="Minutes before" keyboardType="number-pad" value={minutes} onChangeText={setMinutes} editable={!disabled}/>}
 {kind==='absolute'&&<><DatePickerField label="Reminder date" value={date} onChange={setDate} disabled={disabled}/><TimePickerField label="Reminder time" value={time} onChange={setTime} disabled={disabled}/></>}
 <Button title="Add reminder rule" secondary disabled={disabled||value.length>=8} onPress={add}/>{!!error&&<Notice error>{error}</Notice>}</View>;
}
