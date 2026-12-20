// Ringing deadline alarm (spec 035, design K4): laid out like an incoming call. Tapping the alarm notification opens
// this screen; the sound keeps ringing until Slide to stop, Snooze 10 min or Mark done, here or on the notification.
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, PanResponder, Platform, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Notice, Touch } from '@/components/ui';
import { Icon } from '@/components/icon';
import { KMark } from '@/features/onboarding/ui';
import { usePlanner } from '@/features/planner/provider';
import { useCourses } from '@/features/courses/provider';
import { usePlannerClock } from '@/features/planner/clock';
import { alarmView, leaveTarget, slideProgress, slideStops } from '@/features/planner/alarms';
import { ringingTitle, snoozeRinging, stopRinging } from '@/features/planner/alarm-platform';
import type { PlannerChange } from '@/features/planner/model';
import { fonts } from '@/theme/tokens';

const RED = '#D2452B', CALM = '#103747', GREEN = '#237760', KNOB = 60, PAD = 7;

function leave() {
  if (leaveTarget(router.canGoBack()) === 'back') router.back();
  else router.replace('/overview' as never);
}

function useReduceMotion() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(v => { if (live) setOn(v); }).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setOn);
    return () => { live = false; sub?.remove(); };
  }, []);
  return on;
}

export default function AlarmScreen() {
  const { id: raw } = useLocalSearchParams<{ id?: string }>(), id = typeof raw === 'string' ? raw : '';
  const insets = useSafeAreaInsets(), now = usePlannerClock(), still = useReduceMotion();
  const { data, ready, save } = usePlanner(), { data: academic } = useCourses();
  const [stored] = useState(() => (id ? ringingTitle(id) : null));
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const attempt = useRef<PlannerChange | null>(null);
  const deadline = data.deadlines.find(d => d.id === id);
  const course = deadline ? academic.courses.find(c => c.id === deadline.courseId) : undefined;
  const view = alarmView(ready ? deadline : undefined, stored, course?.name, now);
  const actions = ready && !view.missing;

  async function stop() { if (id) await stopRinging(id).catch(() => {}); leave(); }
  async function snooze() {
    if (busy) return; setBusy(true);
    if (id) await snoozeRinging(id, view.title).catch(() => {});
    leave();
  }
  async function done() {
    if (busy || !deadline) return; setBusy(true); setError('');
    attempt.current ??= { kind: 'complete', id: deadline.id, done: true, revision: data.revision, operation: randomUUID() };
    try {
      await save(attempt.current); attempt.current = null;
      await stopRinging(id).catch(() => {}); leave();
    } catch (e) {
      // The sound still stops; the student can try again or slide to stop.
      await stopRinging(id).catch(() => {});
      setError((e as Error).message); setBusy(false);
    }
  }

  return <View style={{ flex: 1, backgroundColor: '#0B1F29' }}>
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" accessible={false}>
      <Defs><LinearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#1B4556" /><Stop offset="1" stopColor="#0B1F29" /></LinearGradient></Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#bg)" />
    </Svg>
    <View style={{ flex: 1, alignItems: 'center', paddingTop: insets.top + 52, paddingBottom: insets.bottom + 28, paddingHorizontal: 26 }}>
      <Text style={[s.muted, { fontSize: 15 }]}>Kaivo · Deadline</Text>
      <Text accessibilityRole="header" numberOfLines={3} style={{ fontFamily: fonts.display, fontSize: 34, lineHeight: 40, color: '#fff', textAlign: 'center', marginTop: 10 }}>{view.title}</Text>
      <Text style={[s.muted, { fontSize: 16, marginTop: 6 }]}>{view.detail}</Text>
      <Avatar color={view.late ? RED : CALM} still={still} />
      <View style={{ marginTop: 'auto', width: '100%', gap: 14 }}>
        {!!error && <Notice error>{error}</Notice>}
        {actions && <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
          <RoundButton label="Snooze 10 min" icon="clock" background="rgba(255,255,255,0.13)" disabled={busy} onPress={() => void snooze()} />
          <RoundButton label="Mark done" icon="check" background={GREEN} disabled={busy} onPress={() => void done()} />
        </View>}
        <SlideToStop onStop={() => void stop()} />
      </View>
    </View>
  </View>;
}

