// The one offline message in the app (spec mobile/030, owner decision 2026-12-12). Mounted once in the root layout.
// Screens already keep clear of the top safe area, so while the strip shows, that inset grows by its height: every screen
// moves down by itself, the keyboard maths stays right, and screens that draw behind the status bar still do.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Text, View, type ViewProps } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOffline } from '@/lib/network';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';

export const STRIP_HEIGHT = 24;
const TEXT = "You're offline  ·  Your work is saved on this phone";
const SPOKEN = "You're offline. Your work is saved on this phone.";
const GAP = 70, SPEED = 30, COPIES = 6;
// A short wait, so a switch between Wi-Fi and mobile data does not flash the strip.
const SETTLE_MS = 1000;
const SLIDE_MS = 200;
// How much of the strip is open (0 to 24), and whether Reduce Motion is on.
const Strip = createContext({ open: 0, still: true });

function useReduceMotion() {
  const [still, setStill] = useState(true);
  useEffect(() => {
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(on => { if (live) setStill(on); }).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setStill);
    return () => { live = false; sub.remove(); };
  }, []);
  return still;
}

export function OfflineStrip({ children }: { children: ReactNode }) {
  const offline = useOffline(), insets = useSafeAreaInsets(), still = useReduceMotion();
  const [open, setOpen] = useState(0), at = useRef(0);
  // Opens over a few frames. (LayoutAnimation is off on Android in React Native's new architecture.)
  useEffect(() => {
    const to = offline ? STRIP_HEIGHT : 0;
    if (at.current === to) return;
    let frame = 0;
    const timer = setTimeout(() => {
      if (offline) AccessibilityInfo.announceForAccessibility(SPOKEN);
      const from = at.current, start = Date.now();
      const step = () => {
        const t = still ? 1 : Math.min(1, (Date.now() - start) / SLIDE_MS);
        at.current = Math.round(from + (to - from) * t * (2 - t));
        setOpen(at.current);
        if (t < 1) frame = requestAnimationFrame(step);
      };
      step();
    }, offline ? SETTLE_MS : 0);
    return () => { clearTimeout(timer); cancelAnimationFrame(frame); };
  }, [offline, still]);
  return <Strip.Provider value={{ open, still }}>
    <SafeAreaInsetsContext.Provider value={{ ...insets, top: insets.top + open }}>
      <View style={{ flex: 1 }}>{children}<StripBar /></View>
    </SafeAreaInsetsContext.Provider>
  </Strip.Provider>;
}

/** The strip itself. A full-screen Modal is a separate window above the root layout, so it places its own copy. */
export function StripBar() {
  const { open, still } = useContext(Strip), insets = useSafeAreaInsets();
  return open ? <Bar top={insets.top - open} height={open} still={still} /> : null;
}

function Bar({ top, height, still }: { top: number; height: number; still: boolean }) {
  const { colors } = useStudyTheme();
  const [copy, setCopy] = useState(0);
  const [x] = useState(() => new Animated.Value(0));
  useEffect(() => {
    x.setValue(0);
    if (still || !copy) return;
    const loop = Animated.loop(Animated.timing(x, { toValue: -copy, duration: copy / SPEED * 1000, easing: Easing.linear, useNativeDriver: Platform.OS !== 'web', isInteraction: false }));
    loop.start();
    return () => loop.stop();
  }, [still, copy, x]);
  const text = { fontFamily: fonts.semibold, fontSize: 12, lineHeight: STRIP_HEIGHT, color: colors.secondary };
  return <View testID="offline-strip" pointerEvents="none" accessible role={Platform.OS === 'web' ? 'status' : undefined} accessibilityLabel={SPOKEN}
    style={{ position: 'absolute', top, left: 0, right: 0, height, overflow: 'hidden', backgroundColor: colors.muted }}>
    {still ? <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={[text, { textAlign: 'center', paddingHorizontal: 12 }]}>{TEXT}</Text>
      // Wide enough for every copy, so the text never wraps.
      : <Animated.View style={{ position: 'absolute', left: 0, top: 0, width: COPIES * 600, flexDirection: 'row', transform: [{ translateX: x }] }}>
        {Array.from({ length: COPIES }, (_, i) => <Text key={i} numberOfLines={1} maxFontSizeMultiplier={1.2} onLayout={i ? undefined : e => setCopy(e.nativeEvent.layout.width)} style={[text, { paddingRight: GAP, flexShrink: 0 }]}>{TEXT}</Text>)}
      </Animated.View>}
  </View>;
}

/** Replaces the library's SafeAreaView, which reads the phone's own inset and would sit under the strip. */
export function StripSafeArea({ style, ...props }: ViewProps) {
  const { top, right, bottom, left } = useSafeAreaInsets();
  return <View {...props} style={[style, { paddingTop: top, paddingRight: right, paddingBottom: bottom, paddingLeft: left }]} />;
}
