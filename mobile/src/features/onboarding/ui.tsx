// Shared pieces of the sign-in screen and the first-run steps (spec 032, previews/sign-in-onboarding.html).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { SignOutButton } from '@/features/foundation/sign-out';
import { useStudyTheme } from '@/theme/provider';
import { fonts, layout } from '@/theme/tokens';
import { QUESTIONS, type Step } from './model';
import { useSteps } from './provider';

// Custom sizes are multiplied by the app's text size (0.875 by default), so they are written larger than in the picture.
const hidden = Platform.OS === 'web' ? { 'aria-hidden': true as const } : { accessible: false };

function useSetting(read: () => Promise<boolean>, event: 'reduceMotionChanged' | 'screenReaderChanged') {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let live = true;
    void read().then(value => { if (live) setOn(value); }).catch(() => {});
    const sub = AccessibilityInfo.addEventListener(event, setOn);
    return () => { live = false; sub?.remove(); };
  }, [read, event]);
  return on;
}
const readMotion = () => AccessibilityInfo.isReduceMotionEnabled();
// The browser cannot tell, and its library then always answers yes.
const readReader = () => Platform.OS === 'web' ? Promise.resolve(false) : AccessibilityInfo.isScreenReaderEnabled();
/** With a screen reader on, choosing an answer must not move the page away: the step shows Continue instead. */
export const useScreenReader = () => useSetting(readReader, 'screenReaderChanged');

/** The K of the brand, without its tile. */
export function KMark({ size, stem, arm, dot }: { size: number; stem: string; arm: string; dot: string }) {
  return <Svg width={size} height={size} viewBox="0 0 96 96" {...hidden}>
    <Path d="M32 24v48" stroke={stem} strokeWidth={12} strokeLinecap="round" />
    <Path d="M38 50L62 26M44 52L64 72" stroke={arm} strokeWidth={12} strokeLinecap="round" />
    <Circle cx={68} cy={24} r={8} fill={dot} />
  </Svg>;
}
/** A picture only: its card already says the words. It keeps its size at large text, so it stays inside its tile. */
export const Pictogram = ({ children, size }: { children: string; size: number }) =>
  <Text {...hidden} allowFontScaling={false} style={{ fontSize: size, lineHeight: size * 1.3, textAlign: 'center' }}>{children}</Text>;

/** The frame of the four questions: Back, progress and Skip stay on top; the question scrolls; `footer` stays at the bottom. */
export function StepFrame({ step, title, detail, footer, children }: { step: Exclude<Step, 'done'>; title: string; detail: string; footer?: ReactNode; children: ReactNode }) {
  const { colors } = useStudyTheme(), insets = useSafeAreaInsets(), { dispatch } = useSteps();
  const still = useSetting(readMotion, 'reduceMotionChanged');
  const [shown] = useState(() => new Animated.Value(0));
  const n = QUESTIONS.indexOf(step) + 1, [spoken] = useState(`Step ${n} of ${QUESTIONS.length}. ${title}`);
  useEffect(() => {
    const move = Animated.timing(shown, { toValue: 1, duration: 250, useNativeDriver: Platform.OS !== 'web' });
    move.start();
    return () => move.stop();
  }, [shown]);
  useEffect(() => { if (Platform.OS !== 'web') AccessibilityInfo.announceForAccessibility(spoken); }, [spoken]);
  const back = (onPress: () => void, label: string) => <Touch label={label} onPress={onPress} style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center' }}><Icon name="back" size={18} /></Touch>;
  return <View style={{ flex: 1, backgroundColor: colors.background }}>
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingTop: insets.top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: layout.inset, paddingTop: 14, paddingBottom: 6 }}>
        {step === 'name' ? <SignOutButton trigger={open => back(open, 'Back to sign in')} /> : back(() => dispatch({ type: 'back' }), 'Back')}
        <View accessible accessibilityRole="progressbar" accessibilityLabel="Progress" aria-valuemin={0} aria-valuemax={QUESTIONS.length} aria-valuenow={n} aria-valuetext={`Step ${n} of ${QUESTIONS.length}`} style={{ flex: 1, flexDirection: 'row', gap: 5 }}>
          {QUESTIONS.map((q, i) => <View key={q} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: i < n ? colors.focus : colors.border }} />)}
        </View>
        <Touch label="Skip" hint="Goes to the next step" onPress={() => dispatch({ type: 'next' })} style={{ alignItems: 'flex-end' }}><Txt variant="muted" style={{ fontSize: 15.5, fontFamily: fonts.semibold }}>Skip</Txt></Touch>
      </View>
      <Animated.View style={{ flex: 1, opacity: shown, transform: [{ translateX: still ? 0 : shown.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] }}>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, paddingHorizontal: layout.inset, paddingTop: 18, paddingBottom: footer ? 12 : Math.max(28, insets.bottom + 16) }}>
          <Txt style={{ fontSize: 13.5, letterSpacing: 1.4, fontFamily: fonts.bold, color: colors.focus }}>{`STEP ${n} OF ${QUESTIONS.length}`}</Txt>
          <Txt variant="title" accessibilityRole="header" style={{ fontSize: 29.5, letterSpacing: -0.3, marginTop: 6 }}>{title}</Txt>
          <Txt variant="muted" style={{ fontSize: 16.5, marginTop: 6, marginBottom: 20 }}>{detail}</Txt>
          {children}
        </ScrollView>
        {!!footer && <View style={{ paddingHorizontal: layout.inset, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 16) }}>{footer}</View>}
      </Animated.View>
    </KeyboardAvoidingView>
  </View>;
}

/** One answer of a single-choice step. */
export function OptionCard({ emoji, title, detail, on, onPress }: { emoji: string; title: string; detail: string; on: boolean; onPress: () => void }) {
  const { colors } = useStudyTheme();
  return <Touch role="radio" checked={on} label={`${title}. ${detail}`} onPress={onPress} style={{ borderRadius: 18, borderWidth: 1.5, borderColor: on ? colors.focus : colors.border, backgroundColor: on ? colors.mint + '59' : colors.surface, padding: 15 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' }}><Pictogram size={22}>{emoji}</Pictogram></View>
      <View style={{ flex: 1, gap: 1 }}>
        <Txt style={{ fontSize: 17.5, fontFamily: fonts.bold }}>{title}</Txt>
        <Txt variant="muted" style={{ fontSize: 14.5 }}>{detail}</Txt>
      </View>
      <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: on ? 7 : 2, borderColor: on ? colors.focus : colors.border }} />
    </View>
  </Touch>;
}
/** The square tick in the corner of a box, and the smaller one inside a topic. */
export function Tick({ on, size }: { on: boolean; size: number }) {
  const { colors } = useStudyTheme();
  return <View style={{ width: size, height: size, borderRadius: size / 3, borderWidth: 2, borderColor: on ? colors.focus : colors.border, backgroundColor: on ? colors.focus : colors.background, alignItems: 'center', justifyContent: 'center' }}>
    {on && <Icon name="check" size={size * 0.6} color={colors.background} />}
  </View>;
}
/** Runs `next` shortly after a tap, so the choice is seen first. Nothing runs after the step was left. */
export function useAfterTap(next: () => void) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined), latest = useRef(next);
  // The newest function, so it moves on from the answer that was just chosen.
  useEffect(() => { latest.current = next; });
  useEffect(() => () => clearTimeout(timer.current), []);
  return () => { clearTimeout(timer.current); timer.current = setTimeout(() => latest.current(), 250); };
}
