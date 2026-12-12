// The round bottom bar: it leaves while scrolling down, and More makes it grow up (approved picture: 028 more-grows-mix.png).
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, PanResponder, Platform, Pressable, ScrollView, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { Modal } from '@/components/modal';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, type Href } from 'expo-router';
import { useStudyTheme } from '@/theme/provider';
import { fonts, layout } from '@/theme/tokens';
import { useFoundation } from '@/features/foundation/provider';
import { shortcuts, useNavigationPreferences, type ShortcutId } from '@/features/navigation/preferences';
import { moreRows, tones, type MoreItem } from '@/features/navigation/more-items';
import { barNext, barStart } from '@/lib/bar-scroll';
import { AIStar, Avatar, Touch, Txt } from './ui';
import { Icon, type IconName } from './icon';

export type TabName = 'Overview' | 'Timetable' | 'AI' | 'Exams' | 'Deadlines' | 'Rooms' | 'Clubs' | 'Courses' | 'Focus' | 'Notes' | 'Daily Journal' | 'Careers' | 'Hisaab' | 'Classroom' | 'Wellness' | 'Settings' | 'More';
const pageNames: Partial<Record<TabName, string>> = { Notes: 'Study Notes', Rooms: 'Project Rooms', Exams: 'Exam Datesheet', Courses: 'My Courses' };
const native = Platform.OS !== 'web', SIDE = 12, RADIUS = 34;

const edge = (bottom: number) => Math.max(bottom, SIDE);
/** How much room a page leaves at its end, so its last line is never behind the bar. */
export function useBarSpace() { const { bottom } = useSafeAreaInsets(), { textScale } = useStudyTheme(); return edge(bottom) + 58 + Math.round(16 * textScale); }

/** Hides the bar on the way down. With a screen reader on, the bar always stays. */
export function useBarHide() {
  const [shift] = useState(() => new Animated.Value(0)), state = useRef(barStart), length = useRef(0), reader = useRef(false), still = useRef(false);
  useEffect(() => {
    // A browser always answers yes to this, so only phones are asked.
    if (native) void AccessibilityInfo.isScreenReaderEnabled().then(on => { reader.current = on; }).catch(() => {});
    void AccessibilityInfo.isReduceMotionEnabled().then(on => { still.current = on; }).catch(() => {});
    const a = AccessibilityInfo.addEventListener('screenReaderChanged', on => { reader.current = on; if (on) { state.current = barStart; shift.setValue(0); } });
    const b = AccessibilityInfo.addEventListener('reduceMotionChanged', on => { still.current = on; });
    return () => { a.remove(); b.remove(); };
  }, [shift]);
  const move = (hidden: boolean) => Animated.timing(shift, { toValue: hidden ? 1 : 0, duration: still.current ? 0 : 200, useNativeDriver: native }).start();
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (reader.current) return;
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent, was = state.current.hidden;
    state.current = barNext(state.current, contentOffset.y, contentSize.height - layoutMeasurement.height);
    if (state.current.hidden !== was) move(state.current.hidden);
  };
  // A page that became shorter may not scroll any more, so the bar comes back by itself.
  const onSize = (_width: number, height: number) => { const shorter = height < length.current; length.current = height; if (shorter && state.current.hidden) { state.current = { ...state.current, hidden: false }; move(false); } };
  return { shift, onScroll, onSize };
}

/** Without `shift` the bar has its own place under the page, for pages with buttons at the bottom. */
export function BottomTabs({ active, shift }: { active: TabName; shift?: Animated.Value }) {
  const { colors } = useStudyTheme(), insets = useSafeAreaInsets(), space = useBarSpace(), [open, setOpen] = useState(false);
  const bar = <Island><Tabs active={active} open={false} onMore={() => setOpen(true)} /></Island>;
  return <>
    {shift
      ? <Animated.View pointerEvents="box-none" style={{ position: 'absolute', left: SIDE, right: SIDE, bottom: edge(insets.bottom), opacity: open ? 0 : 1, transform: [{ translateY: shift.interpolate({ inputRange: [0, 1], outputRange: [0, space + 24] }) }] }} aria-hidden={open}>{bar}</Animated.View>
      : <View style={{ paddingHorizontal: SIDE, paddingTop: 6, paddingBottom: edge(insets.bottom), backgroundColor: colors.background, opacity: open ? 0 : 1 }} aria-hidden={open}>{bar}</View>}
    {open && <Grown active={active} onGone={() => setOpen(false)} />}
  </>;
}

function Island({ children }: { children: React.ReactNode }) {
  const { colors, isDark } = useStudyTheme();
  return <View style={{ borderRadius: RADIUS, backgroundColor: colors.surface, borderWidth: 1, borderColor: isDark ? colors.border : colors.muted, boxShadow: '0 6px 22px rgba(9, 28, 48, 0.16)' }}>{children}</View>;
}

