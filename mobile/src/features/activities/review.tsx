import { useState, useRef } from 'react';
import { DatePickerField } from '@/components/date-time-picker';
import { usePlannerClock } from '@/features/planner/clock';
import {
  View,
  Text,
  TextInput,
  Pressable,
  Platform,
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { StripSafeArea as SafeAreaView } from '@/components/offline-strip';
import { CornerNav, STORY_STYLES, StoryCard, type StoryBg, type StoryStyle } from './story-card';

import * as Picker from 'expo-image-picker';
import { sharedTarget, shareKept } from '@/lib/share-file';
import { captureRef, releaseCapture } from 'react-native-view-shot';
import { randomUUID } from 'expo-crypto';
import { useActivities } from './context';
import {
  km,
  clock,
  week,
  records,
  splits,
  types,
  session,
  type Kind,
  type Session,
} from './model';
import {
  Page,
  Label,
  Action,
  go,
  Chart,
  styles,
  Metrics,
  sage,
  green,
} from './ui';
import { RouteMap } from './map';
function useSelected() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return useActivities().book.saved.find((s) => s.id === id);
}
const missing = (
  <Page>
    <Label>Activity unavailable</Label>
    <Action title="Activities" onPress={() => go('home', {}, true)} />
  </Page>
);
function MapCard({ s }: { s: Session }) {
  return s.points.length ? (
    <View style={styles.map}>
      <RouteMap points={s.points} />
    </View>
  ) : (
    <View style={styles.box}>
      <Label>Manually logged · No GPS route</Label>
    </View>
  );
}
export function Result() {
  const s = useSelected();
  if (!s) return missing;
  // Owner request 2026-11-26: no "saved" banner — just the route, stats, View details and Share story,
  // with Back and Home in the top-right corner.
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#faf7ef' }}>
      <CornerNav title={s.title || s.kind} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
        <MapCard s={s} />
        <Metrics s={s} />
        <Action title="View details" onPress={() => go('detail', { id: s.id })} />
        <Action outline title="Share story" onPress={() => go('story', { id: s.id })} />
      </ScrollView>
    </SafeAreaView>
  );
}
export function History() {
  const { book } = useActivities(),
    [filter, set] = useState('All'),
    list = book.saved.filter((s) => filter === 'All' || s.kind === filter);
  return (
    <Page>
      <Label big>History</Label>
      <View style={[styles.row, { flexWrap: 'wrap' }]}>
        {[
          'All',
          ...types.filter(
            (k) =>
              k === 'Run' ||
              k === 'Walk' ||
              book.saved.some((a) => a.kind === k),
          ),
        ].map((k) => (
          <Action
            key={k}
            outline={k !== filter}
            title={k}
            onPress={() => set(k)}
          />
        ))}
      </View>
      {!list.length && <Label>No activities yet</Label>}
      {list.map((s, i) => {
        const day = new Date(s.start).toDateString();
        return (
          <View key={s.id} style={{ gap: 6 }}>
            {(!i || new Date(list[i - 1].start).toDateString() !== day) && (
              <Label>{day}</Label>
            )}
            <Pressable
              style={[styles.box, styles.row]}
              onPress={() => go('detail', { id: s.id })}
            >
              {s.points.length > 0 && (
                <View style={{ width: 70, height: 54, backgroundColor: sage }}>
                  <RouteMap points={s.points} tiles={false} />
                </View>
              )}
              <View>
                <Label>{s.title}</Label>
                <Text>
                  {km(s.meters)} km · {clock(s.seconds)}
                </Text>
              </View>
            </Pressable>
          </View>
        );
      })}
    </Page>
  );
}
export function Detail() {
  const s = useSelected(),
    { run, change } = useActivities(),
    [editing, setEditing] = useState(false),
    [deleting, setDeleting] = useState(false);
  const [title, setTitle] = useState(s?.title ?? ''),
    [note, setNote] = useState(s?.note ?? '');
  if (!s) return missing;
  return (
    <Page>
      <Label big>{s.title}</Label>
      <Label>Private</Label>
      <MapCard s={s} />
      <Metrics s={s} />
      <Label big>Splits</Label>
      {splits(s).length ? (
        splits(s).map((p, i) => (
          <Label key={i}>
            {p.meters === 1000 ? 'km ' + (i + 1) : km(p.meters) + ' km'}　{' '}
            {clock(p.seconds)}
            {p.meters === 1000 ? ' /km' : ' (duration)'}
          </Label>
        ))
      ) : (
        <Label>No recorded splits</Label>
      )}
      {editing ? (
        <>
          <Label>Title</Label>
          <TextInput
            accessibilityLabel="Activity title"
            style={styles.input}
            value={title}
            onChangeText={setTitle}
          />
          <Label>Private note</Label>
          <TextInput
            accessibilityLabel="Private note"
            style={styles.input}
            value={note}
            onChangeText={setNote}
            maxLength={280}
          />
          <Action
            title="Save changes"
            onPress={() =>
              void run(async () => {
                if (!title.trim()) throw Error('Enter a title.');
                await change((b) => ({
                  ...b,
                  saved: b.saved.map((a) =>
                    a.id === s.id ? { ...a, title: title.trim(), note } : a,
                  ),
                }));
                setEditing(false);
              })
            }
          />
        </>
      ) : (
        <Pressable style={styles.box} onPress={() => setEditing(true)}>
          <Label>Note</Label>
          <Text>{s.note || 'Add a note…'}</Text>
        </Pressable>
      )}
      <Action title="Share Story" onPress={() => go('story', { id: s.id })} />
      <Action outline title="Edit activity" onPress={() => setEditing(true)} />
      <Action
        outline
        title={deleting ? 'Confirm delete' : 'Delete activity'}
        onPress={() => {
          if (!deleting) {
            setDeleting(true);
            return;
          }
          void run(async () => {
            await change((b) => ({
              ...b,
              saved: b.saved.filter((a) => a.id !== s.id),
            }));
            go('history', {}, true);
          });
        }}
      />
      {deleting && (
        <Action outline title="Cancel" onPress={() => setDeleting(false)} />
      )}
    </Page>
  );
}
export function Records() {
  const { book } = useActivities(),
    w = week(book.saved, new Date(), 1);
  return (
    <Page>
      <Label big>Personal records</Label>
      <Label>Your private bests. Only you can see these records.</Label>
      {records(book.saved).map(([name, v]) => (
        <View key={name} style={styles.box}>
          <Label>{name}</Label>
          <Label>{v}</Label>
        </View>
      ))}
      <Label>Weekly distance　{km(w.total)} km</Label>
      <Chart data={w} />
    </Page>
  );
}
function localDate(d: Date) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
}
export function Manual() {
  const { kind: initial } = useLocalSearchParams<{ kind: Kind }>(),
    [kind, setKind] = useState<Kind>(types.includes(initial) ? initial : 'Run'),
    [choose, setChoose] = useState(false);
  const [day, setDay] = useState(localDate(new Date())),
    [dist, setDist] = useState(''),
    [duration, setDuration] = useState(''),
    [note, setNote] = useState('');
  const { run, change } = useActivities(),
    now = usePlannerClock();
  const save = () =>
    run(async () => {
      const date = new Date(day + 'T12:00:00'),
        meters = Number(dist) * 1000;
      if (
        !/^\d{4}-\d\d-\d\d$/.test(day) ||
        localDate(date) !== day ||
        day > localDate(new Date())
      )
        throw Error('Enter a valid activity date.');
      if (!Number.isFinite(meters) || meters <= 0)
        throw Error('Enter a positive distance in kilometres.');
      if (!/^\d{1,5}:[0-5]\d$/.test(duration))
        throw Error('Enter moving time in minutes:seconds.');
      const [m, ss] = duration.split(':').map(Number),
        seconds = m * 60 + ss;
      if (!seconds) throw Error('Moving time must be positive.');
      const s: Session = {
        ...session(randomUUID(), kind, +date),
        title: kind,
        source: 'manual',
        state: 'saved',
        meters,
        seconds,
        note,
      };
      await change((b) => ({
        ...b,
        saved: [s, ...b.saved].sort((a, c) => c.start - a.start),
      }));
      go('result', { id: s.id }, true);
    });
  return (
    <Page footer={<Action title="Save activity" onPress={() => void save()} />}>
      <Label big>Log activity</Label>
      <Label>Activity</Label>
      <Action outline title={kind + '　⌄'} onPress={() => setChoose(!choose)} />
      {choose &&
        types.map((k) => (
          <Action
            key={k}
            title={k}
            outline
            onPress={() => {
              setKind(k);
              setChoose(false);
            }}
          />
        ))}
      <DatePickerField label="Date" years={{ back: 10, ahead: 0 }} max={localDate(new Date(now))} value={day} onChange={setDay} />
      <Label>Distance (km)</Label>
      <TextInput
        accessibilityLabel="Distance (km)"
        style={styles.input}
        keyboardType="decimal-pad"
        value={dist}
        onChangeText={setDist}
      />
      <Label>Moving time</Label>
      <TextInput
        accessibilityLabel="Moving time"
        style={styles.input}
        value={duration}
        onChangeText={setDuration}
        placeholder="mm:ss"
      />
      <Label>Note (optional)</Label>
      <TextInput
        accessibilityLabel="Note"
        style={styles.input}
        multiline
        maxLength={280}
        value={note}
        onChangeText={setNote}
      />
      <Text>{note.length} / 280</Text>
    </Page>
  );
}
export function Story() {
  const s = useSelected(),
    { run } = useActivities(),
    ref = useRef<View>(null),
    { width } = useWindowDimensions(),
    [style, setStyle] = useState<StoryStyle>('Classic'),
    [bg, setBg] = useState<StoryBg>(s?.points.length ? 'Map' : 'Route only'),
    [photo, setPhoto] = useState('');
  if (!s) return missing;
  const select = async (b: StoryBg) => {
    if (b === 'My photo') {
      const a = await Picker.launchImageLibraryAsync({ mediaTypes: ['images'] });
      if (a.canceled) return;
      setPhoto(a.assets[0].uri);
    }
    setBg(b);
  };
  const share = () =>
    run(async () => {
      const uri = await captureRef(ref, { format: 'png', result: Platform.OS === 'web' ? 'data-uri' : 'tmpfile' });
      if (Platform.OS === 'web') {
        const blob = await (await fetch(uri)).blob();
        const file = new File([blob], 'activity.png', { type: 'image/png' });
        if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
        else { const a = document.createElement('a'); a.href = uri; a.download = 'activity.png'; a.click(); }
      } else {
        try {
          const kept = await sharedTarget('activity.png');
          const { File: NativeFile } = await import('expo-file-system');
          new NativeFile(uri).copy(kept);
          await shareKept(kept, { mimeType: 'image/png' });
        } finally { releaseCapture(uri); }
      }
    });
  const cardW = Math.min(width - 32, 420);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#faf7ef' }}>
      <CornerNav title="Share story" />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, alignItems: 'center' }}>
        {/* Full 9:16 story, as it will be shared. */}
        <View collapsable={false} ref={ref} style={{ width: cardW, height: (cardW * 16) / 9, borderRadius: 18, overflow: 'hidden' }}>
          <StoryCard s={s} style={style} bg={bg} photo={photo} />
        </View>
        <View style={{ alignSelf: 'stretch', gap: 8 }}>
          <Label>Style</Label>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {STORY_STYLES.map((f) => (
              <Pressable key={f} accessibilityRole="button" accessibilityState={{ selected: f === style }} onPress={() => setStyle(f)} style={{ alignItems: 'center', gap: 4 }}>
                <View style={{ width: 72, height: 128, borderRadius: 10, overflow: 'hidden', borderWidth: f === style ? 3 : 1, borderColor: f === style ? green : '#d9e2dc' }} pointerEvents="none">
                  <View style={{ width: 216, height: 384, transform: [{ scale: 1 / 3 }], marginLeft: -72, marginTop: -128 }}>
                    <StoryCard s={s} style={f} bg={bg === 'Map' ? 'Route only' : bg} photo={photo} />
                  </View>
                </View>
                <Text style={{ fontSize: 12, color: green, fontWeight: f === style ? '700' : '400' }}>{f}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <Label>Background</Label>
          <View style={[styles.row, { flexWrap: 'wrap' }]}>
            {(['Map', 'My photo', 'Route only'] as StoryBg[]).map((b) => (
              <Action key={b} disabled={b === 'Map' && !s.points.length} outline={bg !== b} title={b} onPress={() => void run(() => select(b))} />
            ))}
          </View>
          {!s.points.length && <Label>No GPS route for this activity.</Label>}
          <Action title="Share" onPress={() => void share()} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
