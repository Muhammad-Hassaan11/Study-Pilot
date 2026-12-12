// Android: a swipe from the left edge does exactly what the phone's Back button does, so pages that guard unsaved work
// still ask first. iPhone has this gesture built in, and phones with gesture navigation handle the edge themselves.
import { useState, type ReactNode } from 'react';
import { Animated, DeviceEventEmitter, PanResponder, Platform, View } from 'react-native';
import { router } from 'expo-router';
import { Icon } from '@/components/icon';
import { useStudyTheme } from '@/theme/provider';
import { goesBack, isBackSwipe, pageCovered } from '@/lib/swipe';

export function SwipeBack({ children }: { children: ReactNode }) {
  return Platform.OS === 'android' ? <AndroidSwipe>{children}</AndroidSwipe> : children;
}
function AndroidSwipe({ children }: { children: ReactNode }) {
  const { colors } = useStudyTheme(), [pull] = useState(() => new Animated.Value(0));
  const rest = () => Animated.timing(pull, { toValue: 0, duration: 140, useNativeDriver: true }).start();
  const [pan] = useState(() => PanResponder.create({
    // The first page has nothing behind it: there a swipe must not close the app.
    // x0 is still 0 here (React Native fills it only after the gesture is granted), so the start is worked out.
    onMoveShouldSetPanResponderCapture: (_, g) => !pageCovered() && isBackSwipe(g.moveX - g.dx, g.dx, g.dy) && router.canGoBack(),
    onPanResponderMove: (_, g) => pull.setValue(Math.min(100, Math.max(0, g.dx))),
    onPanResponderRelease: (_, g) => { rest(); if (goesBack(g.dx, g.vx)) DeviceEventEmitter.emit('hardwareBackPress'); },
    onPanResponderTerminate: rest,
  }));
  return <View style={{ flex: 1 }} {...pan.panHandlers}>
    {children}
    <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', left: -48, top: '45%', width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent, opacity: pull.interpolate({ inputRange: [0, 30, 90], outputRange: [0, 0.6, 1] }), transform: [{ translateX: pull.interpolate({ inputRange: [0, 100], outputRange: [0, 60] }) }] }}><Icon name="back" size={21} color={colors.onAccent} /></Animated.View>
  </View>;
}