function Tabs({ active, open, onMore, onLeave }: { active: TabName; open: boolean; onMore: () => void; onLeave?: () => void }) {
  const { colors } = useStudyTheme(), preferences = useNavigationPreferences();
  const [left, right] = preferences.value.map(id => shortcuts[id]);
  const tabs: { name: string; icon: IconName; href?: Href }[] = [
    { name: 'Overview', icon: 'home', href: '/overview' }, { name: left.name, icon: left.icon, href: left.href as Href }, { name: 'AI', icon: 'sparkle', href: '/ai-planner' },
    { name: right.name, icon: right.icon, href: right.href as Href }, open ? { name: 'Close', icon: 'close' } : { name: 'More', icon: 'more' },
  ];
  const selected = pageNames[active] ?? active, elsewhere = !tabs.some(t => t.name === selected);
  return <View style={{ flexDirection: 'row', alignItems: 'center', padding: 5 }}>{tabs.map(tab => {
    const on = tab.href ? !open && selected === tab.name : open || elsewhere;
    return <Touch key={tab.name} label={tab.name === 'AI' ? 'Kaivo AI' : tab.name} selected={tab.href ? selected === tab.name : undefined} expanded={tab.href ? undefined : open} onPress={() => { if (!tab.href) return onMore(); onLeave?.(); router.navigate(tab.href); }}
      style={{ flex: 1, minHeight: 54, paddingVertical: tab.name === 'AI' ? 0 : 5, gap: 3, alignItems: 'center', borderRadius: RADIUS - 6, backgroundColor: on && tab.name !== 'AI' ? colors.mint : 'transparent' }}>
      {tab.name === 'AI' ? <View style={{ borderRadius: 27, borderWidth: 3, borderColor: selected === 'AI' ? colors.mintStrong : 'transparent' }}><AIStar size={46} /></View>
        : <><Icon name={tab.icon} size={23} filled={on && tab.name === 'Overview'} /><Txt variant="small" numberOfLines={1} style={{ fontSize: 10, color: colors.ink, fontFamily: on ? fonts.semibold : fonts.regular }}>{tab.name}</Txt></>}
    </Touch>;
  })}</View>;
}

/** The same bar, in the same place, with everything else above it. */
function Grown({ active, onGone }: { active: TabName; onGone: () => void }) {
  const { colors, isDark } = useStudyTheme(), insets = useSafeAreaInsets(), win = useWindowDimensions(), { profile, account } = useFoundation();
  const [grow] = useState(() => new Animated.Value(0)), [tall, setTall] = useState(0), [island, setIsland] = useState(0), [held, setHeld] = useState<MoreItem | null>(null);
  const run = (to: number, then?: () => void) => void AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then(still => Animated.timing(grow, { toValue: to, duration: still ? 0 : to ? 240 : 160, useNativeDriver: false }).start(then));
  const close = () => run(0, onGone);
  const go = (href: string) => { onGone(); router.navigate(href as Href); };
  const [drag] = useState(() => PanResponder.create({ onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: (_, g) => g.dy > 8, onPanResponderRelease: (_, g) => { if (g.dy > 30) close(); } }));
  const limit = win.height - insets.top - edge(insets.bottom) - 110, faded = { opacity: held ? 0.28 : 1 };
  return <Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType="none" onRequestClose={() => (held ? setHeld(null) : close())}>
    <View accessibilityViewIsModal style={{ flex: 1 }}>
      <Animated.View style={{ position: 'absolute', inset: 0, backgroundColor: colors.scrim, opacity: grow }} />
      <Pressable accessible={false} focusable={false} importantForAccessibility="no" onPress={() => (held ? setHeld(null) : close())} style={{ position: 'absolute', inset: 0 }} />
      <View pointerEvents="box-none" style={{ flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', justifyContent: 'flex-end', paddingHorizontal: SIDE, paddingBottom: edge(insets.bottom) }}>
        <View onLayout={e => setIsland(e.nativeEvent.layout.height)}><Island>
          <Animated.View style={{ overflow: 'hidden', height: grow.interpolate({ inputRange: [0, 1], outputRange: [0, tall] }) }}>
            <View onLayout={e => { const { height } = e.nativeEvent.layout; if (!tall && height) run(1); setTall(height); }} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: limit }}>
              <View {...drag.panHandlers} style={{ alignItems: 'center', paddingTop: 10, paddingBottom: 12 }}><View style={{ width: 38, height: 4, borderRadius: 2, backgroundColor: colors.border }} /></View>
              <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 8, paddingBottom: 12, gap: 14 }}>
                {moreRows.map((row, i) => <View key={i} style={{ flexDirection: 'row' }}>{row.map(group => <View key={group.title} style={{ flex: group.items.length, gap: 7 }}>
                  <Txt variant="small" style={{ marginLeft: 10, fontFamily: fonts.semibold, ...faded }}>{group.title}</Txt>
                  <View style={{ flexDirection: 'row' }}>{group.items.map(item => <Touch key={item.name} label={item.name} hint="Hold for shortcuts" onPress={() => (held ? setHeld(null) : go(item.href))} onLongPress={() => setHeld(item)} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-start', gap: 5, opacity: held && held !== item ? 0.28 : 1 }}>
                    <View style={{ width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: tones[item.tone].back, transform: [{ scale: held === item ? 1.1 : 1 }] }}><Icon name={item.icon} size={25} color={tones[item.tone].line} /></View>
                    <Txt numberOfLines={2} style={{ fontSize: 11.5, textAlign: 'center', fontFamily: fonts.semibold }}>{item.name}</Txt>
                  </Touch>)}</View>
                </View>)}</View>)}
                <View style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: 4, padding: 5, borderRadius: 29, backgroundColor: colors.muted, ...faded }}>
                  <Touch label="Profile" onPress={() => go('/profile')} style={{ flex: 1, borderRadius: 24 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}><Avatar name={profile?.name ?? ''} size={40} userId={account?.id} /><View style={{ flex: 1 }}><Txt numberOfLines={1} style={{ fontSize: 14.5, fontFamily: fonts.semibold }}>{profile?.name || 'Your profile'}</Txt><Txt variant="small">View profile</Txt></View></View></Touch>
                  <Touch label="Settings" onPress={() => go('/settings')} style={{ width: 48, alignItems: 'center', borderRadius: 24 }}><Icon name="settings" size={23} /></Touch>
                </View>
              </ScrollView>
              <View style={{ height: 1, marginHorizontal: 18, backgroundColor: isDark ? colors.border : colors.muted }} />
            </View>
          </Animated.View>
          <Tabs active={active} open onMore={close} onLeave={onGone} />
        </Island></View>
      </View>
      {held && <HoldMenu item={held} bottom={edge(insets.bottom) + island} room={win.height - insets.top} go={go} onDone={() => setHeld(null)} />}
    </View>
  </Modal>;
}

