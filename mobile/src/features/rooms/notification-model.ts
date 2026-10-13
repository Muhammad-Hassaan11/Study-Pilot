import { dueKind, reminderInstants, type Deadline } from '../planner/model.ts';
export const supportedOffsets = [15, 60, 180, 1440, 2880, 10080];
export const notificationKey = (owner: string) => `studypilot.notifications.v1.${owner}`;
export type NotificationPreferences = {
    inApp: boolean;
    device: boolean;
    enabledAt: number;
    deviceEnabledAt: number;
    read: string[];
    presented: string[];
    offsets: number[];
};
export function defaultPreferences(now: number): NotificationPreferences {
    return { inApp: false, device: false, enabledAt: now, deviceEnabledAt: now, read: [], presented: [], offsets: [1440, 180] };
}
export function parsePreferences(raw: string | null, now: number): NotificationPreferences {
    if (!raw) return defaultPreferences(now);
    try {
        const p = JSON.parse(raw);
        if (!p || typeof p.inApp !== 'boolean' || typeof p.device !== 'boolean' ||
            !Number.isFinite(p.enabledAt) || p.enabledAt < 0 ||
            !Array.isArray(p.read) || !p.read.every((id: unknown) => typeof id === 'string') ||
            !Array.isArray(p.presented) || !p.presented.every((id: unknown) => typeof id === 'string') ||
            !Array.isArray(p.offsets) || !p.offsets.every((n: number) => supportedOffsets.includes(n)) ||
            new Set(p.offsets).size !== p.offsets.length) throw new Error();
        const deviceEnabledAt = p.deviceEnabledAt ?? p.enabledAt;
        if (!Number.isFinite(deviceEnabledAt) || deviceEnabledAt < 0) throw new Error();
        return { inApp: p.inApp, device: p.device, enabledAt: p.enabledAt, deviceEnabledAt,
            read: p.read, presented: p.presented, offsets: p.offsets };
    } catch { throw new Error('Saved notification settings could not be read. Stored data has not been replaced.'); }
}
export type NotificationRecord = {
    id: string;
    title: string;
    due: number;
    timezone: string;
    room?: string;
    target: string;
    revision: number;
    read: boolean;
};
export function deadlineAlerts(deadlines: Deadline[], now: number, enabledAt: number, read: string[]): NotificationRecord[] {
    const legacy = deadlines.filter(d => !d.done).flatMap(d => d.reminders.filter(offset =>  d.due - offset * 60000 >= enabledAt && d.due - offset * 60000 <= now && d.due > now - 86400000).map(offset => {
        const id = `deadline:${d.id}:${d.reminderRevision}:${offset}`;
        return { id, title: d.title, due: d.due, timezone: d.timezone, target: d.id, revision: d.reminderRevision, read: read.includes(id) };
    }));
    const rules=deadlines.filter(d=>!d.done).flatMap(d=>reminderInstants(d.reminderRules,dueKind(d)==='datetime'?d.due:undefined).filter(r=>r.at>=enabledAt&&r.at<=now&&r.at>now-86400000).map(r=>{const id=`deadline:${d.id}:${d.reminderRevision}:rule-${r.id}`;return {id,title:d.title,due:r.at,timezone:d.timezone,target:d.id,revision:d.reminderRevision,read:read.includes(id)};}));
    return [...legacy,...rules];
}
