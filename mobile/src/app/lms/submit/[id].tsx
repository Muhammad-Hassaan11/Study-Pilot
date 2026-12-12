import { useEffect, useRef, useState } from 'react';
import { Image, View } from 'react-native';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { randomUUID } from 'expo-crypto';
import { Icon } from '@/components/icon';
import { Button, Dialog, Notice, Screen, Touch, Txt } from '@/components/ui';
import { discard, photosToPdf, pickFiles, pickPhotos, stillThere } from '@/features/lms/files-device';
import { useLms } from '@/features/lms/provider';
import { pastDue } from '@/features/lms/rules';
import { acceptLine, addFiles, confirmWords, MAX_PHOTOS, photoName, photosName, photoWay, type Entry } from '@/features/lms/submit';
import type { LmsCourse, LmsItem, LmsSource, Picked } from '@/features/lms/types';
import { CardList, CloseButton, DonePage, IconButton, LmsRow, MainButton, NotAvailable, PageTitle, Placeholder, Section, useStacked } from '@/features/lms/ui';
import { useSteadyRead } from '@/features/lms/use-read';
import { validateFiles } from '@/features/lms/validate';
import { courseTitle, dueText, mainAction, many, sizeText, whenText } from '@/features/lms/view';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';

/** The real time, read only when something is pressed. */
const clock = () => Date.now();

export default function LmsSubmit() {
  const { id } = useLocalSearchParams<{ id: string }>(), { source } = useLms();
  const { result, now, reload } = useSteadyRead(id, async (from) => {
    const item = await from.item(id, 'learn');
    if (item.type !== 'assignment' && item.type !== 'project') throw new Error('Nothing to submit');
    const { course } = await from.course(item.courseId, 'learn');
    return { item, course };
  });
  if (result.state === 'loading') return <Placeholder label="Opening the page" cards={[1]} />;
  if (result.state === 'failed' || !source) return <NotAvailable retry={reload} />;
  return <Form key={id} {...result.value} source={source} now={now} />;
}

/** One confirmation. Trying again keeps the operation id, so the work can never be submitted twice. */
type Ask = { operation: string; files: Picked[]; made: string | null; late: boolean };
const words = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Try again.');

