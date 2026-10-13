import type { DatabaseSync } from 'node:sqlite';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { localToInstant, type StudyData } from './model';
import { StoreError } from './store-error';
import { validateFile } from './file-validation';
import type { Activity, Alert, Answer, LibraryItem, Message, Question, Reminder, Room, RoomView, SocialHome, Task } from './social-types';

type Payload = Record<string, unknown>;
type Identity = { id: string; data: string };
export type SocialPolicy = { recoveryDays?: number; operator?: string; workflow?: string; appealsEmail?: string; production?: boolean };
function fail(message: string, status = 400): never { throw new StoreError(message, status); }
function text(value: unknown, label: string, max = 160, optional = false) {
  if (optional && (value === undefined || value === '')) return '';
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) return fail(`Check ${label} (1–${max} characters).`);
  return value.trim();
}
function safeUrl(value: unknown) {
  const input = text(value, 'URL', 2000, true);
  if (!input) return '';
  try { const url = new URL(input); if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return fail('Use an HTTP or HTTPS link without credentials.'); return url.href; }
  catch { return fail('Use a valid HTTP or HTTPS link.'); }
}
function version(item: { version: number }, p: Payload) {
  if (item.version !== p.version) fail('Newer changes are available. Your draft is kept. Review the latest values before saving again.', 409);
}
const byTime = (a: { at: string; id: string }, b: { at: string; id: string }) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id);

