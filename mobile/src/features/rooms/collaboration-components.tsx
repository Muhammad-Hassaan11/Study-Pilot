import { View } from 'react-native';
import { router } from 'expo-router';
import * as Linking from 'expo-linking';
import { Button, Card, Notice, Touch, Txt } from '@/components/ui';
import { useStudyTheme } from '@/theme/provider';
import { usePlannerClock } from '../planner/clock';
import { exactDue } from '../planner/time';
import { useRoomCollection } from './collaboration-provider';
import { safeUrl, upcomingReminders, type Reminder } from './collaboration';
import type { Room } from './model';
export function RoomTabs({ room, active }: {
    room: string;
    active: 'Board' | 'Library' | 'Reminders' | 'Chat';
}) {
    const { colors } = useStudyTheme();
    const routes = { Board: '/room', Library: '/room-library', Reminders: '/room-reminders', Chat: '/room-chat' } as const;
    return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{(Object.keys(routes) as (keyof typeof routes)[]).map(label => <Touch key={label} label={label} selected={label === active} onPress={() => router.navigate({ pathname: routes[label], params: { id: room } })} style={{ padding: 8, backgroundColor: active === label ? colors.mint : colors.surface }}><Txt>{label}</Txt></Touch>)}</View>;
}
export function SafeLink({ url, onError }: {
    url: string;
    onError: (message: string) => void;
}) {
    if (!safeUrl(url))
        return url ? <Notice error>This link is unavailable or unsafe.</Notice> : null;
    return <Button title={`Open ${url}`} secondary onPress={() => { void Linking.openURL(url).catch(() => onError('Could not open this link.')); }}/>;
}
export function NextRoomReminder({ room }: {
    room: Room;
}) {
    const data = useRoomCollection<Reminder>(room.id, 'reminders'), now = usePlannerClock();
    const next = upcomingReminders(data.items, room.tasks, now)[0];
    if (data.error)
        return <View style={{ gap: 8 }}><Notice error>Room reminders could not load.</Notice><Button title="Retry reminders" secondary onPress={data.refresh}/></View>;
    if (!next)
        return null;
    return <Card><Touch label={`Open reminder ${next.title}`} onPress={() => router.push({ pathname: '/room-reminders', params: { id: room.id, event: next.id } })} style={{ padding: 16, gap: 6 }}><Txt variant="label">{next.title}</Txt><Txt variant="small">{next.kind} · {exactDue(Date.parse(next.due), next.timezone)}</Txt></Touch></Card>;
}
