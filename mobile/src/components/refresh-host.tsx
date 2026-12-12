// Connects pull-to-refresh to the data of the whole app. Draws nothing.
import { useEffect, useRef } from 'react';
import { onPull } from '@/lib/refresh';
import { useCourses } from '@/features/courses/provider';
import { usePlanner } from '@/features/planner/provider';
import { useGrading } from '@/features/grading/provider';
import { useStudy } from '@/features/study/provider';
import { useNotesPassive } from '@/features/notes/provider';
import { useJournalPassive } from '@/features/journal/provider';
import { useCareerPassive } from '@/features/career/provider';

export function RefreshHost() {
  const courses = useCourses(), planner = usePlanner(), grading = useGrading(), study = useStudy();
  const notes = useNotesPassive(), journal = useJournalPassive(), careers = useCareerPassive();
  const load = useRef<(() => unknown)[]>([]);
  useEffect(() => { load.current = [courses.refresh, planner.refresh, grading.refresh, study.refresh, () => notes?.refresh(), () => journal?.retry(), () => careers?.refresh()]; });
  useEffect(() => onPull(() => Promise.allSettled(load.current.map(async run => run()))), []);
  return null;
}