export function createSocialStore(db: DatabaseSync, identity: (token: string) => Identity, policy: SocialPolicy = {}) {
  const recoveryDays = Number.isFinite(policy.recoveryDays) && policy.recoveryDays! > 0 && policy.recoveryDays! <= 365 ? policy.recoveryDays! : 0;
  const reporting = !!policy.operator?.trim() && !/[\[\]]/.test(policy.operator) && !!policy.workflow?.trim() && /^[^\s@\[\]]+@[^\s@\[\]]+\.[^\s@\[\]]+$/.test(policy.appealsEmail || '');
  const communityPosting = !policy.production || reporting;
  db.exec(`
    CREATE TABLE IF NOT EXISTS rooms (id TEXT PRIMARY KEY, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS social_requests (student TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE, id TEXT NOT NULL, fingerprint TEXT NOT NULL, result TEXT NOT NULL, PRIMARY KEY(student,id));
    CREATE TABLE IF NOT EXISTS room_messages (id TEXT PRIMARY KEY, room TEXT NOT NULL REFERENCES rooms(id), data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS room_activity (id TEXT PRIMARY KEY, room TEXT NOT NULL REFERENCES rooms(id), data TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS messages_room ON room_messages(room);
    CREATE INDEX IF NOT EXISTS activity_room ON room_activity(room);
    CREATE INDEX IF NOT EXISTS messages_room_time ON room_messages(room, json_extract(data,'$.at') DESC, id DESC);
    CREATE INDEX IF NOT EXISTS activity_room_time ON room_activity(room, json_extract(data,'$.at') DESC, id DESC);
    CREATE TABLE IF NOT EXISTS questions (id TEXT PRIMARY KEY, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS answers (id TEXT PRIMARY KEY, question TEXT NOT NULL REFERENCES questions(id), data TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS answers_question ON answers(question);
    CREATE TABLE IF NOT EXISTS reports (id TEXT PRIMARY KEY, reporter TEXT NOT NULL REFERENCES students(id), target TEXT NOT NULL, reason TEXT NOT NULL, created TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'received');
    CREATE TABLE IF NOT EXISTS alerts (id TEXT PRIMARY KEY, student TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE, source TEXT NOT NULL, revision TEXT NOT NULL, data TEXT NOT NULL, UNIQUE(student,source,revision));
    CREATE TABLE IF NOT EXISTS notification_preferences (student TEXT PRIMARY KEY REFERENCES students(id) ON DELETE CASCADE, enabled INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS room_files (id TEXT PRIMARY KEY, room TEXT NOT NULL REFERENCES rooms(id), bytes BLOB NOT NULL);
    CREATE TABLE IF NOT EXISTS moderation_targets (target TEXT PRIMARY KEY, state TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS moderation_actions (id TEXT PRIMARY KEY, target TEXT NOT NULL, action TEXT NOT NULL, note TEXT NOT NULL, at TEXT NOT NULL, operator TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS account_blocks (student TEXT PRIMARY KEY REFERENCES students(id), reason TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS account_warnings (id TEXT PRIMARY KEY, student TEXT NOT NULL REFERENCES students(id), note TEXT NOT NULL, at TEXT NOT NULL);
  `);
  const hidden=(target:string)=>!!db.prepare("SELECT 1 FROM moderation_targets WHERE target=? AND state IN ('hidden','removed','urgent')").get(target);
  function visibleRoom(room:Room):Room {return {...room,library:room.library.filter(i=>!hidden(`library:${i.id}`) && (!i.source || !hidden(`message:${i.source}`))).map(i=>{if(!i.source)return i;const row=db.prepare('SELECT data FROM room_messages WHERE id=? AND room=?').get(i.source,room.id) as {data:string}|undefined;return {...i,quote:row?(JSON.parse(row.data) as Message).body:'Source message unavailable'};})};}
  function pagedRoom(room:Room,page=1):Room {
    const hiddenTargets=new Set((db.prepare("SELECT target FROM moderation_targets WHERE state IN ('hidden','removed','urgent')").all() as {target:string}[]).map(row=>row.target));
    const ordered=room.library.filter(item=>!hiddenTargets.has(`library:${item.id}`)&&(!item.source||!hiddenTargets.has(`message:${item.source}`))).sort((a,b)=>b.at.localeCompare(a.at)||b.id.localeCompare(a.id));
    const offset=(page-1)*50,selected=ordered.slice(offset,offset+50),sources=[...new Set(selected.map(item=>item.source).filter(Boolean))];
    const quotes=new Map<string,string>();
    if(sources.length){const rows=db.prepare(`SELECT id,data FROM room_messages WHERE room=? AND id IN (${sources.map(()=>'?').join(',')})`).all(room.id,...sources) as {id:string;data:string}[];for(const row of rows)quotes.set(row.id,(JSON.parse(row.data) as Message).body);}
    return {...room,library:selected.map(item=>item.source?{...item,quote:quotes.get(item.source)||'Source message unavailable'}:item),moreLibrary:ordered.length>offset+50};
  }
  function counted(q:Question):Question {const answers=(db.prepare('SELECT data FROM answers WHERE question=?').all(q.id) as {data:string}[]).map(r=>JSON.parse(r.data) as Answer);return {...q,answerCount:answers.filter(a=>!hidden(`answer:${a.id}`)).length};}
  function allRooms(): Room[] { return (db.prepare('SELECT data FROM rooms').all() as {data:string}[]).map(r => JSON.parse(r.data)); }
  function writeRoom(room: Room) { db.prepare('INSERT INTO rooms VALUES (?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data').run(room.id, JSON.stringify(room)); }
  function roomFor(id: unknown, me: string) {
    const row = db.prepare('SELECT data FROM rooms WHERE id=?').get(String(id || '')) as {data:string} | undefined;
    const room: Room | undefined = row && JSON.parse(row.data);
    if (!room || !room.members.some(m => m.id === me)) return fail('This room is unavailable or you no longer have access.', 404);
    return room;
  }
  function questionFor(id: unknown): Question {
    const row = db.prepare('SELECT data FROM questions WHERE id=?').get(String(id || '')) as {data:string} | undefined;
    if (!row || hidden(`question:${String(id)}`)) return fail('This question is unavailable.',404);
    return JSON.parse(row.data);
  }
  function messages(room: string): Message[] { return (db.prepare('SELECT data FROM room_messages WHERE room=?').all(room) as {data:string}[]).map(r => JSON.parse(r.data) as Message).filter(m=>!hidden(`message:${m.id}`)).sort(byTime); }
  function activity(room: Room, me: Identity, action: string, target: string, at: string) {
    const entry: Activity = {id:randomUUID(), actor:me.id, name:JSON.parse(me.data).profile.name || 'Student', at, action, target};
    db.prepare('INSERT INTO room_activity VALUES (?,?,?)').run(entry.id,room.id,JSON.stringify(entry));
  }
  function reference(room: Room, type: 'task' | 'item', id: unknown) {
    const value = text(id,type,100,true);
    if (value && !(type === 'task' ? room.tasks : visibleRoom(room).library).some(t => t.id === value && !t.deletedAt)) fail('The referenced item is unavailable in this room.');
    return value;
  }
  function date(p: Payload) {
    const timezone = text(p.timezone,'timezone',100);
    try { return {due:localToInstant(text(p.localDue,'date and time',40),timezone),timezone}; }
    catch (error) { return fail((error as Error).message); }
  }
  function warning(due: string, room: Room | null, p: Payload, now: number) {
    if ((Date.parse(due) < now || (room && due > room.due)) && p.acknowledge !== true) fail('This time is in the past or after final submission. Review and acknowledge the warning to save.');
  }
  function authorizedAlerts(me: Identity, now: number): Alert[] {
    const personal: StudyData = JSON.parse(me.data);
    const sources: {source:string; revision:string; title:string; due:string; href:string}[] = personal.deadlines.filter(d => !d.done).map(d => ({source:`deadline:${d.id}`,revision:`${d.due}|${d.notificationVersion || 0}`,title:d.title,due:d.due,href:'/deadlines'}));
    for (const room of allRooms().filter(r => r.members.some(m => m.id === me.id))) {
      for (const r of room.reminders.filter(r => !r.cancelled)) sources.push({source:`room:${room.id}:${r.id}`, revision:String(r.version),title:r.title,due:r.due,href:`/rooms/${room.id}?tab=reminders&target=${r.id}`});
    }
    const applicable = sources.filter(s => Date.parse(s.due) <= now);
    for (const event of applicable) {
      const alert: Alert = {id:randomUUID(),title:event.title,due:event.due,href:event.href,read:false,browser:false};
      db.prepare('INSERT OR IGNORE INTO alerts VALUES (?,?,?,?,?)').run(alert.id,me.id,event.source,event.revision,JSON.stringify(alert));
    }
    return (db.prepare('SELECT source,revision,data FROM alerts WHERE student=?').all(me.id) as {source:string;revision:string;data:string}[])
      .filter(a => applicable.some(s => s.source === a.source && s.revision === a.revision)).map(a => JSON.parse(a.data) as Alert).sort((a,b) => b.due.localeCompare(a.due) || a.id.localeCompare(b.id));
  }
  function homeData(token: string, now: number): SocialHome {
    const me = identity(token);
    const latestQuestion = (db.prepare('SELECT data FROM questions').all() as {data:string}[]).map(r => counted(JSON.parse(r.data) as Question)).filter(q => q.author === me.id && !hidden(`question:${q.id}`)).sort((a,b) => -byTime(a,b))[0] || null;
    return {me:me.id,rooms:allRooms().filter(r => r.members.some(m => m.id === me.id)).map(r=>pagedRoom(r)),alerts:authorizedAlerts(me,now),latestQuestion,browserEnabled:!!(db.prepare('SELECT enabled FROM notification_preferences WHERE student=?').get(me.id) as {enabled:number}|undefined)?.enabled,recoveryDays,reporting,communityPosting,operator:policy.operator || '',appealsEmail:policy.appealsEmail || '',warnings:db.prepare('SELECT note,at FROM account_warnings WHERE student=? ORDER BY at DESC').all(me.id) as {note:string;at:string}[]};
  }
  function home(token:string,now=Date.now()):SocialHome {
    db.exec('BEGIN IMMEDIATE');
    try{const result=homeData(token,now);db.exec('COMMIT');return result;}catch(error){db.exec('ROLLBACK');throw error;}
  }
  function readRoom(token: string, id: string, before = '', activityPage = 1, libraryPage=1): RoomView {
    const room = roomFor(id,identity(token).id);
    const history=(db.prepare("SELECT data FROM room_messages WHERE room=? AND (?='' OR (json_extract(data,'$.at')||'|'||id)<?) ORDER BY json_extract(data,'$.at') DESC,id DESC LIMIT 51").all(room.id,before,before) as {data:string}[]).map(r=>JSON.parse(r.data) as Message);
    const page=Math.min(1000,Math.max(1,activityPage));
    const events=(db.prepare("SELECT data FROM room_activity WHERE room=? ORDER BY json_extract(data,'$.at') DESC,id DESC LIMIT 51 OFFSET ?").all(room.id,(page-1)*50) as {data:string}[]).map(r=>JSON.parse(r.data) as Activity);
    const hiddenMessages=(db.prepare('SELECT id FROM room_messages WHERE room=?').all(room.id) as {id:string}[]).filter(m=>hidden(`message:${m.id}`)).map(m=>m.id);
    const removedTitles=room.library.filter(i=>hidden(`library:${i.id}`) || (i.source && hidden(`message:${i.source}`))).map(i=>i.title);
    return {...pagedRoom(room,libraryPage),messages:history.slice(0,50).filter(m=>!hidden(`message:${m.id}`)).reverse(),moreMessages:history.length>50,activity:events.slice(0,50).map(e=>removedTitles.some(title=>e.target===title)?{...e,target:'Content unavailable after moderation'}:e),moreActivity:events.length>50,hiddenMessages};
  }
  function mutate(token: string, requestId: string, kind: string, p: Payload, now = Date.now()) {
    if (!/^[a-zA-Z0-9-]{8,64}$/.test(requestId)) fail('Invalid request identifier.');
    db.exec('BEGIN IMMEDIATE');
    try {
      const me = identity(token), name: string = JSON.parse(me.data).profile.name, at = new Date(now).toISOString();
      const fingerprint = createHash('sha256').update(JSON.stringify({kind,p})).digest('hex');
      const prior = db.prepare('SELECT fingerprint,result FROM social_requests WHERE student=? AND id=?').get(me.id,requestId) as {fingerprint:string;result:string}|undefined;
      // Even retries must pass current authorization before returning a private destination.
      if (p.roomId) roomFor(p.roomId,me.id);
      if (prior) { if (prior.fingerprint !== fingerprint) fail('This request identifier was already used for another change.',409); db.exec('COMMIT'); return JSON.parse(prior.result) as {id:string}; }
      let result = {id:''};
      if (kind === 'room.create' || kind === 'room.join' || kind === 'message' || kind === 'question' || kind === 'answer') {
        if (!name?.trim()) fail('Add a display name in Settings before participating.');
      }
      if (kind === 'room.create') {
        const dates = date(p); warning(dates.due,null,p,now);
        const room: Room = {id:randomUUID(),name:text(p.name,'room name',100),subject:text(p.subject,'subject',100),...dates,creator:me.id,invite:randomBytes(32).toString('hex'),version:1,members:[{id:me.id,name}],tasks:[],library:[],reminders:[]};
        writeRoom(room); activity(room,me,'Created room',room.name,at); result.id=room.id;
      } else if (kind === 'room.join') {
        const room = allRooms().find(r => r.invite === p.invite);
        if (!room) fail('This invitation is unavailable.',404);
        if (!room.members.some(m => m.id === me.id)) {
          room.members.push({id:me.id,name}); writeRoom(room); activity(room,me,'Joined room',name,at);
        }
        result.id=room.id;
      } else if (kind === 'preferences') {
        if (typeof p.enabled !== 'boolean') fail('Choose a notification preference.');
        db.prepare('INSERT INTO notification_preferences VALUES (?,?) ON CONFLICT(student) DO UPDATE SET enabled=excluded.enabled').run(me.id,p.enabled?1:0);
      } else if (kind === 'alert.read' || kind === 'alert.claim') {
        const alert = authorizedAlerts(me,now).find(a => a.id === p.id);
        if (!alert) fail('This notification is unavailable.',404);
        if (kind === 'alert.claim' && alert.browser) fail('This browser notification was already claimed.',409);
        if (kind === 'alert.claim' && !(db.prepare('SELECT enabled FROM notification_preferences WHERE student=?').get(me.id) as {enabled:number}|undefined)?.enabled) fail('Browser notifications are disabled.',409);
        if (kind === 'alert.read') alert.read=p.read !== false; else alert.browser=true;
        db.prepare('UPDATE alerts SET data=? WHERE id=? AND student=?').run(JSON.stringify(alert),alert.id,me.id); result.id=alert.id;
      } else if (kind === 'question') {
        if (!communityPosting) fail('Community posting awaits an operational report owner and workflow.',503);
        const question: Question = {id:randomUUID(),subject:text(p.subject,'subject',100),title:text(p.title,'question title',160),body:text(p.body,'question',10000),author:me.id,name,at,solved:false,version:1,answerCount:0};
        db.prepare('INSERT INTO questions VALUES (?,?)').run(question.id,JSON.stringify(question)); result.id=question.id;
      } else if (kind === 'answer' || kind === 'question.solve') {
        if (!communityPosting) fail('Community posting awaits an operational report owner and workflow.',503);
        const q = questionFor(p.questionId);
        if (kind === 'answer') {
          const answer: Answer = {id:randomUUID(),questionId:q.id,body:text(p.body,'answer',10000),author:me.id,name,at};
          db.prepare('INSERT INTO answers VALUES (?,?,?)').run(answer.id,q.id,JSON.stringify(answer)); q.answerCount++; result.id=answer.id;
        } else {
          if (q.author !== me.id) fail('Only the asker can change solved status.',403);
          version(q,p); if (typeof p.solved !== 'boolean') fail('Choose Open or Solved.'); q.solved=p.solved; q.version++; result.id=q.id;
        }
        db.prepare('UPDATE questions SET data=? WHERE id=?').run(JSON.stringify(q),q.id);
      } else if (kind === 'report') {
        if (!reporting) fail('Reporting is not yet connected to an operator. No report has been submitted.',503);
        const type = text(p.type,'report type',20), target=text(p.id,'report target',100);
        if (type === 'question') questionFor(target);
        else if (type === 'answer') { if (!db.prepare('SELECT 1 FROM answers WHERE id=?').get(target)) fail('This answer is unavailable.',404); }
        else if (type === 'library') { const room=roomFor(p.roomId,me.id); if (!room.library.some(i => i.id === target && !i.deletedAt)) fail('This resource is unavailable.',404); }
        else if (type === 'message') { const room=roomFor(p.roomId,me.id);if(!messages(room.id).some(m=>m.id===target))fail('This message is unavailable.',404); }
        else fail('Invalid report target.');
        const category=text(p.category,'report category',40);
        if(!['Other','Harassment','Threats','Self-harm','Illegal content'].includes(category))fail('Choose a report category.');
        const key=`${type}:${target}`;
        const duplicate=db.prepare("SELECT id FROM reports WHERE reporter=? AND target=? AND status='received'").get(me.id,key) as {id:string}|undefined;
        if(duplicate)result.id=duplicate.id;
        else {result.id=randomUUID();db.prepare('INSERT INTO reports (id,reporter,target,reason,created) VALUES (?,?,?,?,?)').run(result.id,me.id,key,`${category}: ${text(p.reason,'reason',2000)}`,at);}
        const count=(db.prepare("SELECT COUNT(DISTINCT reporter) AS n FROM reports WHERE target=? AND status='received'").get(key) as {n:number}).n;
        const urgent=['Threats','Self-harm','Illegal content'].includes(category);
        if(urgent || count>=3)db.prepare("INSERT INTO moderation_targets VALUES (?,?) ON CONFLICT(target) DO UPDATE SET state=CASE WHEN state='removed' THEN state ELSE excluded.state END").run(key,urgent?'urgent':'hidden');
      } else {
        const room = roomFor(p.roomId,me.id);
        result.id=room.id;
        const manages = room.creator === me.id || room.members.some(m => m.id === me.id && m.role === 'admin');
        let removed = false;
        const removeRoom = () => {
          db.prepare('DELETE FROM alerts WHERE source LIKE ?').run(`room:${room.id}:%`);
          db.prepare('DELETE FROM room_files WHERE room=?').run(room.id);
          db.prepare('DELETE FROM room_messages WHERE room=?').run(room.id);
          db.prepare('DELETE FROM room_activity WHERE room=?').run(room.id);
          db.prepare('DELETE FROM rooms WHERE id=?').run(room.id);
          removed = true;
        };
        if (kind === 'room.role') {
          if (room.creator !== me.id) fail('Only the leader can assign or remove admins.',403);
          version(room,p);
          const member = room.members.find(m => m.id === p.memberId);
          if (!member || member.id === room.creator) fail('Choose a member other than the leader.');
          if (p.role !== 'admin' && p.role !== 'member') fail('Choose Admin or Member.');
          member.role=p.role;room.version++;
          activity(room,me,`Changed role to ${p.role}`,member.name,at);
        } else if (kind === 'room.delete') {
          if (room.creator !== me.id) fail('Only the room owner can delete this room.',403);
          version(room,p);
          if (p.confirmation !== 'DELETE') fail('Type DELETE to confirm permanently deleting this room for everyone.');
          removeRoom();
        } else if (kind === 'room.edit') {
          if (!manages) fail('Only the leader or an admin can edit room details.',403);
          version(room,p); const dates=date(p); warning(dates.due,null,p,now);
          if (room.tasks.some(t => !t.deletedAt && t.due > dates.due) || room.reminders.some(r => !r.cancelled && r.due > dates.due)) { if (p.acknowledge !== true) fail('Some tasks or reminders fall after this final deadline. Acknowledge to save without moving them.'); }
          room.name=text(p.name,'room name',100); room.subject=text(p.subject,'subject',100); Object.assign(room,dates); room.version++; activity(room,me,'Edited room details',room.name,at);
        } else if (kind === 'room.transfer') {
          if(room.creator!==me.id)fail('Only the room owner can transfer ownership.',403);
          version(room,p);const recipient=room.members.find(m=>m.id===p.successorId&&m.id!==me.id);
          if(!recipient || !db.prepare('SELECT 1 FROM google_students WHERE student=?').get(recipient.id))fail('Choose a current Google member.');
          room.transfer={recipient:recipient.id,sender:me.id,expires:now+7*86400000};room.version++;
          activity(room,me,'Offered ownership transfer',recipient.name,at);
        } else if (kind === 'room.accept') {
          version(room,p);if(!room.transfer||room.transfer.recipient!==me.id||room.transfer.sender!==room.creator||room.transfer.expires<=now)fail('Transfer unavailable or expired.');
          room.creator=me.id;delete room.transfer;room.version++;activity(room,me,'Accepted ownership',name,at);
        } else if (kind === 'room.leave') {
          if (p.confirm !== true) fail('Confirm leaving and losing access.');
          if(room.creator===me.id)fail('Transfer ownership and wait for acceptance, or delete the room before leaving.');
          room.version++;
          room.members=room.members.filter(m => m.id !== me.id);
          room.tasks.forEach(t => {if(t.owner === me.id && t.status !== 'Done'){t.owner='';t.version++;}});
          if (!removed) activity(room,me,'Left room; incomplete assignments unassigned',name,at);
        } else if (kind === 'task') {
          const old = p.id ? room.tasks.find(t => t.id === p.id) : undefined;
          if (p.id && (!old || old.deletedAt)) fail('This task is unavailable.',404);
          if (old) version(old,p);
          const dates=date(p); warning(dates.due,room,p,now);
          const owner=text(p.owner,'owner',100,true), status=p.status as Task['status'];
          if (owner && !room.members.some(m => m.id === owner)) fail('Choose a current member or Unassigned.');
          if (!['To do','Doing','Done'].includes(status)) fail('Choose a task status.');
          const task: Task = {id:old?.id || randomUUID(),title:text(p.title,'task title'),...dates,owner,status,version:(old?.version || 0)+1,completedAt:old?.completedAt || '',credit:old?.credit || '',actor:old?.actor || '',deletedAt:''};
          if (status === 'Done' && old?.status !== 'Done') {task.completedAt=at;task.credit=owner;task.actor=me.id;}
          if (old) Object.assign(old,task); else room.tasks.push(task);
          activity(room,me,`${old?'Updated':'Added'} task (${status}; owner ${room.members.find(m => m.id === owner)?.name || 'Unassigned'}; due ${task.due})`,task.title,at); result.id=task.id;
        } else if (kind === 'message') {
          const message: Message = {id:randomUUID(),author:me.id,name,at,body:text(p.body,'message',4000),taskId:reference(room,'task',p.taskId),itemId:reference(room,'item',p.itemId)};
          db.prepare('INSERT INTO room_messages VALUES (?,?,?)').run(message.id,room.id,JSON.stringify(message));result.id=message.id;
        } else if (kind === 'pin') {
          const source=messages(room.id).find(m => m.id === p.id);
          if (!source) fail('This message is unavailable.',404);
          const existing=room.library.find(i => i.source === source.id && !i.deletedAt);
          if (existing) result.id=existing.id;
          else {
            if(room.library.some(i=>i.source===source.id && i.deletedAt && recoveryDays>0 && now-Date.parse(i.deletedAt)<=recoveryDays*86400000))fail('This pin was deleted. Restore it from Activity within the recovery window.',409);
            const item: LibraryItem={id:randomUUID(),title:text(p.title || source.body.slice(0,80),'pin title'),type:'pin',body:'',url:'',source:source.id,author:source.author,name:source.name,at:source.at,editor:name,editedAt:at,version:1,deletedAt:'',filename:'',mime:'',size:0};
            room.library.push(item);activity(room,me,'Pinned message',item.title,at);result.id=item.id;
          }
        } else if (kind === 'library') {
          const old=p.id ? room.library.find(i => i.id === p.id) : undefined;
          if (p.id && (!old || old.deletedAt || hidden(`library:${old.id}`))) fail('This resource is unavailable.',404);
          if(old) version(old,p);
          const type=old?.type || p.type;
          if (!['note','link','pin','file'].includes(String(type)) || (!old && !['note','link'].includes(String(type)))) fail('Choose Note or Link.');
          const item: LibraryItem={id:old?.id || randomUUID(),title:text(p.title,'resource title'),type:type as LibraryItem['type'],body:text(p.body,'note',10000,type !== 'note'),url:type === 'link' ? safeUrl(p.url) : '',source:old?.source || '',author:old?.author || me.id,name:old?.name || name,at:old?.at || at,editor:name,editedAt:at,version:(old?.version || 0)+1,deletedAt:'',filename:old?.filename || '',mime:old?.mime || '',size:old?.size || 0};
          if(type==='link' && !item.url) fail('Enter a link URL.');
          if(old) Object.assign(old,item);else room.library.push(item);activity(room,me,old?'Edited resource':'Added resource',item.title,at); result.id=item.id;
        } else if (kind === 'reminder') {
          const old=p.id ? room.reminders.find(r => r.id === p.id) : undefined;
          if(p.id && !old) fail('This reminder is unavailable.',404);
          if(old) version(old,p);
          const dates=date(p); warning(dates.due,room,p,now);
          const type=text(p.type,'reminder type'); if(!['Task','Practice session','Meeting','Submission'].includes(type)) fail('Choose a reminder type.');
          const reminder: Reminder={id:old?.id || randomUUID(),title:text(p.title,'reminder title'),...dates,type,taskId:reference(room,'task',p.taskId),notes:text(p.notes,'notes',3000,true),location:text(p.location,'location',200,true),url:safeUrl(p.url),version:(old?.version || 0)+1,cancelled:false};
          if(old) Object.assign(old,reminder);else room.reminders.push(reminder);activity(room,me,old?'Rescheduled reminder':'Added reminder',`${reminder.title} · ${reminder.due}`,at);result.id=reminder.id;
        } else if (kind === 'reminder.cancel') {
          const reminder=room.reminders.find(r => r.id===p.id);if(!reminder) fail('This reminder is unavailable.',404);version(reminder,p);reminder.cancelled=true;reminder.version++;activity(room,me,'Cancelled reminder',reminder.title,at);
        } else if (kind === 'delete' || kind === 'restore') {
          if(!recoveryDays) fail('Deletion and recovery await a configured retention policy.',409);
          const item=(p.type==='task'?room.tasks:p.type==='library'?room.library:[]).find(i=>i.id===p.id);
          if(!item) fail('This item is unavailable.',404);
          if(kind==='restore' && !item.deletedAt) { result.id=item.id; }
          else {
            version(item,p);
            if(kind==='restore') {
              if('source' in item && item.source && room.library.some(i=>i.id!==item.id && i.source===item.source && !i.deletedAt))fail('This message already has an active Library pin.',409);
              if('type' in item && (hidden(`library:${item.id}`) || (item.source && hidden(`message:${item.source}`))))fail('This resource is unavailable after moderation.',404);
              if(now-Date.parse(item.deletedAt)>recoveryDays*86400000) fail('The recovery window has expired.',410);
              if('owner' in item && !room.members.some(m=>m.id===item.owner)) item.owner='';
              if('type' in item && item.type==='file' && !db.prepare('SELECT 1 FROM room_files WHERE id=?').get(item.id)) fail('File bytes are no longer available.',410);
            } else if(item.deletedAt) fail('This item is already deleted.',409);
            item.deletedAt=kind==='delete'?at:'';item.version++;activity(room,me,kind==='delete'?'Deleted item':'Restored item',item.title,at);result.id=item.id;
          }
        } else fail('Unknown shared action.');
        if (!removed) writeRoom(room);
      }
      db.prepare('INSERT INTO social_requests VALUES (?,?,?,?)').run(me.id,requestId,fingerprint,JSON.stringify(result));db.exec('COMMIT');return result;
    } catch(error) { db.exec('ROLLBACK');throw error; }
  }
  return {
    home, room:readRoom, mutate,
    moderatorFile(id:string) {
      if(!db.prepare('SELECT 1 FROM reports WHERE target=?').get(`library:${id}`))return fail('This file has not been reported.',404);
      const item=allRooms().flatMap(r=>r.library).find(i=>i.id===id && i.type==='file'),row=db.prepare('SELECT bytes FROM room_files WHERE id=?').get(id) as {bytes:Uint8Array}|undefined;
      if(!item || !row)return fail('This reported file is unavailable.',404);return {item,bytes:row.bytes};
    },
    invite(token: string) { const room=allRooms().find(r=>r.invite===token);if(!room) return fail('This invitation is unavailable.',404);return {name:room.name,subject:room.subject}; },
    questions(token: string, subject = '', page = 1) {
      identity(token);const all=(db.prepare('SELECT data FROM questions').all() as {data:string}[]).map(r=>counted(JSON.parse(r.data) as Question)).filter(q=>!hidden(`question:${q.id}`)).sort((a,b)=>-byTime(a,b));
      const filtered=all.filter(q=>!subject || q.subject===subject);const offset=(Math.max(1,Math.min(10000,page))-1)*20;
      return {subjects:[...new Set(all.map(q=>q.subject))].sort(),questions:filtered.slice(offset,offset+20),more:filtered.length>offset+20};
    },
    question(token: string,id: string,page=1) {identity(token);const q=questionFor(id);const all=(db.prepare('SELECT data FROM answers WHERE question=?').all(id) as {data:string}[]).map(r=>JSON.parse(r.data) as Answer).filter(a=>!hidden(`answer:${a.id}`)).sort(byTime);const count=Math.max(1,Math.min(1000,page))*50;return {question:{...q,answerCount:all.length},answers:all.slice(0,count),more:all.length>count};},
    guardDeletion(token: string) {
      const me=identity(token);
      if(allRooms().some(r=>r.creator===me.id || r.members.some(m=>m.id===me.id) || r.tasks.some(t=>t.credit===me.id) || r.library.some(i=>i.author===me.id)) || (db.prepare('SELECT 1 FROM questions WHERE json_extract(data,\'$.author\')=?').get(me.id)) || db.prepare('SELECT 1 FROM answers WHERE json_extract(data,\'$.author\')=?').get(me.id) || db.prepare('SELECT 1 FROM room_messages WHERE json_extract(data,\'$.author\')=?').get(me.id) || db.prepare('SELECT 1 FROM room_activity WHERE json_extract(data,\'$.actor\')=?').get(me.id) || db.prepare('SELECT 1 FROM reports WHERE reporter=?').get(me.id)) fail('This account has shared contributions. Account deletion is gated until shared-content removal and attribution policy is defined. Your data has not been deleted.',409);
    },
    file(token: string,roomId: string,id: string) {
      const room=roomFor(roomId,identity(token).id), item=room.library.find(i=>i.id===id && i.type==='file' && !i.deletedAt);
      if(!item || hidden(`library:${id}`)) return fail('This file is unavailable.',404);
      const row=db.prepare('SELECT bytes FROM room_files WHERE id=? AND room=?').get(id,room.id) as {bytes:Uint8Array}|undefined;
      if(!row) return fail('This file is unavailable.',404);return {item,bytes:row.bytes};
    },
    upload(token: string,requestId: string,roomId: string,title: string,filename: string,mime: string,bytes: Uint8Array,replaceId='',expectedVersion=0) {
      mime=validateFile(filename,bytes);
      if(!/^[a-zA-Z0-9-]{8,64}$/.test(requestId)) fail('Invalid upload identifier.');
      db.exec('BEGIN IMMEDIATE');
      try {
        const me=identity(token),room=roomFor(roomId,me.id),name=JSON.parse(me.data).profile.name,at=new Date().toISOString();
        const fingerprint=createHash('sha256').update(JSON.stringify({roomId,title,filename,mime,replaceId,expectedVersion})).update(bytes).digest('hex');
        const prior=db.prepare('SELECT fingerprint,result FROM social_requests WHERE student=? AND id=?').get(me.id,requestId) as {fingerprint:string;result:string}|undefined;
        if(prior){if(prior.fingerprint!==fingerprint) fail('Upload request was already used.',409);db.exec('COMMIT');return JSON.parse(prior.result) as {id:string};}
        const old=replaceId?room.library.find(i=>i.id===replaceId && i.type==='file' && !i.deletedAt):undefined;
        if(replaceId && (!old || hidden(`library:${replaceId}`))) fail('This file is unavailable.',404);if(old)version(old,{version:expectedVersion});
        const item: LibraryItem={id:old?.id || randomUUID(),title:text(title,'file title'),type:'file',body:'',url:'',source:'',author:old?.author || me.id,name:old?.name || name,at:old?.at || at,editor:name,editedAt:at,version:(old?.version || 0)+1,deletedAt:'',filename:text(filename,'filename',255),mime,size:bytes.length};
        db.prepare('INSERT INTO room_files VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET bytes=excluded.bytes').run(item.id,room.id,bytes);
        if(old)Object.assign(old,item);else room.library.push(item);writeRoom(room);activity(room,me,old?'Replaced file (previous bytes not retained)':'Added file',item.title,at);
        const result={id:item.id};db.prepare('INSERT INTO social_requests VALUES (?,?,?,?)').run(me.id,requestId,fingerprint,JSON.stringify(result));db.exec('COMMIT');return result;
      }catch(error){db.exec('ROLLBACK');throw error;}
    },
    moderationQueue() {
      const rows=db.prepare("SELECT * FROM reports WHERE status='received' ORDER BY created,id").all() as {id:string;reporter:string;target:string;reason:string;created:string;status:string}[];
      return rows.map(r=>{
        const [type,id]=r.target.split(':');let content:unknown=null;
        if(type==='question' || type==='answer' || type==='message') {const table=type==='question'?'questions':type==='answer'?'answers':'room_messages';const row=db.prepare(`SELECT data FROM ${table} WHERE id=?`).get(id) as {data:string}|undefined;content=row?JSON.parse(row.data):null;}
        if(type==='library')content=allRooms().flatMap(room=>room.library).find(i=>i.id===id) || null;
        return {...r,content,state:(db.prepare('SELECT state FROM moderation_targets WHERE target=?').get(r.target) as {state:string}|undefined)?.state || 'visible'};
      }).sort((a,b)=>Number(b.state==='urgent')-Number(a.state==='urgent') || a.created.localeCompare(b.created));
    },
    moderate(target:string,action:string,note:string) {
      if(!['dismiss','remove','warn','block'].includes(action))fail('Choose a moderation action.');
      text(note,'moderator note',2000);
      db.exec('BEGIN IMMEDIATE');
      try {
        const report=this.moderationQueue().find(r=>r.target===target);if(!report)fail('This report is no longer pending.',404);
        const content=report.content as {author?:string}|null;
        if(action==='warn' || action==='block') {
          if(!content?.author)fail('The author is unavailable.');
          if(action==='block')db.prepare('INSERT INTO account_blocks VALUES (?,?) ON CONFLICT(student) DO UPDATE SET reason=excluded.reason').run(content.author,note);
          else db.prepare('INSERT INTO account_warnings VALUES (?,?,?,?)').run(randomUUID(),content.author,note,new Date().toISOString());
        }
        if(action==='dismiss' || action==='remove') {
          db.prepare('INSERT INTO moderation_targets VALUES (?,?) ON CONFLICT(target) DO UPDATE SET state=excluded.state').run(target,action==='dismiss'?'visible':'removed');
          db.prepare("UPDATE reports SET status=? WHERE target=? AND status='received'").run(action,target);
        }
        db.prepare('INSERT INTO moderation_actions VALUES (?,?,?,?,?,?)').run(randomUUID(),target,action,note,new Date().toISOString(),policy.operator || 'Configured operator');
        db.exec('COMMIT');return {ok:true};
      }catch(error){db.exec('ROLLBACK');throw error;}
    }
  };
}
