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
export function upcomingReminders(items: Reminder[], tasks: RoomTask[], now: number) {
    return items.filter(r => !r.cancelled && Date.parse(r.due) >= now && (!r.task_id || tasks.some(t => t.id === r.task_id && t.deletedAt === null && t.status !== 'Done'))).sort((a, b) => Date.parse(a.due) - Date.parse(b.due) || a.id.localeCompare(b.id));
}
export function searchResources(items: Resource[], query: string) {
    const term = query.trim().toLocaleLowerCase();
    return items.filter(r => `${r.title}\n${r.url}\n${r.body}`.toLocaleLowerCase().includes(term));
}
