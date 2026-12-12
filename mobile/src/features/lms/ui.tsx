// Shared pieces of the LMS screens (spec 031, ui-guide.md). Tasks 4 to 7 use these too.
import { Children, useEffect, useState, type ReactNode, type RefObject } from 'react';
import { AccessibilityInfo, ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { router, useNavigation } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '@/components/icon';
import { Card, Screen, Touch, Txt } from '@/components/ui';
import { useStudyTheme } from '@/theme/provider';
import { fonts, layout } from '@/theme/tokens';
import { homeFor } from './access';
import { useLms } from './provider';
import { itemHref, itemRow, type RowStatus } from './view';
import type { LmsItem, LmsItemType } from './types';

export const typeIcon: Record<LmsItemType, IconName> = { material: 'file', link: 'link', notice: 'bell', assignment: 'task', project: 'people', quiz: 'help' };

/** With large text, little fits beside the title of a row, so its icon and status move above and below it. */
export function useStacked(): boolean {
  const { width, fontScale } = useWindowDimensions(), { textScale } = useStudyTheme();
  return width / (fontScale * textScale) < 280;
}

/** This account's first LMS page: the student's courses, the teacher's home, or the start page without a demo. */
function useHome(): { path: string; title: string } {
  const { view } = useLms();
  return view ? { path: homeFor(view), title: view === 'teach' ? 'Back to your page' : 'Back to your courses' } : { path: '/lms', title: 'Back to the start page' };
}

/** A plain icon with a 44 pt target. No box around it; keyboard focus still shows a ring. */
export function IconButton({ icon, label, onPress, disabled, busy = false }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean; busy?: boolean }) {
  const { colors } = useStudyTheme();
  return <Touch label={label} onPress={onPress} disabled={disabled || busy} style={{ alignItems: 'center' }}>
    {busy ? <ActivityIndicator color={colors.ink} /> : <Icon name={icon} size={22} />}
  </Touch>;
}
// The icon is smaller than its target, so the target reaches past the content edge and the drawing lines up with it.
const LEFT = -16, RIGHT = -14;

function Back() {
  const { path } = useHome();
  return <IconButton icon="back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace(path as never))} />;
}
/** Back, or this side's home when the screen was opened directly. */
export const BackButton = () => <View style={{ alignSelf: 'flex-start', marginLeft: LEFT, marginTop: -8 }}><Back /></View>;
export const CloseButton = ({ onPress }: { onPress: () => void }) =>
  <View style={{ alignSelf: 'flex-start', marginLeft: LEFT, marginTop: -8 }}><IconButton icon="close" label="Close" onPress={onPress} /></View>;

/** A page whose top line never scrolls away, such as the time left in a quiz. `top` is drawn beside a back or close button.
 *  A new `at` starts at the top of the page again. `scroller` lets a form scroll to a field. */
export function FixedTopPage({ close, onBack, top, at, footer, scroller, children }: { close: boolean; onBack: () => void; top: ReactNode; at: string; footer: ReactNode; scroller?: RefObject<ScrollView | null>; children: ReactNode }) {
  const { colors } = useStudyTheme(), insets = useSafeAreaInsets();
  return <View style={{ flex: 1, backgroundColor: colors.background }}>
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingTop: insets.top + 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, paddingLeft: layout.inset + LEFT, paddingRight: layout.inset }}>
        <IconButton icon={close ? 'close' : 'back'} label={close ? 'Close' : 'Back'} onPress={onBack} />
        {top}
      </View>
      <ScrollView key={at} ref={scroller} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: layout.inset, paddingTop: 8, paddingBottom: 20, flexGrow: 1 }}>{children}</ScrollView>
      <View style={{ paddingHorizontal: layout.inset, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 16) }}>{footer}</View>
    </KeyboardAvoidingView>
  </View>;
}

/** Tells the screen reader on a phone. In a browser the same words need a live region on the page. */
export const say = (text: string) => { if (Platform.OS !== 'web') AccessibilityInfo.announceForAccessibility(text); };

/** The end of a task: a check mark, what happened, and one button. `note` says where the work went. `second` is a quiet second button. */
export function DonePage({ title, lines, note, button, onPress, second }: { title: string; lines: string[]; note: string; button: string; onPress: () => void; second?: { title: string; onPress: () => void } }) {
  const { colors } = useStudyTheme(), stacked = useStacked();
  useEffect(() => say(title), [title]);
  return <Screen decorated={false} footer={<View style={{ gap: 4 }}><MainButton title={button} onPress={onPress} />{second && <MainButton kind="text" {...second} />}</View>}>
    <View style={{ alignItems: 'center', marginTop: stacked ? 24 : 96 }}>
      <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center', marginBottom: 22 }}><Icon name="check" size={38} color={colors.success} /></View>
      <Txt variant="title" accessibilityRole="header" aria-live="polite" style={{ fontSize: 26, textAlign: 'center' }}>{title}</Txt>
      <View style={{ marginTop: 10, gap: 2 }}>{lines.map((line, i) => <Txt key={i} variant="muted" style={{ fontSize: 15, lineHeight: 23, textAlign: 'center' }}>{line}</Txt>)}</View>
      <Txt variant="muted" style={{ fontSize: 13.5, lineHeight: 20, textAlign: 'center', marginTop: 26 }}>{note.replaceAll('. ', '.\n')}</Txt>
    </View>
  </Screen>;
}

