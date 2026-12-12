import { useCallback, useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Button, Field, LoadError, Notice, Screen, Touch, Txt } from '@/components/ui';
import { TitleHeader } from '@/components/title-header';
import { DatePickerField } from '@/components/date-time-picker';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';
import { Mci } from '@/features/wellness/icons';
import { useFoundation } from '@/features/foundation/provider';
import { usePlannerClock } from '@/features/planner/clock';
import { addDays, localParts, resolveLocal } from '@/features/planner/time';
import { loadError } from '@/lib/network';
import { useClubs } from '@/features/clubs/provider';
import { canManage, untilText, type Challenge, type ClubPost, type ClubProfile } from '@/features/clubs/model';
import { PostMedia } from '@/features/clubs/components';

export default function ClubChallenge() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const clubs = useClubs(), { colors } = useStudyTheme(), { profile } = useFoundation(), now = usePlannerClock(), zone = profile?.timezone || 'UTC';
  const [club, setClub] = useState<ClubProfile | null>(null), [past, setPast] = useState<Challenge[]>([]), [entries, setEntries] = useState<ClubPost[]>([]), [error, setError] = useState('');
  const [editing, setEditing] = useState(false), [title, setTitle] = useState(''), [description, setDescription] = useState(''), [ends, setEnds] = useState(() => addDays(localParts(now, zone).date, 6)), [busy, setBusy] = useState(false);
  const challengeId = useRef(randomUUID());
  const load = useCallback(async () => {
    try {
      const [c, list] = await Promise.all([clubs.request<ClubProfile>('read', { club: id }), clubs.request<Challenge[]>('challenges', { club: id })]);
      setClub(c); setPast(list.filter(x => x.id !== c.challenge?.id));
      setEntries(c.challenge ? await clubs.request<ClubPost[]>('posts', { club: id, challenge: c.challenge.id }) : []); setError('');
    } catch (e) { setError(loadError(e)); }
  }, [id, clubs]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  const active = club?.challenge ?? null, admin = canManage(club?.role);
  function edit() {
    challengeId.current = active?.id ?? randomUUID();
    setTitle(active?.title ?? ''); setDescription(active?.description ?? '');
    setEnds(active ? localParts(active.endsAt, zone).date : addDays(localParts(Date.now(), zone).date, 6)); setEditing(true);
  }
  async function save() {
    setBusy(true); setError('');
    try {
      const endsAt = resolveLocal(ends, '23:59', zone, 'earlier');
      await clubs.request('save-challenge', { club: id, id: challengeId.current, operation: randomUUID(), title: title.trim(), description: description.trim(), endsAt });
      setEditing(false); await load();
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  return <Screen tab="Clubs" decorated={false} footer={active && !editing ? <Button title={active.joined ? 'Submit another entry' : 'Submit entry'} onPress={() => router.push({ pathname: '/club-post' as never, params: { id, challenge: active.id } })} /> : undefined}>
    <View style={{ gap: 14 }}>
      <TitleHeader title="Challenge" subtitle={club?.name ?? 'Weekly challenge'} />
      <LoadError error={error} loaded={!!club} />
      {active && !editing && <View style={{ backgroundColor: colors.goldSoft, borderWidth: 1, borderColor: colors.goldLine, borderRadius: 16, padding: 14, gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' }}><Mci name="trophy" size={22} color="#091C30" /></View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt variant="label" numberOfLines={1} style={{ fontSize: 16, fontFamily: fonts.display }}>{active.title}</Txt>
            <Txt variant="small" style={{ fontSize: 12 }}>Ends {untilText(active.endsAt, now)} · {active.entries} {active.entries === 1 ? 'entry' : 'entries'}</Txt>
          </View>
        </View>
        {!!active.description && <Txt style={{ fontSize: 14 }}>{active.description}</Txt>}
        {admin && <Touch label="Edit challenge" onPress={edit} style={{ alignSelf: 'flex-start', paddingHorizontal: 4 }}><Txt style={{ fontSize: 13, color: colors.success }}>Edit challenge</Txt></Touch>}
      </View>}
      {!active && !editing && !!club && <Notice>{admin ? 'No challenge running. Start one to get members sharing.' : 'No challenge running right now. Admins can start one.'}</Notice>}
      {!active && !editing && admin && <Button title="Start a challenge" onPress={edit} />}
      {editing && <View style={{ gap: 12 }}>
        <Field label="Challenge" value={title} onChangeText={setTitle} maxLength={100} placeholder="Learn a new song" />
        <Field label="Details (optional)" value={description} onChangeText={setDescription} maxLength={500} multiline placeholder="Record a short clip and share it here." />
        <DatePickerField label="Ends on" value={ends} onChange={setEnds} />
        <Button needsInternet title="Save challenge" busy={busy} disabled={!title.trim()} onPress={() => void save()} />
        <Button title="Cancel" secondary onPress={() => setEditing(false)} />
      </View>}
      {active && !editing && <>
        <Txt variant="section" style={{ fontSize: 17 }}>Entries</Txt>
        {!entries.length && <Txt variant="muted" style={{ fontSize: 13 }}>No entries yet. Be the first!</Txt>}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {entries.map(post => <Touch key={post.id} label={`Open ${post.title} by ${post.authorName}`} onPress={() => router.push({ pathname: '/club-post-view' as never, params: { id, post: post.id } })} style={{ width: '48%', flexGrow: 1, gap: 4 }}>
            <PostMedia club={id} post={post} height={120} rounded={12} />
            <Txt numberOfLines={1} style={{ fontSize: 12, fontFamily: fonts.semibold }}>{post.title}</Txt>
            <Txt numberOfLines={1} style={{ fontSize: 11, color: colors.secondary }}>{post.authorName} · ❤ {post.likes}</Txt>
          </Touch>)}
        </View>
      </>}
      {!!past.length && !editing && <>
        <Txt variant="section" style={{ fontSize: 17 }}>Past challenges</Txt>
        {past.map(c => <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 12 }}>
          <Mci name="trophy-outline" size={18} color={colors.secondary} />
          <Txt numberOfLines={1} style={{ flex: 1, fontSize: 14 }}>{c.title}</Txt>
          <Txt variant="small" style={{ fontSize: 11 }}>{c.entries} entries</Txt>
        </View>)}
      </>}
    </View>
  </Screen>;
}
