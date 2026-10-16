import type { Room, RoomDraft } from './model';

export type LocalRoomDraft = { id: string; operation: string; value: RoomDraft; savedAt: number };
export const roomCacheKey = (owner: string) => `studypilot.rooms.cache.${owner}`;
export const roomDraftKey = (owner: string) => `studypilot.rooms.draft.${owner}`;
export function roomAccessDenied(code: string) {
  return ['42501', '28000', 'PGRST301', 'PGRST302'].includes(code);
}
export function parseRoomCache(raw: string | null): Room[] {
  if (!raw) return [];
  const value = JSON.parse(raw);
  if (!Array.isArray(value) || value.some(room => !room || typeof room.id !== 'string' || typeof room.name !== 'string' || typeof room.subject !== 'string' || !Number.isFinite(room.due) || !Array.isArray(room.members) || room.members.some((m: { id?: unknown; name?: unknown } | null) => !m || typeof m.id !== 'string' || typeof m.name !== 'string') || !Array.isArray(room.tasks) || room.tasks.some((t: { status?: unknown } | null) => !t || !['To do', 'Doing', 'Done'].includes(String(t.status))))) return [];
  return value;
}
export function parseRoomDraft(raw: string | null): LocalRoomDraft | null {
  if (!raw) return null;
  const value = JSON.parse(raw);
  if (!value || typeof value.id !== 'string' || typeof value.operation !== 'string' || !Number.isFinite(value.savedAt) || !value.value) return null;
  if (['name', 'subject', 'date', 'time', 'timezone', 'fold'].some(key => typeof value.value[key] !== 'string')) return null;
  return value;
}
