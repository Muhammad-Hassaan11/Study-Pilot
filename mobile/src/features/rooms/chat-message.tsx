import {memo,useMemo} from 'react';
import {View} from 'react-native';
import {router} from 'expo-router';
import {Card,Touch,Txt} from '@/components/ui';
import {Icon} from '@/components/icon';
import {MemberAvatar,RoomButton,RoomIconButton,useRoomColors} from './presentation';
import {SafeLink} from './collaboration-components';
import {resourceLabel,resourceSize,type Message,type Reaction,type Resource} from './collaboration';
import type {Room} from './model';

// Memoized: chat polls every 1.5 s, and rows whose props are unchanged must not re-render. Callbacks take the
// message so the screen can pass one stable function for every row.
export const ChatMessage=memo(function ChatMessage({item,room,resources,reactions,onMenu,onReact,onPicker,onError,disabled}:{item:Message;room:Room;resources:Resource[];reactions:Reaction[];onMenu:(item:Message)=>void;onReact:(item:Message,emoji:string,mine:boolean)=>void;onPicker:(item:Message)=>void;onError:(message:string)=>void;disabled:boolean}){
 const links=useMemo(()=>item.body.match(/https?:\/\/[^\s]+/g)?.filter((url,i,all)=>all.indexOf(url)===i)??[],[item.body]);
 const c=useRoomColors(),index=room.members.findIndex(m=>m.id===item.author),name=room.members[index]?.name??'Former member',resource=resources.find(r=>r.id===item.resource_id),task=room.tasks.find(t=>t.id===item.task_id&&t.deletedAt===null);
 return <View style={{flexDirection:'row',gap:11,alignItems:'flex-start'}}><MemberAvatar name={name} index={Math.max(0,index)} size={38} userId={item.author}/><View style={{flex:1,gap:7}}><View style={{flexDirection:'row',alignItems:'center',gap:12}}><Txt variant="label" style={{fontSize:13}}>{name}</Txt><Txt variant="small" style={{fontSize:11}}>{new Date(item.at).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit',timeZone:room.timezone})}</Txt></View><View style={{flexDirection:'row',alignItems:'center',gap:3}}><View style={{flex:1,borderWidth:1,borderColor:c.border,borderRadius:12,backgroundColor:c.soft,padding:12}}><Txt selectable style={{fontSize:15,lineHeight:23}}>{item.body}</Txt></View><RoomIconButton label={`Message actions: ${item.body.slice(0,50)}`} icon="more" onPress={()=>onMenu(item)} style={{width:29,minWidth:29}}/></View>{links.map(url=><SafeLink key={url} url={url} onError={onError}/>)}
 {item.resource_id&&(resource?<Card style={{padding:12,backgroundColor:c.surface}}><View style={{flexDirection:'row',alignItems:'center',gap:10}}><Icon name={resource.kind==='file'?'pdf':resource.kind==='link'?'link':'document'} size={31} color={resource.kind==='file'?'#D82E39':c.success}/><View style={{flex:1,gap:2}}><Txt variant="label" style={{fontSize:13}}>{resource.title}</Txt><Txt variant="small">{resourceSize(resource.file_size)} · {resourceLabel(resource)}</Txt></View><RoomButton title="Preview" tone="mint" onPress={()=>router.push({pathname:'/room-library',params:{id:room.id,resource:resource.id}})}/></View></Card>:<Txt variant="small">Attachment unavailable.</Txt>)}
 {item.task_id&&(task?<Touch label={`Open task ${task.title}`} onPress={()=>router.push({pathname:'/room-task-editor',params:{room:room.id,id:task.id}})} style={{backgroundColor:c.mint,padding:10,borderWidth:0}}><Txt variant="label" style={{fontSize:13}}>{task.title} · {task.status}</Txt></Touch>:<Txt variant="small">Task unavailable.</Txt>)}
 <View style={{flexDirection:'row',gap:7,alignItems:'center',flexWrap:'wrap'}}>{reactions.map(r=><Touch key={r.emoji} label={`${r.emoji} ${r.count}${r.mine?', remove your reaction':', react'}`} selected={r.mine} disabled={disabled} onPress={()=>onReact(item,r.emoji,r.mine)} style={{minHeight:36,minWidth:44,borderWidth:1,borderColor:r.mine?c.success:c.border,backgroundColor:r.mine?c.mint:c.surface,borderRadius:20,paddingHorizontal:9,flexDirection:'row',gap:5,alignItems:'center',justifyContent:'center'}}><Txt style={{fontSize:16}}>{r.emoji}</Txt><Txt style={{fontSize:12}}>{r.count}</Txt></Touch>)}<RoomIconButton icon="smile" label={`React to ${item.body.slice(0,50)}`} disabled={disabled} onPress={()=>onPicker(item)} style={{width:36,minWidth:36,height:36,minHeight:36,borderWidth:1,borderColor:c.border,borderRadius:20}}/></View>
 </View></View>;
});
