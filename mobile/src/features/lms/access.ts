// Which side of the LMS an account sees (spec 031, "One account, one side"). Pure.
import type { LmsView } from './types.ts';

/** The single place that decides the side from the Kaivo role. null means "ask once on the connect page".
 *  Roles arrive with spec 032; until then every caller passes null.
 *  Ruling for 032: once a role exists, the role decides the side. A different side stored with the demo is ignored and
 *  replaced. Not built yet: today the stored side wins until Remove demo. */
export function demoViewFor(role: string | null | undefined): LmsView | null {
  if (role === 'student') return 'learn';
  if (role === 'teacher') return 'teach';
  return null;
}
export const homeFor = (view: LmsView): '/lms/courses' | '/lms/teach' => (view === 'teach' ? '/lms/teach' : '/lms/courses');
