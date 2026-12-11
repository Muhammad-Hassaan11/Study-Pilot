import React from 'react';
import { AbsoluteFill, Composition, Folder, useCurrentFrame, useVideoConfig } from 'remotion';
import { TestComposition, TEST_DURATION } from './launch/Test';
import * as L from './launch/timeline';
import { Launch, LAUNCH_BUILT } from './launch/Launch';
import { AllFeatures, ALL_LEN, FEATURES as KAIVO_FEATURES } from './launch/AllFeatures';
import { filmLen } from './launch/shell';
import { TransitionSeries, linearTiming } from '@remotion/transitions';
import { fade } from '@remotion/transitions/fade';
import { slide } from '@remotion/transitions/slide';
import { FEATURES, FeatureScene, DayInLife, Intro, Model, Montage, Outro, Problem, Tech } from './scenes';
import { FPS } from './theme';

const T = 15;
type Step = { el: React.ReactNode; d: number };
const total = (s: Step[]) => s.reduce((a, b) => a + b.d, 0) - T * (s.length - 1);

const Progress: React.FC = () => {
  const f = useCurrentFrame(), { durationInFrames } = useVideoConfig();
  return <AbsoluteFill style={{ justifyContent: 'flex-end', pointerEvents: 'none' }}>
    <div style={{ height: 8, width: `${(f / durationInFrames) * 100}%`, background: '#6FDC8C' }} />
  </AbsoluteFill>;
};

const Film: React.FC<{ steps: Step[] }> = ({ steps }) => <><TransitionSeries>
  {steps.flatMap((s, i) => [
    ...(i ? [<TransitionSeries.Transition key={`t${i}`} presentation={i % 2 ? slide({ direction: 'from-right' }) : fade()} timing={linearTiming({ durationInFrames: T })} />] : []),
    <TransitionSeries.Sequence key={i} durationInFrames={s.d}>{s.el}</TransitionSeries.Sequence>,
  ])}
</TransitionSeries><Progress /></>;

const linkedin: Step[] = [
  { el: <Intro vertical />, d: 120 },
  { el: <Problem vertical />, d: 160 },
  ...FEATURES.map((f, i) => ({ el: <FeatureScene f={f} vertical dark={i % 2 === 1} />, d: f.dur })),
  { el: <DayInLife vertical />, d: 170 },
  { el: <Montage vertical />, d: 90 },
  { el: <Outro vertical />, d: 120 },
];

const pitch: Step[] = [
  { el: <Intro />, d: 150 },
  { el: <Problem />, d: 180 },
  ...FEATURES.map((f, i) => ({ el: <FeatureScene f={f} dark={i % 2 === 1} />, d: f.dur + 30 })),
  { el: <DayInLife />, d: 180 },
  { el: <Montage />, d: 120 },
  { el: <Tech />, d: 180 },
  { el: <Model />, d: 210 },
  { el: <Outro pitch />, d: 150 },
];

export const Root: React.FC = () => <>
  <Composition id="LinkedIn" component={() => <Film steps={linkedin} />} durationInFrames={total(linkedin)} fps={FPS} width={1080} height={1350} />
  <Composition id="Pitch" component={() => <Film steps={pitch} />} durationInFrames={total(pitch)} fps={FPS} width={1920} height={1080} />
  <Folder name="Launch">
    <Composition id="KaivoLaunch" component={Launch} durationInFrames={LAUNCH_BUILT} fps={L.FPS} width={L.WIDTH} height={L.HEIGHT} />
    <Composition id="LaunchTest" component={TestComposition} durationInFrames={TEST_DURATION} fps={L.FPS} width={L.WIDTH} height={L.HEIGHT} />
  </Folder>
  <Folder name="Features">
    <Composition id="Kaivo-FullVideo" component={AllFeatures} durationInFrames={ALL_LEN} fps={L.FPS} width={L.WIDTH} height={L.HEIGHT} />
    {KAIVO_FEATURES.map(({ id, Film: F, demo }) => <Composition key={id} id={`Kaivo-${id}`} component={() => <F />} durationInFrames={filmLen(demo)} fps={L.FPS} width={L.WIDTH} height={L.HEIGHT} />)}
  </Folder>
</>;
