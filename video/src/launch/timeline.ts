// Every timing of the launch video lives here. Scene cuts and key hits are on beats.
// Music: one 120 BPM track (planned file: public/launch/music.mp3, chosen and licensed by the owner).
// At 120 BPM and 30 fps one beat = 15 frames, so every whole and half second is a beat.
export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;
export const BPM = 120;
export const BEAT = (60 / BPM) * FPS; // 15 frames
export const BAR = BEAT * 4; // 60 frames

/** Frame of beat n (0-based). */
export const beat = (n: number) => Math.round(n * BEAT);
/** Snap any frame to the nearest beat. */
export const onBeat = (frame: number) => Math.round(frame / BEAT) * BEAT;
/** Seconds to a frame snapped to the beat grid. */
export const sec = (s: number) => onBeat(s * FPS);

type Scene = { id: string; start: number; end: number };
const scene = (id: string, from: number, to: number): Scene => ({ id, start: sec(from), end: sec(to) });

export const SCENES = {
  hook: scene('hook', 0, 7),
  reveal: scene('reveal', 7, 14),
  aiPlanner: scene('aiPlanner', 14, 29),
  timetable: scene('timetable', 29, 46),
  money: scene('money', 46, 63), // replaces Wardrobe 3D (owner change, Phase 4)
  together: scene('together', 63, 77),
  bloom: scene('bloom', 77, 85),
  cta: scene('cta', 85, 90),
} as const;

export const dur = (s: Scene) => s.end - s.start;
export const TOTAL = SCENES.cta.end; // 2700 frames = 90 s

// Sanity: every cut is on a beat and scenes are contiguous.
const list = Object.values(SCENES);
list.forEach((s, i) => {
  if (s.start % BEAT || s.end % BEAT) throw new Error(`Scene ${s.id} is off-beat`);
  if (i && list[i - 1].end !== s.start) throw new Error(`Gap before ${s.id}`);
});
