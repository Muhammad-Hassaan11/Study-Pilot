import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Button, Dialog, Field, LoadError, Screen, Txt } from '@/components/ui';
import { TitleHeader } from '@/components/title-header';
import { DatePickerField, TimePickerField } from '@/components/date-time-picker';
import { useStudyTheme } from '@/theme/provider';
import { useFoundation } from '@/features/foundation/provider';
import { usePlannerClock } from '@/features/planner/clock';
import { addDays, localParts, resolveLocal } from '@/features/planner/time';
import { loadError, onReconnect, useOffline } from '@/lib/network';
import { NOT_LOADED } from '@/lib/network-error';
import { useClubs } from '@/features/clubs/provider';
import { CLUB_CATEGORIES, categoryOf, validateEvent, type ClubEvent, type ClubProfile } from '@/features/clubs/model';
import { useClash } from '@/features/clubs/components';

const at = (date: string, time: string, zone: string) => { try { return resolveLocal(date, time, zone, 'earlier'); } catch { return NaN; } };

export default function ClubEventEditor() {
  const { id, event: eventId } = useLocalSearchParams<{ id: string; event?: string }>();
  const clubs = useClubs(), { colors } = useStudyTheme(), { profile } = useFoundation(), zone = profile?.timezone || 'UTC';
  const now = usePlannerClock(), today = localParts(now, zone).date;
  const [club, setClub] = useState<ClubProfile | null>(null), [revision, setRevision] = useState(0);
  const [title, setTitle] = useState(''), [date, setDate] = useState(addDays(today, 1)), [start, setStart] = useState('17:00'), [end, setEnd] = useState('18:30');
  const [place, setPlace] = useState(''), [notes, setNotes] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState(''), [tried, setTried] = useState(false), [cancelling, setCancelling] = useState(false);
  const [loaded, setLoaded] = useState(false), [attempt, setAttempt] = useState(0), offline = useOffline();
  const operation = useRef(randomUUID()), newId = useRef(randomUUID());
  // Only request, which never changes: a list refresh must not reload the form over typed text.
  const { request } = clubs;
  useEffect(() => {
    let live = true;
    void Promise.all([request<ClubProfile>('read', { club: id }), eventId ? request<ClubEvent[]>('events', { club: id }) : null]).then(([found, list]) => {
      if (!live) return;
      setClub(found); setError('');
      if (!list) { setLoaded(true); return; }
      const e = list.find(x => x.id === eventId); if (!e) { setError('This event is no longer available.'); return; }
      const s = localParts(e.startsAt, zone), f = localParts(e.endsAt, zone);
      setTitle(e.title); setDate(s.date); setStart(s.time); setEnd(f.time); setPlace(e.place); setNotes(e.notes); setRevision(e.revision); setLoaded(true);
    }).catch(e => { if (live) setError(loadError(e)); });
    return () => { live = false; };
  }, [id, eventId, request, zone, attempt]);
  // Until it has loaded, load it again when the connection returns.
  useEffect(() => loaded ? undefined : onReconnect(() => setAttempt(n => n + 1)), [loaded]);
  const startsAt = at(date, start, zone);
  // An end time earlier than the start means the event runs past midnight.
  const endsAt = (() => { const same = at(date, end, zone); return same > startsAt ? same : at(addDays(date, 1), end, zone); })();
  const errors = validateEvent({ title, startsAt, endsAt, place, notes }, eventId ? 0 : now);
  const clash = useClash(Number.isFinite(startsAt) && Number.isFinite(endsAt) ? { startsAt, endsAt } : null);
  const word = CLUB_CATEGORIES[categoryOf(club?.category ?? 'other')].word;
  async function save() {
    setTried(true);
    if (Object.keys(errors).length || busy) return;
    setBusy(true); setError('');
    try {
      await clubs.request('save-event', { club: id, id: eventId ?? newId.current, operation: operation.current, revision, title: title.trim(), startsAt, endsAt, timezone: zone, place: place.trim(), notes: notes.trim() });
      router.back();
    } catch (e) { setError((e as Error).message); operation.current = randomUUID(); } finally { setBusy(false); }
  }
  async function cancel() {
    setBusy(true);
    try { await clubs.request('cancel-event', { club: id, id: eventId, operation: randomUUID() }); router.back(); }
    catch (e) { setError((e as Error).message); setCancelling(false); } finally { setBusy(false); }
  }
  return <Screen tab="Clubs" decorated={false} footer={<Button needsInternet title={busy ? 'Saving…' : eventId ? 'Save changes' : `Add ${word.toLowerCase()}`} busy={busy} disabled={!!eventId && !loaded} onPress={() => void save()} />}>
    <View style={{ gap: 14 }}>
      <TitleHeader title={eventId ? `Edit ${word.toLowerCase()}` : `New ${word.toLowerCase()}`} subtitle={club?.name ?? 'Club event'} />
      <Field label="Title" value={title} onChangeText={setTitle} maxLength={100} placeholder={`${word} session`} error={tried ? errors.title : undefined} />
      <DatePickerField label="Date" value={date} onChange={setDate} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}><TimePickerField label="Starts" value={start} onChange={setStart} error={tried ? errors.startsAt : undefined} /></View>
        <View style={{ flex: 1 }}><TimePickerField label="Ends" value={end} onChange={setEnd} error={tried ? errors.endsAt : undefined} /></View>
      </View>
      {!!clash && <Txt style={{ fontSize: 13, color: colors.danger }}>⚠ {clash}. Members see their own clashes too.</Txt>}
      <Field label="Place (optional)" value={place} onChangeText={setPlace} maxLength={120} placeholder="Music room" />
      <Field label="Notes (optional)" value={notes} onChangeText={setNotes} maxLength={1000} multiline style={{ minHeight: 80, textAlignVertical: 'top' }} />
      <Txt variant="small">New events are announced in the club chat so members can RSVP.</Txt>
      {eventId && <Button title={`Cancel this ${word.toLowerCase()}`} danger onPress={() => setCancelling(true)} />}
      <LoadError error={error} loaded={!eventId || loaded} />
      {!!eventId && !loaded && error === NOT_LOADED && !offline && <Button title="Try again" secondary onPress={() => setAttempt(n => n + 1)} />}
    </View>
    <Dialog visible={cancelling} title={`Cancel this ${word.toLowerCase()}?`} onClose={() => setCancelling(false)} actions={<View style={{ gap: 10 }}>
      <Button needsInternet title="Cancel event" danger busy={busy} onPress={() => void cancel()} /><Button title="Keep it" secondary onPress={() => setCancelling(false)} />
    </View>}>Members will no longer see it or be able to RSVP.</Dialog>
  </Screen>;
}