/** One large answer. Only one of a group can be chosen. */
export function Choice({ text, selected, onPress, disabled }: { text: string; selected: boolean; onPress: () => void; disabled?: boolean }) {
  const { colors } = useStudyTheme(), [focus, setFocus] = useState(false);
  return <Pressable accessibilityRole="radio" accessibilityLabel={text} accessibilityState={{ checked: selected, disabled: !!disabled }} aria-checked={selected}
    disabled={disabled} onPress={onPress} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
    style={({ pressed }) => ({ minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 16, borderWidth: 1.5,
      borderColor: selected || focus ? colors.focus : colors.border, backgroundColor: selected ? colors.mint : colors.surface, opacity: pressed ? 0.72 : 1 })}>
    <Txt style={{ flex: 1, fontSize: 16, fontFamily: selected ? fonts.semibold : fonts.medium }}>{text}</Txt>
    {selected && <Icon name="check" size={20} color={colors.success} />}
  </Pressable>;
}

/** One quiet line: back (or close), a small title in the middle and one control at the right, for slides, submitting and forms. */
export function TopBar({ title, trailing, onClose }: { title: string; trailing?: ReactNode; onClose?: () => void }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginLeft: LEFT, marginRight: RIGHT }}>
    {onClose ? <IconButton icon="close" label="Close" onPress={onClose} /> : <Back />}
    <Txt variant="muted" accessibilityRole="header" style={{ flex: 1, fontSize: 14, textAlign: 'center' }}>{title}</Txt>
    <View style={{ minWidth: 44 }}>{trailing}</View>
  </View>;
}

/** `trailing` is one small control beside the title, such as the demo menu. */
export function PageTitle({ title, detail, trailing }: { title: string; detail?: string; trailing?: ReactNode }) {
  const stacked = useStacked();
  return <View style={{ gap: 4 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ flex: 1 }}><Txt variant="title" accessibilityRole="header" style={{ fontSize: stacked ? 21 : 26 }}>{title}</Txt></View>
      {trailing && <View style={{ marginRight: RIGHT, marginVertical: -8 }}>{trailing}</View>}
    </View>
    {!!detail && <Txt variant="muted" style={{ fontSize: 13.5 }}>{detail}</Txt>}
  </View>;
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return <View style={{ marginTop: 28, gap: 10 }}>
    <Txt accessibilityRole="header" style={{ fontSize: 17, fontFamily: fonts.bold }}>{title}</Txt>
    {children}
  </View>;
}

/** One card with a thin line between its rows. */
export function CardList({ children }: { children: ReactNode }) {
  const { colors } = useStudyTheme();
  return <Card style={{ borderRadius: 18 }}>
    {Children.toArray(children).map((child, i) => <View key={i} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>{child}</View>)}
  </Card>;
}

/** `label` is the whole row as one sentence. Without `onPress` the row is plain information. `selected` marks a chosen answer.
 *  `lead` takes the place of the icon, such as a number or a small picture. `trailing` is a control of its own beside the row, such as a remove button. */
export function LmsRow({ icon, lead = icon && <Icon name={icon} size={22} />, title, detail, status, label, onPress, inset = false, selected, disabled, trailing }: {
  icon?: IconName; lead?: ReactNode; title: string; detail?: string; status?: RowStatus | { kind: 'fold'; open: boolean }; label: string; onPress?: () => void; inset?: boolean;
  selected?: boolean; disabled?: boolean; trailing?: ReactNode;
}) {
  const { colors } = useStudyTheme(), stacked = useStacked();
  const words = status?.kind === 'text'
    ? <Txt style={{ fontSize: 13, fontFamily: fonts.semibold, color: status.urgent ? colors.danger : colors.secondary }}>{status.text}</Txt> : null;
  const content = <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: inset && !stacked ? 32 : 16, paddingRight: 16, paddingVertical: 10, minHeight: 64 }}>
    {!stacked && lead}
    <View style={{ flex: 1, gap: 2 }}>
      {stacked && lead}
      <Txt style={{ fontSize: 15.5, fontFamily: fonts.semibold }}>{title}</Txt>
      {!!detail && <Txt variant="muted" style={{ fontSize: 13 }}>{detail}</Txt>}
      {stacked && words}
    </View>
    {!stacked && words && <View style={{ flexShrink: 0, maxWidth: '40%' }}>{words}</View>}
    {status?.kind === 'go' && <Icon name="chevron" size={18} color={colors.secondary} />}
    {status?.kind === 'fold' && <Icon name={status.open ? 'down' : 'chevron'} size={18} color={colors.secondary} />}
    {(status?.kind === 'done' || selected) && <Icon name="check" size={20} color={colors.success} />}
  </View>;
  const row = onPress ? <Touch label={label} onPress={onPress} selected={selected} disabled={disabled} expanded={status?.kind === 'fold' ? status.open : undefined}
    style={{ borderRadius: 17, ...(selected ? { backgroundColor: colors.mint } : null) }}>{content}</Touch>
    : <View accessible accessibilityLabel={label} style={{ borderWidth: 2, borderColor: 'transparent' }}>{content}</View>;
  return trailing ? <View style={{ flexDirection: 'row', alignItems: 'center', paddingRight: 8 }}><View style={{ flex: 1 }}>{row}</View>{trailing}</View> : row;
}

