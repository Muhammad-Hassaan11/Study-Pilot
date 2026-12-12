import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, FlatList, Platform, ScrollView, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/icon';
import { Button, Dialog, Notice, Txt } from '@/components/ui';
import { useLms } from '@/features/lms/provider';
import { shareSlides } from '@/features/lms/share';
import type { LmsFile, SlidePage } from '@/features/lms/types';
import { IconButton, MainButton, NotAvailable, Placeholder, TopBar, useStacked } from '@/features/lms/ui';
import { useRead } from '@/features/lms/use-read';
import { courseTitle, deckTitle } from '@/features/lms/view';
import { useStudyTheme } from '@/theme/provider';
import { fonts, layout } from '@/theme/tokens';

const MONO = Platform.select({ ios: 'Menlo', default: 'monospace' });

export default function LmsSlides() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { result, reload } = useRead(id, async (source) => {
    const item = await source.item(id, 'learn');
    if (!item.file?.pages.length) throw new Error('No slides');
    const { course } = await source.course(item.courseId, 'learn');
    return { title: item.title, file: item.file, course: courseTitle(course), files: source.can.files };
  });
  if (result.state === 'loading') return <Placeholder label="Opening the slides" cards={[4]} />;
  if (result.state === 'failed') return <NotAvailable retry={reload} />;
  const { title, file, course, files } = result.value, deck = deckTitle(title, course);
  return <Viewer key={id} id={id} title={title} top={deck.top} topic={deck.topic} file={file} files={files} />;
}

function Viewer({ id, title, top, topic, file, files }: { id: string; title: string; top: string; topic: string; file: LmsFile; files: boolean }) {
  const { colors } = useStudyTheme(), insets = useSafeAreaInsets(), stacked = useStacked();
  const [index, setIndex] = useState(0), [{ width, height }, setArea] = useState({ width: 0, height: 0 });
  const [error, setError] = useState('');
  const list = useRef<FlatList<SlidePage>>(null);
  const count = file.pages.length, page = Math.min(index, count - 1);
  const place = `Page ${page + 1} of ${count}`;

  // Android and the browser read the live region below; iOS has none, so it is told here, but not when the page opens.
  const said = useRef(place);
  useEffect(() => {
    if (said.current === place) return;
    said.current = place;
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(place);
  }, [place]);

  const settle = (x: number) => setIndex(Math.min(count - 1, Math.max(0, Math.round(x / width))));
  function go(to: number) {
    setIndex(to);
    list.current?.scrollToOffset({ offset: to * width, animated: false });
  }

  return <View style={{ flex: 1, backgroundColor: colors.background }}>
    <View style={{ flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingTop: insets.top + 10, paddingBottom: Math.max(insets.bottom, 16) }}>
      <View style={{ paddingHorizontal: layout.inset }}>
        <TopBar title={top} trailing={files ? <FileMenu id={id} title={title} downloaded={file.downloaded} onError={setError} /> : null} />
        {!!error && <View style={{ marginTop: 10 }}><Notice error>{error}</Notice></View>}
      </View>
      <View style={{ flex: 1, marginTop: 8 }} onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        setArea((a) => (a.width === w && a.height === h ? a : { width: w, height: h }));
      }}>
        {/* A new width (a turned phone) starts a new list on the same page, so the page never jumps. */}
        {width > 0 && <FlatList key={width} ref={list} data={file.pages} horizontal pagingEnabled showsHorizontalScrollIndicator={false}
          style={{ height, flexGrow: 0 }} keyExtractor={(_, i) => String(i)} initialScrollIndex={page} extraData={page}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })} scrollEventThrottle={16}
          onScroll={(e) => { if (!e.nativeEvent.layoutMeasurement.width) return; /* a list that was just removed */ const { x } = e.nativeEvent.contentOffset; if (Math.abs(x - Math.round(x / width) * width) < 2) settle(x); }}
          onMomentumScrollEnd={(e) => settle(e.nativeEvent.contentOffset.x)}
          renderItem={({ item, index: i }) => <Slide page={item} topic={topic} width={width} height={height} shown={i === page} />} />}
      </View>
      <View style={{ alignItems: 'center', gap: 2, paddingHorizontal: layout.inset, paddingTop: 10, paddingBottom: 14 }}>
        <Txt variant="muted" aria-live="polite" accessibilityLabel={place} style={{ fontSize: 13.5 }}>{`${page + 1} of ${count}`}</Txt>
        {file.downloaded && <Txt variant="muted" aria-live="polite" style={{ fontSize: 13 }}>Downloaded on this phone</Txt>}
      </View>
      <View style={{ flexDirection: stacked ? 'column' : 'row', gap: 12, paddingHorizontal: layout.inset }}>
        <View style={stacked ? null : { flex: 1 }}><MainButton kind="outline" title="Previous" disabled={page === 0} onPress={() => go(page - 1)} /></View>
        <View style={stacked ? null : { flex: 1 }}><MainButton title="Next" disabled={page === count - 1} onPress={() => go(page + 1)} /></View>
      </View>
    </View>
  </View>;
}

