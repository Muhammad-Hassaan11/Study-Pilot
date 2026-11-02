import { useEffect, useState, type ReactNode } from 'react';
import { Image, View } from 'react-native';
import { router } from 'expo-router';
import { Notice, Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';
import { Mci, type MciName } from '@/features/wellness/icons';
import { useFoundation } from '../foundation/provider';
import { useCourses } from '../courses/provider';
import { usePlanner } from '../planner/provider';
import { usePlannerClock } from '../planner/clock';
import { classClashes, clashLabel, clock12 } from '../planner/clash';
import { localParts } from '../planner/time';
import { CLUB_CATEGORIES, categoryOf, untilText, type ClubEvent, type ClubPost, type Rsvp } from './model';
import { mediaUrls } from './media';
import { useClubs } from './provider';

// Signed URL for a club image path, or '' while loading or when there is none.
function useClubImage(club: string | undefined, path: string | null | undefined) {
  const [found, setFound] = useState<{ path: string; url: string } | null>(null);
  useEffect(() => { let live = true; if (club && path) void mediaUrls(club, [path]).then(map => { if (live) setFound({ path, url: map[path] ?? '' }); }).catch(() => {}); return () => { live = false; }; }, [club, path]);
  return found && found.path === path ? found.url : '';
}

// The club's own photo when an admin set one; otherwise the category colour and icon.
export function ClubAvatar({ category, size = 56, square = false, club, path }: { category: string; size?: number; square?: boolean; club?: string; path?: string | null }) {
  const { colors } = useStudyTheme(), info = CLUB_CATEGORIES[categoryOf(category)], url = useClubImage(club, path);
  return <View style={{ width: size, height: size, borderRadius: square ? size * 0.28 : size / 2, backgroundColor: colors[info.tint] as string, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
    <Mci name={info.icon as MciName} size={size * 0.5} color={colors.accent} />
    {!!url && <Image source={{ uri: url }} style={{ position: 'absolute', width: size, height: size }} resizeMode="cover" accessibilityIgnoresInvertColors />}
  </View>;
}

// Category-coloured cover band with soft icon doodles, as on the approved club profile.
export function ClubCover({ category, children, club, path }: { category: string; children?: ReactNode; club?: string; path?: string | null }) {
  const { colors } = useStudyTheme(), info = CLUB_CATEGORIES[categoryOf(category)], url = useClubImage(club, path);
  const ink = info.dark ? colors.onAccent : colors.accent;
  return <View style={{ height: 132, backgroundColor: colors[info.cover] as string, borderRadius: 18, overflow: 'hidden' }}>
    {[[12, 18, 26], [70, 64, 18], [140, 22, 22], [214, 70, 30], [280, 16, 18], [330, 58, 24]].map(([left, top, size], i) =>
      <View key={i} style={{ position: 'absolute', left, top, opacity: 0.18 }}><Mci name={(i % 2 ? 'music-note' : info.icon) as MciName} size={size} color={ink} /></View>)}
    {!!url && <Image source={{ uri: url }} style={{ position: 'absolute', width: '100%', height: '100%' }} resizeMode="cover" accessibilityIgnoresInvertColors />}
    {children}
  </View>;
}

export function eventTime(event: Pick<ClubEvent, 'startsAt' | 'endsAt'>, zone: string) {
  const start = localParts(event.startsAt, zone), day = new Date(event.startsAt).toLocaleDateString('en-GB', { weekday: 'short', timeZone: zone });
  return `${day} ${clock12(start.time)}`;
}
export function eventWindow(event: Pick<ClubEvent, 'startsAt' | 'endsAt'>, zone: string) {
  const date = new Date(event.startsAt).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: zone });
  return `${date} · ${clock12(localParts(event.startsAt, zone).time)} – ${clock12(localParts(event.endsAt, zone).time)}`;
}

// "Clashes with Data Structures (5:00 PM)" for the signed-in student's own timetable.
export function useClash(event: Pick<ClubEvent, 'startsAt' | 'endsAt'> | null) {
  const { data } = usePlanner(), { data: academics } = useCourses(), { profile } = useFoundation(), zone = profile?.timezone || 'UTC';
  if (!event) return '';
  return clashLabel(classClashes(data, academics.courses, event.startsAt, event.endsAt, zone), academics.courses, zone);
}

export function RsvpButtons({ value, busy, onChange }: { value: Rsvp | null; busy?: boolean; onChange: (value: Rsvp) => void }) {
  const { colors } = useStudyTheme();
  const options: [Rsvp, string][] = [['going', 'Going'], ['maybe', 'Maybe'], ['cant', 'Can’t']];
  return <View style={{ flexDirection: 'row', gap: 8 }}>
    {options.map(([key, label]) => {
      const on = value === key;
      return <Touch key={key} label={`${label}${on ? ', selected' : ''}`} selected={on} disabled={busy} onPress={() => onChange(key)} style={{ flex: 1, minHeight: 44, borderRadius: 22, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 4, backgroundColor: on ? colors.accent : colors.surface, borderWidth: 1, borderColor: on ? colors.accent : colors.border }}>
        {on && <Icon name="check" size={13} color={colors.onAccent} />}
        <Txt numberOfLines={1} style={{ fontSize: 13, fontFamily: fonts.semibold, color: on ? colors.onAccent : colors.ink }}>{label}</Txt>
      </Touch>;
    })}
  </View>;
}

// One event with RSVP, the class-clash warning and a device reminder toggle.
export function EventCard({ club, event, word, onChanged }: { club: string; event: ClubEvent; word: string; onChanged?: (event: ClubEvent) => void }) {
  const { colors } = useStudyTheme(), clubs = useClubs(), { profile } = useFoundation(), now = usePlannerClock(), zone = profile?.timezone || 'UTC';
  // The latest RSVP answer from the server, until the parent hands in a fresher event.
  const [answer, setAnswer] = useState<{ source: ClubEvent; value: ClubEvent } | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const current = answer && answer.source === event ? answer.value : event;
  const clash = useClash(current), reminded = clubs.reminded(current.id), ended = current.endsAt <= now;
  async function rsvp(status: Rsvp) {
    setBusy(true); setError('');
    try { const next = await clubs.request<ClubEvent>('rsvp', { club, id: current.id, status }); setAnswer({ source: event, value: next }); onChanged?.(next); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  const day = new Date(current.startsAt);
  return <View style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 14, gap: 10 }}>
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <View style={{ width: 52, borderRadius: 12, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center', paddingVertical: 6 }}>
        <Txt style={{ fontSize: 11, fontFamily: fonts.semibold, color: colors.tileMutedFg }}>{day.toLocaleDateString('en-GB', { weekday: 'short', timeZone: zone }).toUpperCase()}</Txt>
        <Txt style={{ fontSize: 22, fontFamily: fonts.display, color: colors.tileMutedFg }}>{day.toLocaleDateString('en-GB', { day: 'numeric', timeZone: zone })}</Txt>
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Txt variant="label" numberOfLines={1} style={{ flex: 1, fontSize: 15, fontFamily: fonts.display }}>{current.title}</Txt>
          <Txt style={{ fontSize: 11, color: colors.warningLabel, backgroundColor: colors.goldSoft, borderRadius: 10, paddingHorizontal: 7, paddingVertical: 2, overflow: 'hidden' }}>{ended ? 'Ended' : untilText(current.startsAt, now)}</Txt>
        </View>
        <Txt variant="small" numberOfLines={1} style={{ fontSize: 12 }}>{eventWindow(current, zone)}</Txt>
        {!!current.place && <Txt variant="small" numberOfLines={1} style={{ fontSize: 12 }}>{word} · {current.place}</Txt>}
      </View>
    </View>
    {!!clash && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: colors.dangerSurface, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4 }}>
      <Mci name="alert-outline" size={13} color={colors.danger} /><Txt numberOfLines={1} style={{ fontSize: 11, color: colors.danger, flexShrink: 1 }}>{clash}</Txt>
    </View>}
    {!ended && <RsvpButtons value={current.mine} busy={busy} onChange={status => void rsvp(status)} />}
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Txt variant="small" numberOfLines={1} style={{ flex: 1, fontSize: 12 }}>{current.going} going · {current.maybe} maybe{current.goingNames.length ? ` · ${current.goingNames.slice(0, 3).join(', ')}` : ''}</Txt>
      {!ended && <Touch label={reminded ? 'Turn off reminder' : 'Remind me 30 minutes before'} onPress={() => void clubs.toggleReminder(club, current).catch(e => setError((e as Error).message))} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 4 }}>
        <Mci name={reminded ? 'bell-check' : 'bell-outline'} size={15} color={reminded ? colors.success : colors.secondary} />
        <Txt style={{ fontSize: 12, color: reminded ? colors.success : colors.secondary }}>{reminded ? 'Reminder on' : 'Remind me'}</Txt>
      </Touch>}
    </View>
    {!!current.notes && <Txt variant="small" style={{ fontSize: 12 }}>{current.notes}</Txt>}
    {!!error && <Notice error>{error}</Notice>}
  </View>;
}

