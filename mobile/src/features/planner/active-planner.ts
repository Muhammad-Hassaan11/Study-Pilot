import type { Course } from '../courses/model.ts';
import type { PlannerData } from './model.ts';

// Archiving affects planning, not stored occurrences, marks, or attendance history.
export function activePlanner(data: PlannerData, courses: Course[]): PlannerData {
    const active = new Set(courses.filter(c => !c.archived).map(c => c.id));
    return { ...data, series: data.series.filter(s => active.has(s.versions[0]?.courseId)),
        deadlines: data.deadlines.filter(d => !d.courseId || active.has(d.courseId)) };
}