/** Holding an icon: its quick actions, the page itself, and a place on the bar. Everything here also has its normal way. */
function HoldMenu({ item, bottom, room, go, onDone }: { item: MoreItem; bottom: number; room: number; go: (href: string) => void; onDone: () => void }) {
  const { colors } = useStudyTheme(), preferences = useNavigationPreferences(), [choosing, setChoosing] = useState(false), [failed, setFailed] = useState(false), [height, setHeight] = useState(0);
  const { id } = item, canPin = !preferences.value.includes(id);
  async function pin(side: 0 | 1, page: ShortcutId) {
    try { await preferences.save(side ? [preferences.value[0], page] : [page, preferences.value[1]]); onDone(); } catch { setFailed(true); }
  }
  const rows: { title: string; icon: IconName; press: () => void }[] = choosing
    ? ([0, 1] as const).map(side => ({ title: `In place of ${shortcuts[preferences.value[side]].name}`, icon: shortcuts[preferences.value[side]].icon, press: () => void pin(side, id) }))
    : [...item.actions.map(a => ({ title: a.title, icon: a.icon, press: () => go(a.href) })), { title: `Open ${item.name}`, icon: 'chevron' as const, press: () => go(item.href) },
      ...(canPin ? [{ title: 'Put on bottom bar', icon: 'download' as const, press: () => setChoosing(true) }] : [])];
  return <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: Math.max(SIDE, Math.min(bottom + 8, room - height - 8)), opacity: height ? 1 : 0 }}><View pointerEvents="box-none" style={{ width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', alignItems: 'flex-end', paddingHorizontal: SIDE + 8 }}>
    <View onLayout={e => setHeight(e.nativeEvent.layout.height)} style={{ minWidth: 230, maxWidth: '100%', borderRadius: 24, overflow: 'hidden', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, boxShadow: '0 10px 32px rgba(9, 28, 48, 0.28)' }}>
      {rows.map((row, i) => <Touch key={row.title} label={row.title} onPress={row.press} style={{ minHeight: 50, borderRadius: 0, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, paddingHorizontal: 16 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Icon name={row.icon} size={20} color={colors.success} /><Txt style={{ fontSize: 14.5, fontFamily: fonts.semibold }}>{row.title}</Txt></View></Touch>)}
      {failed && <Txt variant="small" accessibilityRole="alert" style={{ padding: 12, color: colors.danger }}>That could not be saved. Try again.</Txt>}
    </View>
  </View></View>;
}
