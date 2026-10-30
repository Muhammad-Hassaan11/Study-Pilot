import type { RoomTask } from './model';
export type Message = {
    id: string;
    room_id: string;
    author: string;
    body: string;
    task_id: string | null;
    resource_id: string | null;
    at: string;
};
export type Reaction={message:string;emoji:string;count:number;mine:boolean};
export const reactionEmojis=['👍','❤️','😂','🎉','👏','✅','😮','😢'] as const;
export type Resource = {
    id: string;
    room_id: string;
    kind: 'note' | 'link' | 'file';
    title: string;
    body: string;
    url: string;
    author: string;
    at: string;
    editor: string;
    edited_at: string;
    revision: number;
    source: string | null;
    pinned_by: string | null;
    pinned_at: string | null;
    filename?: string;
    file_type?: string;
    file_size?: number;
};
export const reminderTypes = ['Task', 'Practice session', 'Meeting', 'Submission'] as const;
export type Reminder = {
    completed_at?:string|null;
    assignees?:string[];
    id: string;
    room_id: string;
    kind: typeof reminderTypes[number];
    title: string;
    due: string;
    timezone: string;
    task_id: string | null;
    notes: string;
    location: string;
    url: string;
    revision: number;
    cancelled: boolean;
    author: string;
    editor: string;
    at: string;
    edited_at: string;
};
export function safeUrl(value: string) {
    try {
        const url = new URL(value);
        return ['http:', 'https:'].includes(url.protocol) && !!url.hostname && !url.username && !url.password && !/\s/.test(value);
    }
    catch {
        return false;
    }
}
export function messageError(body: string) { return !body.trim() ? 'Write a message before sending.' : [...body.trim()].length > 4000 ? 'Keep your message within 4,000 characters.' : ''; }
export function mergeMessages(current: Message[], incoming: Message[]) {
    return [...new Map([...current, ...incoming].map(m => [m.id, m])).values()].sort((a, b) => b.at.localeCompare(a.at) || b.id.localeCompare(a.id));
}
/** Keeps previous objects whose content is unchanged, and the previous array when nothing changed,
 * so a poll that returns the same data does not re-render memoized rows (or the screen at all). */
export function reuseUnchanged<T extends { id: string }>(previous: T[], next: T[]): T[] {
    const old = new Map(previous.map(item => [item.id, item]));
    let same = previous.length === next.length;
    const result = next.map((item, index) => {
        const prior = old.get(item.id);
        const kept = prior && (prior === item || JSON.stringify(prior) === JSON.stringify(item)) ? prior : item;
        if (previous[index] !== kept) same = false;
        return kept;
    });
    return same ? previous : result;
}
export function upcomingReminders(items: Reminder[], tasks: RoomTask[], now: number) {
    return items.filter(r => !r.cancelled && !r.completed_at && Date.parse(r.due) >= now && (!r.task_id || tasks.some(t => t.id === r.task_id && t.deletedAt === null && t.status !== 'Done'))).sort((a, b) => Date.parse(a.due) - Date.parse(b.due) || a.id.localeCompare(b.id));
}
export function resourceSize(bytes?:number){if(bytes===undefined)return '';return bytes>=1000000?`${(bytes/1000000).toFixed(1)} MB`:`${Math.max(1,Math.round(bytes/1000))} KB`;}
export function resourceLabel(resource:Resource){return resource.kind==='file'?(resource.filename?.split('.').at(-1)?.toUpperCase()||'File'):resource.kind==='link'?'Link':'Note';}
export function librarySections(items:Resource[],query:string,kind:'all'|'file'|'link'|'note',sort:'latest'|'oldest'|'name'){
 const filtered=searchResources(items,query).filter(r=>kind==='all'||r.kind===kind).sort((a,b)=>sort==='name'?a.title.localeCompare(b.title):sort==='oldest'?a.at.localeCompare(b.at):b.at.localeCompare(a.at));
 return {pinned:filtered.filter(r=>!!r.pinned_by),recent:filtered.filter(r=>!r.pinned_by)};
}
export function searchResources(items: Resource[], query: string) {
    const term = query.trim().toLocaleLowerCase();
    return items.filter(r => `${r.title}\n${r.url}\n${r.body}`.toLocaleLowerCase().includes(term));
}
