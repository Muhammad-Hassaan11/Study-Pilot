import { dueKind, reminderInstants, type Deadline } from '../planner/model.ts';
export const supportedOffsets = [15, 60, 180, 1440, 2880, 10080];
export const notificationKey = (owner: string) => `studypilot.notifications.v1.${owner}`;
// Per-feature switches for local reminders (spec 027 REQ-SET-005). All on unless turned off.
export const featureKeys = ['classes', 'deadlines', 'hisaabEvening', 'workout', 'clubs'] as const;
export type FeatureKey = typeof featureKeys[number];
export type FeatureSwitches = Record<FeatureKey, boolean>;
export const allFeaturesOn = (): FeatureSwitches => ({ classes: true, deadlines: true, hisaabEvening: true, workout: true, clubs: true });
// Missing or partial settings read as on, so older saved settings keep every reminder.
export function resolveFeatures(stored?: Partial<FeatureSwitches>): FeatureSwitches {
    const out = allFeaturesOn();
    for (const k of featureKeys) if (stored?.[k] === false) out[k] = false;
    return out;
}
export const withFeature = (prefs: NotificationPreferences, key: FeatureKey, on: boolean): NotificationPreferences => ({ ...prefs, features: { ...resolveFeatures(prefs.features), [key]: on } });
type Timed = { id: string; target: string };
// Keeps only the reminders whose feature is on. `deadlineTargets` are the planner targets that are deadlines
// (every other planner target is a class).
export function filterPlanner<T extends Timed>(desired: T[], features: FeatureSwitches, deadlineTargets: ReadonlySet<string>): T[] {
    if (features.classes && features.deadlines) return desired;
    return desired.filter(r => deadlineTargets.has(r.target) ? features.deadlines : features.classes);
}
export type NotificationPreferences = {
    inApp: boolean;
    device: boolean;
    enabledAt: number;
    deviceEnabledAt: number;
    read: string[];
    presented: string[];
    offsets: number[];
    // Alerts the student removed from the in-app list.
    dismissed?: string[];
    // True once the student has turned in-app or device notifications on or off themselves.
    chosen?: boolean;
    // Per-feature reminder switches; absent means all on.
    features?: FeatureSwitches;
};
export function defaultPreferences(now: number): NotificationPreferences {
    return { inApp: true, device: true, enabledAt: now, deviceEnabledAt: now, read: [], presented: [], offsets: [1440, 180] };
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
        if (p.dismissed !== undefined && (!Array.isArray(p.dismissed) || !p.dismissed.every((id: unknown) => typeof id === 'string'))) throw new Error();
        if (p.features !== undefined && (!p.features || typeof p.features !== 'object' || Array.isArray(p.features) || !featureKeys.every(k => p.features[k] === undefined || typeof p.features[k] === 'boolean'))) throw new Error();
        const deviceEnabledAt = p.deviceEnabledAt ?? p.enabledAt;
        if (!Number.isFinite(deviceEnabledAt) || deviceEnabledAt < 0) throw new Error();
        // Older settings were saved off by default, not by choice: on until the student turns them off.
        const chosen = p.chosen === true;
        return { inApp: chosen ? p.inApp : true, device: chosen ? p.device : true, enabledAt: p.enabledAt, deviceEnabledAt,
            read: p.read, presented: p.presented, offsets: p.offsets, chosen, ...(p.dismissed ? { dismissed: p.dismissed } : {}), ...(p.features ? { features: resolveFeatures(p.features) } : {}) };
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
