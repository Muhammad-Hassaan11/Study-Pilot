// Latin-only on-device text recognition (spec 029 Task 4b). Android only; returns null where the native
// module is missing (web, iOS, builds made before this module existed) or on any failure.
import { requireOptionalNativeModule } from 'expo-modules-core';

type Frame = { left: number; top: number; width: number; height: number };
export type NativeOcr = { text: string; blocks: { text: string; lines: { text: string; frame: Frame | null }[] }[] };
const native = requireOptionalNativeModule<{ recognize(uri: string): Promise<NativeOcr> }>('TextRecognition');

export const textRecognitionAvailable = !!native;
export async function recognize(uri: string): Promise<NativeOcr | null> {
  if (!native) return null;
  try { return await native.recognize(uri); } catch { return null; }
}
