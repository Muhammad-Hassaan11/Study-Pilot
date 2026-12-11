// On-device background removal (spec mobile/025, background.md). Falls back (ok:false) when the native module
// is missing (web, iOS for now, old builds) so the caller uses the crop path.
import { requireOptionalNativeModule } from 'expo-modules-core';

type Result = { ok: boolean; uri: string; coverage: number; reason?: string };
const native = requireOptionalNativeModule<{ removeBackground(uri: string, background: string, size: number): Promise<Result> }>('Cutout');

export const cutoutAvailable = !!native;
export async function removeBackground(uri: string, background = '#F4F4F6', size = 1024): Promise<Result> {
  if (!native) return { ok: false, uri, coverage: 0, reason: 'unavailable' };
  try { return await native.removeBackground(uri, background, size); }
  catch { return { ok: false, uri, coverage: 0, reason: 'error' }; }
}
