import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { Modal } from '@/components/modal';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Redirect, router, type Href } from 'expo-router';
import { Button, Notice, Touch, Txt } from '@/components/ui';
import { Icon, type IconName } from '@/components/icon';
import { fonts } from '@/theme/tokens';
import { initials } from '@/features/foundation/model';
import { dueChip, formatRs, weekdayShort } from '../format';
import type { BudgetRow as Row, PersonRow, WeekDay } from '../stats';
import { useHisaab } from '../provider';
import { CategoryBadge, DashedLine, PaperEdge } from './art';
import { useHisaabColors } from './palette';

// Shown instead of a screen while Hisaab can't be used yet. Returns null when the screen may render.
export function useGate(needsSetup = true): ReactNode {
  const hisaab = useHisaab();
  if (!hisaab.available) return <Notice>Hisaab needs a connected Google account.</Notice>;
  if (hisaab.error) return <View style={{ gap: 12 }}><Notice error>{hisaab.error}</Notice><Button title="Retry" secondary onPress={hisaab.retry} /></View>;
  if (!hisaab.ready) return <Skeleton />;
  if (needsSetup && !hisaab.store.setup) return <Redirect href={'/hisaab-setup' as Href} />;
  return null;
}

function Skeleton() {
  const { colors } = useHisaabColors();
  const block = (w: number | `${number}%`, h: number, r = 12): ViewStyle => ({ width: w, height: h, borderRadius: r, backgroundColor: colors.muted, alignSelf: 'center' });
  return <View accessibilityLabel="Loading Hisaab" style={{ gap: 14, paddingTop: 20 }}><View style={block(170, 130, 60)} /><View style={block(150, 34)} /><View style={block(190, 16)} /><View style={block('100%', 120, 18)} /><ActivityIndicator /></View>;
}

export function Chip({ children, tone = 'plain', onPress, label, style }: { children: ReactNode; tone?: 'plain' | 'mint' | 'amber' | 'red' | 'gold' | 'orange' | 'outline'; onPress?: () => void; label?: string; style?: StyleProp<ViewStyle> }) {
  const { colors, h } = useHisaabColors();
  const bg = { plain: colors.surface, mint: colors.mint, amber: colors.warningMuted, red: colors.dangerSurface, gold: colors.goldSoft, orange: h.streakSoft, outline: colors.surface }[tone];
  const fg = { plain: colors.ink, mint: colors.success, amber: colors.warningLabel, red: colors.danger, gold: colors.warningLabel, orange: h.streak, outline: colors.ink }[tone];
  const body = <View style={[{ backgroundColor: bg, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: tone === 'plain' || tone === 'outline' ? colors.border : 'transparent', flexDirection: 'row', alignItems: 'center', gap: 4 }, style]}>
    {typeof children === 'string' ? <Txt style={{ fontSize: 13, fontFamily: fonts.medium, color: fg }}>{children}</Txt> : children}
  </View>;
  return onPress ? <Touch label={label ?? (typeof children === 'string' ? children : 'Chip')} onPress={onPress} style={{ borderRadius: 999, minWidth: 0 }}>{body}</Touch> : body;
}

export function Bar({ pct, color, height = 7, style }: { pct: number; color: string; height?: number; style?: StyleProp<ViewStyle> }) {
  const { h } = useHisaabColors();
  return <View style={[{ height, borderRadius: height, backgroundColor: h.bar, overflow: 'hidden' }, style]}><View style={{ width: `${Math.max(0, Math.min(1, pct)) * 100}%`, height, borderRadius: height, backgroundColor: color }} /></View>;
}

export function statusColor(status: Row['status'], colors: ReturnType<typeof useHisaabColors>['colors'], h: ReturnType<typeof useHisaabColors>['h']) {
  return status === 'over' ? colors.danger : status === 'near' ? h.amberBar : status === 'ok' ? h.gaugeStart : h.bar;
}

export function StatusTag({ status }: { status: Row['status'] }) {
  if (status === 'near') return <Chip tone="amber" style={{ paddingVertical: 2, paddingHorizontal: 8 }}>near limit ⚠</Chip>;
  if (status === 'over') return <Chip tone="red" style={{ paddingVertical: 2, paddingHorizontal: 8 }}>over budget ⚠</Chip>;
  return null;
}

