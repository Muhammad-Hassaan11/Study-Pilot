// The "Kaivo · Deadlines" home screen widget (spec 033): a fanned card stack, colours from the approved design (w7.html).
import { FlexWidget, OverlapWidget, SvgWidget, TextWidget, type ColorProp, type HexColor } from 'react-native-android-widget';
import type { WidgetCard, WidgetState } from './model';

type Tone = { ink: HexColor; card: HexColor };
// CARD / CARDD: the top card's text colour and background.
const CARD: Record<WidgetState, Tone> = { late: { ink: '#BB272E', card: '#FDF1EE' }, soon: { ink: '#D2452B', card: '#FDF3EE' }, amber: { ink: '#A86F08', card: '#FFF8EA' }, green: { ink: '#237760', card: '#F1FAF4' } };
const CARDD: Record<WidgetState, Tone> = { late: { ink: '#FFB2AF', card: '#2A1C20' }, soon: { ink: '#FFB49C', card: '#2B201B' }, amber: { ink: '#F0B44A', card: '#2A2416' }, green: { ink: '#A3E2C2', card: '#16302A' } };
// C / CD: the tint of the cards behind.
const BEHIND: Record<WidgetState, HexColor> = { late: '#FCECE8', soon: '#FDE5DC', amber: '#FFF1D6', green: '#DCF3E2' };
const BEHINDD: Record<WidgetState, HexColor> = { late: '#4A2A2E', soon: '#4A2E24', amber: '#3B3018', green: '#264D40' };
const TEXT = { light: { ink: '#091C30' as HexColor, muted: '#52677A' as HexColor, tile: '#103747' as HexColor, tileInk: '#ADDDBE' as HexColor, plain: '#FAFAF4' as HexColor }, dark: { ink: '#F1F5EA' as HexColor, muted: '#B4C5CE' as HexColor, tile: '#B6EACB' as HexColor, tileInk: '#103747' as HexColor, plain: '#152833' as HexColor } };
const TITLE_FONT = 'PlusJakartaSans_800ExtraBold';

const rgba = (hex: HexColor, alpha: number): ColorProp => `rgba(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)}, ${alpha})`;
// The Kaivo K (KMark) at 6%, 120dp, pushed 14dp past the right edge and 22dp past the bottom: the view box is cut instead.
const faintK = (color: HexColor) => `<svg xmlns="http://www.w3.org/2000/svg" width="106" height="98" viewBox="0 0 84.8 78.4"><g opacity="0.06"><path d="M32 24v48" stroke="${color}" stroke-width="12" stroke-linecap="round" fill="none"/><path d="M38 50L62 26M44 52L64 72" stroke="${color}" stroke-width="12" stroke-linecap="round" fill="none"/><circle cx="68" cy="24" r="8" fill="${color}"/></g></svg>`;

export type WidgetView =
  | { kind: 'cards'; cards: WidgetCard[]; page: number }
  | { kind: 'empty' }
  | { kind: 'signed-out' };

function Header({ label, dark }: { label: string; dark: boolean }) {
  const t = dark ? TEXT.dark : TEXT.light;
  return <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
    <FlexWidget style={{ width: 22, height: 22, borderRadius: 7, backgroundColor: t.tile, alignItems: 'center', justifyContent: 'center' }}>
      <TextWidget text="K" allowFontScaling={false} style={{ fontSize: 13, fontFamily: TITLE_FONT, color: t.tileInk }} />
    </FlexWidget>
    <TextWidget text={label} style={{ fontSize: 14, fontWeight: '700', color: t.ink, marginLeft: 8 }} />
  </FlexWidget>;
}

