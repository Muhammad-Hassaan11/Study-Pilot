import { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { router } from 'expo-router';
import { Avatar, Button, Card, Notice, Touch, Txt } from '@/components/ui';
import { Icon, Orbit, type IconName } from '@/components/icon';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';
import { supabase } from '@/lib/supabase';
import { useRooms } from '../rooms/provider';
import { type Room, boardSummary } from '../rooms/model';
import { type Reminder } from '../rooms/collaboration';
import { useFoundation } from '../foundation/provider';
import { usePlannerClock } from '../planner/clock';
import { deadlineDate, type Deadline, type Occurrence } from '../planner/model';
import { addDays, dateLabel, localParts } from '../planner/time';

// The gold of the tab bar's centre button; it reads the same in every accent and mode.
const gold = '#FFC35C';

// "14:05" -> "2:05 PM"
export function clock12(time: string) {
  const [h, m] = time.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}
// Short "how long until" text for a start time.
export function untilLabel(start: number, end: number, now: number) {
  if (start <= now) return now < end ? 'Now' : 'Done';
  const minutes = Math.ceil((start - now) / 60000);
  if (minutes < 60) return `In ${minutes} min`;
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `In ${hours} hr` : `In ${Math.round(hours / 24)} d`;
}
// "Today", "Tomorrow", "In 3 days" between two YYYY-MM-DD dates.
function daysLabel(date: string, today: string) {
  let days = 0;
  for (let d = today; d < date && days < 400; d = addDays(d, 1)) days++;
  return days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`;
}

export function Ring({ value, size, stroke, color, track, label, children }: { value: number; size: number; stroke: number; color: string; track: string; label?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2, length = 2 * Math.PI * r, v = Math.max(0, Math.min(1, value));
  return <View accessible={!!label} accessibilityRole={label ? 'progressbar' : undefined} accessibilityLabel={label} accessibilityValue={label ? { min: 0, max: 100, now: Math.round(v * 100) } : undefined} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
    <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
      <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
      {v > 0 && <Circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={`${length} ${length}`} strokeDashoffset={length * (1 - v)} />}
    </Svg>
    {children}
  </View>;
}

export function SectionHead({ title, action, onPress }: { title: string; action?: string; onPress?: () => void }) {
  const { colors } = useStudyTheme();
  return <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
    <Txt variant="section" numberOfLines={1} style={{ fontSize: 18 }}>{title}</Txt>
    {action && onPress && <Touch label={action} onPress={onPress} style={{ paddingHorizontal: 6 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Txt style={{ fontSize: 13, color: colors.secondary }}>{action}</Txt><Icon name="chevron" size={14} color={colors.secondary} /></View></Touch>}
  </View>;
}

export function StatPill({ icon, value, label, onPress, ring }: { icon: IconName; value: string; label: string; onPress: () => void; ring?: number }) {
  const { colors } = useStudyTheme();
  return <Touch label={`${value} ${label}`} onPress={onPress} style={{ flex: 1, minHeight: 58, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 8 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
      {ring === undefined
        ? <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={16} /></View>
        : <Ring value={ring} size={30} stroke={4} color={colors.success} track={colors.mint} />}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ fontSize: 16, fontFamily: fonts.bold }}>{value}</Txt>
        <Txt variant="small" numberOfLines={1} style={{ fontSize: 11 }}>{label}</Txt>
      </View>
    </View>
  </Touch>;
}

export function NextClassCard({ next, name, code, now, zone }: { next: Occurrence; name: string; code: string; now: number; zone: string }) {
  const { colors } = useStudyTheme();
  const live = next.startAt <= now;
  const progress = live ? (now - next.startAt) / (next.endAt - next.startAt) : 1 - (next.startAt - now) / 3600000;
  const time = `${clock12(localParts(next.startAt, zone).time)} – ${clock12(localParts(next.endAt, zone).time)}`;
  const open = () => router.push({ pathname: '/class-editor', params: { id: next.seriesId, date: next.date } });
  return <Card style={{ padding: 18, backgroundColor: colors.accent, borderWidth: 0, gap: 12 }}>
    <Orbit />
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <Txt variant="small" numberOfLines={1} style={{ color: colors.onAccent, letterSpacing: 2, fontSize: 11 }}>NEXT CLASS</Txt>
        <Txt variant="section" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ color: colors.onAccent, fontSize: 22 }}>{name}</Txt>
        <Txt numberOfLines={1} style={{ color: colors.onAccent, fontSize: 13 }}>{time} • {next.room || 'Room not added'}</Txt>
      </View>
      <Ring value={progress} size={74} stroke={6} color={colors.mintStrong} track={colors.onAccent + '33'} label={`${live ? 'Class in progress' : 'Time until class'}`}>
        <Icon name="clock" size={15} color={colors.onAccent} />
        <Txt numberOfLines={1} style={{ color: colors.onAccent, fontSize: 11, fontFamily: fonts.semibold }}>{untilLabel(next.startAt, next.endAt, now)}</Txt>
      </Ring>
    </View>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
      <Txt numberOfLines={1} style={{ color: colors.onAccent, fontSize: 12, borderWidth: 1, borderColor: colors.onAccent, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 3, flexShrink: 1 }}>{code || 'No course code'}</Txt>
      <Touch label="View class" onPress={open} style={{ backgroundColor: colors.mint, borderRadius: 20, paddingHorizontal: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Txt style={{ fontSize: 13, fontFamily: fonts.semibold, color: colors.tileMutedFg }}>View class</Txt><Icon name="arrow" size={15} color={colors.tileMutedFg} /></View>
      </Touch>
    </View>
  </Card>;
}

export function TodayCard({ items, courseName, now, zone }: { items: Occurrence[]; courseName: (id: string) => string; now: number; zone: string }) {
  const { colors } = useStudyTheme();
  return <Card style={{ paddingVertical: 6 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 6 }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: gold }} />
      <Txt numberOfLines={1} style={{ fontSize: 12, color: colors.warningLabel, fontFamily: fonts.semibold }}>Now · {clock12(localParts(now, zone).time)}</Txt>
      <View style={{ flex: 1, height: 1, backgroundColor: gold, opacity: 0.5 }} />
    </View>
    {items.length ? items.map((o, i) => {
      const live = o.startAt <= now, name = courseName(o.courseId);
      return <Touch key={o.id} label={`${name}, ${clock12(localParts(o.startAt, zone).time)}`} onPress={() => router.push({ pathname: '/class-editor', params: { id: o.seriesId, date: o.date } })} style={{ borderRadius: 0, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, paddingHorizontal: 14, paddingVertical: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 66 }}>
            <Txt numberOfLines={1} style={{ fontSize: 13, fontFamily: fonts.semibold }}>{clock12(localParts(o.startAt, zone).time)}</Txt>
            <Txt variant="small" numberOfLines={1} style={{ fontSize: 11 }}>{untilLabel(o.startAt, o.endAt, now)}</Txt>
          </View>
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: live || i === 0 ? colors.success : 'transparent', borderWidth: 1.5, borderColor: live || i === 0 ? colors.success : colors.secondary }} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt variant="label" numberOfLines={1} style={{ fontSize: 14 }}>{name}</Txt>
            <Txt variant="small" numberOfLines={1} style={{ fontSize: 11 }}>{o.room || 'Room not added'}</Txt>
          </View>
          <Icon name="chevron" size={15} color={colors.secondary} />
        </View>
      </Touch>;
    }) : <Touch label="Open timetable" onPress={() => router.navigate('/timetable')} style={{ borderRadius: 0, paddingHorizontal: 14, paddingVertical: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Txt variant="muted" numberOfLines={1} style={{ flex: 1, fontSize: 13 }}>No more classes today</Txt><Txt style={{ fontSize: 13, color: colors.secondary }}>Timetable</Txt><Icon name="chevron" size={14} color={colors.secondary} /></View>
    </Touch>}
  </Card>;
}

export function WeekDeadlines({ items, courseName, today, zone }: { items: Deadline[]; courseName: (id: string | null) => string; today: string; zone: string }) {
  const { colors } = useStudyTheme();
  if (!items.length) return <Card style={{ padding: 12 }}><Touch label="Add deadline" onPress={() => router.push('/deadline-editor')}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Txt variant="muted" numberOfLines={1} style={{ flex: 1, fontSize: 13 }}>Nothing due this week</Txt><Txt style={{ fontSize: 13, color: colors.secondary }}>Add deadline</Txt><Icon name="plus" size={14} color={colors.secondary} /></View></Touch></Card>;
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 4 }}>
    {items.map(item => {
      const date = deadlineDate(item, zone), when = daysLabel(date, today), urgent = date <= addDays(today, 1);
      return <Touch key={item.id} label={`${item.title}, ${when}`} onPress={() => router.push({ pathname: '/deadline-editor', params: { id: item.id } })} style={{ width: 196, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, padding: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ width: 44, paddingVertical: 5, borderRadius: 10, alignItems: 'center', backgroundColor: urgent ? colors.warningMuted : colors.mint }}>
            <Txt style={{ fontSize: 16, fontFamily: fonts.bold, color: urgent ? colors.warningLabel : colors.tileMutedFg }}>{date.slice(-2)}</Txt>
            <Txt style={{ fontSize: 10, color: urgent ? colors.warningLabel : colors.tileMutedFg }}>{dateLabel(date, { month: 'short' }).toLocaleUpperCase()}</Txt>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt variant="label" numberOfLines={1} style={{ fontSize: 14 }}>{item.title}</Txt>
            <Txt variant="small" numberOfLines={1} style={{ fontSize: 11 }}>{when} · {courseName(item.courseId)}</Txt>
          </View>
        </View>
      </Touch>;
    })}
  </ScrollView>;
}

export function AiBanner() {
  const { colors } = useStudyTheme();
  return <Touch label="Ask StudyPilot AI to plan tomorrow" onPress={() => router.push('/ai-planner')} style={{ backgroundColor: colors.mint, paddingHorizontal: 14, paddingVertical: 12 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Icon name="sparkle" size={20} color={gold} filled />
      <Txt variant="label" numberOfLines={1} style={{ flex: 1, fontSize: 14, color: colors.tileMutedFg }}>Ask StudyPilot AI to plan tomorrow</Txt>
      <Icon name="chevron" size={15} color={colors.tileMutedFg} />
    </View>
  </Touch>;
}

export function QuickActions() {
  const { colors } = useStudyTheme();
  const actions: [IconName, string, () => void][] = [
    ['book', 'My courses', () => router.push('/courses')],
    ['plus', 'Add class', () => router.push('/class-editor')],
    ['document', 'Add deadline', () => router.push('/deadline-editor')],
  ];
  return <View style={{ flexDirection: 'row', gap: 10 }}>
    {actions.map(([icon, label, onPress]) => <Touch key={label} label={label} onPress={onPress} style={{ flex: 1, alignItems: 'center', gap: 5, paddingVertical: 12, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 }}>
      <Icon name={icon} size={20} />
      <Txt numberOfLines={1} style={{ fontSize: 12 }}>{label}</Txt>
    </Touch>)}
  </View>;
}

type OverviewRoom = Room & { lastActivity: number; nextEvent: Reminder | null };
export function TogetherRow() {
  const rooms = useRooms(), { account } = useFoundation(), { colors } = useStudyTheme(), now = usePlannerClock();
  const [items, setItems] = useState<OverviewRoom[]>([]), [error, setError] = useState(''), [version, setVersion] = useState(0), [loading, setLoading] = useState(true);
  const ids = rooms.rooms.map(r => r.id).sort().join(','), minute = Math.floor(now / 60000);
  useEffect(() => {
    let alive = true;
    const timer = setTimeout(() => {
      setItems([]);
      if (!rooms.available || !rooms.ready) { setLoading(false); return; }
      setLoading(true);
      void (async () => { try { const result = await supabase!.rpc('mobile_overview_rooms'); if (result.error) throw new Error(result.error.message); if (alive) { setItems(result.data); setError(''); } } catch (e) { if (alive) setError((e as Error).message); } finally { if (alive) setLoading(false); } })();
    }, 0);
    return () => { alive = false; clearTimeout(timer); };
  }, [account?.id, rooms.available, rooms.ready, ids, minute, version]);
  const selected = [...items].filter(r => rooms.rooms.some(current => current.id === r.id)).sort((a, b) => (a.nextEvent ? Date.parse(a.nextEvent.due) : Infinity) - (b.nextEvent ? Date.parse(b.nextEvent.due) : Infinity) || b.lastActivity - a.lastActivity || a.id.localeCompare(b.id))[0];
  const room = rooms.rooms.find(r => r.id === selected?.id), progress = room ? boardSummary(room.tasks) : null;
  if (error || rooms.error) return <View style={{ gap: 8 }}><Notice error>{error || rooms.error}</Notice><Button title="Retry room overview" secondary onPress={() => { setVersion(v => v + 1); void rooms.refresh(); }} /></View>;
  const count = rooms.rooms.length;
  const detail = loading ? 'Loading your rooms…' : !rooms.available ? 'Connect an account to study together' : !count ? 'Bring your next project together' : `${count} room${count === 1 ? '' : 's'}${progress?.total ? ` · ${progress.done} of ${progress.total} tasks done` : ''}`;
  const members = room?.members.slice(0, 3) ?? [];
  return <Touch label={room ? `Open ${room.name}` : 'View project rooms'} onPress={() => room ? router.push({ pathname: '/room', params: { id: room.id } }) : router.push('/rooms')} style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 10 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      {members.length ? <View style={{ flexDirection: 'row' }}>{members.map((m, i) => <View key={m.id} style={{ marginLeft: i ? -9 : 0, borderRadius: 16, borderWidth: 2, borderColor: colors.surface }}><Avatar name={m.name} size={28} /></View>)}</View>
        : <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' }}><Icon name="people" size={16} /></View>}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt variant="label" numberOfLines={1} style={{ fontSize: 14 }}>{room?.name || 'Together, on track'}</Txt>
        <Txt variant="small" numberOfLines={1} style={{ fontSize: 11 }}>{detail}</Txt>
      </View>
      <Icon name="chevron" size={15} color={colors.secondary} />
    </View>
  </Touch>;
}

export function WellnessRow() {
  const { colors } = useStudyTheme();
  return <Touch label="Check in on how you feel" onPress={() => router.push('/wellness' as never)} style={{ backgroundColor: colors.mint, paddingHorizontal: 14, paddingVertical: 8 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Icon name="smile" size={18} color={colors.tileMutedFg} />
      <Txt variant="label" numberOfLines={1} style={{ flex: 1, fontSize: 14, color: colors.tileMutedFg }}>A little space in your day</Txt>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.surface, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 }}><Txt style={{ fontSize: 12, fontFamily: fonts.semibold, color: colors.tileMutedFg }}>Check in</Txt><Icon name="arrow" size={13} color={colors.tileMutedFg} /></View>
    </View>
  </Touch>;
}
