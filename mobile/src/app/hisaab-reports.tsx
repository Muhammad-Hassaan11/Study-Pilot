import { useMemo, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { router, type Href } from 'expo-router';
import { Button, Notice, Screen, Touch, Txt } from '@/components/ui';
import { TitleHeader } from '@/components/title-header';
import { Icon, type IconName } from '@/components/icon';
import { fonts } from '@/theme/tokens';
import { useHisaab } from '@/features/hisaab/provider';
import { MAX_RANGE_DAYS, buildReport, change, pct, pctSmart, periodRange, rangeLabel, type Insight, type PeriodKind, type ReportDay } from '@/features/hisaab/report';
import { pdfName, reportPdf } from '@/features/hisaab/pdf';
import { addDays, addMonths, daysBetween, formatRs, longDate, monthName, shortDate, weekday, weekdayShort } from '@/features/hisaab/format';
import { CategoryBadge, DashedLine } from '@/features/hisaab/components/art';
import { Sheet, cardStyle, useGate } from '@/features/hisaab/components/parts';
import { useHisaabColors } from '@/features/hisaab/components/palette';
import { openDownloaded } from '@/features/rooms/file-device';
import type { CategoryIcon } from '@/features/hisaab/model';

const PERIODS: [PeriodKind, string][] = [['week', 'This week'], ['month', 'This month'], ['last', 'Last month'], ['custom', 'Custom']];

export default function HisaabReports() {
  const hisaab = useHisaab(), gate = useGate(), { colors } = useHisaabColors();
  const today = hisaab.today;
  const [kind, setKind] = useState<PeriodKind>('month');
  const [custom, setCustom] = useState({ start: addDays(today, -13), end: today });
  const [picking, setPicking] = useState(false);
  const [asList, setAsList] = useState(false);
  const [chartShown, setChartShown] = useState(true);
  const [pdf, setPdf] = useState<{ busy: boolean; note?: string; error?: string }>({ busy: false });
  const period = periodRange(kind, hisaab.store, today, custom);
  const rep = useMemo(() => buildReport(hisaab.store, period.start, period.end, today, period.prevStart), [hisaab.store, period.start, period.end, period.prevStart, today]);
  const range = rangeLabel(period.start, period.end);
  const vs = kind === 'week' ? 'vs same days last week' : kind === 'custom' ? 'vs the period before' : 'vs same days last month';

  const download = () => {
    if (pdf.busy) return;
    setPdf({ busy: true });
    // Let the button show its busy state before the (synchronous) build runs.
    setTimeout(async () => {
      try {
        const bytes = reportPdf(hisaab.store, rep, { period, range, name: hisaab.firstName }, today);
        await openDownloaded(bytes, pdfName(period), 'application/pdf', 'Share your Hisaab report');
        setPdf({ busy: false, note: 'Your PDF report is ready.' });
      } catch (e) {
        setPdf({ busy: false, error: e instanceof Error && e.message ? e.message : "Couldn't build the PDF. Try a shorter period." });
      }
    }, 300);
  };

  const tiles: { label: string; icon: IconName; v: number; pv: number; upGood: boolean }[] = [
    { label: 'Spent', icon: 'wallet', v: rep.spent, pv: rep.prev.spent, upGood: false },
    { label: 'Money in', icon: 'download', v: rep.income, pv: rep.prev.income, upGood: true },
    { label: 'Saved', icon: 'target', v: rep.saved, pv: rep.prev.saved, upGood: true },
    { label: rep.left >= 0 ? 'Left over' : 'Short by', icon: 'check', v: rep.left, pv: rep.prev.left, upGood: true },
  ];
  const biggest = rep.entries.filter(e => e.kind === 'expense').sort((a, b) => b.amount - a.amount).slice(0, 5);

  return <Screen tab="Hisaab" decorated={false}>
    <View style={{ gap: 16 }}>
      <TitleHeader title="Reports" subtitle={period.title} right={!gate && <Touch label="Download PDF" onPress={download} style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 }}><Icon name="download" size={21} /></Touch>} />
      {gate ?? <>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="radiogroup" accessibilityLabel="Report period" contentContainerStyle={{ gap: 8 }}>
          {PERIODS.map(([id, label]) => {
            const on = kind === id;
            return <Touch key={id} label={label} selected={on} onPress={() => { setKind(id); if (id === 'custom') setPicking(true); }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingHorizontal: 16, minHeight: 44, borderWidth: 1, borderColor: on ? colors.tileSelectedBg : colors.border, backgroundColor: on ? colors.tileSelectedBg : colors.surface }}>
              {id === 'custom' && <Icon name="calendar" size={16} color={on ? colors.tileSelectedFg : colors.ink} />}
              <Txt style={{ fontSize: 14, fontFamily: fonts.semibold, color: on ? colors.tileSelectedFg : colors.ink }}>{label}</Txt>
            </Touch>;
          })}
        </ScrollView>
        <Txt variant="muted" style={{ fontSize: 14, marginTop: -4 }}>{range}{rep.elapsed < rep.days ? `, ${rep.elapsed} of ${rep.days} days so far` : ''}</Txt>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {tiles.map(t => <Kpi key={t.label} {...t} has={rep.prev.has} vs={vs} />)}
        </View>

        <Section title="Day to day spending" sub={`Average ${formatRs(rep.avg)} a day.`} shown={chartShown} onToggle={() => setChartShown(v => !v)}
          action={<Touch label={asList ? 'Show as chart' : 'Show as list'} onPress={() => setAsList(v => !v)}><Txt style={{ fontSize: 14, fontFamily: fonts.semibold, color: colors.accent }}>{asList ? 'Chart' : 'List'}</Txt></Touch>}>
          <View style={[cardStyle(colors), { paddingVertical: asList ? 4 : 14 }]}>
            {asList
              ? rep.daily.filter(d => !d.future).reverse().map((d, i) => <View key={d.date} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
                <Txt style={{ fontSize: 14 }}>{longDate(d.date)}{d.date === today ? ' (today)' : ''}</Txt>
                <Txt style={{ fontSize: 14, fontFamily: fonts.semibold }}>{d.reported && !d.spent ? 'No spend' : formatRs(d.spent)}</Txt>
              </View>)
              : <DayChart days={rep.daily} avg={rep.avg} today={today} emphasizeToday={kind !== 'last'} />}
          </View>
        </Section>

        <Section title="Where it went" sub={rep.spent ? `${formatRs(rep.spent)} in total` : undefined}>
          <View style={[cardStyle(colors), { gap: 14 }]}>
            {rep.byCategory.length ? rep.byCategory.map(c => <CategoryBar key={c.category.id} icon={c.category.icon} name={c.category.name} value={c.spent} share={c.share} max={rep.byCategory[0].spent} />)
              : <Txt variant="muted" style={{ fontSize: 14 }}>No spending in this period.</Txt>}
          </View>
        </Section>

        {rep.insights.length > 0 && <Section title="What stood out">
          <View style={{ gap: 8 }}>{rep.insights.map(i => <InsightRow key={i.text} insight={i} />)}</View>
        </Section>}

        {biggest.length > 0 && <Section title="Biggest expenses">
          <View style={[cardStyle(colors), { paddingVertical: 4, paddingHorizontal: 0 }]}>
            {biggest.map((e, i) => {
              const cat = hisaab.store.expenses.find(x => x.id === e.id)?.category, c = hisaab.store.categories.find(x => x.id === cat);
              return <Touch key={e.id} label={`${e.label}, ${e.detail}, ${formatRs(e.amount)}, ${longDate(e.date)}`} onPress={() => router.push(`/hisaab-report?date=${e.date}` as Href)} style={{ borderRadius: 0 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 9, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
                  <CategoryBadge icon={c?.icon ?? 'dots'} name={e.detail} size={38} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Txt numberOfLines={1} style={{ fontSize: 15, fontFamily: fonts.semibold }}>{e.label}</Txt>
                    <Txt variant="small" numberOfLines={1} style={{ fontSize: 12.5 }}>{e.detail} · {shortDate(e.date)}</Txt>
                  </View>
                  <Txt style={{ fontSize: 15, fontFamily: fonts.semibold }}>− {formatRs(e.amount)}</Txt>
                </View>
              </Touch>;
            })}
          </View>
        </Section>}

        <View style={[cardStyle(colors), { gap: 6, padding: 18, marginTop: 8 }]}>
          <Txt style={{ fontFamily: fonts.display, fontSize: 19 }}>Everything in one PDF</Txt>
          <Txt variant="muted" style={{ fontSize: 13.5, lineHeight: 19, marginBottom: 8 }}>Summary, charts, every entry, goals and your evening reports for {range}.</Txt>
          <Button title={pdf.busy ? 'Building your PDF' : 'Download PDF report'} busy={pdf.busy} onPress={download} icon={<Icon name="download" size={18} color={colors.onAccent} />} />
          {pdf.error ? <Notice error>{pdf.error}</Notice> : pdf.note ? <Txt accessibilityLiveRegion="polite" variant="small" style={{ fontSize: 13, textAlign: 'center' }}>{pdf.note}</Txt> : null}
        </View>
      </>}
    </View>
    {picking && <RangeSheet value={custom} today={today} onClose={() => setPicking(false)} onPick={r => { setCustom(r); setPicking(false); }} />}
  </Screen>;
}

