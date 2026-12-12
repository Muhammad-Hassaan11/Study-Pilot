import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Button, LoadError, Notice, Screen, Txt } from '@/components/ui';
import { TitleHeader } from '@/components/title-header';
import { usePlannerClock } from '@/features/planner/clock';
import { useTopicSignals } from '@/lib/realtime/room-signals';
import { loadError } from '@/lib/network';
import { useClubs } from '@/features/clubs/provider';
import { CLUB_CATEGORIES, canManage, categoryOf, type ClubEvent, type ClubProfile } from '@/features/clubs/model';
import { EventCard } from '@/features/clubs/components';

export default function ClubEvents() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const clubs = useClubs(), now = usePlannerClock();
  const [club, setClub] = useState<ClubProfile | null>(null), [events, setEvents] = useState<ClubEvent[] | null>(null), [error, setError] = useState('');
  const load = useCallback(async () => {
    try { const [c, list] = await Promise.all([clubs.request<ClubProfile>('read', { club: id }), clubs.request<ClubEvent[]>('events', { club: id })]); setClub(c); setEvents(list); setError(''); }
    catch (e) { setError(loadError(e)); }
  }, [id, clubs]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  useTopicSignals(id ? ['mobile-club:' + id] : [], ['mobile_club_events', 'mobile_club_rsvps'], () => { void load(); });
  const word = CLUB_CATEGORIES[categoryOf(club?.category ?? 'other')].word, admin = canManage(club?.role);
  const upcoming = (events ?? []).filter(e => e.endsAt > now), past = (events ?? []).filter(e => e.endsAt <= now).reverse();
  return <Screen tab="Clubs" decorated={false} footer={admin ? <Button title={`+ New ${word.toLowerCase()}`} onPress={() => router.push({ pathname: '/club-event-editor' as never, params: { id } })} /> : undefined}>
    <View style={{ gap: 14 }}>
      <TitleHeader title={`${word}s`} subtitle={club ? club.name : 'Club events'} />
      <LoadError error={error} loaded={!!events} />
      {events && !upcoming.length && <Notice>{admin ? `No ${word.toLowerCase()} planned yet. Add one so members can RSVP.` : `No ${word.toLowerCase()} planned yet. Admins add them here.`}</Notice>}
      {upcoming.map(e => <View key={e.id} style={{ gap: 6 }}>
        <EventCard club={id} event={e} word={word} />
        {admin && <Button title="Edit or cancel" secondary onPress={() => router.push({ pathname: '/club-event-editor' as never, params: { id, event: e.id } })} />}
      </View>)}
      {!!past.length && <Txt variant="section" style={{ fontSize: 17 }}>Recent</Txt>}
      {past.map(e => <EventCard key={e.id} club={id} event={e} word={word} />)}
    </View>
  </Screen>;
}