// Thumbnail for a showcase post: photo, video still with a play button, or a text card.
export function PostMedia({ club, post, height, rounded = 14 }: { club: string; post: ClubPost; height: number; rounded?: number }) {
  const { colors } = useStudyTheme(), [url, setUrl] = useState('');
  const path = post.mediaKind === 'video' ? post.thumbPath : post.mediaPath;
  useEffect(() => { let live = true; if (path) void mediaUrls(club, [path]).then(map => { if (live) setUrl(map[path] ?? ''); }).catch(() => {}); return () => { live = false; }; }, [club, path]);
  if (post.mediaKind === 'text') return <View style={{ height, borderRadius: rounded, backgroundColor: colors.mint, padding: 12, justifyContent: 'center' }}>
    <Mci name="format-quote-open" size={22} color={colors.tileMutedFg} /><Txt numberOfLines={4} style={{ fontSize: 13, color: colors.tileMutedFg }}>{post.caption || post.title}</Txt>
  </View>;
  return <View style={{ height, borderRadius: rounded, overflow: 'hidden', backgroundColor: colors.muted, alignItems: 'center', justifyContent: 'center' }}>
    {url ? <Image source={{ uri: url }} style={{ position: 'absolute', width: '100%', height: '100%' }} resizeMode="cover" accessibilityIgnoresInvertColors /> : <Mci name={post.mediaKind === 'video' ? 'video-outline' : 'image-outline'} size={28} color={colors.secondary} />}
    {post.mediaKind === 'video' && <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.9)', alignItems: 'center', justifyContent: 'center' }}><Mci name="play" size={26} color="#091C30" /></View>}
  </View>;
}