function Avatar({ color, still }: { color: string; still: boolean }) {
  const [pulse] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (still) { pulse.setValue(0); return; }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 1400, useNativeDriver: Platform.OS !== 'web' }),
      Animated.timing(pulse, { toValue: 0, duration: 1400, useNativeDriver: Platform.OS !== 'web' }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [pulse, still]);
  const ring = (size: number, alpha: string, grow: number) => <Animated.View style={{ position: 'absolute', width: size, height: size, borderRadius: size / 2, backgroundColor: alpha,
    transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, grow] }) }] }} />;
  return <View accessible={false} importantForAccessibility="no-hide-descendants" style={{ marginTop: 40, width: 208, height: 208, alignItems: 'center', justifyContent: 'center' }}>
    {ring(208, 'rgba(255,255,255,0.03)', 1.04)}
    {ring(168, 'rgba(255,255,255,0.063)', 1.07)}
    <View style={{ width: 132, height: 132, borderRadius: 66, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <KMark size={78} stem="#fff" arm="#fff" dot="#FFC35C" />
    </View>
  </View>;
}

function RoundButton({ label, icon, background, disabled, onPress }: { label: string; icon: 'clock' | 'check'; background: string; disabled: boolean; onPress: () => void }) {
  return <Touch label={label} disabled={disabled} onPress={onPress} style={{ alignItems: 'center', borderRadius: 20, paddingHorizontal: 6 }}>
    <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: background, alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
      <Icon name={icon} size={28} color="#fff" />
    </View>
    <Text style={[s.muted, { fontSize: 13, opacity: 0.85 }]}>{label}</Text>
  </Touch>;
}

// The slide's gesture state lives in this closure (not React state): the handlers read it only while a finger moves.
function slideGesture(x: Animated.Value) {
  let track = 0, fired = false, stop = () => {};
  const native = Platform.OS !== 'web';
  const fire = () => { if (fired) return; fired = true; stop(); };
  const pan = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_, g) => x.setValue(slideProgress(g.dx, track) * track),
    onPanResponderRelease: (_, g) => {
      if (!fired && slideStops(g.dx, track)) { Animated.timing(x, { toValue: track, duration: 120, useNativeDriver: native }).start(); fire(); }
      else Animated.spring(x, { toValue: 0, useNativeDriver: native, bounciness: 6 }).start();
    },
    onPanResponderTerminate: () => Animated.spring(x, { toValue: 0, useNativeDriver: native }).start(),
  });
  return { pan, fire, setTrack: (width: number) => { track = Math.max(0, width - KNOB - PAD * 2); }, setStop: (fn: () => void) => { stop = fn; } };
}

function SlideToStop({ onStop }: { onStop: () => void }) {
  const [x] = useState(() => new Animated.Value(0));
  const [gesture] = useState(() => slideGesture(x));
  useEffect(() => { gesture.setStop(onStop); }, [gesture, onStop]);
  return <View onLayout={(e: LayoutChangeEvent) => gesture.setTrack(e.nativeEvent.layout.width)} accessible accessibilityRole="button" accessibilityLabel="Stop alarm"
    accessibilityHint="Or slide the knob to the right end" accessibilityActions={[{ name: 'activate', label: 'Stop alarm' }]}
    onAccessibilityAction={gesture.fire}
    style={{ height: 74, borderRadius: 37, backgroundColor: 'rgba(255,255,255,0.12)', justifyContent: 'center', alignItems: 'center' }}>
    <Text style={{ fontFamily: fonts.bold, fontSize: 16, color: '#fff' }}>Slide to stop</Text>
    <Text style={{ position: 'absolute', right: 22, color: '#fff', opacity: 0.5, fontFamily: fonts.bold, fontSize: 16 }}>›››</Text>
    <Animated.View {...gesture.pan.panHandlers} style={{ position: 'absolute', left: PAD, width: KNOB, height: KNOB, borderRadius: KNOB / 2, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', transform: [{ translateX: x }] }}>
      <Icon name="chevron" size={26} color="#B7351D" />
    </Animated.View>
  </View>;
}

const s = StyleSheet.create({ muted: { fontFamily: fonts.medium, color: 'rgba(255,255,255,0.75)', textAlign: 'center' } });
