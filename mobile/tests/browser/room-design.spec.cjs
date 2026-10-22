const {test,expect}=require('./google-fixture.cjs');
const {randomUUID}=require('node:crypto');
const button=(page,name)=>page.getByRole('button',{name,exact:true});
async function seed({db,owner}){
 const rpc=(fn,action,args={})=>db.transaction(async tx=>{await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[owner]);await tx.exec('set local role authenticated');return(await tx.query(`select public.${fn}($1,$2) value`,[action,JSON.stringify(args)])).rows[0].value;});
 const rooms=(action,args)=>rpc('mobile_rooms_api',action,args),collab=(action,args)=>rpc('mobile_collaboration_api',action,args),details=(action,args)=>rpc('mobile_room_details',action,args);
 const room=await rooms('create',{id:randomUUID(),operation:randomUUID(),name:'Pakistan Studies Project',subject:'PAK201',due:'2099-11-20T18:59:00Z',timezone:'Asia/Karachi'});
 for(const name of ['Muhammad Hassan','Ayesha Khan']){const id=randomUUID();await db.query('insert into auth.users values($1)',[id]);await db.query("insert into auth.identities values($1,'google')",[id]);await db.query("insert into public.student_profiles(id,display_name,study_timezone) values($1,$2,'Asia/Karachi')",[id,name]);await db.query('insert into public.mobile_room_members(room_id,user_id) values($1,$2)',[room.id,id]);}
 const base={room:room.id,revision:0,url:'',body:'Project brief with requirements, marking criteria and important dates.'};
 const note=await collab('resource',{...base,id:randomUUID(),operation:randomUUID(),kind:'note',title:'Presentation outline'});
 const file=await collab('resource',{...base,id:randomUUID(),operation:randomUUID(),kind:'note',title:'Final submission brief.pdf'});
 await db.query("update public.mobile_room_resources set kind='file',filename='Final submission brief.pdf',file_type='application/pdf',file_size=1200000 where id=$1",[file.id]);
 await details('pin-resource',{room:room.id,id:file.id,revision:1,pinned:true,operation:randomUUID()});
 await collab('resource',{...base,id:randomUUID(),operation:randomUUID(),kind:'link',title:'Pakistan Movement archive',url:'https://nationalarchives.gov.pk',body:''});
 const message=await collab('send',{room:room.id,id:randomUUID(),operation:randomUUID(),body:'I added the research sources to the Library.',resource_id:file.id});
 await collab('send',{room:room.id,id:randomUUID(),operation:randomUUID(),body:'Great — I’ll start the slide outline today.'});
 await collab('send',{room:room.id,id:randomUUID(),operation:randomUUID(),body:'Can we review everything at 6 PM?'});
 const reminder=await details('save-reminder',{room:room.id,id:randomUUID(),operation:randomUUID(),revision:0,kind:'Meeting',title:'Research check-in',due:new Date(Date.now()+7200000).toISOString(),timezone:'Asia/Karachi',task_id:null,notes:'',location:'',url:'',cancelled:false,assignees:[]});
 return {room,note,file,message,reminder,collab,details};
}
test('reference room screens: filtering, sorting, pinning, reactions, reminder controls and no runtime crashes',async({page,backend})=>{
 test.setTimeout(180000);const errors=[];page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{if(message.type()==='error'&&message.text().includes('Unexpected text node'))errors.push(message.text());});const {room,note,message,reminder,details}=await seed(backend);
 await page.goto(`/room-library?id=${room.id}`);await expect(button(page,'Files')).toBeVisible();
 await page.screenshot({path:'test-results/room-library-reference-390.png',fullPage:true});
 await button(page,'Notes').click();await expect(page.getByText('Presentation outline',{exact:true})).toBeVisible();await expect(page.getByText('Final submission brief.pdf',{exact:true})).toHaveCount(0);
 await button(page,'All').click();await page.getByRole('textbox',{name:'Search files, links and notes'}).fill('archive');await expect(page.getByText('Presentation outline',{exact:true})).toHaveCount(0);await button(page,'Clear search').click();
 await button(page,'Sort resources').click();await button(page,'Name A–Z').click();
 await button(page,'Actions for Presentation outline').click();await button(page,'Pin resource').click();await expect.poll(async()=>((await backend.db.query('select pinned_by from public.mobile_room_resources where id=$1',[note.id])).rows[0].pinned_by)).toBe(backend.owner);
 await button(page,'Chat').click();await expect(page.getByRole('textbox',{name:'Message your group',exact:true})).toBeVisible();
 await button(page,'React to I added the research sources to the Library.').click();await button(page,'React 👍').click();await expect(button(page,'👍 1, remove your reaction')).toBeVisible();await button(page,'👍 1, remove your reaction').click();await expect(button(page,'👍 1, remove your reaction')).toHaveCount(0);
 await details('react',{room:room.id,id:message.id,emoji:'❤️',active:true,operation:randomUUID()});
 await button(page,'Insert emoji').click();await button(page,'Insert 🎉').click();await expect(page.getByRole('textbox',{name:'Message your group',exact:true})).toHaveValue('🎉');await button(page,'Send').click();await expect(page.getByRole('textbox',{name:'Message your group',exact:true})).toHaveValue('');await button(page,'Insert emoji').click();
 await page.screenshot({path:'test-results/room-chat-reference-390.png',fullPage:true});
 await button(page,'Project information').click();await expect(page.getByText('Project members & settings',{exact:true})).toBeVisible();await button(page,'Close').click();
 await button(page,'Reminders').click();await expect(page.getByRole('switch',{name:'Pause Research check-in'})).toBeVisible();
 await page.screenshot({path:'test-results/room-reminders-reference-390.png',fullPage:true});
 await page.getByRole('switch',{name:'Pause Research check-in'}).click();await expect(page.getByRole('switch',{name:'Enable Research check-in'})).toBeVisible();await page.getByRole('switch',{name:'Enable Research check-in'}).click();
 await button(page,'Actions for Research check-in').click();await button(page,'Mark completed').click();await expect(button(page,'Completed reminders (1)')).toBeVisible();await button(page,'Completed reminders (1)').click();await expect(page.getByText('Research check-in',{exact:true})).toBeVisible();
 await button(page,'Dismiss reminder information').click();await expect(page.getByText('Room reminders alert every member. Personal reminders stay private.')).toHaveCount(0);
 await page.setViewportSize({width:320,height:740});await button(page,'Library').click();await expect(button(page,'Files')).toBeVisible();await page.screenshot({path:'test-results/room-library-reference-320.png',fullPage:true});
 expect(errors).toEqual([]);expect((await backend.db.query('select completed_at from public.mobile_room_reminders where id=$1',[reminder.id])).rows[0].completed_at).toBeTruthy();
});
