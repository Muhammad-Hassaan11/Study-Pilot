import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { createRecorder } from './metrics';

// Set EXPO_PUBLIC_PERF_LOG=1 for a measurement build. It is inlined at bundle time, so it also works in release builds;
// when unset, every export below is a no-op and nothing is recorded.
const enabled = process.env.EXPO_PUBLIC_PERF_LOG === '1';
export const perf = createRecorder({ enabled, now: () => performance.now(), log: line => console.log(line) });

// Approximates JS start: this module is the first import of the root layout.
const bootStart = perf.now();
const bootMarked = new Set<string>();
export function markBoot(phase: string, detail?: string) {
  if (!enabled || bootMarked.has(phase)) return;
  bootMarked.add(phase);
  perf.record(`boot:${phase}`, perf.now() - bootStart, detail);
}
export function markBootPainted(phase: string, detail?: string) {
  if (enabled && !bootMarked.has(phase)) requestAnimationFrame(() => markBoot(phase, detail));
}

/** Records screen render start → first frame where `ready` is true. "instant" means data was already there on the first render. */
function useScreenReadyEnabled(name: string, ready: boolean) {
  const [opened] = useState(() => performance.now());
  const [instant] = useState(ready);
  const done = useRef(false);
  useEffect(() => {
    if (!ready || done.current) return;
    done.current = true;
    requestAnimationFrame(() => perf.record(`screen:${name}`, perf.now() - opened, instant ? 'instant' : 'waited'));
  }, [name, ready, opened, instant]);
}
function useNothing(_name: string, _ready: boolean) {}
export const useScreenReady = enabled ? useScreenReadyEnabled : useNothing;

type ScrollHandlers = { onScrollBeginDrag?: () => void; onScrollEndDrag?: () => void; onMomentumScrollBegin?: () => void; onMomentumScrollEnd?: () => void };
const noHandlers: ScrollHandlers = {};
/** Counts JS-thread frames during a scroll gesture (drag + momentum). Native UI-thread drops are not visible here. */
function useScrollFramesEnabled(name?: string): ScrollHandlers {
  const state = useRef({ raf: null as number | null, last: 0, started: 0, deltas: [] as number[], stopTimer: null as ReturnType<typeof setTimeout> | null });
  useEffect(() => () => {
    const s = state.current;
    if (s.raf !== null) cancelAnimationFrame(s.raf);
    if (s.stopTimer) clearTimeout(s.stopTimer);
  }, []);
  return useMemo(() => {
    if (!name) return noHandlers;
    const s = state.current;
    const tick = (time: number) => { if (s.last) s.deltas.push(time - s.last); s.last = time; s.raf = requestAnimationFrame(tick); };
    const start = () => {
      if (s.stopTimer) { clearTimeout(s.stopTimer); s.stopTimer = null; }
      if (s.raf !== null) return;
      s.deltas = []; s.last = 0; s.started = perf.now(); s.raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      s.stopTimer = null;
      if (s.raf === null) return;
      cancelAnimationFrame(s.raf); s.raf = null;
      perf.frames(name, s.deltas, perf.now() - s.started);
    };
    // A drag may be followed by momentum; wait briefly so both count as one gesture.
    const stopSoon = () => { if (s.stopTimer) clearTimeout(s.stopTimer); s.stopTimer = setTimeout(stop, 250); };
    return { onScrollBeginDrag: start, onMomentumScrollBegin: start, onScrollEndDrag: stopSoon, onMomentumScrollEnd: stop };
  }, [name]);
}
function useNoScrollFrames(_name?: string): ScrollHandlers { return noHandlers; }
export const useScrollFrames = enabled ? useScrollFramesEnabled : useNoScrollFrames;

/** Logs the median/p95 summary each time the app goes to the background. */
function usePerfReportEnabled() {
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => { if (state === 'background') console.log(perf.report()); });
    return () => subscription.remove();
  }, []);
}
function useNoPerfReport() {}
export const usePerfReport = enabled ? usePerfReportEnabled : useNoPerfReport;
