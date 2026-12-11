// Rack view (spec mobile/025, requirements R-X3, design.md §3.4): items hang on a rail and swing with the scroll,
// settling like a pendulum. "Reduce motion" turns the swing off.
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Image } from 'expo-image';
import type { Item } from './model';
import { Press, T, W } from './ui';

const GAP = 132;

export function Rack({ items, onOpen }: { items: Item[]; onOpen: (item: Item) => void }) {
  const [swing] = useState(() => new Animated.Value(0)), [rail] = useState(() => new Animated.Value(0));
  const [drops] = useState(() => items.map(() => new Animated.Value(0)));
  const last = useRef({ x: 0, t: 0 }), [still, setStill] = useState(false);
  useEffect(() => { void AccessibilityInfo.isReduceMotionEnabled().then(setStill).catch(() => {}); }, []);
  useEffect(() => {
    if (still) { rail.setValue(1); drops.forEach(d => d.setValue(1)); return; }
    Animated.sequence([
      Animated.timing(rail, { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.stagger(60, drops.map(d => Animated.spring(d, { toValue: 1, friction: 6, tension: 60, useNativeDriver: true }))),
    ]).start();
  }, [still, rail, drops]);
  function onScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    if (still) return;
    const x = e.nativeEvent.contentOffset.x, t = Date.now(), dt = Math.max(16, t - last.current.t);
    const v = (x - last.current.x) / dt; last.current = { x, t };
    swing.setValue(Math.max(-1, Math.min(1, -v * 0.6)));   // ±4° at full speed
  }
  const settle = () => { if (!still) Animated.spring(swing, { toValue: 0, friction: 2.2, tension: 40, useNativeDriver: true }).start(); };
  const rotate = swing.interpolate({ inputRange: [-1, 1], outputRange: ['-4deg', '4deg'] });

  return <View style={{ backgroundColor: W.card, borderRadius: 20, borderWidth: 1, borderColor: W.border, paddingTop: 16, overflow: 'hidden' }}>
    <Animated.View style={{ height: 4, marginHorizontal: 12, borderRadius: 2, backgroundColor: '#8A949C', transform: [{ scaleX: rail }] }} />
    <ScrollView horizontal showsHorizontalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={16} onScrollEndDrag={settle} onMomentumScrollEnd={settle}
      contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 16 }}>
      {items.map((i, n) => <Animated.View key={i.id} style={{ width: GAP, alignItems: 'center', opacity: drops[n],
        transform: [{ translateY: drops[n].interpolate({ inputRange: [0, 1], outputRange: [-30, 0] }) }, { translateY: -80 }, { rotate }, { translateY: 80 }] }}>
        <Press label={`Open ${i.name}`} onPress={() => onOpen(i)} style={{ alignItems: 'center' }}>
          <Svg width={60} height={34} viewBox="0 0 60 34"><Path d="M30 0 v6 q6 0 6 6 q0 5 -6 6 L4 32 h52 L30 18" stroke="#6B737B" strokeWidth={2.2} fill="none" strokeLinecap="round" /></Svg>
          <View style={{ width: 112, height: 132, marginTop: -6, borderRadius: 14, backgroundColor: W.photo, overflow: 'hidden' }}>
            <Image source={{ uri: i.thumb }} style={{ width: 112, height: 132 }} contentFit="contain" accessibilityLabel={i.name} />
          </View>
          <T size={12} weight="600" lines={1} style={{ marginTop: 6, maxWidth: 116 }}>{i.name}</T>
        </Press>
      </Animated.View>)}
    </ScrollView>
  </View>;
}
