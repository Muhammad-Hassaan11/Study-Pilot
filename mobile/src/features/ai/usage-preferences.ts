export type AiUsageKey = 'classes' | 'hisaab' | 'wellness' | 'career' | 'journal';
export type AiUsage = Record<AiUsageKey, boolean>;

export const aiUsageKeys: AiUsageKey[] = ['classes', 'hisaab', 'wellness', 'career', 'journal'];
export const aiUsageKey = (owner: string) => `kaivo.ai-usage.v1.${owner}`;

/** Journal is private, so it is off until the user opts in. */
export const defaultAiUsage = (): AiUsage => ({ classes: true, hisaab: true, wellness: true, career: true, journal: false });

/** Unknown keys are ignored, missing or non-boolean keys use defaults, corrupt storage gives defaults. */
export function parseAiUsage(raw: string | null): AiUsage {
  const out = defaultAiUsage();
  if (!raw) return out;
  try {
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== 'object' || Array.isArray(data)) return out;
    for (const key of aiUsageKeys) {
      const v = (data as Record<string, unknown>)[key];
      if (typeof v === 'boolean') out[key] = v;
    }
  } catch {
    return defaultAiUsage();
  }
  return out;
}

/** Next value after a switch change; null when nothing is loaded yet (never write then). */
export function nextAiUsage(base: AiUsage | null, key: AiUsageKey, on: boolean): AiUsage | null {
  return base ? { ...base, [key]: on } : null;
}
