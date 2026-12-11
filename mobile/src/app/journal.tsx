import { usePlannerClock } from '@/features/planner/clock';
import { useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Button, Card, Dialog, Notice, Screen, Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { Emoji, MOODS, MOOD_LABEL, isMood, type Mood } from '@/components/emoji';
import { TitleHeader } from '@/components/title-header';
import { useJournal } from '@/features/journal/provider';
import type { JournalEntry } from '@/features/journal/model';
import { notePlainText } from '@/features/notes/rich-content';
import { ENTRY_KINDS, KIND_LABEL, entryKind, entryText, syncProblem, monthGrid, promptFor, readMinutes, shiftMonth, type EntryKind } from '@/features/journal/view';
import { useCourses } from '@/features/courses/provider';
import { useFoundation } from '@/features/foundation/provider';
import { Mci, type MciName } from '@/features/wellness/icons';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';
import { localParts } from '@/features/planner/time';
import { useSmartSettings } from '@/features/smart/use-smart-settings';
import { useMoodInsights } from '@/features/insights/use-mood';
import { MoodCard } from '@/features/insights/mood-card';
import { openDownloaded } from '@/features/rooms/file-device';

const KIND_ICON: Record<EntryKind, MciName> = { study: 'school', wellness: 'dumbbell', personal: 'heart' };
const label = (date: string, options: Intl.DateTimeFormatOptions) => new Date(date + 'T12:00:00').toLocaleDateString('en-GB', options);
const open = (params: Record<string, string>) => router.push({ pathname: '/journal-entry' as never, params });

export default function Journal() {
  const journal = useJournal(), { profile } = useFoundation(), { colors } = useStudyTheme(), { data: academics } = useCourses();
  const today = localParts(usePlannerClock(), profile?.timezone || 'UTC').date;
  const { account } = useFoundation(), smart = useSmartSettings();
  const moodWeeks = useMoodInsights(account?.id ?? '', smart.value?.mood === true, journal.ready, journal.entries, today);
  const [query, setQuery] = useState(''), [view, setView] = useState<'list' | 'calendar'>('list'), [kind, setKind] = useState<EntryKind | ''>('');
  const [date, setDate] = useState(''), [month, setMonth] = useState(today.slice(0, 7)), [error, setError] = useState('');
  // The entry whose ⋮ menu is open, and the entry waiting for delete confirmation.
  const [menu, setMenu] = useState<JournalEntry | null>(null), [removing, setRemoving] = useState<JournalEntry | null>(null);
  const kindBg: Record<EntryKind, string> = { study: colors.mint, wellness: colors.goldSoft, personal: colors.feelingTiredBg };
  const kindLine: Record<EntryKind, string> = { study: colors.mintStrong, wellness: colors.gold, personal: colors.feelingTiredBg };
  const sorted = useMemo(() => [...journal.entries].sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt), [journal.entries]);
  const entries = sorted.filter((e) => (!date || e.date === date) && (!kind || entryKind(e) === kind) && `${e.title} ${notePlainText(e.body)} ${e.tags.join(' ')}`.toLowerCase().includes(query.trim().toLowerCase()));
  const todayMood = sorted.find((e) => e.date === today && isMood(e.mood))?.mood as Mood | undefined;
  // The mood of the latest entry on each day, for the calendar.
  const dayMood = useMemo(() => {
    const map = new Map<string, Mood | ''>();
    for (const e of sorted) if (!map.has(e.date) || (!map.get(e.date) && isMood(e.mood))) map.set(e.date, isMood(e.mood) ? e.mood : '');
    return map;
  }, [sorted]);
  const prompt = promptFor(today);
  const courseName = (id: string) => academics.courses.find((c) => c.id === id)?.name || 'Course';

  async function exportEntry(entry: JournalEntry) {
    setMenu(null);
    try { await openDownloaded(new TextEncoder().encode(entryText(entry)), `journal-${entry.date}.txt`, 'text/plain'); }
    catch { setError('Export could not be opened. Please try again.'); }
  }
  function removeEntry(entry: JournalEntry) {
    setRemoving(null);
    void journal.remove(entry.id, entry.revision).catch((e) => setError(e.message));
  }

  const card = (entry: JournalEntry) => {
    const text = notePlainText(entry.body), k = entryKind(entry), mood = isMood(entry.mood) ? entry.mood : null, tags = entry.tags.filter(Boolean).slice(0, 2);
    return (
      <View key={entry.id} style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ width: 34, alignItems: 'center' }}>
          <View style={{ position: 'absolute', top: 0, bottom: -12, width: 2, backgroundColor: kindLine[k] }} />
          <View style={{ marginTop: 14, width: 34, height: 34, borderRadius: 17, backgroundColor: kindBg[k], borderWidth: 2, borderColor: colors.background, alignItems: 'center', justifyContent: 'center' }}>
            <Mci name={KIND_ICON[k]} size={17} color={colors.ink} />
          </View>
        </View>
        <Touch label={`Open entry ${entry.title || label(entry.date, { day: 'numeric', month: 'long' })}`} onPress={() => open({ id: entry.id })} style={{ flex: 1, minWidth: 0, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 12, gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Txt variant="small" numberOfLines={1} style={{ flex: 1, fontSize: 12, color: colors.ink }}>{label(entry.date, { weekday: 'short', day: 'numeric', month: 'short' })}</Txt>
            {entry.draft && <Txt style={{ fontSize: 10, color: colors.warningLabel, backgroundColor: colors.goldSoft, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1, overflow: 'hidden' }}>Draft</Txt>}
            {mood && <Emoji name={mood} size={18} />}
            <Touch label={`More options for ${entry.title || 'this entry'}`} onPress={() => setMenu(entry)} style={{ minWidth: 36, minHeight: 32, marginRight: -6, alignItems: 'center' }}>
              <Icon name="more-vertical" size={18} color={colors.secondary} />
            </Touch>
          </View>
          <Txt variant="label" numberOfLines={1} style={{ fontSize: 15, fontFamily: fonts.display }}>{entry.title || text.slice(0, 60) || 'Untitled entry'}</Txt>
          <Txt variant="muted" numberOfLines={2} style={{ fontSize: 13, lineHeight: 18 }}>{text || 'Continue your draft'}</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 2, marginTop: 2 }}>
            {!!entry.courseId && <Meta icon="school" text={courseName(entry.courseId)} />}
            {tags.map((t) => <Meta key={t} icon="pound" text={t.replace(/^#/, '')} />)}
            {!!entry.attachments.length && <Meta icon="paperclip" text={String(entry.attachments.length)} />}
            <Meta icon="clock-outline" text={`${readMinutes(text)} min read`} />
          </View>
        </Touch>
      </View>
    );
  };

  return (
    <Screen tab="Daily Journal" decorated={false} overlay={
      <Touch label="Write a new entry" disabled={!journal.ready} onPress={() => open({ date: date || today })} style={{ position: 'absolute', right: 20, bottom: 16, width: 56, height: 56, borderRadius: 28, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', elevation: 4 }}>
        <Icon name="plus" size={26} color={colors.onAccent} />
      </Touch>
    }>
      <View style={{ gap: 14, paddingBottom: 64 }}>
        <TitleHeader title="Daily Journal" subtitle="Your day, in your words." right={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingTop: 10 }}><Icon name="lock" size={13} color={colors.secondary} /><Txt variant="small" style={{ fontSize: 12 }}>Private</Txt></View>} />

        <Touch label={`Write today's entry. Prompt: ${prompt}`} disabled={!journal.ready} onPress={() => open({ date: today, prompt })} style={{ backgroundColor: colors.goldSoft, borderWidth: 1, borderColor: colors.goldLine, borderRadius: 14, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}><Icon name="edit" size={19} color={colors.onAccent} /></View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt variant="small" numberOfLines={1} style={{ fontSize: 11 }}>Today’s prompt</Txt>
            <Txt variant="label" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ fontSize: 15, fontFamily: fonts.display }}>{prompt}</Txt>
            <Txt variant="small" numberOfLines={1} style={{ fontSize: 11 }}>Tap to write today’s entry</Txt>
          </View>
          <Icon name="chevron" size={15} color={colors.secondary} />
        </Touch>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Txt numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ flex: 1, fontSize: 13, fontFamily: fonts.semibold }}>Today’s mood</Txt>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            {MOODS.map((m) => {
              const on = todayMood === m;
              return (
                <Touch key={m} label={`${MOOD_LABEL[m]}, start today's entry${on ? ', today’s mood' : ''}`} selected={on} disabled={!journal.ready} onPress={() => open({ date: today, mood: m })} style={{ width: 42, height: 42, minWidth: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.mint : colors.surface, borderWidth: on ? 2 : 1, borderColor: on ? colors.accent : colors.border }}>
                  <Emoji name={m} size={on ? 24 : 22} />
                </Touch>
              );
            })}
          </View>
        </View>

        <MoodCard weeks={moodWeeks} today={today} />

        {!!(journal.error || error) && <Notice error>{error || journal.error}</Notice>}
        {journal.conflicts.map((c) => <Card key={c.id} style={{ padding: 16, gap: 10 }}><Txt variant="section">Two versions to review</Txt><Txt variant="small">This device · {c.local.date}</Txt><Txt>{c.local.title}</Txt><Txt>{c.local.body}</Txt><Txt variant="small">Other device{c.remote.deleted ? ' · Deleted' : ''}</Txt><Txt>{c.remote.title}</Txt><Txt>{c.remote.body}</Txt><Button title="Keep both versions" onPress={() => void journal.keepBoth(c.id).catch((e) => setError(e.message))} /></Card>)}

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: 22, paddingHorizontal: 12, minHeight: 44 }}>
            <Icon name="search" size={16} color={colors.secondary} />
            <TextInput value={query} onChangeText={setQuery} placeholder="Search journal…" placeholderTextColor={colors.secondary} accessibilityLabel="Search journal" style={{ flex: 1, fontSize: 14, fontFamily: fonts.regular, color: colors.ink, paddingVertical: 8 }} />
            {!!query && <Touch label="Clear search" onPress={() => setQuery('')} style={{ minWidth: 32, minHeight: 32, alignItems: 'center' }}><Icon name="close" size={14} color={colors.secondary} /></Touch>}
          </View>
          <View style={{ flexDirection: 'row', backgroundColor: colors.muted, borderRadius: 22, padding: 3 }}>
            {(['list', 'calendar'] as const).map((v) => (
              <Touch key={v} label={v === 'list' ? 'List view' : 'Calendar view'} selected={view === v} onPress={() => setView(v)} style={{ minHeight: 38, borderRadius: 19, paddingHorizontal: 12, alignItems: 'center', backgroundColor: view === v ? colors.accent : 'transparent' }}>
                <Txt style={{ fontSize: 13, fontFamily: fonts.semibold, color: view === v ? colors.onAccent : colors.ink }}>{v === 'list' ? 'List' : 'Calendar'}</Txt>
              </Touch>
            ))}
          </View>
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {ENTRY_KINDS.map((k) => {
            const on = kind === k;
            return (
              <Touch key={k} label={`${KIND_LABEL[k]} entries${on ? ', selected' : ''}`} selected={on} onPress={() => setKind(on ? '' : k)} style={{ minHeight: 38, borderRadius: 19, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: on ? colors.mintStrong : colors.border, backgroundColor: on ? colors.mint : colors.surface }}>
                {k === 'wellness' ? <Emoji name="right" size={16} /> : <Mci name={KIND_ICON[k]} size={15} color={colors.ink} />}
                <Txt style={{ fontSize: 13, fontFamily: on ? fonts.semibold : fonts.regular }}>{KIND_LABEL[k]}</Txt>
              </Touch>
            );
          })}
          {!!date && (
            <Touch label="Show all dates" onPress={() => setDate('')} style={{ minHeight: 38, borderRadius: 19, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.accent }}>
              <Txt style={{ fontSize: 13, color: colors.onAccent }}>{label(date, { day: 'numeric', month: 'short' })}</Txt>
              <Icon name="close" size={12} color={colors.onAccent} />
            </Touch>
          )}
        </View>

        {!journal.ready && <Txt variant="muted">Opening your private journal…</Txt>}

        {journal.ready && view === 'calendar' && (
          <Card style={{ padding: 12, gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Touch label="Previous month" onPress={() => setMonth(shiftMonth(month, -1))} style={{ alignItems: 'center' }}><Icon name="back" size={18} /></Touch>
              <Txt variant="section" style={{ flex: 1, textAlign: 'center', fontSize: 16 }}>{label(month + '-01', { month: 'long', year: 'numeric' })}</Txt>
              <Touch label="Next month" onPress={() => setMonth(shiftMonth(month, 1))} style={{ alignItems: 'center' }}><Icon name="chevron" size={18} /></Touch>
            </View>
            <View style={{ flexDirection: 'row' }}>{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <Txt key={i} variant="small" style={{ flex: 1, textAlign: 'center', fontSize: 11 }}>{d}</Txt>)}</View>
            {monthGrid(month).map((week, w) => (
              <View key={w} style={{ flexDirection: 'row', gap: 4 }}>
                {week.map((day, i) => {
                  if (!day) return <View key={i} style={{ flex: 1 }} />;
                  const has = dayMood.has(day), mood = dayMood.get(day);
                  return (
                    <Touch key={day} label={has ? `Entries on ${label(day, { day: 'numeric', month: 'long' })}` : `Write an entry for ${label(day, { day: 'numeric', month: 'long' })}`} onPress={() => { if (has) { setDate(day); setView('list'); } else open({ date: day }); }} style={{ flex: 1, minWidth: 0, minHeight: 46, alignItems: 'center', gap: 1, borderRadius: 10, borderWidth: day === today ? 1.5 : 0, borderColor: colors.gold, backgroundColor: has ? colors.mint : 'transparent' }}>
                      <Txt style={{ fontSize: 11, color: has ? colors.ink : colors.secondary }}>{Number(day.slice(-2))}</Txt>
                      {mood ? <Emoji name={mood} size={16} /> : has ? <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: colors.success }} /> : null}
                    </Touch>
                  );
                })}
              </View>
            ))}
          </Card>
        )}

        {journal.ready && view === 'list' && (entries.length ? (
          <View style={{ gap: 12 }}>
            {entries.map((entry, index) => {
              const m = entry.date.slice(0, 7), divider = !index || entries[index - 1].date.slice(0, 7) !== m;
              return (
                <View key={entry.id} style={{ gap: 12 }}>
                  {divider && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <View style={{ width: 34, alignItems: 'center' }}><View style={{ width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.surface }} /></View>
                      <Txt numberOfLines={1} style={{ fontSize: 13, fontFamily: fonts.semibold, color: colors.secondary }}>{label(m + '-01', m.slice(0, 4) === today.slice(0, 4) ? { month: 'long' } : { month: 'long', year: 'numeric' })}</Txt>
                      <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
                    </View>
                  )}
                  {card(entry)}
                </View>
              );
            })}
          </View>
        ) : (
          <Card style={{ padding: 18, gap: 8 }}>
            <Txt variant="label" numberOfLines={1} style={{ fontFamily: fonts.display }}>{query || kind || date ? 'No matching entries' : 'A page for your day'}</Txt>
            <Txt variant="muted" style={{ fontSize: 13 }}>{query || kind || date ? 'Try another word, filter or date.' : 'Write as much or as little as you want. Tap + to start.'}</Txt>
          </Card>
        ))}

        {journal.ready && syncProblem(journal.syncMessage) && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Txt variant="small" style={{ flex: 1, fontSize: 12 }}>{journal.syncMessage}</Txt>
            <Touch label="Retry sync" onPress={() => void journal.retry()} style={{ paddingHorizontal: 4 }}><Txt style={{ fontSize: 13, color: colors.success, fontFamily: fonts.semibold }}>Retry</Txt></Touch>
          </View>
        )}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}><Icon name="shield" size={15} /><Txt variant="small">Only you can see your journal.</Txt></View>
      </View>
      <Dialog visible={!!menu} title={menu?.title || (menu ? label(menu.date, { weekday: 'long', day: 'numeric', month: 'long' }) : '')} onClose={() => setMenu(null)} actions={<View style={{ gap: 10 }}><Button title="Export entry" secondary icon={<Mci name="export-variant" size={17} color={colors.ink} />} onPress={() => menu && void exportEntry(menu)} /><Button title="Delete entry" danger icon={<Mci name="trash-can-outline" size={17} color="#FFFFFF" />} onPress={() => { setRemoving(menu); setMenu(null); }} /><Button title="Cancel" secondary onPress={() => setMenu(null)} /></View>}>Export saves this entry as a text file.</Dialog>
      <Dialog visible={!!removing} title="Delete this entry?" onClose={() => setRemoving(null)} actions={<View style={{ gap: 10 }}><Button title="Delete entry" danger onPress={() => removing && removeEntry(removing)} /><Button title="Keep entry" secondary onPress={() => setRemoving(null)} /></View>}>This removes the entry and its attachments on all your devices. It can’t be undone.</Dialog>
    </Screen>
  );
}

function Meta({ icon, text }: { icon: MciName; text: string }) {
  const { colors } = useStudyTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, maxWidth: '100%' }}>
      <Mci name={icon} size={13} color={colors.secondary} />
      <Txt numberOfLines={1} style={{ fontSize: 11, color: colors.secondary, flexShrink: 1 }}>{text}</Txt>
    </View>
  );
}
