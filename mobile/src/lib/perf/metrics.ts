// Platform-free measurement core, kept free of React Native imports so tests can run it under Node.
export type Unit = 'ms' | '%';
export type Sample = { label: string; value: number; unit: Unit; detail?: string };
export type Summary = { label: string; unit: Unit; count: number; median: number; p95: number; max: number };

export function percentile(sorted: readonly number[], p: number) {
  if (!sorted.length) return 0;
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1))];
}

export function summarize(samples: readonly Sample[]): Summary[] {
  const groups = new Map<string, Sample[]>();
  for (const sample of samples) groups.set(sample.label, [...(groups.get(sample.label) ?? []), sample]);
  return [...groups].map(([label, group]) => {
    const values = group.map(s => s.value).sort((a, b) => a - b);
    return { label, unit: group[0].unit, count: values.length, median: percentile(values, 0.5), p95: percentile(values, 0.95), max: values[values.length - 1] };
  }).sort((a, b) => a.label.localeCompare(b.label));
}

// The device's frame budget is estimated from its fastest typical frames, so 90/120 Hz screens are judged fairly.
export function frameInterval(deltas: readonly number[]) {
  const sorted = [...deltas].sort((a, b) => a - b);
  return Math.min(1000 / 60, Math.max(1000 / 144, percentile(sorted, 0.1) || 1000 / 60));
}

export function frameStats(deltas: readonly number[]) {
  const interval = frameInterval(deltas);
  let dropped = 0, longest = 0;
  for (const delta of deltas) { dropped += Math.max(0, Math.round(delta / interval) - 1); longest = Math.max(longest, delta); }
  const expected = deltas.length + dropped;
  return { frames: deltas.length, dropped, expected, longest, droppedPercent: expected ? (dropped / expected) * 100 : 0 };
}

const round = (value: number) => Math.round(value * 10) / 10;

export function formatReport(samples: readonly Sample[]) {
  const rows = summarize(samples).map(s => `${s.label}  n=${s.count}  median=${round(s.median)}${s.unit}  p95=${round(s.p95)}${s.unit}  max=${round(s.max)}${s.unit}`);
  return ['[perf] summary', ...(rows.length ? rows : ['(no samples)'])].join('\n');
}

export function createRecorder({ enabled, now, log, limit = 500 }: { enabled: boolean; now: () => number; log: (line: string) => void; limit?: number }) {
  const samples: Sample[] = [];
  function record(label: string, value: number, detail?: string, unit: Unit = 'ms') {
    if (!enabled) return;
    samples.push({ label, value, unit, detail });
    if (samples.length > limit) samples.shift();
    log(`[perf] ${label} ${round(value)}${unit}${detail ? ` (${detail})` : ''}`);
  }
  async function time<T>(label: string, run: () => Promise<T>, describe?: (result: T) => string): Promise<T> {
    if (!enabled) return run();
    const started = now();
    try {
      const result = await run();
      record(label, now() - started, describe?.(result) ?? 'ok');
      return result;
    } catch (error) {
      record(label, now() - started, `threw ${error instanceof Error ? error.name : 'error'}`);
      throw error;
    }
  }
  function frames(label: string, deltas: readonly number[], duration: number) {
    if (!enabled || deltas.length < 2) return;
    const stats = frameStats(deltas);
    record(`frames:${label}`, stats.droppedPercent, `dropped ${stats.dropped}/${stats.expected} · longest ${round(stats.longest)}ms · ${round(duration / 1000)}s`, '%');
  }
  return { enabled, now, record, time, frames, samples: () => [...samples], report: () => formatReport(samples) };
}
export type Recorder = ReturnType<typeof createRecorder>;
