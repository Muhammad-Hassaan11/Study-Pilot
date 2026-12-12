// Activities home — "Weekly Bloom" (spec mobile/026, REQ-ACT-028, owner-approved mockup 2026-11-26).
// Seven petals, one per weekday, sized by distance; light and dark themes; no streak.
import { useCallback, useMemo } from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { StripSafeArea as SafeAreaView } from '@/components/offline-strip';
import Svg, { Circle, Defs, G, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { useStudyTheme } from '@/theme/provider';
import { useActivities } from './context';
import { week, km } from './model';
import { foregroundSession } from './tracker';
import { go, back } from './ui';
import { useActivitySuggestions } from './use-auto-detect';
import { suggestionText } from './auto-detect';
import { BLOOM_VIEW, DAY_LETTERS, badges, duration, petals, squiggle, totals } from './bloom';

const LIGHT = { bg: '#F4F6F1', card: '#FFFFFF', border: '#DCE7DF', ink: '#0B2A1C', muted: '#5E7268', petal: '#E4EFE7', petalLine: '#C9DDD0', on: '#5FD283', onDeep: '#2FA45A', centre: '#FFFFFF', centreInk: '#063E2B', button: '#063E2B', buttonInk: '#FFFFFF', route: '#2FA45A', chip: '#FFFFFF' };
const DARK = { bg: '#07120D', card: '#0E1E17', border: '#1D3A2B', ink: '#F2EFE6', muted: '#8FA79A', petal: '#0F2A1E', petalLine: '#1F4A35', on: '#7BE59A', onDeep: '#3CC26B', centre: '#081A12', centreInk: '#F2EFE6', button: '#7BE59A', buttonInk: '#052014', route: '#7BE59A', chip: '#0F2A1E' };
const KIND_ICON = { Run: 'run', Walk: 'walk', Cycle: 'bike', Hike: 'hiking' } as const;

export default function Home() {
  const { book } = useActivities();
  const { isDark } = useStudyTheme();
  const t = isDark ? DARK : LIGHT;
  const d = week(book.saved);
  const weekStart = useMemo(() => { const s = new Date(); s.setHours(0, 0, 0, 0); s.setDate(s.getDate() - s.getDay()); return +s; }, []);
  const tt = useMemo(() => totals(book.saved, weekStart, weekStart + 7 * 864e5), [book.saved, weekStart]);
  const dayKey = d.days.join(',');
  const bloom = useMemo(() => petals(dayKey.split(',').map(Number)), [dayKey]);
  const bs = useMemo(() => badges(book.saved), [book.saved]);
  const recent = book.saved.slice(0, 3);
  const today = new Date().getDay();
  const auto = useActivitySuggestions();

  const draft = book.draft, draftId = draft?.id;
  useFocusEffect(useCallback(() => { if (draftId && foregroundSession !== draftId) go('recovery', {}, true); }, [draftId])); // reopen a checkpointed session

  const valueInk = isDark ? '#062014' : '#063E2B';

  return <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
    <ScrollView contentContainerStyle={{ padding: 18, gap: 16, paddingBottom: 32 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={back} hitSlop={10} style={{ marginRight: 6, minHeight: 44, justifyContent: 'center' }}><Icon name="arrow-left" size={24} color={t.ink} /></Pressable>
        <Text accessibilityRole="header" style={{ flex: 1, color: t.ink, fontSize: 32, fontWeight: '800', letterSpacing: -0.5 }}>Activities</Text>
      </View>

      <View style={{ alignItems: 'center', marginHorizontal: -14 }} accessible accessibilityLabel={`${(d.total / 1000).toFixed(1)} kilometres this week, ${d.count} activities`}>
        <Svg width="108%" height={420} viewBox={`0 0 ${BLOOM_VIEW} ${BLOOM_VIEW}`}>
          <Defs>
            <LinearGradient id="on" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={t.on} /><Stop offset="1" stopColor={t.onDeep} stopOpacity={isDark ? 0.8 : 0.92} /></LinearGradient>
          </Defs>
          {bloom.map(p => <G key={p.day} transform={`translate(180 180) rotate(${p.rotate})`}>
            <Path d={p.d} fill={p.active ? 'url(#on)' : t.petal} stroke={p.active ? t.on : t.petalLine} strokeWidth={p.day === today ? 2.5 : 1.2} />
          </G>)}
          {bloom.map(p => <G key={'l' + p.day}>
            <SvgText x={p.letter.x} y={p.letter.y + 5} fontSize={15} fontWeight="700" fill={p.active ? valueInk : t.muted} textAnchor="middle">{DAY_LETTERS[p.day]}</SvgText>
            {p.active ? <SvgText x={p.value.x} y={p.value.y + 7} fontSize={20} fontWeight="800" fill={valueInk} textAnchor="middle">{(p.meters / 1000).toFixed(1)}</SvgText> : null}
          </G>)}
          <Circle cx={180} cy={180} r={68} fill={t.centre} stroke={t.petalLine} strokeWidth={1} />
          <SvgText x={180} y={190} fontSize={48} fontWeight="900" fill={t.centreInk} textAnchor="middle">{(d.total / 1000).toFixed(1)}</SvgText>
          <SvgText x={180} y={213} fontSize={14} fontWeight="700" fill={t.centreInk} textAnchor="middle">km this week</SvgText>
          <SvgText x={180} y={232} fontSize={11} fill={t.muted} textAnchor="middle">{`${d.count} ${d.count === 1 ? 'activity' : 'activities'} · ${duration(tt.seconds)}`}</SvgText>
        </Svg>
      </View>

      <Pressable accessibilityRole="button" accessibilityLabel={draft ? 'Open current activity' : 'Start activity'}
        onPress={() => go(draft ? (foregroundSession === draft.id ? 'live' : 'recovery') : 'type')}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 58, borderRadius: 999, backgroundColor: t.button, opacity: pressed ? 0.85 : 1, shadowColor: t.on, shadowOpacity: isDark ? 0.45 : 0.2, shadowRadius: 14, elevation: 6 })}>
        <Icon name="play" size={24} color={t.buttonInk} />
        <Text style={{ color: t.buttonInk, fontSize: 19, fontWeight: '800' }}>{draft ? 'Open current activity' : 'Start activity'}</Text>
      </Pressable>

      {auto.suggestions.slice(0, 1).map(sg => <View key={sg.id} style={{ padding: 16, borderRadius: 18, backgroundColor: t.card, borderWidth: 1, borderColor: t.border, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Icon name={KIND_ICON[sg.kind]} size={22} color={t.onDeep} />
          <Text style={{ flex: 1, color: t.ink, fontSize: 16, fontWeight: '700' }}>{suggestionText(sg)}</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Dismiss suggestion" onPress={() => void auto.dismiss(sg.id)}
            style={{ flex: 1, minHeight: 44, borderRadius: 999, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: t.border }}>
            <Text style={{ color: t.ink, fontWeight: '700' }}>Dismiss</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Save suggested activity" onPress={() => void auto.save(sg).catch(() => {})}
            style={{ flex: 1, minHeight: 44, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: t.button }}>
            <Text style={{ color: t.buttonInk, fontWeight: '800' }}>Save</Text>
          </Pressable>
        </View>
      </View>)}

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
        <Text style={{ color: t.ink, fontSize: 22, fontWeight: '800' }}>Recent</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="View all history" onPress={() => go('history')} hitSlop={8} style={{ minHeight: 44, justifyContent: 'center' }}><Text style={{ color: t.onDeep, fontWeight: '700' }}>See all ›</Text></Pressable>
      </View>
      {recent.length ? recent.map(a => <Pressable key={a.id} accessibilityRole="button" accessibilityLabel={`${a.title || a.kind}, ${km(a.meters)} km`} onPress={() => go('detail', { id: a.id })}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 18, backgroundColor: t.card, borderWidth: 1, borderColor: t.border, opacity: pressed ? 0.85 : 1 })}>
        <Svg width={72} height={30}><Path d={squiggle(a)} stroke={t.route} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg>
        <View style={{ width: 1, alignSelf: 'stretch', backgroundColor: t.border }} />
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name={KIND_ICON[a.kind]} size={16} color={t.onDeep} /><Text style={{ color: t.ink, fontSize: 17, fontWeight: '800', flexShrink: 1 }} numberOfLines={1}>{a.title || a.kind}</Text></View>
          <Text style={{ color: t.muted, marginTop: 2 }}>{relDay(a.start)}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={{ color: t.ink, fontSize: 17, fontWeight: '800' }}>{(a.meters / 1000).toFixed(1)} km</Text>
          <Text style={{ color: t.muted, marginTop: 2 }}>{clockish(a.seconds)}</Text>
        </View>
      </Pressable>) : <View style={{ padding: 18, borderRadius: 18, backgroundColor: t.card, borderWidth: 1, borderColor: t.border }}>
        <Text style={{ color: t.muted }}>No activities yet. Start one and it will bloom here.</Text>
      </View>}

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10, marginTop: 4 }}>
        {bs.map(b => <Pressable key={b.label} accessibilityRole="button" accessibilityLabel={`${b.label} ${b.value}`} onPress={() => go('records')}
          style={{ flex: 1, aspectRatio: 1, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: t.card, borderWidth: 1, borderColor: t.border, padding: 6 }}>
          <Text style={{ color: t.ink, fontSize: 19, fontWeight: '900' }} numberOfLines={1} adjustsFontSizeToFit>{b.value}</Text>
          <Text style={{ color: t.muted, fontSize: 13, marginTop: 2 }}>{b.label}</Text>
        </Pressable>)}
      </View>
    </ScrollView>
  </SafeAreaView>;
}

function relDay(ms: number) {
  const d = new Date(ms), n = new Date();
  const days = Math.floor((new Date(n.toDateString()).getTime() - new Date(d.toDateString()).getTime()) / 864e5);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return d.toLocaleDateString('en-US', { weekday: 'short' });
  return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
}
function clockish(s: number) {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = Math.round(s % 60);
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`;
}
