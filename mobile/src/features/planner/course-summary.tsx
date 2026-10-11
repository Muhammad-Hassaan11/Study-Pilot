import { View } from 'react-native';
import { Txt } from '@/components/ui';
import { usePlanner } from './provider';
import { usePlannerClock } from './clock';
import { courseSchedules } from './course-schedule';

export function CourseSchedule({ course, roomsOnly = false }: { course: string; roomsOnly?: boolean }) {
    const planner = usePlanner(), now = usePlannerClock();
    const schedules = courseSchedules(planner.data, course, now);
    if (!planner.ready) return <Txt variant="small">{planner.loading ? 'Loading schedule…' : 'Schedule unavailable'}</Txt>;
    return <View style={{ gap: 6 }}>
        {!!planner.error && <Txt variant="small">Schedule may be out of date.</Txt>}
        {!schedules.length && <Txt variant="small">{roomsOnly ? 'Room not added' : 'Schedule not added'}</Txt>}
        {roomsOnly ? [...new Set(schedules.map(s => s.room || 'Room not added'))].map(room => <Txt key={room}>{room}</Txt>)
            : schedules.map(s => <Txt key={s.id} variant="small">{s.label} · {s.room || 'Room not added'}</Txt>)}
    </View>;
}
