// The first-run steps (spec 032, Task 7). Pure: no React, storage or clock.
import { readRoleDetails, type Profile, type Role } from '../foundation/model.ts';
import { configFor, DEFAULT_ROLE, topics } from '../role/config.ts';

export const QUESTIONS = ['name', 'role', 'context', 'interests'] as const;
export const STEPS = [...QUESTIONS, 'done'] as const;
export type Step = (typeof STEPS)[number];
/** null means "not answered". `step` is the screen the person is on, so a restart opens the same one. */
export type Draft = { step: Step; name: string | null; role: Role | null; context: string | null; interests: string[] };
export type Action =
  | { type: 'name'; name: string } | { type: 'role'; role: Role } | { type: 'context'; context: string } | { type: 'tick'; id: string }
  | { type: 'next' } | { type: 'back' };

export const NAME_MAX = 80;
/** Ends with the owner id, so signing out removes it with the account's other local data. */
export const draftKey = (owner: string) => `studypilot.onboarding.v1.${owner}`;
export const emptyDraft = (): Draft => ({ step: 'name', name: null, role: null, context: null, interests: [] });

const topicIds = new Set(topics.map(t => t.id));
/** The ids that can be ticked for a role. Anything else came from an older app or another role. */
const allowed = (role: Role | null) => new Set([...configFor(role).boxes.map(b => b.id), ...topicIds]);

export function reduceDraft(draft: Draft, action: Action): Draft {
  switch (action.type) {
    case 'name': return { ...draft, name: action.name.slice(0, NAME_MAX) };
    // Another role asks other questions, so its context and boxes go. Topics are for everyone.
    case 'role': return action.role === (draft.role ?? DEFAULT_ROLE) ? { ...draft, role: action.role }
      : { ...draft, role: action.role, context: null, interests: draft.interests.filter(id => topicIds.has(id)) };
    case 'context': return configFor(draft.role).contexts.some(c => c.id === action.context) ? { ...draft, context: action.context } : draft;
    case 'tick': return !allowed(draft.role).has(action.id) ? draft
      : { ...draft, interests: draft.interests.includes(action.id) ? draft.interests.filter(id => id !== action.id) : [...draft.interests, action.id] };
    // Continue and Skip are the same move: what was answered stays, and what was not gets its default when saving.
    case 'next': return { ...draft, step: STEPS[Math.min(STEPS.indexOf(draft.step) + 1, STEPS.length - 1)] };
    // All set is the end: the answers are already on their way.
    case 'back': return draft.step === 'done' ? draft : { ...draft, step: STEPS[Math.max(STEPS.indexOf(draft.step) - 1, 0)] };
  }
}

/** Reads a saved draft. Anything unreadable is dropped, never thrown: the steps can always start again. */
export function parseDraft(raw: string | null): Draft | null {
  let saved: Record<string, unknown> | null;
  try { saved = raw ? JSON.parse(raw) : null; } catch { return null; }
  const step = STEPS.find(s => s === saved?.step);
  if (!saved || !step) return null;
  const { role, interests } = readRoleDetails(saved), ids = allowed(role);
  return {
    step, role, name: typeof saved.name === 'string' ? saved.name.slice(0, NAME_MAX) : null,
    context: configFor(role).contexts.find(c => c.id === saved.context)?.id ?? null,
    interests: interests.filter((id, i) => ids.has(id) && interests.indexOf(id) === i),
  };
}

/** The name in the box: what was typed, or the sign-in account's name until something is typed. */
export const draftName = (draft: Draft, accountName = '') => draft.name ?? accountName.slice(0, NAME_MAX);
/** The words on the All set chips, in the order they were on the screen. */
export const chosenLabels = (draft: Draft) => [...configFor(draft.role).boxes, ...topics].filter(o => draft.interests.includes(o.id)).map(o => o.title);

export type RoleChange = { role: Role; roleContext?: string | null; interests?: string[]; name?: string; onboarded?: true };
/** What the steps save, once. Unanswered questions get their defaults. */
export function finalValues(draft: Draft, accountName = ''): RoleChange & { onboarded: true } {
  return { role: draft.role ?? DEFAULT_ROLE, roleContext: draft.context, interests: draft.interests, name: draftName(draft, accountName).trim(), onboarded: true };
}

/** True only for an account nobody has used: the server says it has not finished the steps, and nothing was ever saved to it. */
export const isNewAccount = (profile: Profile | null) => !!profile && !profile.onboarded && profile.revision === 0 && !profile.name.trim();
/** Where the app opens. `checked`: the server confirmed this profile. `waited`: its answer took too long.
 *  'send' opens the Overview too, and quietly saves answers that could not be saved last time. */
export function entryFor(s: { profile: Profile | null; draft: Draft | null; checked: boolean; offline: boolean; waited: boolean }): 'overview' | 'steps' | 'send' | 'wait' {
  // A draft was begun by a new account, so it is finished or sent even when the profile was changed in between.
  const begun = !!s.profile && !s.profile.onboarded && !!s.draft, finished = begun && s.draft?.step === 'done';
  if (!begun && !isNewAccount(s.profile)) return 'overview';
  if (!s.checked) return s.offline || s.waited ? 'overview' : 'wait';
  return finished ? 'send' : 'steps';
}
