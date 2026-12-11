// Next class ticket (spec 028 REQ-OV-020..024): accent body + gold stub, dashed divider with two notches.
import { View } from 'react-native';
import { router } from 'expo-router';
import { Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';
import { clock12 } from '@/features/planner/clash';
import { localParts } from '@/features/planner/time';
import type { NextClass } from './select';

// "IN 25 MIN", "IN 2H 5M", "IN 2 DAYS" (a day or more away), or "NOW" while running.
export function countdown(next: NextClass): { top: string; big: string; unit: string; speech: string } {
  if (next.running) return { top: '', big: 'NOW', unit: '', speech: 'happening now' };
  const m = next.minutesUntil;
  if (m < 60) return { top: 'IN', big: String(m), unit: 'MIN', speech: `in ${m} minute${m === 1 ? '' : 's'}` };
  if (m < 24 * 60) {
    const h = Math.floor(m / 60), r = m % 60;
    return { top: 'IN', big: `${h}H`, unit: r ? `${r}M` : '', speech: `in ${h} hour${h === 1 ? '' : 's'}${r ? ` ${r} minute${r === 1 ? '' : 's'}` : ''}` };
  }
  const d = Math.floor(m / 1440);
  return { top: 'IN', big: String(d), unit: d === 1 ? 'DAY' : 'DAYS', speech: `in ${d} day${d === 1 ? '' : 's'}` };
}

export function Ticket({ next, name, code, zone }: { next: NextClass; name: string; code: string; zone: string }) {
  const { colors } = useStudyTheme();
  const o = next.occurrence, at = (ms: number) => clock12(localParts(ms, zone).time);
  const fields = [['TIME', at(o.startAt)], ['ROOM', o.room?.trim() ?? ''], ['ENDS', at(o.endAt)]].filter(([, v]) => v);
  const c = countdown(next), teacher = o.instructor?.trim();
  const label = `${next.label === 'NEXT CLASS' ? 'Next class' : next.label.charAt(0) + next.label.slice(1).toLowerCase()} ${name}, ${c.speech}${o.room?.trim() ? `, room ${o.room.trim()}` : ''}, open`;
  const soft = { color: colors.onAccent, opacity: 0.72 };
  return (
    <Touch label={label} onPress={() => router.push({ pathname: '/class-editor', params: { id: o.seriesId, date: o.date } })} style={{ borderRadius: 22 }}>
      <View style={{ flexDirection: 'row', borderRadius: 22, overflow: 'hidden' }}>
        <View style={{ flex: 1, backgroundColor: colors.accent, paddingVertical: 16, paddingLeft: 18, paddingRight: 14 }}>
          <Txt numberOfLines={1} style={{ ...soft, opacity: 0.85, fontSize: 10.5, letterSpacing: 1.4, fontFamily: fonts.bold }}>{next.label}{code ? ` · ${code}` : ''}</Txt>
          <Txt numberOfLines={2} style={{ color: colors.onAccent, fontFamily: fonts.display, fontSize: 22, marginTop: 4 }}>{name}</Txt>
          {!!teacher && <Txt numberOfLines={1} style={{ ...soft, fontSize: 12 }}>{teacher}</Txt>}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 6, marginTop: 14 }}>
            {fields.map(([k, v]) => <View key={k}>
              <Txt style={{ ...soft, fontSize: 9.5, letterSpacing: 1.2, fontFamily: fonts.semibold }}>{k}</Txt>
              <Txt numberOfLines={1} style={{ color: colors.onAccent, fontSize: 14, fontFamily: fonts.bold }}>{v}</Txt>
            </View>)}
          </View>
        </View>
        <View style={{ width: 2, backgroundColor: colors.gold, justifyContent: 'space-evenly', paddingVertical: 14 }}>
          {Array.from({ length: 8 }, (_, i) => <View key={i} style={{ width: 2, height: 5, backgroundColor: colors.onGold, opacity: 0.35 }} />)}
        </View>
        <View style={{ width: 96, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center', paddingVertical: 12, paddingHorizontal: 4 }}>
          {!!c.top && <Txt style={{ color: colors.onGold, fontSize: 10.5, letterSpacing: 1.2, fontFamily: fonts.bold }}>{c.top}</Txt>}
          <Txt numberOfLines={1} adjustsFontSizeToFit style={{ color: colors.onGold, fontSize: c.big.length > 3 ? 24 : 32, fontFamily: fonts.display }}>{c.big}</Txt>
          {!!c.unit && <Txt style={{ color: colors.onGold, fontSize: 10.5, letterSpacing: 1.2, fontFamily: fonts.bold }}>{c.unit}</Txt>}
          <View style={{ marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: colors.accent, borderRadius: 999, paddingVertical: 3, paddingHorizontal: 9 }}>
            <Txt style={{ color: colors.onAccent, fontSize: 10 }}>Open</Txt><Icon name="chevron" size={10} color={colors.onAccent} />
          </View>
        </View>
      </View>
      {/* Semicircle notches where the divider meets the edges. */}
      <View pointerEvents="none" style={{ position: 'absolute', right: 87, top: -10, width: 20, height: 20, borderRadius: 10, backgroundColor: colors.background }} />
      <View pointerEvents="none" style={{ position: 'absolute', right: 87, bottom: -10, width: 20, height: 20, borderRadius: 10, backgroundColor: colors.background }} />
    </Touch>
  );
}

// No series: "Add your timetable". Series but nothing in the next 60 days: neutral "No upcoming classes".
export function NoTimetable({ hasSeries }: { hasSeries: boolean }) {
  const { colors } = useStudyTheme();
  const action = (title: string, onPress: () => void, primary: boolean) => (
    <Touch label={title} onPress={onPress} style={{ borderRadius: 999, paddingHorizontal: 16, backgroundColor: primary ? colors.accent : colors.mint }}>
      <Txt style={{ fontSize: 13, fontFamily: fonts.semibold, color: primary ? colors.onAccent : colors.ink }}>{title}</Txt>
    </Touch>
  );
  return (
    <View style={{ borderRadius: 22, padding: 16, gap: 4, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
      <Txt numberOfLines={2} style={{ fontFamily: fonts.display, fontSize: 18 }}>{hasSeries ? 'No upcoming classes' : 'Add your timetable'}</Txt>
      <Txt variant="small">{hasSeries ? 'Nothing scheduled in the next two months.' : 'See your next class here, with a live countdown.'}</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
        {hasSeries ? action('Open timetable', () => router.push('/timetable'), false) : <>
          {action('Import photo', () => router.push('/timetable-import'), true)}
          {action('Add class', () => router.push('/class-editor'), false)}
        </>}
      </View>
    </View>
  );
}
