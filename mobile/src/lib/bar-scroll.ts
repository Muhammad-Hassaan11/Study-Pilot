// The bottom bar leaves while the student scrolls down and comes back on the way up (owner, 2026-12-12). Pure, so it is tested.
export type BarState = { hidden: boolean; turn: number };
export const barStart: BarState = { hidden: false, turn: 0 };
const DOWN = 24, UP = 16, SHORT = 120;

/** `turn` is the furthest point reached, so a shaking finger does not make the bar flicker. `max` is how far the page can scroll. */
export function barNext(state: BarState, rawY: number, max: number): BarState {
  const y = Math.min(Math.max(0, rawY), Math.max(0, max)); // The bounce at either end is not a scroll.
  if (max < SHORT || y <= DOWN) return { hidden: false, turn: y };
  if (state.hidden) return state.turn - y > UP ? { hidden: false, turn: y } : { hidden: true, turn: Math.max(state.turn, y) };
  return y - state.turn > DOWN ? { hidden: true, turn: y } : { hidden: false, turn: Math.min(state.turn, y) };
}
