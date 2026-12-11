// Kaivo launch video. Every scene is placed from timeline.ts (no hard-coded frames here).
import React from 'react';
import { AbsoluteFill, Sequence } from 'remotion';
import { color } from './theme';
import { SCENES, dur } from './timeline';
import { AiPlanner, Hook, Reveal } from './scenes-a';

const at = (s: (typeof SCENES)[keyof typeof SCENES]) => ({ from: s.start, durationInFrames: dur(s) });

export const Launch: React.FC = () => <AbsoluteFill style={{ background: color.bg }}>
  <Sequence name="1 Hook" {...at(SCENES.hook)}><Hook /></Sequence>
  <Sequence name="2 Problem + Reveal" {...at(SCENES.reveal)}><Reveal /></Sequence>
  <Sequence name="3 AI Planner" {...at(SCENES.aiPlanner)}><AiPlanner /></Sequence>
  {/* Batch B: 4 Timetable, 5 Money. Later: 6 Together, 7 Bloom, 8 CTA. */}
</AbsoluteFill>;

/** Length of what is built so far (Batch A ends at 0:29). */
export const LAUNCH_BUILT = SCENES.aiPlanner.end;