function Form({ item, course, source, now }: { item: LmsItem; course: LmsCourse; source: LmsSource; now: number }) {
  const { zone } = useLms(), navigation = useNavigation(), stacked = useStacked();
  const [entries, setEntries] = useState<Entry[]>([]), [error, setError] = useState('');
  const [busy, setBusy] = useState<'' | 'file' | 'camera' | 'photos' | 'check' | 'send'>('');
  const [ask, setAsk] = useState<Ask | null>(null), [failed, setFailed] = useState('');
  const [sent, setSent] = useState<{ names: string[]; at: number; late: boolean } | null>(null);
  const [leave, setLeave] = useState<{ go: () => void } | null>(null);
  const lock = useRef(false);
  // Temporary copies made for this page. All of them go when it closes.
  const copies = useRef(new Set<string>()), shown = useRef(true);
  useEffect(() => {
    const uris = copies.current;
    shown.current = true;
    return () => { shown.current = false; uris.forEach(discard); uris.clear(); };
  }, []);
  const keep = (uri: string) => { if (shown.current) copies.current.add(uri); else discard(uri); };
  const drop = (uri: string) => { copies.current.delete(uri); discard(uri); };

  usePreventRemove(entries.length > 0 && !sent, ({ data }) => setLeave({ go: () => navigation.dispatch(data.action) }));

  const way = photoWay(item.fileTypes, source.can.files), photos = entries.filter((e) => e.photo).length;
  const action = mainAction(item, source.can, now), open = !!action?.href;
  const toCourse = () => router.dismissTo(`/lms/course/${encodeURIComponent(course.id)}` as never);

  async function run(doing: typeof busy, work: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; setBusy(doing); setError('');
    try { await work(); } catch (e) { setError(words(e)); } finally { lock.current = false; setBusy(''); }
  }
  function add(fresh: Entry[]) {
    fresh.forEach((f) => keep(f.uri));
    const next = addFiles(entries, fresh, item, way);
    next.refused.forEach((f) => drop(f.uri));
    setEntries(next.entries); setError(next.error);
  }
  const addFile = () => run('file', async () => add((await pickFiles(item.fileTypes)).map((f) => ({ ...f, photo: false }))));
  const addPhotos = (camera: boolean) => run(camera ? 'camera' : 'photos', async () => {
    const fresh: Entry[] = [];
    for (const { uri, size, ext } of await pickPhotos(camera, Math.max(1, MAX_PHOTOS - photos))) {
      fresh.push({ uri, size, name: photoName([...entries, ...fresh], ext), photo: true });
    }
    add(fresh);
  });
  function remove(entry: Entry) {
    if (lock.current) return;
    setEntries(entries.filter((e) => e !== entry)); setError('');
    drop(entry.uri);
  }

  /** Checks everything and makes the PDF first, so the question shows exactly what will be sent. */
  const check = () => run('check', async () => {
    const gone = entries.find((e) => !stillThere(e.uri));
    if (gone) throw new Error(`${gone.name} is no longer on this phone. Remove it and add it again.`);
    const files: Picked[] = entries.filter((e) => way !== 'pdf' || !e.photo).map(({ uri, name, size }) => ({ uri, name, size }));
    let made: string | null = null;
    if (way === 'pdf' && photos) {
      const pdf = await photosToPdf(entries.filter((e) => e.photo).map((e) => e.uri), photosName(item.title));
      keep(pdf.uri);
      made = pdf.uri;
      files.push(pdf);
    }
    const problem = validateFiles(files, item);
    if (problem) { if (made) drop(made); throw new Error(problem); }
    setFailed('');
    setAsk({ operation: randomUUID(), files, made, late: pastDue(item, clock()) });
  });
  function cancel() {
    if (lock.current) return;
    if (ask?.made) drop(ask.made);
    setAsk(null);
  }
  async function send() {
    if (!ask || lock.current) return;
    lock.current = true; setBusy('send'); setFailed('');
    try {
      const late = pastDue(item, clock());
      if (late && !item.allowLate) { if (ask.made) drop(ask.made); setAsk(null); setError('The due time has passed, so work can no longer be submitted.'); return; }
      if (late && !ask.late) { setAsk({ ...ask, late }); setFailed('The due time has just passed.'); return; }
      const gone = ask.files.find((f) => !stillThere(f.uri));
      if (gone) throw new Error(`${gone.name} is no longer on this phone. Cancel and add it again.`);
      await source.submit(item.id, ask.files, ask.operation);
      setSent({ names: ask.files.map((f) => f.name), at: clock(), late });
      setAsk(null);
    } catch (e) { setFailed(words(e)); } finally { lock.current = false; setBusy(''); }
  }

  if (sent) {
    return <DonePage title={sent.late ? 'Submitted late' : 'Submitted'} note={source.sentLine} button="Back to course" onPress={toCourse}
      lines={[item.title, courseTitle(course), ...sent.names, whenText(sent.at, Math.max(now, sent.at), zone)]} />;
  }
  const question = ask && confirmWords(item, ask.files, ask.late), working = busy !== '';
  const close = () => { if (router.canGoBack()) router.back(); else router.replace(`/lms/item/${encodeURIComponent(item.id)}` as never); };
  return <Screen decorated={false} footer={<View style={{ gap: 10 }}>
    {!!error && <Notice error>{error}</Notice>}
    <MainButton title="Submit" disabled={!open || !entries.length} busy={busy === 'check'}
      reason={open ? null : action?.reason ?? 'Work can no longer be submitted.'} onPress={() => void check()} />
  </View>}>
    <CloseButton onPress={close} />
    <PageTitle title="Submit your work" detail={[item.title, item.due === null ? '' : dueText(item.due, now, zone)].filter(Boolean).join(' · ')} />
    <Section title="Your files">
      {entries.length > 0 && <CardList>{entries.map((e) => <LmsRow key={e.uri} icon="file" title={e.name} detail={sizeText(e.size)} label={`${e.name}, ${sizeText(e.size)}.`}
        lead={e.photo ? <Image source={{ uri: e.uri }} accessible={false} style={{ width: 40, height: 40, borderRadius: 8 }} /> : undefined}
        trailing={<IconButton icon="close" label={`Remove ${e.name}`} disabled={working} onPress={() => remove(e)} />} />)}</CardList>}
      {way === 'pdf' && photos > 0 && <Txt variant="muted" style={{ fontSize: 13.5 }}>{photos === 1 ? 'Your photo will be sent as a PDF.' : `Your ${many(photos, 'photo')} will be sent as one PDF.`}</Txt>}
      {open && <View style={{ gap: 12, marginTop: entries.length ? 2 : 0 }}>
        <AddButton main title="Choose a file" disabled={working} onPress={() => void addFile()} />
        {way && <View style={{ flexDirection: stacked ? 'column' : 'row', gap: 12 }}>
          <View style={stacked ? null : { flex: 1 }}><AddButton title="Take a photo" disabled={working} onPress={() => void addPhotos(true)} /></View>
          <View style={stacked ? null : { flex: 1 }}><AddButton title="Choose a photo" disabled={working} onPress={() => void addPhotos(false)} /></View>
        </View>}
        <Txt variant="muted" style={{ fontSize: 13.5, marginTop: 2 }}>{acceptLine(item)}</Txt>
      </View>}
    </Section>
    <Dialog visible={!!ask && !leave} title={question?.title ?? ''} onClose={cancel} actions={<View style={{ gap: 10 }}>
      {!!failed && <Notice error>{failed}</Notice>}
      <Button title={failed ? 'Try again' : 'Submit'} busy={busy === 'send'} onPress={() => void send()} />
      <Button title="Cancel" secondary disabled={busy === 'send'} onPress={cancel} />
    </View>}>{question?.text}</Dialog>
    <Dialog visible={!!leave} title="Leave without submitting?" onClose={() => setLeave(null)} actions={<View style={{ gap: 10 }}>
      <Button title="Stay here" onPress={() => setLeave(null)} />
      <Button title="Leave" secondary onPress={() => leave?.go()} />
    </View>}>Nothing has been submitted. The files you added here will not be kept.</Dialog>
  </Screen>;
}

function AddButton({ title, onPress, disabled, main = false }: { title: string; onPress: () => void; disabled: boolean; main?: boolean }) {
  const { colors } = useStudyTheme();
  return <Touch label={title} onPress={onPress} disabled={disabled} style={{ minHeight: 54, borderRadius: 16, borderWidth: 1.5, paddingHorizontal: 12, paddingVertical: 10,
    borderColor: main ? colors.secondary : colors.border, borderStyle: main ? 'dashed' : 'solid', backgroundColor: main ? 'transparent' : colors.surface }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
      {main && <Icon name="plus" size={18} />}
      <Txt style={{ fontSize: 15, fontFamily: fonts.semibold, textAlign: 'center' }}>{title}</Txt>
    </View>
  </Touch>;
}
