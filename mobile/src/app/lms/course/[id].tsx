import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Button, Dialog, Notice, Screen, Txt } from '@/components/ui';
import { useLms } from '@/features/lms/provider';
import type { LmsItem } from '@/features/lms/types';
import { BackButton, CardList, ItemRow, LmsRow, NotAvailable, PageTitle, Placeholder, Section } from '@/features/lms/ui';
import { useRead } from '@/features/lms/use-read';
import { courseSections, courseTitle, many, spoken, weekSummary } from '@/features/lms/view';

export default function LmsCoursePage() {
  const { id } = useLocalSearchParams<{ id: string }>(), { zone, source } = useLms();
  const { result, now, reload } = useRead(id, (source) => source.course(id, 'learn'));
  // Which rows are open: 'earlier', 'general' or a week number.
  const [open, setOpen] = useState<readonly string[]>([]);
  if (result.state === 'loading') return <Placeholder label="Opening the course" cards={[4, 2]} />;
  if (result.state === 'failed') return <NotAvailable retry={reload} />;

  const { course, weeks } = result.value;
  const { current, next, earlier, general } = courseSections(weeks, course.week);
  const downloads = weeks.flatMap((w) => w.items).filter((i) => i.file?.downloaded).map((i) => i.id);
  const rows = (items: LmsItem[], inset = false) => items.map((i) => <ItemRow key={i.id} item={i} now={now} zone={zone} inset={inset} />);
  const fold = (key: string, title: string, detail: string, inset = false) => {
    const shown = open.includes(key);
    return <LmsRow key={key} title={title} detail={detail} inset={inset} status={{ kind: 'fold', open: shown }}
      label={`${title}, ${spoken(detail)}.`} onPress={() => setOpen(shown ? open.filter((k) => k !== key) : [...open, key])} />;
  };

  return <Screen decorated={false} onRefresh={source?.classroom.refresh.bind(source.classroom)}>
    <BackButton />
    <PageTitle title={courseTitle(course)} detail={`Week ${course.week} · ${course.teacher}`} />
    <Section title="This week">
      {current.length ? <CardList>{rows(current)}</CardList> : <Txt variant="muted">Nothing has been added this week.</Txt>}
    </Section>
    {next.length > 0 && <Section title="Coming up"><CardList>{rows(next)}</CardList></Section>}
    {earlier.length + general.length > 0 && <Section title={earlier.length ? 'Before' : 'About this course'}>
      <CardList>
        {earlier.length > 0 && fold('earlier', 'Earlier weeks', many(earlier.length, 'week'))}
        {open.includes('earlier') && earlier.flatMap((w) => [
          fold(String(w.n), `Week ${w.n}`, weekSummary(w.items), true), ...(open.includes(String(w.n)) ? rows(w.items, true) : []),
        ])}
        {general.length > 0 && fold('general', 'Course outline and notices', many(general.length, 'item'))}
        {open.includes('general') && rows(general, true)}
      </CardList>
    </Section>}
    {downloads.length > 0 && <Downloads key={id} ids={downloads} />}
  </Screen>;
}

function Downloads({ ids }: { ids: string[] }) {
  const { source } = useLms();
  const [asking, setAsking] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const files = many(ids.length, 'file');
  async function removeAll() {
    if (!source || busy) return;
    setBusy(true); setError('');
    try { for (const id of ids) await source.removeDownload(id); setAsking(false); }
    catch { setError('Some files could not be removed. Try again.'); } finally { setBusy(false); }
  }
  return <Section title="On this phone">
    <CardList><LmsRow icon="download" title="Downloads" detail={files} status={{ kind: 'text', text: 'Remove all', urgent: false }} label={`Remove all downloads, ${files}.`} onPress={() => setAsking(true)} /></CardList>
    <Dialog visible={asking} title="Remove downloads?" onClose={() => { if (!busy) setAsking(false); }} actions={<View style={{ gap: 10 }}>
      {!!error && <Notice error>{error}</Notice>}
      <Button title="Remove all" danger busy={busy} onPress={() => void removeAll()} />
      <Button title="Cancel" secondary disabled={busy} onPress={() => setAsking(false)} />
    </View>}>{`This removes ${files} of this course from this phone. You can download ${ids.length === 1 ? 'it' : 'them'} again.`}</Dialog>
  </Section>;
}