export function SectionTitle({ title, action, onPress }: { title: string; action?: string; onPress?: () => void }) {
  const { colors } = useStudyTheme();
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
    <Txt variant="section" numberOfLines={1} style={{ flex: 1, fontSize: 18 }}>{title}</Txt>
    {action && onPress && <Touch label={action} onPress={onPress} style={{ paddingHorizontal: 4 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}><Txt style={{ fontSize: 13, color: colors.success }}>{action}</Txt><Icon name="chevron" size={13} color={colors.success} /></View></Touch>}
  </View>;
}

export const openClub = (id: string) => router.push({ pathname: '/club' as never, params: { id } });

// Overview: the soonest upcoming event across the student's clubs, if any.
export function ClubNextRow() {
  const { colors } = useStudyTheme(), clubs = useClubs(), { profile } = useFoundation(), now = usePlannerClock(), zone = profile?.timezone || 'UTC';
  const club = clubs.clubs.filter(c => c.nextEvent && c.nextEvent.endsAt > now).sort((a, b) => a.nextEvent!.startsAt - b.nextEvent!.startsAt)[0];
  if (!club?.nextEvent) return null;
  const word = CLUB_CATEGORIES[categoryOf(club.category)].word;
  return <Touch label={`${club.name}, ${word} ${eventTime(club.nextEvent, zone)}`} onPress={() => openClub(club.id)} style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
    <ClubAvatar category={club.category} size={32} club={club.id} path={club.avatarPath} />
    <View style={{ flex: 1, minWidth: 0 }}>
      <Txt variant="label" numberOfLines={1} style={{ fontSize: 14 }}>{club.name} · {word}</Txt>
      <Txt variant="small" numberOfLines={1} style={{ fontSize: 11 }}>{eventTime(club.nextEvent, zone)} · {untilText(club.nextEvent.startsAt, now)}{club.nextEvent.mine === 'going' ? ' · Going' : ''}</Txt>
    </View>
    <Icon name="chevron" size={15} color={colors.secondary} />
  </Touch>;
}