function Card({ tone, label, title, sub, dark, uri, children }: { tone: Tone; label: string; title: string; sub: string; dark: boolean; uri: string; children?: React.ReactNode }) {
  const t = dark ? TEXT.dark : TEXT.light;
  return <OverlapWidget style={{ width: 'match_parent', height: 'match_parent', borderRadius: 28, backgroundColor: tone.card, overflow: 'hidden' }}>
    <FlexWidget style={{ width: 'match_parent', height: 'match_parent', alignItems: 'flex-end', justifyContent: 'flex-end' }}>
      <SvgWidget svg={faintK(tone.ink)} style={{ width: 106, height: 98 }} />
    </FlexWidget>
    <FlexWidget style={{ width: 'match_parent', height: 'match_parent', flexDirection: 'column', padding: 16 }}>
      <FlexWidget clickAction="OPEN_URI" clickActionData={{ uri }} accessibilityLabel={`${title}. ${sub}`} style={{ width: 'match_parent', flexDirection: 'column' }}>
        <Header label={label} dark={dark} />
        <TextWidget text={title} maxLines={2} truncate="END" style={{ fontSize: 24, fontFamily: TITLE_FONT, color: tone.ink }} />
        <TextWidget text={sub} maxLines={1} truncate="END" style={{ fontSize: 13, color: t.muted, marginTop: 2 }} />
      </FlexWidget>
      <FlexWidget style={{ flex: 1, width: 'match_parent' }} clickAction="OPEN_URI" clickActionData={{ uri }} />
      {children}
    </FlexWidget>
  </OverlapWidget>;
}

function Dots({ count, page, ink }: { count: number; page: number; ink: HexColor }) {
  // The whole bottom strip is the "next" target: a swipe does not work reliably in widgets.
  return <FlexWidget clickAction="NEXT" accessibilityLabel={`Card ${page + 1} of ${count}. Show the next deadline`} style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center', paddingVertical: 6 }}>
    {Array.from({ length: count }, (_, i) => <FlexWidget key={i} style={{ width: i === page ? 16 : 6, height: 6, borderRadius: 3, marginRight: 5, backgroundColor: i === page ? ink : rgba(ink, 0.3) }} />)}
    {count > 1 ? <TextWidget text="Next ›" style={{ fontSize: 12, fontWeight: '600', color: ink, marginLeft: 6 }} /> : null}
  </FlexWidget>;
}

function Stack({ view, dark }: { view: WidgetView; dark: boolean }) {
  const t = dark ? TEXT.dark : TEXT.light;
  if (view.kind === 'signed-out')
    return <FlexWidget clickAction="OPEN_APP" accessibilityLabel="Open Kaivo" style={{ width: 'match_parent', height: 'match_parent', padding: 8 }}>
      <Card tone={{ ink: t.ink, card: t.plain }} label="Deadlines" title="Open Kaivo" sub="Sign in to see your deadlines." dark={dark} uri="studypilot://" />
    </FlexWidget>;
  if (view.kind === 'empty') {
    const tone = (dark ? CARDD : CARD).green;
    return <FlexWidget style={{ width: 'match_parent', height: 'match_parent', padding: 8 }}>
      <Card tone={tone} label="Deadlines" title="All done" sub="Nothing due. Tap to add one." dark={dark} uri="studypilot://deadlines" />
    </FlexWidget>;
  }
  const { cards, page } = view, card = cards[page], tone = (dark ? CARDD : CARD)[card.state];
  // Up to two cards behind, tinted with the colours of the next deadlines; the nearer one is drawn last.
  const behind = [2, 1].filter(n => n < cards.length).map(n => cards[(page + n) % cards.length]);
  const fan: Record<number, { rotation: number; marginLeft: number; marginRight: number }> = { 2: { rotation: -5, marginLeft: 14, marginRight: 34 }, 1: { rotation: 4, marginLeft: 34, marginRight: 14 } };
  return <OverlapWidget style={{ width: 'match_parent', height: 'match_parent' }}>
    {behind.map((b, i) => { const n = behind.length === 2 ? 2 - i : 1; return <FlexWidget key={b.id + n} style={{ width: 'match_parent', height: 'match_parent', paddingTop: 14, paddingBottom: 10, paddingLeft: fan[n].marginLeft, paddingRight: fan[n].marginRight }}>
      <FlexWidget style={{ width: 'match_parent', height: 'match_parent', borderRadius: 28, backgroundColor: (dark ? BEHINDD : BEHIND)[b.state], rotation: fan[n].rotation }} />
    </FlexWidget>; })}
    <FlexWidget style={{ width: 'match_parent', height: 'match_parent', paddingHorizontal: 18, paddingTop: 8, paddingBottom: 14 }}>
      <Card tone={tone} label="Up next" title={card.title} sub={card.sub} dark={dark} uri={card.uri}>
        <Dots count={cards.length} page={page} ink={tone.ink} />
      </Card>
    </FlexWidget>
  </OverlapWidget>;
}

/** Light and dark: Android picks one from the phone's dark mode. */
export function deadlinesWidget(view: WidgetView) {
  return { light: <Stack view={view} dark={false} />, dark: <Stack view={view} dark /> };
}
