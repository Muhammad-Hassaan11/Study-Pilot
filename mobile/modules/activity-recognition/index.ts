// Activity Recognition Transition API (spec 029 Task 5). Android only; everything resolves to "unavailable"
// where the native module is missing (web, iOS, builds made before this module existed) or on any failure.
import { requireOptionalNativeModule, type EventSubscription } from 'expo-modules-core';

export type NativeTransition = {
  type: 'WALKING' | 'RUNNING' | 'ON_BICYCLE';
  transition: 'enter' | 'exit';
  elapsedRealtimeMs: number;
  wallTimeMs: number;
};
type Native = {
  isAvailable(): boolean;
  start(): Promise<boolean>;
  stop(): Promise<boolean>;
  drainPending(): NativeTransition[];
  addListener(event: 'onTransition', fn: (t: NativeTransition) => void): EventSubscription;
};
const native = requireOptionalNativeModule<Native>('ActivityRecognition');

export function isAvailable(): boolean {
  try { return !!native && native.isAvailable(); } catch { return false; }
}
export async function start(): Promise<boolean> {
  if (!native) return false;
  try { return await native.start(); } catch { return false; }
}
export async function stop(): Promise<boolean> {
  if (!native) return false;
  try { return await native.stop(); } catch { return false; }
}
export function drainPending(): NativeTransition[] {
  if (!native) return [];
  try { return native.drainPending() ?? []; } catch { return []; }
}
export function onTransition(fn: (t: NativeTransition) => void): () => void {
  if (!native) return () => {};
  try { const sub = native.addListener('onTransition', fn); return () => sub.remove(); } catch { return () => {}; }
}