/** One slide. Text that does not fit scrolls inside the card. Slides beside it are hidden from the screen reader. */
function Slide({ page, topic, width, height, shown }: { page: SlidePage; topic: string; width: number; height: number; shown: boolean }) {
  const { colors } = useStudyTheme(), stacked = useStacked();
  // A small arrow at the bottom of the card says that the slide continues below.
  const [sizes, setSizes] = useState({ content: 0, box: 0, y: 0 }), more = sizes.box > 0 && sizes.content - sizes.box - sizes.y > 12;
  const same = topic.trim().toLowerCase() === page.title.trim().toLowerCase();
  const words = (lines: string[]) => lines.map((line, i) => <Txt key={i} style={{ fontSize: 20, lineHeight: 31 }}>{line}</Txt>);
  return <View aria-hidden={!shown} style={{ width, height, paddingHorizontal: layout.inset }}>
    <View style={{ flex: 1, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, overflow: 'hidden' }}>
      <ScrollView nestedScrollEnabled scrollEventThrottle={32} onScroll={(e) => { const { y } = e.nativeEvent.contentOffset; setSizes((s) => ({ ...s, y })); }}
        onLayout={(e) => { const box = e.nativeEvent.layout.height; setSizes((s) => ({ ...s, box })); }} onContentSizeChange={(_, content) => setSizes((s) => ({ ...s, content }))}
        contentContainerStyle={{ padding: stacked ? 16 : 22, paddingBottom: 28 }}>
        {!same && <Txt style={{ fontSize: 14, fontFamily: fonts.semibold, color: colors.focus, marginBottom: 6 }}>{topic}</Txt>}
        <Txt variant="title" accessibilityRole="header" style={{ fontSize: stacked ? 23 : 29, marginBottom: 18 }}>{page.title}</Txt>
        <View style={{ gap: 14 }}>
          {words(page.lines)}
          {page.code && <View style={{ backgroundColor: colors.muted, borderRadius: 12, padding: 14 }}>
            <Txt style={{ fontFamily: MONO, fontSize: 15, lineHeight: 24 }}>{page.code.join('\n')}</Txt>
          </View>}
          {page.after && words(page.after)}
        </View>
      </ScrollView>
      {more && <View testID="slide-more" aria-hidden style={{ pointerEvents: 'none', position: 'absolute', bottom: 8, alignSelf: 'center', width: 32, height: 32, borderRadius: 16, borderWidth: 1,
        borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}><Icon name="down" size={16} color={colors.secondary} /></View>}
    </View>
  </View>;
}

/** The icon at the top right: download first, then a menu to share or remove. "Downloaded" comes only from the source, after it is saved. */
function FileMenu({ id, title, downloaded, onError }: { id: string; title: string; downloaded: boolean; onError: (text: string) => void }) {
  const { source } = useLms();
  const [busy, setBusy] = useState(''), [menu, setMenu] = useState(false);
  async function act(doing: string, failed: string, work: () => Promise<void> | undefined) {
    if (busy) return;
    setMenu(false); setBusy(doing); onError('');
    try { await work(); } catch { onError(failed); } finally { setBusy(''); }
  }
  const download = () => act('Downloading', 'The slides could not be downloaded. Try again.', () => source?.download(id));
  const share = () => act('Preparing the PDF', 'The slides could not be shared. Try again.', () => (source ? shareSlides(source, id, title) : undefined));
  const remove = () => act('Removing', 'The download could not be removed. Try again.', () => source?.removeDownload(id));
  return <>
    <IconButton icon={downloaded ? 'more' : 'download'} label={busy || (downloaded ? 'Download options' : 'Download slides')} busy={!!busy}
      onPress={() => (downloaded ? setMenu(true) : void download())} />
    <Dialog visible={menu} title={title} onClose={() => setMenu(false)} actions={<View style={{ gap: 10 }}>
      <Button title="Share PDF" secondary onPress={() => void share()} />
      <Button title="Remove download" secondary onPress={() => void remove()} />
      <Button title="Cancel" secondary onPress={() => setMenu(false)} />
    </View>}>These slides are downloaded on this phone.</Dialog>
  </>;
}