const leftText = (row: Row) => !row.budget ? `${formatRs(row.spent)} spent · no budget` : row.left >= 0 ? `${formatRs(row.left)} left` : `${formatRs(-row.left)} over`;

// Home "Budgets to watch" row: icon, name, "Canteen · Rs 1,200 left", short bar on the right.
export function WatchRow({ row, onPress }: { row: Row; onPress: () => void }) {
  const { colors, h } = useHisaabColors();
  return <Touch label={`${row.category.name}, ${leftText(row)}${row.status === 'near' ? ', near limit' : row.status === 'over' ? ', over budget' : ''}`} onPress={onPress} style={{ borderRadius: 14 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 }}>
      <CategoryBadge icon={row.category.icon} name={row.category.name} size={46} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Txt numberOfLines={1} style={{ fontFamily: fonts.display, fontSize: 16, flexShrink: 1 }}>{row.category.name}</Txt><StatusTag status={row.status} /></View>
        <Txt variant="small" numberOfLines={1} style={{ fontSize: 13 }}>{row.category.name} · {leftText(row)}</Txt>
      </View>
      <Bar pct={row.pct} color={statusColor(row.status, colors, h)} style={{ width: 80 }} />
    </View>
  </Touch>;
}

// Budgets screen row: full-width bar under the text and a status tag on the right.
export function BudgetLine({ row, onPress }: { row: Row; onPress: () => void }) {
  const { colors, h } = useHisaabColors();
  return <Touch label={`${row.category.name}, ${leftText(row)}${row.status === 'near' ? ', near limit' : row.status === 'over' ? ', over budget' : ''}`} onPress={onPress} style={{ borderRadius: 14 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 }}>
      <CategoryBadge icon={row.category.icon} name={row.category.name} size={42} />
      <View style={{ flex: 1, gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Txt numberOfLines={1} style={{ flex: 1, fontSize: 15 }}><Txt style={{ fontFamily: fonts.semibold, fontSize: 15 }}>{row.category.name}</Txt> · {leftText(row)}</Txt>
          <StatusTag status={row.status} />
        </View>
        <Bar pct={row.budget ? row.pct : 0} color={statusColor(row.status, colors, h)} />
      </View>
    </View>
  </Touch>;
}

// Mon–Sun bars. Today is gold, the dashed line marks "safe a day".
export function WeekBars({ days, safe, height = 130, onDay }: { days: WeekDay[]; safe: number; height?: number; onDay?: (d: WeekDay) => void }) {
  const { colors, h } = useHisaabColors();
  const [picked, setPicked] = useState<string | null>(null);
  const max = Math.max(1, safe * 1.25, ...days.map(d => d.total));
  const line = safe > 0 ? height - (safe / max) * height : null;
  return <View>
    <View style={{ height, flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
      {line !== null && <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: line }}>
        <View style={{ position: 'absolute', right: 0, bottom: 4, alignItems: 'flex-end' }}><Txt variant="small" style={{ fontSize: 11 }}>Safe a day</Txt><Txt variant="small" style={{ fontSize: 11, color: colors.ink }}>{formatRs(safe)}</Txt></View>
        <DashedLine color={colors.secondary} />
      </View>}
      {days.map(d => <Pressable key={d.date} accessibilityRole="button" accessibilityLabel={`${weekdayShort(d.date)}, ${d.future ? 'not yet' : formatRs(d.total)}${d.isToday ? ', today' : ''}`} onPress={() => { setPicked(d.date === picked ? null : d.date); onDay?.(d); }} style={{ flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center' }}>
        {picked === d.date && !d.future && <Txt style={{ fontSize: 10, fontFamily: fonts.semibold, marginBottom: 2 }}>{d.total.toLocaleString('en-US')}</Txt>}
        <View style={{ width: '100%', maxWidth: 30, height: d.future ? 0 : Math.max(4, (d.total / max) * height), borderRadius: 6, backgroundColor: d.isToday ? colors.gold : h.bar }} />
      </Pressable>)}
    </View>
    <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>{days.map(d => <Txt key={d.date} variant="small" style={{ flex: 1, textAlign: 'center', fontSize: 12, color: d.isToday ? colors.ink : colors.secondary, fontFamily: d.isToday ? fonts.semibold : fonts.regular }}>{weekdayShort(d.date)}</Txt>)}</View>
  </View>;
}

// Paper ticket with zig-zag edges and a dashed divider before the footer.
export function Receipt({ title, children, footer }: { title: string; children: ReactNode; footer?: ReactNode }) {
  const { h } = useHisaabColors();
  return <View style={{ shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 1 }}>
    <PaperEdge color={h.receipt} />
    <View style={{ backgroundColor: h.receipt, paddingHorizontal: 18, paddingVertical: 12, gap: 10, alignItems: 'center' }}>
      <Txt style={{ fontFamily: fonts.semibold, fontSize: 15 }}>{title}</Txt>
      <DashedLine color={h.paperLine} />
      {children}
      {footer && <><DashedLine color={h.paperLine} /><View style={{ alignSelf: 'stretch' }}>{footer}</View></>}
    </View>
    <PaperEdge flip color={h.receipt} />
  </View>;
}

// Bottom sheet for small forms.
export function Sheet({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const { colors } = useHisaabColors();
  const insets = useSafeAreaInsets();
  return <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={onClose} style={{ flex: 1, backgroundColor: '#06152188' }} />
      <View accessibilityViewIsModal style={{ backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '88%', width: '100%', maxWidth: 540, alignSelf: 'center' }}>
        <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: 'center', marginTop: 10 }} />
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 22, paddingBottom: Math.max(22, insets.bottom + 12), gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}><Txt variant="section" accessibilityRole="header" style={{ flex: 1, fontSize: 20 }}>{title}</Txt><Touch label="Close" onPress={onClose}><Icon name="close" size={20} /></Touch></View>
          {children}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}

// Two or three choices side by side.
export function Choice<T extends string | number>({ value, options, onChange, label }: { value: T; options: { value: T; label: string; color?: string; bg?: string }[]; onChange: (v: T) => void; label: string }) {
  const { colors } = useHisaabColors();
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', gap: 8 }}>
    {options.map(o => { const on = o.value === value; return <Touch key={String(o.value)} label={o.label} selected={on} onPress={() => onChange(o.value)} style={{ flex: 1, borderRadius: 12, borderWidth: on ? 2 : 1, borderColor: on ? o.color ?? colors.accent : colors.border, backgroundColor: on ? o.bg ?? colors.mint : colors.surface, paddingVertical: 10, paddingHorizontal: 8, alignItems: 'center' }}>
      <Txt style={{ fontSize: 14, fontFamily: on ? fonts.semibold : fonts.regular, color: on ? o.color ?? colors.ink : colors.ink, textAlign: 'center' }}>{o.label}</Txt>
    </Touch>; })}
  </View>;
}

const SHORTCUTS: [string, IconName, string][] = [['Budgets', 'chart', '/hisaab-budgets'], ['This week', 'calendar', '/hisaab-week'], ['Reports', 'pdf', '/hisaab-reports'], ['Goals', 'target', '/hisaab-goals'], ['Debit / Credit', 'swap', '/hisaab-ledger'], ['Settings', 'settings', '/hisaab-settings']];
export function Shortcuts() {
  const { colors } = useHisaabColors();
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 2, flexGrow: 1, justifyContent: 'space-between' }}>
    {SHORTCUTS.map(([name, icon, href]) => <Touch key={href} label={`Open ${name}`} onPress={() => router.push(href as Href)} style={{ alignItems: 'center', gap: 6, width: 66, borderRadius: 14, paddingVertical: 4 }}>
      <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={21} color={colors.accent} /></View>
      <Txt numberOfLines={2} style={{ fontSize: 11, textAlign: 'center', lineHeight: 14, fontFamily: fonts.medium }}>{name}</Txt>
    </Touch>)}
  </ScrollView>;
}

