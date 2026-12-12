// Which side of the LMS an account sees (spec 031, "One account, one side"). Pure.
import type { LmsView } from './types.ts';

/** The single place that decides the side from the Kaivo role. null means "ask once on the connect page".
 *  Once a role is set, the role decides the side: a demo of the other side is hidden when the LMS opens (openOnPhone).
 *  Without a role, or for a professional, the stored side stays until Remove demo. */
export function demoViewFor(role: string | null | undefined): LmsView | null {
  if (role === 'student') return 'learn';
  if (role === 'teacher') return 'teach';
  return null;
}
export const homeFor = (view: LmsView): '/lms/courses' | '/lms/teach' => (view === 'teach' ? '/lms/teach' : '/lms/courses');
