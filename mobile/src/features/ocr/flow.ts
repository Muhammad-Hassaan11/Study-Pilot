// Photo scan order (spec 029 REQ-OCR-001..004): read on the device first; with fewer than 2 usable rows, or when the
// student asks for AI, use the existing server scan. Offline without a usable result gives a quiet message.
export const OFFLINE_SCAN_MESSAGE = "Couldn't read this photo offline. Connect to the internet to scan with AI.";
export const MIN_DEVICE_ROWS = 2;

export type ScanOutcome<T> = { result: T; source: 'device' | 'ai' } | { offline: string };

export async function scanWithFallback<T>(o: {
  device: () => Promise<T | null>;
  server: () => Promise<T>;
  count: (result: T) => number;
  online: () => Promise<boolean>;
  skipDevice?: boolean;
}): Promise<ScanOutcome<T>> {
  if (!o.skipDevice) {
    let local: T | null = null;
    try { local = await o.device(); } catch { local = null; } // REQ-ML-003: any device failure falls back quietly.
    if (local && o.count(local) >= MIN_DEVICE_ROWS) return { result: local, source: 'device' };
    if (!(await o.online().catch(() => true))) return { offline: OFFLINE_SCAN_MESSAGE };
  }
  return { result: await o.server(), source: 'ai' };
}
