// Swipe from the left edge to go back (owner, 2026-12-12). Pure, so it is tested.
export const EDGE = 32;
/** The finger began at the edge and moves clearly to the right, not up or down. */
export const isBackSwipe = (startX: number, dx: number, dy: number) => startX <= EDGE && dx > 12 && dx > Math.abs(dy) * 1.8;
// Sheets and dialogs that are open. Their touches reach the page under them too, and there a swipe must do nothing.
let covers = 0;
export function coverPage() { covers++; let on = true; return () => { if (on) { on = false; covers--; } }; }
export const pageCovered = () => covers > 0;
/** Far enough, or a quick flick. */
export const goesBack = (dx: number, vx: number) => dx > 90 || (dx > 40 && vx > 0.5);
