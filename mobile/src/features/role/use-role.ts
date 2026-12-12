import { useFoundation } from '@/features/foundation/provider';
import { configFor, DEFAULT_ROLE } from './config';

/** The account's role. `chosen` is false while the person has not picked one; until then the app is the student's. */
export function useRole() {
  const role = useFoundation().profile?.role ?? null;
  return { role: role ?? DEFAULT_ROLE, chosen: role !== null, config: configFor(role) };
}
