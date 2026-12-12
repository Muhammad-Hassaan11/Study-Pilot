import { plannerReminders } from '../planner/reminder-schedule';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useRoomSignals } from '@/lib/realtime/room-signals';
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFoundation } from '../foundation/provider';
import { usePlanner } from '../planner/provider';
import { useCourses } from '../courses/provider';
import { activePlanner } from '../planner/active-planner';
import { useRooms } from './provider';
import { useCollaboration } from './collaboration-provider';
import { deadlineAlerts, defaultPreferences, resolveFeatures, withFeature, type FeatureKey, type FeatureSwitches, notificationKey, parsePreferences, type NotificationPreferences, type NotificationRecord } from './notification-model';
import { deviceTransaction, readDeviceAcademics } from '../courses/device-store';
import * as platform from './notification-platform';
import * as roomPlatform from './reminder-platform';
import * as pushPlatform from './push-platform';
import { perf } from '@/lib/perf';
import { refreshError } from '@/lib/network';
import { alertForScheduled, roomReminderSchedule, type RoomTaskState } from './reminder-alerts';
import type { Reminder } from './collaboration';
import type { ScheduledReminder } from '../planner/reminder-schedule';
type Preferences = NotificationPreferences;
type Alert = {
    id: string;
    room_id: string;
    title: string;
    due: string;
    timezone: string;
    revision: number;
    read_at: string | null;
};
type State = {
    items: NotificationRecord[];
    preferences: Preferences;
    permission: string;
    ready: boolean;
    error: string;
    save: (patch: Partial<Preferences>) => Promise<void>;
    // Resolved per-feature reminder switches (all on by default) and the setter.
    features: FeatureSwitches;
    setFeature: (key: FeatureKey, on: boolean) => Promise<void>;
    enableDevice: () => Promise<void>;
    markRead: (item: NotificationRecord) => Promise<void>;
    dismiss: (items: NotificationRecord[]) => Promise<void>;
};
const Context = createContext<State | null>(null);
export function NotificationsProvider({ children }: {
    children: ReactNode;
}) { const { account } = useFoundation(); return <Owned key={account?.id ?? 'none'} owner={account?.id ?? ''}>{children}</Owned>; }
function Owned({ children, owner }: {
    children: ReactNode;
    owner: string;
}) {
    const planner = usePlanner(), courses = useCourses(), rooms = useRooms(), { request } = useCollaboration(), { account } = useFoundation();
    const device = account?.kind === 'device';
    const [preferences, setPreferences] = useState<Preferences>(() => defaultPreferences(Date.now())), [ready, setReady] = useState(false), [error, setError] = useState(''), [permission, setPermission] = useState('unknown'), [alerts, setAlerts] = useState<Alert[]>([]), [now, setNow] = useState(() => Date.now());
    const refreshAlerts = useRef<(() => Promise<void>) | null>(null);
    const alive = useRef(true), current = useRef(preferences), queue = useRef<Promise<void>>(Promise.resolve()), key = notificationKey(owner);
    const update = useCallback(async (edit: (stored: Preferences) => Preferences) => {
        const job = queue.current.catch(() => { }).then(() => deviceTransaction(async () => { if (!alive.current || !owner || !ready)
            throw new Error('Notification settings are not ready.');
        if (device) await readDeviceAcademics(owner);
        const stored = parsePreferences(await AsyncStorage.getItem(key), Date.now());
        const value = parsePreferences(JSON.stringify(edit(stored)), Date.now());
        if (!alive.current) throw new Error('Account changed.');
        await AsyncStorage.setItem(key, JSON.stringify(value)); if (alive.current) {
            current.current = value;
            setPreferences(value);
            setError('');
        } }));
        queue.current = job;
        return job;
    }, [key, owner, ready, device]);
    // Turning in-app or device notifications on or off is the student's choice from then on.
    const save = useCallback((patch: Partial<Preferences>) => update(stored => ({ ...stored, ...patch, ...('inApp' in patch || 'device' in patch ? { chosen: true } : {}) })), [update]);
    const setFeature = useCallback((k: FeatureKey, on: boolean) => update(stored => withFeature(stored, k, on)), [update]);
    const features = useMemo(() => resolveFeatures(preferences.features), [preferences.features]);
    // Notifications are on by default: ask the system once (and create the Android channel) when nobody has decided yet.
    useEffect(() => { if (!ready || !preferences.device || permission !== 'undetermined') return; let active = true; void platform.enable().then(status => { if (active && alive.current) setPermission(status); }).catch(() => { }); return () => { active = false; }; }, [ready, preferences.device, permission]);
    useEffect(() => { alive.current = true; AsyncStorage.getItem(key).then(raw => { if (!alive.current)
        return; if (raw) {
        const p = parsePreferences(raw, Date.now());
        current.current = p;
        setPreferences(p);
    } setReady(true); }).catch(e => { if (alive.current)
        setError(e.message); }); return () => { alive.current = false; }; }, [key]);
    useEffect(() => {
        let active = true, busy = false;
        async function refresh() { if (busy || !active)
            return; busy = true; try {
            const status = await platform.permission();
            if (active) {
                setPermission(status);
                setNow(Date.now());
            }
            if (rooms.available && (preferences.inApp || preferences.device)) {
                const result = await request<Alert[]>('alerts');
                if (active)
                    setAlerts(result);
            }
            else if (active)
                setAlerts([]);
        }
        catch (e) {
            if (active) {
                setAlerts([]);
                const problem = refreshError(e, true);
                if (problem) setError(problem);
            }
        }
        finally {
            busy = false;
        } }
        refreshAlerts.current = refresh;
        void refresh();
        const timer = setInterval(() => { if (AppState.currentState === 'active' || AppState.currentState === null)
            void refresh(); }, 30000);
        const subscription = AppState.addEventListener('change', state => { if (state === 'active')
            void refresh();
        else
            setAlerts([]); });
        return () => { active = false; refreshAlerts.current = null; clearInterval(timer); subscription.remove(); };
    }, [rooms.available, preferences.inApp, preferences.device, request]);
    // Room reminders are scheduled with the OS so they fire on time even when the app is closed.
    // The schedule is rebuilt on every room change and foreground; what was scheduled is claimed as
    // presented so the in-app path does not notify twice.
    const [roomTick, setRoomTick] = useState(0);
    // Room message pushes reach this device only while device notifications are on and allowed.
    useEffect(() => {
        if (!pushPlatform.supported || !owner || !ready || permission === 'unknown') return;
        const work = preferences.device && permission === 'granted' ? pushPlatform.registerPush() : pushPlatform.unregisterPush();
        work.then(() => perf.record('work:push', 0, preferences.device && permission === 'granted' ? 'registered' : 'unregistered'))
            .catch((e: Error) => perf.record('work:push', 0, `error ${e.message}`));
    }, [owner, ready, permission, preferences.device]);
    useRoomSignals(rooms.rooms.map(r => r.id), ['mobile_room_reminders', 'mobile_room_tasks', 'mobile_room_members'], () => { void refreshAlerts.current?.(); setRoomTick(t => t + 1); });
    useEffect(() => { const s = AppState.addEventListener('change', state => { if (state === 'active') setRoomTick(t => t + 1); }); return () => s.remove(); }, []);
    const roomKey = useMemo(() => JSON.stringify(rooms.rooms.map(r => [r.id, r.tasks.map(t => [t.id, t.status, t.deletedAt])])), [rooms.rooms]);
    useEffect(() => {
        // No account yet (boot, sign-in in progress): leave the schedule alone. Sign-out and account
        // switches cancel through the foundation cleanup instead.
        if (!roomPlatform.supported || !owner || !ready || !rooms.ready || permission === 'unknown') return;
        let current = true;
        const roomList = (JSON.parse(roomKey) as [string, [string, RoomTaskState['status'], number | null][]][])
            .map(([id, tasks]) => ({ id, tasks: tasks.map(([task, status, deletedAt]) => ({ id: task, status, deletedAt })) }));
        void (async () => {
            try {
                let desired: ScheduledReminder[] = [];
                if (rooms.available && preferences.device && preferences.features?.clubs !== false && permission === 'granted' && roomList.length) {
                    const lists = await Promise.all(roomList.map(r => request<Reminder[]>('reminders', { room: r.id })));
                    if (!current) return;
                    desired = roomReminderSchedule(owner, roomList, lists.flat(), Date.now());
                }
                const result = await roomPlatform.reconcile(owner, desired, () => current);
                perf.record('work:room-reminders', 0, `desired=${desired.length} scheduled=${result.scheduled.length} device=${preferences.device} permission=${permission}`);
                if (!current || !result.scheduled.length) return;
                const claims = result.scheduled.map(alertForScheduled);
                await update(stored => { const add = claims.filter(id => !stored.presented.includes(id)); return add.length ? { ...stored, presented: [...stored.presented, ...add] } : stored; });
            }
            catch (e) { perf.record('work:room-reminders', 0, `error ${(e as Error).message}`); /* In-app alerts still work; the schedule is rebuilt on the next change. */ }
        })();
        return () => { current = false; };
    }, [ready, permission, owner, rooms.available, rooms.ready, preferences.device, preferences.features?.clubs, roomKey, roomTick, request, update]);
    const eligible = useMemo(() => {
        const roomAlerts = alerts.filter(a => rooms.rooms.some(r => r.id === a.room_id)).map(a => ({ id: `room:${a.id}:${a.revision}`, target: a.id, room: a.room_id, title: a.title, due: Date.parse(a.due), timezone: a.timezone, revision: a.revision, read: !!a.read_at || preferences.read.includes(`room:${a.id}:${a.revision}`) }));
        const personal = (since: number) => {
            if(!planner.ready||!courses.ready)return [];
            const active=activePlanner(planner.data,courses.data.courses);
            const classes=plannerReminders({...active,deadlines:[]},now-86400000,'UTC',2).filter(r=>r.at>=since&&r.at<=now).map(r=>({id:r.id,target:r.target,title:r.title,due:r.at,timezone:r.timezone,revision:planner.data.revision,read:preferences.read.includes(r.id)}));
            return [...deadlineAlerts(active.deadlines,now,since,preferences.read),...classes];
        };
        return {
            inApp: ready && preferences.inApp ? [...personal(preferences.enabledAt), ...roomAlerts].filter(a => !preferences.dismissed?.includes(a.id)).sort((a, b) => b.due - a.due) : [],
            device: ready && preferences.device ? [...personal(preferences.deviceEnabledAt).filter(a => !(a.id.startsWith('deadline:') && preferences.features?.deadlines === false) && !(a.id.startsWith('planning:') && preferences.features?.classes === false)), ...(preferences.features?.clubs === false ? [] : roomAlerts.filter(a => a.due >= preferences.deviceEnabledAt))] : [],
        };
    }, [alerts, rooms.rooms, ready, preferences, planner.ready, planner.data, courses.ready, courses.data.courses, now]);
    const latestEligible = useRef(eligible.device);
    useEffect(() => { latestEligible.current = eligible.device; }, [eligible.device]);
    const delivery = useRef(false);
    useEffect(() => {
        if (delivery.current || !preferences.device || permission !== 'granted' || !ready)
            return;
        const pending = eligible.device.filter(i => !i.read && !current.current.presented.includes(i.id));
        if (!pending.length)
            return;
        delivery.current = true;
        void (async () => {
            try {
                for (const item of pending) {
                    if (Platform.OS !== 'web' && (item.id.startsWith('deadline:')||item.id.startsWith('planning:'))) continue;
                    if (!alive.current || !(AppState.currentState === 'active' || AppState.currentState === null))
                        break;
                    // Persist claim before OS dispatch: at most one attempt per logical alert on this device.
                    let claimed = false;
                    await update(stored => {
                        if (!stored.device || stored.presented.includes(item.id)) return stored;
                        claimed = true;
                        return { ...stored, presented: [...stored.presented, item.id] };
                    });
                    if (claimed && alive.current && current.current.device && latestEligible.current.some(i => i.id === item.id && !i.read) && (AppState.currentState === 'active' || AppState.currentState === null))
                        await platform.present(item.id);
                }
            }
            catch (e) {
                if (alive.current)
                    setError(`Device alert could not be displayed: ${(e as Error).message}`);
            }
            finally {
                delivery.current = false;
            }
        })();
    }, [eligible.device, permission, preferences.device, ready, update]);
    async function enableDevice() { const status = await platform.enable(); if (!alive.current)
        return; setPermission(status); await save({ device: status === 'granted', deviceEnabledAt: Date.now() }); }
    async function markRead(item: NotificationRecord) { if (item.room)
        await request('read-alert', { id: item.target, revision: item.revision }); await update(stored => ({ ...stored, read: [...new Set([...stored.read, item.id])] })); }
    // Deleting also marks the alert read so it is not presented on the device again. Older ids are dropped to keep storage small.
    async function dismiss(items: NotificationRecord[]) {
        const ids = items.map(i => i.id);
        await Promise.all(items.filter(i => i.room && !i.read).map(i => request('read-alert', { id: i.target, revision: i.revision }).catch(() => { })));
        await update(stored => ({ ...stored, read: [...new Set([...stored.read, ...ids])], dismissed: [...new Set([...(stored.dismissed ?? []), ...ids])].slice(-500) }));
    }
    return <Context.Provider value={{ items: eligible.inApp, preferences, permission, ready, error, save, features, setFeature, enableDevice, markRead, dismiss }}>{children}</Context.Provider>;
}
export function useNotifications() { const value = useContext(Context); if (!value)
    throw new Error('NotificationsProvider missing'); return value; }