function Section({ title, sub, action, shown = true, onToggle, children }: { title: string; sub?: string; action?: ReactNode; shown?: boolean; onToggle?: () => void; children: ReactNode }) {
  const { colors } = useHisaabColors();
  const head = <View style={{ flexShrink: 1 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Txt variant="section" accessibilityRole="header" style={{ fontSize: 19 }}>{title}</Txt>
      {onToggle && <View style={{ transform: [{ rotate: shown ? '0deg' : '-90deg' }] }}><Icon name="down" size={18} color={colors.secondary} /></View>}
    </View>
    {sub && <Txt variant="small" style={{ fontSize: 13 }}>{sub}</Txt>}
  </View>;
  return <View style={{ gap: 10 }}>
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
      {onToggle ? <Touch label={shown ? `Hide ${title}` : `Show ${title}`} onPress={onToggle} style={{ flexShrink: 1 }}>{head}</Touch> : head}
      {shown && action}
    </View>
    {shown && children}
  </View>;
}

// Up or down triangle next to a change, so the direction never relies on colour.
function Tri({ up, color }: { up: boolean; color: string }) {
  return <Svg width={9} height={8} viewBox="0 0 10 9"><Path d={up ? 'M5 0 L10 9 L0 9 Z' : 'M0 0 L10 0 L5 9 Z'} fill={color} /></Svg>;
}

function Kpi({ label, icon, v, pv, upGood, has, vs }: { label: string; icon: IconName; v: number; pv: number; upGood: boolean; has: boolean; vs: string }) {
  const { colors } = useHisaabColors();
  const ch = change(v, pv, has);
  const up = (ch ?? 0) > 0, good = up === upGood, tone = good ? colors.success : colors.danger;
  const sub = ch === null ? 'Nothing to compare yet' : Math.abs(ch) < 0.005 ? 'Same as before' : `${up ? 'Up' : 'Down'} ${pctSmart(ch)} ${vs}`;
  return <View accessible accessibilityLabel={`${label}, ${v < 0 ? 'minus ' : ''}${formatRs(v)}. ${sub}`} style={[cardStyle(colors), { flexBasis: '47%', flexGrow: 1, gap: 6, padding: 14 }]}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name={icon} size={16} color={colors.secondary} /><Txt variant="small" style={{ fontSize: 13, fontFamily: fonts.semibold }}>{label}</Txt></View>
    <Txt numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: fonts.display, fontSize: 23 }}>{v < 0 ? '− ' : ''}{formatRs(v)}</Txt>
    {ch === null || Math.abs(ch) < 0.005
      ? <Txt variant="small" style={{ fontSize: 11.5, lineHeight: 15 }}>{sub}</Txt>
      : <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 4 }}>
        <Tri up={up} color={tone} />
        <Txt style={{ fontSize: 12.5, fontFamily: fonts.semibold, color: tone }}>{pctSmart(ch)}</Txt>
        <Txt variant="small" style={{ fontSize: 11.5, lineHeight: 15 }}>{vs}</Txt>
      </View>}
  </View>;
}

