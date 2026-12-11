// Kaivo full product video (script v2): Hook → Reveal → Kaivo AI → Hisaab → Project Rooms → Clubs →
// Career + CV → Wellness + Journal → Activities → CTA, joined with short transitions (@remotion/transitions).
// To reorder, remove or retime a chapter, edit CHAPTERS below (see video/CUSTOMIZE.md).
import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile } from 'remotion';
import { TransitionSeries, springTiming } from '@remotion/transitions';
import { fade } from '@remotion/transitions/fade';
import { slide } from '@remotion/transitions/slide';
import { GlowBackground } from './components';
import { AI_DEMO, AiFilm } from './f-ai';
import { ACTIVITIES_DEMO, ActivitiesFilm } from './f-activities';
import { CAREER_DEMO, CareerFilm } from './f-career';
import { CLUBS_DEMO, ClubsFilm } from './f-clubs';
import { HISAAB_DEMO, HisaabFilm } from './f-hisaab';
import { ROOMS_DEMO, RoomsFilm } from './f-rooms';
import { WELLNESS_DEMO, WellnessFilm } from './f-wellness';
import { Outro, filmLen } from './shell';
import { Hook, Reveal } from './scenes-a';
import { SCENES, beat, dur } from './timeline';
import { TTS, TTS_SRC } from './voice.generated';

export const TRANSITION = beat(1); // 15 frames (half a second)

/** Each feature: its film component and demo length. Used for the joined video and the solo compositions. */
export const FEATURES = [
  { id: 'AI', Film: AiFilm, demo: AI_DEMO },
  { id: 'Hisaab', Film: HisaabFilm, demo: HISAAB_DEMO },
  { id: 'ProjectRooms', Film: RoomsFilm, demo: ROOMS_DEMO },
  { id: 'Clubs', Film: ClubsFilm, demo: CLUBS_DEMO },
  { id: 'Career', Film: CareerFilm, demo: CAREER_DEMO },
  { id: 'Wellness', Film: WellnessFilm, demo: WELLNESS_DEMO },
  { id: 'Activities', Film: ActivitiesFilm, demo: ACTIVITIES_DEMO },
] as const;

export const CHAPTERS: { id: string; len: number; el: React.ReactNode }[] = [
  { id: 'hook', len: dur(SCENES.hook), el: <Hook /> },
  { id: 'reveal', len: dur(SCENES.reveal), el: <Reveal /> },
  ...FEATURES.map(({ id, Film, demo }) => ({ id, len: filmLen(demo, false), el: <Film full={false} /> })),
  { id: 'cta', len: beat(10), el: <AbsoluteFill><GlowBackground /><Outro line="Your life, on autopilot." /></AbsoluteFill> },
];

/** Frame where each chapter starts in the joined video (transitions overlap chapters by TRANSITION). */
export const CHAPTER_START: Record<string, number> = Object.fromEntries(CHAPTERS.map((c, i) => [c.id, CHAPTERS.slice(0, i).reduce((a, x) => a + x.len, 0) - TRANSITION * i]));

export const ALL_LEN = CHAPTERS.reduce((a, c) => a + c.len, 0) - TRANSITION * (CHAPTERS.length - 1);

export const AllFeatures: React.FC = () => <AbsoluteFill style={{ background: '#07120D' }}>
  <TransitionSeries>
    {CHAPTERS.flatMap((c, i) => [
      ...(i ? [<TransitionSeries.Transition key={`t-${c.id}`} presentation={i > 1 && i < CHAPTERS.length - 1 ? slide({ direction: 'from-right' }) : fade()} timing={springTiming({ config: { damping: 200 }, durationInFrames: TRANSITION })} />] : []),
      <TransitionSeries.Sequence key={c.id} durationInFrames={c.len}>{c.el}</TransitionSeries.Sequence>,
    ])}
  </TransitionSeries>
  {/* Narration: owner's TTS Maker MP3, cut at sentence pauses and placed on cue (voiceover/tts_align.py) */}
  {TTS.map((v) => <Sequence key={v.id} from={v.from} durationInFrames={v.dur + 4} layout="none">
    <Audio src={staticFile(TTS_SRC)} trimBefore={v.trimBefore} trimAfter={v.trimAfter} playbackRate={v.rate} />
  </Sequence>)}
</AbsoluteFill>;