// Initials avatar with a ring: green = net Credit, red = net Debit, grey = settled.
export function PersonAvatar({ name, net, size = 46 }: { name: string; net: number; size?: number }) {
  const { colors, h } = useHisaabColors();
  const ring = net > 0 ? h.creditRing : net < 0 ? h.debitRing : h.settledRing;
  return <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 2.5, borderColor: ring, padding: 2, flexShrink: 0 }}>
    <View style={{ flex: 1, borderRadius: size, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' }}><Txt style={{ fontSize: size * 0.32, fontFamily: fonts.semibold }}>{initials(name) || '?'}</Txt></View>
  </View>;
}

export function SignedAmount({ net, size = 16 }: { net: number; size?: number }) {
  const { colors, h } = useHisaabColors();
  if (!net) return <Txt style={{ fontSize: 13, color: colors.secondary, fontFamily: fonts.medium }}>Settled ✓</Txt>;
  const credit = net > 0;
  return <View style={{ alignItems: 'flex-end' }}>
    <Txt style={{ fontSize: size, fontFamily: fonts.display, color: credit ? h.credit : h.debit }}>{credit ? '+' : '−'}{formatRs(net)}</Txt>
    <Txt style={{ fontSize: 11, fontFamily: fonts.semibold, color: credit ? h.credit : h.debit }}>{credit ? 'Credit' : 'Debit'}</Txt>
  </View>;
}

export function DueTag({ due, today }: { due: string; today: string }) {
  const chip = dueChip(due, today);
  return <Chip tone={chip.overdue ? 'red' : 'plain'} style={{ paddingVertical: 1, paddingHorizontal: 8 }}>{chip.text}</Chip>;
}

export function LedgerRow({ row, today, onPress, onRemind }: { row: PersonRow; today: string; onPress: () => void; onRemind: () => void }) {
  const { colors, h } = useHisaabColors();
  const settled = !row.open.length;
  return <View style={{ borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: 10, gap: 8 }}>
    <Touch label={`${row.person.name}, ${settled ? 'settled' : row.net > 0 ? `Credit ${formatRs(row.net)}` : row.net < 0 ? `Debit ${formatRs(row.net)}` : 'even'}`} onPress={onPress} style={{ borderRadius: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <PersonAvatar name={row.person.name} net={settled ? 0 : row.net} />
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <Txt numberOfLines={1} style={{ fontFamily: fonts.display, fontSize: 16 }}>{row.person.name}</Txt>
          {!!row.latest?.note && <Txt variant="small" numberOfLines={1} style={{ fontSize: 13 }}>{row.latest.kind === 'credit' ? 'lent for' : 'borrowed for'} {row.latest.note}</Txt>}
          {!settled && row.due && <View style={{ flexDirection: 'row' }}><DueTag due={row.due} today={today} /></View>}
        </View>
        <SignedAmount net={settled ? 0 : row.net} />
      </View>
    </Touch>
    {!settled && row.returned > 0 && <View style={{ paddingLeft: 58, gap: 4 }}><Bar pct={row.returned / row.total} color={row.net >= 0 ? h.creditRing : h.debitRing} height={5} /><Txt variant="small" style={{ fontSize: 12 }}>{formatRs(row.returned)} of {formatRs(row.total)} returned</Txt></View>}
    {!settled && row.credit > 0 && <View style={{ paddingLeft: 58, flexDirection: 'row' }}><Chip tone="outline" onPress={onRemind} label={`Remind ${row.person.name} on WhatsApp`}>Remind on WhatsApp</Chip></View>}
  </View>;
}

// Whole-rupee amount from a text field ("1,200" and "1.5k" are accepted).
export function parseAmount(text: string) {
  const m = text.trim().toLowerCase().replace(/^rs\.?\s*/, '').replace(/,/g, '').match(/^(\d+(?:\.\d+)?)\s*(k)?$/);
  if (!m) return null;
  const value = Math.round(Number(m[1]) * (m[2] ? 1000 : 1));
  return Number.isFinite(value) ? value : null;
}

export function useToast() {
  const [message, setMessage] = useState('');
  useEffect(() => { if (!message) return; const t = setTimeout(() => setMessage(''), 3000); return () => clearTimeout(t); }, [message]);
  return { message, show: setMessage };
}

export const cardStyle = (colors: ReturnType<typeof useHisaabColors>['colors']): ViewStyle => ({ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 18, padding: 16 });