// Bars for each day with a dashed average line. Tap a bar to see its amount.
function DayChart({ days, avg, today, emphasizeToday }: { days: ReportDay[]; avg: number; today: string; emphasizeToday: boolean }) {
  const { colors, h } = useHisaabColors();
  const [picked, setPicked] = useState<string | null>(null);
  const height = 150, n = days.length, every = n <= 8 ? 1 : n <= 16 ? 2 : 5;
  const max = Math.max(1, ...days.map(d => d.spent), avg) * 1.1;
  const line = avg > 0 ? height - (avg / max) * height : null;
  const sel = days.find(d => d.date === picked);
  const gap = n > 14 ? 2 : 6;
  return <View>
    <Txt variant="small" accessibilityLiveRegion="polite" style={{ fontSize: 12.5, minHeight: 18, marginBottom: 6 }}>{sel ? `${longDate(sel.date)}: ${formatRs(sel.spent)}` : n > 8 ? 'Tap a bar to see the day' : ' '}</Txt>
    <View style={{ height, flexDirection: 'row', alignItems: 'flex-end', gap }}>
      {line !== null && <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: line }}>
        <Txt style={{ position: 'absolute', right: 0, bottom: 4, fontSize: 11, fontFamily: fonts.semibold, color: colors.warningLabel, backgroundColor: colors.goldSoft, paddingHorizontal: 6, borderRadius: 6, overflow: 'hidden' }}>Average {formatRs(avg)}</Txt>
        <DashedLine color={colors.gold} />
      </View>}
      {days.map(d => {
        const isToday = emphasizeToday && d.date === today, on = picked === d.date;
        return <Touch key={d.date} label={`${longDate(d.date)}, ${d.future ? 'not yet' : formatRs(d.spent)}${d.date === today ? ', today' : ''}`} onPress={() => setPicked(on ? null : d.date)}
          style={{ flex: 1, minWidth: 0, height: '100%', justifyContent: 'flex-end', alignItems: 'center', borderRadius: 4, borderWidth: 0 }}>
          <View style={{ width: '100%', maxWidth: 24, height: d.future ? 0 : d.spent ? Math.max(3, (d.spent / max) * height) : 2, borderRadius: d.spent ? 4 : 1, backgroundColor: on ? colors.ink : isToday ? colors.gold : d.spent ? h.bar : colors.border }} />
        </Touch>;
      })}
    </View>
    <View style={{ flexDirection: 'row', gap, marginTop: 6 }}>
      {/* Each label may be wider than its bar, so it sits centred over the slot instead of wrapping. */}
      {days.map((d, i) => <View key={d.date} style={{ flex: 1, minWidth: 0, alignItems: 'center' }}>
        {(i % every === 0 || i === n - 1) && <Txt variant="small" style={{ width: 40, textAlign: 'center', fontSize: 11, color: emphasizeToday && d.date === today ? colors.ink : colors.secondary, fontFamily: emphasizeToday && d.date === today ? fonts.semibold : fonts.regular }}>
          {n <= 8 ? (d.date === today ? 'Today' : weekdayShort(d.date)) : String(Number(d.date.slice(8, 10)))}
        </Txt>}
      </View>)}
    </View>
  </View>;
}

