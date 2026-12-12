// Activities front page (owner, 2026-12-12): the last route fills the screen, the week and the Start button float on it.
// Before the first route there is a painted view instead of an empty map. The week starts on Monday; no streak.
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { BottomTabs, Button, Touch, Txt } from '@/components/ui';
import { Icon as AppIcon } from '@/components/icon';
import { usePlannerClock } from '@/features/planner/clock';
import { useOffline } from '@/lib/network';
import { useStudyTheme } from '@/theme/provider';
import { fonts, layout } from '@/theme/tokens';
import { useActivities } from './context';
import { types, week, type Kind } from './model';
import { foregroundSession } from './tracker';
import { go } from './ui';
import { RouteMap } from './map';
import { Landscape } from './landscape';
import { WeekBars } from './week-bars';
import { useActivitySuggestions } from './use-auto-detect';
import { suggestionText } from './auto-detect';

const KIND_ICON = { Run: 'run', Walk: 'walk', Cycle: 'bike', Hike: 'hiking' } as const;
const floating = { shadowColor: '#091C30', shadowOpacity: 0.16, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6 };

export default function Home() {
  const { book, run } = useActivities(), { colors, isDark } = useStudyTheme(), insets = useSafeAreaInsets(), auto = useActivitySuggestions(), now = usePlannerClock(), offline = useOffline();
  const [chosen, setChosen] = useState<Kind | null>(null), [picking, setPicking] = useState(false), [top, setTop] = useState(150);
  const kind = chosen ?? book.saved[0]?.kind ?? 'Run', d = week(book.saved, new Date(now), 1), last = book.saved.find(s => s.points.length > 1);
  const draft = book.draft, draftId = draft?.id, suggestion = auto.suggestions[0], distance = (d.total / 1000).toFixed(1);
  useFocusEffect(useCallback(() => { if (draftId && foregroundSession !== draftId) go('recovery', {}, true); }, [draftId])); // reopen a checkpointed session
  const start = () => {
    if (draft) return go(foregroundSession === draft.id ? 'live' : 'recovery');
    void run(async () => go(book.enabled && (await Location.getForegroundPermissionsAsync()).granted ? 'ready' : 'permission', { kind }));
  };
  const side = { width: 60, height: 60, borderRadius: 30, alignItems: 'center' as const, backgroundColor: colors.surface, ...floating };

  return <View style={{ flex: 1, backgroundColor: colors.background }}>
    <View style={{ flex: 1, overflow: 'hidden' }}>
      {/* Without internet there are no streets, so the route is drawn on the painted view. */}
      {(!last || offline) && <Landscape dark={isDark} />}
      {last && <RouteMap points={last.points} tiles={!offline} color={offline ? (isDark ? '#FFC35C' : '#103747') : '#237760'} inset={{ top, bottom: 170 }} />}
      <View onLayout={e => setTop(e.nativeEvent.layout.y + e.nativeEvent.layout.height)} pointerEvents="box-none" style={{ width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingTop: insets.top + 10, paddingHorizontal: 16, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', borderRadius: 26, backgroundColor: colors.surface, paddingLeft: 4, ...floating }}>
          <Touch label="Back" onPress={() => { if (router.canGoBack()) router.back(); else router.replace('/wellness' as never); }} style={{ alignItems: 'center' }}><AppIcon name="back" size={22} /></Touch>
          <Touch label={`Activities. ${distance} kilometres this week, ${d.count} ${d.count === 1 ? 'activity' : 'activities'}. Open your records`} onPress={() => go('records')} style={{ flex: 1, borderRadius: 22 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, paddingRight: 16, paddingLeft: 4 }}>
              <View style={{ flex: 1 }}><Txt variant="muted" style={{ fontSize: 13.5 }}>This week</Txt><Txt numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: fonts.display, fontSize: 32, lineHeight: 38 }}>{distance}<Txt style={{ fontFamily: fonts.display, fontSize: 17, color: colors.secondary }}> km</Txt></Txt></View>
              <WeekBars days={d.days} today={new Date(now).getDay()} height={44} />
            </View>
          </Touch>
        </View>
        {last ? <Touch label={`Open ${last.title || last.kind}, ${(last.meters / 1000).toFixed(1)} kilometres`} onPress={() => go('detail', { id: last.id })} style={{ alignSelf: 'flex-end', borderRadius: 22, paddingHorizontal: 15, backgroundColor: colors.surface, ...floating }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><Icon name={KIND_ICON[last.kind]} size={17} color={colors.success} /><Txt numberOfLines={1} style={{ fontSize: 13.5, fontFamily: fonts.semibold }}>{last.title || last.kind} · {(last.meters / 1000).toFixed(1)} km</Txt></View></Touch>
          : <View style={{ alignSelf: 'center', borderRadius: 22, paddingHorizontal: 15, paddingVertical: 9, backgroundColor: colors.surface }}><Txt style={{ fontSize: 13.5 }}>Your route will show here after your first activity.</Txt></View>}
        {suggestion && <View style={{ borderRadius: 22, backgroundColor: colors.surface, padding: 15, gap: 11, ...floating }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Icon name={KIND_ICON[suggestion.kind]} size={22} color={colors.success} /><Txt variant="label" style={{ flex: 1, fontSize: 15 }}>{suggestionText(suggestion)}</Txt></View>
          <View style={{ flexDirection: 'row', gap: 10 }}><View style={{ flex: 1 }}><Button title="Dismiss" secondary onPress={() => void auto.dismiss(suggestion.id)} /></View><View style={{ flex: 1 }}><Button title="Save" onPress={() => void auto.save(suggestion).catch(() => {})} /></View></View>
        </View>}
      </View>

      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 24, alignItems: 'center', gap: 14 }}>
        {picking && !draft && <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 4, borderRadius: 24, backgroundColor: colors.surface, padding: 6, ...floating }}>{types.map(k => <Touch key={k} label={k} selected={kind === k} onPress={() => { setChosen(k); setPicking(false); }} style={{ width: 70, borderRadius: 19, alignItems: 'center', backgroundColor: kind === k ? colors.mint : 'transparent' }}><View style={{ alignItems: 'center', paddingVertical: 8, gap: 3 }}><Icon name={KIND_ICON[k]} size={25} color={colors.ink} /><Txt style={{ fontSize: 12.5, fontFamily: fonts.semibold }}>{k}</Txt></View></Touch>)}</View>}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 22 }}>
          <Touch label={`Activity type, ${kind}. Change`} expanded={picking} disabled={!!draft} onPress={() => setPicking(!picking)} style={{ ...side, opacity: draft ? 0.5 : 1 }}><Icon name={KIND_ICON[kind]} size={28} color={colors.success} /></Touch>
          <View style={{ borderRadius: 72, padding: 10, backgroundColor: colors.surface + 'A6' }}><Touch label={draft ? 'Open current activity' : `Start ${kind.toLowerCase()}`} onPress={start} style={{ width: 122, height: 122, borderRadius: 61, alignItems: 'center', backgroundColor: colors.accent }}><View style={{ alignItems: 'center' }}><Icon name="play" size={34} color={colors.onAccent} /><Txt style={{ fontFamily: fonts.display, fontSize: 20, color: colors.onAccent }}>{draft ? 'Resume' : 'Start'}</Txt><Txt style={{ fontSize: 12.5, color: colors.onAccent }}>{draft ? draft.kind : kind}</Txt></View></Touch></View>
          <Touch label="View all history" onPress={() => go('history')} style={side}><AppIcon name="clock" size={26} /></Touch>
        </View>
      </View>
    </View>
    <View style={{ width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' }}><BottomTabs active="Wellness" /></View>
  </View>;
}
