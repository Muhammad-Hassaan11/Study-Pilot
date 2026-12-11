// One in-app toast per newly unlocked badge (spec 028 REQ-ACH-005). Mounted once, on Overview, where this hook
// instance reconciles unlocks when the user lands back on the home screen. Never blocks touches.
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Platform, View } from 'react-native';
import { useIsFocused } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Txt } from '@/components/ui';
import { Icon, type IconName } from '@/components/icon';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';
import { badges } from './model';
import { useAchievements } from './provider';

const SHOW_MS = 3000;

function useReduceMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduced).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => sub.remove();
  }, []);
  return reduced;
}

export function UnlockToast() {
  const { colors } = useStudyTheme();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const { newlyUnlocked, acknowledge } = useAchievements();
  const reduced = useReduceMotion();
  const reducedRef = useRef(reduced);
  const [slide] = useState(() => new Animated.Value(0));
  useEffect(() => {
    reducedRef.current = reduced;
  }, [reduced]);
  const current = newlyUnlocked[0];
  const badge = current ? badges.find((b) => b.id === current) : undefined;
  const message = badge ? `Badge unlocked: ${badge.name}` : '';
  const visible = !!current && focused;

  // Starts only while Overview is focused; hiding or unmounting leaves the id pending for the next time.
  useEffect(() => {
    if (!visible || !current) return;
    if (!badge) {
      acknowledge([current]);
      return;
    }
    if (reducedRef.current) slide.setValue(1);
    else {
      slide.setValue(0);
      Animated.timing(slide, { toValue: 1, duration: 220, useNativeDriver: Platform.OS !== 'web' }).start();
    }
    const timer = setTimeout(() => acknowledge([current]), SHOW_MS);
    return () => clearTimeout(timer);
  }, [visible, current, badge, slide, acknowledge]);

  // iOS ignores accessibilityLiveRegion; Android announces through it, so announce manually on iOS only.
  useEffect(() => {
    if (visible && message && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(message);
  }, [visible, message]);

  if (!visible || !badge) return null;
  return <View pointerEvents="none" style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 72, alignItems: 'center' }}>
    <Animated.View
      accessible
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      accessibilityLabel={message}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 22, backgroundColor: colors.gold, borderWidth: 1, borderColor: colors.goldLine, opacity: slide, transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [reduced ? 0 : 16, 0] }) }] }}
    >
      <Icon name={badge.icon as IconName} size={20} color={colors.onGold} />
      <Txt style={{ fontFamily: fonts.bold, color: colors.onGold, flexShrink: 1 }}>{message}</Txt>
    </Animated.View>
  </View>;
}