function CategoryBar({ icon, name, value, share, max }: { icon: CategoryIcon; name: string; value: number; share: number; max: number }) {
  const { colors, h } = useHisaabColors();
  const [, fg] = h.cat[icon] ?? h.cat.dots;
  return <View accessible accessibilityLabel={`${name}, ${formatRs(value)}, ${pct(share)} of spending`} style={{ gap: 6 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: fg }} />
      <Txt numberOfLines={1} style={{ flex: 1, fontSize: 14.5, fontFamily: fonts.medium }}>{name}</Txt>
      <Txt style={{ fontSize: 14.5, fontFamily: fonts.semibold }}>{formatRs(value)}</Txt>
      <Txt variant="small" style={{ fontSize: 12.5, width: 38, textAlign: 'right' }}>{pct(share)}</Txt>
    </View>
    <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.muted, overflow: 'hidden' }}>
      <View style={{ width: `${Math.max(1.5, (value / max) * 100)}%`, height: '100%', borderRadius: 4, backgroundColor: fg }} />
    </View>
  </View>;
}

function InsightRow({ insight }: { insight: Insight }) {
  const { colors } = useHisaabColors();
  const [bg, fg] = insight.tone === 'good' ? [colors.mint, colors.success] : insight.tone === 'warn' ? [colors.warningMuted, colors.warningLabel] : [colors.muted, colors.accent];
  return <View style={[cardStyle(colors), { flexDirection: 'row', gap: 12, alignItems: 'flex-start', paddingVertical: 12 }]}>
    {typeof insight.icon === 'object'
      ? <CategoryBadge icon={insight.icon.category} name="" size={36} />
      : <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}><Icon name={insight.icon} size={18} color={fg} /></View>}
    <Txt style={{ flex: 1, fontSize: 14.5, lineHeight: 21, paddingTop: 6 }}>{insight.text}</Txt>
  </View>;
}