/** A course item as a row that opens its page. */
export function ItemRow({ item, now, zone, inset }: { item: LmsItem; now: number; zone: string; inset?: boolean }) {
  const row = itemRow(item, now, zone);
  return <LmsRow icon={typeIcon[item.type]} title={item.title} detail={row.detail} status={row.status} label={row.label} inset={inset}
    onPress={() => router.push(itemHref(item) as never)} />;
}

/** The main button: one per screen, full width. `label` may say more than the title; `reason` explains why it is off.
 *  The other actions on a screen use the quieter kinds, 'outline' and 'text'. */
export function MainButton({ title, onPress, label = title, disabled = false, busy = false, reason, kind = 'main' }: {
  title: string; onPress: () => void; label?: string; disabled?: boolean; busy?: boolean; reason?: string | null; kind?: 'main' | 'outline' | 'text';
}) {
  const { colors } = useStudyTheme();
  const main = kind === 'main', ink = disabled ? colors.secondary : main ? colors.onAccent : colors.ink;
  const fill = kind === 'text' ? 'transparent' : disabled ? colors.muted : main ? colors.accent : colors.surface;
  return <View style={{ gap: 10 }}>
    {!!reason && <Txt variant="muted" style={{ fontSize: 13.5, textAlign: 'center' }}>{reason}</Txt>}
    <Touch label={busy ? `${label}, please wait` : label} onPress={onPress} disabled={disabled || busy}
      style={{ minHeight: kind === 'text' ? 44 : 54, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: fill, ...(kind === 'outline' ? { borderWidth: 1, borderColor: colors.border } : null) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
        {busy && <ActivityIndicator color={ink} />}
        <Txt style={{ fontSize: kind === 'text' ? 15 : 16, fontFamily: fonts.bold, textAlign: 'center', color: ink }}>{title}</Txt>
      </View>
    </Touch>
  </View>;
}

function Line({ width, height }: { width: `${number}%`; height: number }) {
  const { colors } = useStudyTheme();
  return <View style={{ width, height, borderRadius: 7, backgroundColor: colors.muted }} />;
}
/** Quiet placeholders in the layout of the page that is opening. `cards` is the number of rows in each card. */
export function Placeholder({ label, back = true, lines = 0, cards }: { label: string; back?: boolean; lines?: number; cards: number[] }) {
  return <Screen decorated={false}>
    {back && <BackButton />}
    <View accessible accessibilityLabel={label}>
      <View style={{ gap: 10, marginTop: 4 }}><Line width="60%" height={26} /><Line width="40%" height={13} /></View>
      {lines > 0 && <View style={{ gap: 12, marginTop: 24 }}>{Array.from({ length: lines }, (_, i) => <Line key={i} width={i === lines - 1 ? '55%' : '95%'} height={15} />)}</View>}
      {cards.map((rows, c) => <View key={c} style={{ marginTop: 28 }}>
        <CardList>{Array.from({ length: rows }, (_, i) => <View key={i} style={{ minHeight: 68, padding: 16, gap: 8, justifyContent: 'center' }}><Line width="50%" height={14} /><Line width="30%" height={11} /></View>)}</CardList>
      </View>)}
    </View>
  </Screen>;
}

/** A wrong or removed id, or a read that failed. `retry` reads again; the main button leads to this side's home. */
export function NotAvailable({ retry }: { retry: () => void }) {
  const { path, title } = useHome();
  return <Screen decorated={false} footer={<View style={{ gap: 6 }}>
    <MainButton title={title} onPress={() => router.dismissTo(path as never)} />
    <MainButton kind="text" title="Try again" onPress={retry} />
  </View>}>
    <BackButton />
    <View style={{ gap: 8 }}>
      <PageTitle title="Not available" />
      <Txt variant="muted">This page does not exist, was removed, or could not be opened.</Txt>
    </View>
  </Screen>;
}

/** Closes the whole LMS: one step in the app's stack, which holds it as one screen. Nothing is deleted. */
export function useLeave(): () => void {
  const outside = useNavigation().getParent();
  return () => { if (outside?.canGoBack()) outside.goBack(); else router.replace('/classroom' as never); };
}

/** The same for a side's home page, where the only way out is to leave the LMS. `trailing` is the demo menu. */
export function HomeFailed({ title, retry, trailing }: { title: string; retry: () => void; trailing?: ReactNode }) {
  const leave = useLeave();
  return <Screen decorated={false} footer={<View style={{ gap: 6 }}>
    <MainButton title="Try again" onPress={retry} />
    <MainButton kind="text" title="Leave University LMS" onPress={leave} />
  </View>}>
    <PageTitle title={title} trailing={trailing} />
  </Screen>;
}
