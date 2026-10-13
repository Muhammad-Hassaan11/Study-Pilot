import { localParts } from './time.ts';
import type { PlannerData } from './model.ts';

// Keep distinct recurrence versions and rooms; historical versions remain in storage.
export function courseSchedules(data: PlannerData, course: string, now: number) {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return data.series.flatMap(series => series.versions.flatMap((version, index) => {
        if (version.courseId !== course || version.cancelled) return [];
        const today = localParts(now, version.timezone).date;
        const next = series.versions[index + 1];
        if ((version.recurrence==='once'&&version.from<today)||(version.until&&version.until<today)) return [];
        if ((next && next.from <= today) || (version.periodEnd && version.periodEnd < today)) return [];
        const starts = version.periodStart > version.from ? version.periodStart : version.from;
        return [{ id: `${series.id}:${version.from}`, room: version.room,
            label: `${version.recurrence==='once'?version.from:version.days.map(day => days[day]).join(', ')} · ${version.start}–${version.end} · ${version.timezone}${starts > today ? ` · From ${starts}` : ''}${next ? ` · Before ${next.from}` : ''}` }];
    }));
}