// Pick a start and an end day on a month calendar.
function RangeSheet({ value, today, onPick, onClose }: { value: { start: string; end: string }; today: string; onPick: (r: { start: string; end: string }) => void; onClose: () => void }) {
  const { colors } = useHisaabColors();
  const [start, setStart] = useState<string>(value.start);
  const [end, setEnd] = useState<string | null>(value.end);
  const [month, setMonth] = useState(`${value.end.slice(0, 8)}01`);
  const first = month, lead = (weekday(first) + 6) % 7, count = daysBetween(first, addMonths(first, 1, 1));
  const cells = [...Array.from({ length: lead }, () => null), ...Array.from({ length: count }, (_, i) => addDays(first, i))];
  const tooLong = !!end && daysBetween(start, end) + 1 > MAX_RANGE_DAYS;
  const tap = (d: string) => {
    if (end || d < start) { setStart(d); setEnd(null); } else setEnd(d);
  };
  const earliest = addMonths(`${today.slice(0, 8)}01`, -24, 1);
  return <Sheet visible title="Choose dates" onClose={onClose}>
    <View style={{ gap: 12 }}>
      <Txt style={{ fontSize: 15 }}>{end ? rangeLabel(start, end) : `From ${shortDate(start)}. Now tap the last day.`}</Txt>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Touch label="Previous month" disabled={month <= earliest} onPress={() => setMonth(addMonths(month, -1, 1))} style={{ alignItems: 'center', opacity: month <= earliest ? 0.4 : 1 }}><Icon name="back" size={18} /></Touch>
        <Txt style={{ fontFamily: fonts.semibold, fontSize: 16 }}>{monthName(month)} {month.slice(0, 4)}</Txt>
        <Touch label="Next month" disabled={month >= `${today.slice(0, 8)}01`} onPress={() => setMonth(addMonths(month, 1, 1))} style={{ alignItems: 'center', opacity: month >= `${today.slice(0, 8)}01` ? 0.4 : 1 }}><Icon name="chevron" size={18} /></Touch>
      </View>
      <View style={{ flexDirection: 'row' }}>{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <Txt key={i} variant="small" style={{ flex: 1, textAlign: 'center', fontSize: 12 }}>{d}</Txt>)}</View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {cells.map((d, i) => {
          if (!d) return <View key={`b${i}`} style={{ width: `${100 / 7}%`, height: 44 }} />;
          const future = d > today, edge = d === start || d === end, inside = !!end && d > start && d < end;
          return <View key={d} style={{ width: `${100 / 7}%`, padding: 2 }}>
            <Touch label={`${longDate(d)}${edge ? ', selected' : inside ? ', in range' : ''}`} selected={edge || inside} disabled={future} onPress={() => tap(d)}
              style={{ minWidth: 0, height: 40, alignItems: 'center', borderRadius: 10, backgroundColor: edge ? colors.tileSelectedBg : inside ? colors.mint : 'transparent', opacity: future ? 0.35 : 1 }}>
              <Txt style={{ fontSize: 14, color: edge ? colors.tileSelectedFg : colors.ink, fontFamily: d === today ? fonts.semibold : fonts.regular }}>{Number(d.slice(8, 10))}</Txt>
            </Touch>
          </View>;
        })}
      </View>
      {tooLong && <Notice error>Pick up to {MAX_RANGE_DAYS} days.</Notice>}
      <Button title="Use these dates" disabled={!end || tooLong} onPress={() => end && onPick({ start, end })} />
    </View>
  </Sheet>;
}
