export type SmartKey = 'hisaab' | 'effort' | 'reminderTime' | 'mood' | 'photoScan' | 'activity';
export type SmartSettings = Record<SmartKey, boolean>;

export const smartKeys: SmartKey[] = ['hisaab', 'effort', 'reminderTime', 'mood', 'photoScan', 'activity'];
export const smartKey = (owner: string) => `kaivo.smart.v1.${owner}`;

/** Mood insights and activity auto-detect are opt-in; everything else starts on. */
export const defaultSmart = (): SmartSettings => ({ hisaab: true, effort: true, reminderTime: true, mood: false, photoScan: true, activity: false });

/** Unknown keys ignored, missing or non-boolean keys use defaults, corrupt storage gives defaults. */
export function parseSmart(raw: string | null): SmartSettings {
  const out = defaultSmart();
  if (!raw) return out;
  try {
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== 'object' || Array.isArray(data)) return out;
    for (const key of smartKeys) {
      const v = (data as Record<string, unknown>)[key];
      if (typeof v === 'boolean') out[key] = v;
    }
  } catch {
    return defaultSmart();
  }
  return out;
}

/** Next value after a switch change; null when nothing is loaded yet (never write then). */
export function nextSmart(base: SmartSettings | null, key: SmartKey, on: boolean): SmartSettings | null {
  return base ? { ...base, [key]: on } : null;
}
