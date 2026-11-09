import { useState } from 'react';
import { View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Screen, Touch, Txt } from '@/components/ui';
import { TitleHeader } from '@/components/title-header';
import { Icon } from '@/components/icon';
import { fonts } from '@/theme/tokens';
import { useHisaab } from '@/features/hisaab/provider';
import { week } from '@/features/hisaab/stats';
import { dayLabel, formatRs, shortDate } from '@/features/hisaab/format';
import { CategoryBadge } from '@/features/hisaab/components/art';
import { WeekBars, cardStyle, useGate } from '@/features/hisaab/components/parts';
import { useHisaabColors } from '@/features/hisaab/components/palette';

export default function HisaabWeek() {
  const hisaab = useHisaab(), gate = useGate(), { colors } = useHisaabColors();
  const [offset, setOffset] = useState(0);
  const w = gate ? null : week(hisaab.store, hisaab.today, offset);
  const safe = hisaab.summary?.safeToday ?? 0;
  const counted = w ? w.days.filter(d => !d.future && d.date >= hisaab.store.setup!.startedOn).length : 0, safeWeek = safe * counted, diff = safeWeek - (w?.total ?? 0);
  return <Screen tab="Hisaab" decorated={false}>
    <View style={{ gap: 16 }}>
      <TitleHeader title="This week" subtitle={w ? `${shortDate(w.start)} – ${shortDate(w.end)}` : 'Your week'} />
      {gate ?? (w && <>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Touch label="Previous week" disabled={offset <= -12} onPress={() => setOffset(o => o - 1)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, opacity: offset <= -12 ? 0.4 : 1 }}><Icon name="back" size={16} /><Txt style={{ fontSize: 14 }}>Earlier</Txt></Touch>
          {offset < 0 && <Touch label="Next week" onPress={() => setOffset(o => o + 1)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Txt style={{ fontSize: 14 }}>Later</Txt><Icon name="chevron" size={16} /></Touch>}
        </View>
        <View style={[cardStyle(colors), { gap: 14 }]}>
          <WeekBars days={w.days} safe={safe} height={170} />
          <Txt style={{ fontSize: 14 }}>Spent <Txt style={{ fontSize: 14, fontFamily: fonts.semibold }}>{formatRs(w.total)}</Txt>{offset === 0 && counted > 0 ? <> · Safe so far {formatRs(safeWeek)} · <Txt style={{ fontSize: 14, fontFamily: fonts.semibold, color: diff >= 0 ? colors.success : colors.danger }}>{diff >= 0 ? `Under by ${formatRs(diff)}` : `Over by ${formatRs(-diff)}`}</Txt></> : null}</Txt>
        </View>
        {w.top.length > 0 && <View style={{ gap: 8 }}>
          <Txt variant="section" style={{ fontSize: 19 }}>Top categories</Txt>
          {w.top.map(t => t.category && <View key={t.category.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><CategoryBadge icon={t.category.icon} name={t.category.name} size={38} /><Txt style={{ flex: 1, fontSize: 15 }}>{t.category.name}</Txt><Txt style={{ fontFamily: fonts.semibold }}>{formatRs(t.total)}</Txt></View>)}
        </View>}
        <View style={{ gap: 4 }}>
          <Txt variant="section" style={{ fontSize: 19 }}>Days</Txt>
          {[...w.days].reverse().filter(d => !d.future).map(d => {
            const count = hisaab.store.expenses.filter(e => e.date === d.date).length, report = hisaab.store.reports[d.date];
            return <Touch key={d.date} label={`${dayLabel(d.date)}, ${report ? formatRs(d.total) : 'no report'}`} onPress={() => router.push(`/hisaab-report?date=${d.date}` as Href)} style={{ borderRadius: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border, gap: 8 }}>
                <Txt style={{ flex: 1, fontSize: 15, fontFamily: d.isToday ? fonts.semibold : fonts.regular }}>{dayLabel(d.date)}</Txt>
                <Txt variant="small" style={{ fontSize: 13 }}>{report ? `${formatRs(d.total)} · ${count} item${count === 1 ? '' : 's'}` : 'No report'}</Txt>
                <Icon name="chevron" size={14} color={colors.secondary} />
              </View>
            </Touch>;
          })}
        </View>
      </>)}
    </View>
  </Screen>;
}
