import { useState } from 'react';
import { View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Notice, Screen, Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { fonts } from '@/theme/tokens';
import { useHisaab } from '@/features/hisaab/provider';
import { activeGoal, fillLevel, lastCycle, lastDays, missedDays, streak } from '@/features/hisaab/stats';
import { WEEKDAYS, dayLabel, formatRs, localMinutes, shortDate, weekday } from '@/features/hisaab/format';
import { markCycleSeen, moveGoalMoney } from '@/features/hisaab/model';
import { CategoryBadge, Gullak } from '@/features/hisaab/components/art';
import { Chip, Shortcuts, cardStyle, useGate } from '@/features/hisaab/components/parts';
import { useHisaabColors } from '@/features/hisaab/components/palette';

export default function Hisaab() {
  const gate = useGate();
  const [error, setError] = useState('');
  return <Screen tab="Hisaab" decorated={false}>
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
        <Touch label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/workspace'))} style={{ width: 44, alignItems: 'flex-start' }}><Icon name="back" size={22} /></Touch>
        <View style={{ flex: 1, alignItems: 'center', paddingTop: 4 }}>
          <Txt variant="title" accessibilityRole="header" style={{ fontSize: 28, lineHeight: 34 }}>Hisaab</Txt>
          <Txt variant="muted" style={{ fontSize: 14 }}>Your pocket money, planned.</Txt>
        </View>
        <View style={{ width: 44 }} />
      </View>
      {gate ?? <Body setError={setError} />}
      {!!error && <Notice error>{error}</Notice>}
    </View>
  </Screen>;
}

function Body({ setError }: { setError: (m: string) => void }) {
    const hisaab = useHisaab(), { colors, h } = useHisaabColors();
    const s = hisaab.summary!, store = hisaab.store, today = hisaab.today;
    const report = store.reports[today], days = streak(store, today);
    const over = s.free < 0, evening = localMinutes(hisaab.zone) >= 17 * 60;
    const prev = lastCycle(store, today), goal = activeGoal(store);
    const showNewCycle = !!prev && store.seenCycle !== s.cycle.start;
    const missed = !report && days === 0 ? missedDays(store, today) : [];
    const cycleWord = store.setup?.frequency === 'weekly' ? 'week' : 'month';
    // The gullak looks worried when the money has run out, calm when spending is ahead of plan,
    // and drops a coin in whenever a report or a savings move is added.
    const mood = over ? 'worried' : (s.pace !== null && s.pace < 0) || s.spentToday > s.safeToday ? 'calm' : 'happy';
    const coins = Object.keys(store.reports).length + store.goalMoves.length;
    const open = (date?: string) => router.push((date ? `/hisaab-report?date=${date}` : '/hisaab-report') as Href);

    async function moveLeftover() {
      if (!prev || !goal) return;
      try { await hisaab.update(st => markCycleSeen(moveGoalMoney(st, { id: hisaab.newId(), goal: goal.id, amount: prev.left, date: today, kind: 'leftover' }), s.cycle.start)); }
      catch (e) { setError(e instanceof Error ? e.message : 'Couldn’t save. Try again.'); }
    }

    return <>
      <Gullak level={fillLevel(s)} mood={mood} coin={coins} label={over ? `Your gullak is empty. You are ${formatRs(-s.free)} over until ${shortDate(s.cycle.nextPayday)}.` : `Your gullak is ${Math.round(fillLevel(s) * 100)}% full.`} />
      <View style={{ alignItems: 'center', gap: 2, marginTop: -6 }}>
        <Txt accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: 36, lineHeight: 44, color: over ? colors.danger : colors.ink }}>{over ? `${formatRs(-s.free)} over` : formatRs(s.free)}</Txt>
        <Txt variant="muted" style={{ fontSize: 15 }}>{over ? 'until' : 'free to spend until'} {shortDate(s.cycle.nextPayday)}</Txt>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 8 }}>
        <Chip tone="plain"><Txt style={{ fontSize: 13 }}>☀️ </Txt><Txt style={{ fontSize: 13, fontFamily: fonts.semibold }}>{formatRs(s.remainingToday)}</Txt><Txt style={{ fontSize: 13 }}> safe today</Txt></Chip>
        {s.pace !== null && <Chip tone={s.pace >= 0 ? 'mint' : 'amber'}>{s.pace >= 0 ? `▲ ${formatRs(s.pace)} under plan` : `▼ ${formatRs(-s.pace)} over plan`}</Chip>}
      </View>

      {showNewCycle && prev && <View style={{ backgroundColor: colors.goldSoft, borderRadius: 18, padding: 16, gap: 10, borderWidth: 1, borderColor: colors.goldLine }}>
        <Txt style={{ fontFamily: fonts.display, fontSize: 17 }}>New {cycleWord} 🎉</Txt>
        <Txt style={{ fontSize: 14 }}>{prev.left > 0 ? `You saved ${formatRs(prev.left)} last ${cycleWord}.` : prev.left < 0 ? `Last ${cycleWord} went ${formatRs(-prev.left)} over. Fresh start!` : `Last ${cycleWord} ended right on plan.`}</Txt>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {prev.left > 0 && goal && <Chip tone="gold" onPress={() => void moveLeftover()} label={`Move ${formatRs(prev.left)} to ${goal.name}`}><Txt style={{ fontSize: 13, fontFamily: fonts.semibold, color: colors.warningLabel }}>Move {formatRs(prev.left)} to {goal.name}</Txt></Chip>}
          <Chip onPress={() => void hisaab.update(st => markCycleSeen(st, s.cycle.start)).catch(() => {})} label="Dismiss">Dismiss</Chip>
        </View>
      </View>}

      <View style={{ backgroundColor: colors.accent, borderRadius: 20, padding: 18, gap: 8 }}>
        {report ? <>
          <Txt style={{ fontFamily: fonts.display, fontSize: 19, color: colors.onAccent }}>Report done ✓</Txt>
          <Txt style={{ fontSize: 14, color: colors.onAccent }}>Spent {formatRs(report.total)} today{days > 1 ? ` · 🔥 ${days} day streak` : ''}</Txt>
          <Touch label="Edit tonight's report" onPress={() => open()} style={{ alignSelf: 'flex-start' }}><Txt style={{ color: colors.gold, fontFamily: fonts.semibold, fontSize: 14 }}>Edit</Txt></Touch>
        </> : <>
          <Txt style={{ fontFamily: fonts.display, fontSize: 19, color: colors.onAccent }}>{evening ? `Day's done${hisaab.firstName ? `, ${hisaab.firstName}` : ''}? 🌙` : 'Spent something today?'}</Txt>
          <Txt style={{ fontSize: 14, color: colors.onAccent, opacity: 0.85 }}>Tell me today’s spending in one line.</Txt>
          <Touch label={evening ? "Do tonight's report" : 'Add spending'} onPress={() => open()} style={{ backgroundColor: colors.surface, borderRadius: 14, minHeight: 48, alignItems: 'center', marginTop: 6 }}>
            <Txt style={{ fontFamily: fonts.semibold, fontSize: 15, color: colors.ink }}>{evening ? "Do tonight's report 🔥" : 'Add spending'}</Txt>
            {days >= 2 && <View accessibilityLabel={`${days} day streak`} style={{ position: 'absolute', right: -6, top: -8, minWidth: 22, height: 22, borderRadius: 11, backgroundColor: h.streak, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 }}><Txt style={{ fontSize: 11, color: h.onDusk, fontFamily: fonts.bold }}>{days}</Txt></View>}
          </Touch>
        </>}
      </View>

      {missed.length > 0 && <View style={{ gap: 8 }}>
        <Txt style={{ fontSize: 14, fontFamily: fonts.semibold }}>Welcome back! Add the days you missed</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{missed.map(d => <Chip key={d} onPress={() => open(d)} label={`Add ${dayLabel(d)}`}>{dayLabel(d)}</Chip>)}</View>
      </View>}

      <Shortcuts />

      <LastDays open={open} />
    </>;
  }

// "Last 3 days": a tile per day, then each day's entries. Tapping a tile shows only that day.
function LastDays({ open }: { open: (date?: string) => void }) {
  const hisaab = useHisaab(), { colors, h } = useHisaabColors();
  const [shown, setShown] = useState(true);
  const [pick, setPick] = useState<string | null>(null);
  const today = hisaab.today, days = lastDays(hisaab.store, today);
  const total = days.reduce((a, d) => a + d.spent, 0);
  const name = (date: string, i: number) => i === 0 ? 'Today' : i === 1 ? 'Yesterday' : WEEKDAYS[weekday(date)];
  const entryWord = (n: number) => `${n} ${n === 1 ? 'entry' : 'entries'}`;
  return <View style={{ gap: 10 }}>
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
      <Touch label={shown ? 'Hide last 3 days' : 'Show last 3 days'} onPress={() => setShown(v => !v)} style={{ flexShrink: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Txt variant="section" style={{ fontSize: 19 }}>Last 3 days</Txt>
          <View style={{ transform: [{ rotate: shown ? '0deg' : '-90deg' }] }}><Icon name="down" size={18} color={colors.secondary} /></View>
        </View>
        <Txt variant="small" style={{ fontSize: 13 }}>{formatRs(total)} spent</Txt>
      </Touch>
      {shown && <Touch label="All entries" onPress={() => router.push('/hisaab-week' as Href)}><Txt style={{ fontSize: 14, fontFamily: fonts.semibold, color: colors.accent }}>All entries</Txt></Touch>}
    </View>
    {shown && <>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {days.map((d, i) => {
          const on = pick === d.date;
          return <Touch key={d.date} label={`${name(d.date, i)}, ${formatRs(d.spent)} spent, ${d.count ? entryWord(d.count) : 'nothing yet'}`} onPress={() => setPick(on ? null : d.date)}
            style={{ flex: 1, padding: 12, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: on ? colors.ink : colors.border, alignItems: 'flex-start', gap: 2 }}>
            <Txt variant="small" numberOfLines={1} style={{ fontSize: 12.5, fontFamily: fonts.semibold }}>{name(d.date, i)}</Txt>
            <Txt numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: fonts.display, fontSize: 18 }}>{formatRs(d.spent)}</Txt>
            <Txt variant="small" numberOfLines={1} style={{ fontSize: 11.5 }}>{d.count ? entryWord(d.count) : 'Nothing yet'}</Txt>
          </Touch>;
        })}
      </View>
      <View style={[cardStyle(colors), { paddingVertical: 4, paddingHorizontal: 0 }]}>
        {days.map((d, i) => ({ d, i })).filter(({ d }) => !pick || d.date === pick).map(({ d, i }, k) => {
          const list = pick ? d.entries : d.entries.slice(0, 5);
          return <View key={d.date} style={{ borderTopWidth: k ? 1 : 0, borderTopColor: colors.border }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 }}>
              <Txt variant="small" style={{ fontSize: 12.5, fontFamily: fonts.semibold }}>{name(d.date, i)}, {shortDate(d.date)}</Txt>
              <Txt variant="small" style={{ fontSize: 13, fontFamily: fonts.semibold }}>{d.spent ? `− ${formatRs(d.spent)}` : formatRs(0)}</Txt>
            </View>
            {list.length ? list.map(e => <Touch key={e.id} label={`${e.label}, ${e.kind === 'income' ? 'money in' : e.category?.name ?? 'Other'}, ${formatRs(e.amount)}`} onPress={() => open(d.date)}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 8 }}>
                {e.kind === 'income'
                  ? <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: h.creditSoft, alignItems: 'center', justifyContent: 'center' }}><Icon name="wallet" size={20} color={h.credit} /></View>
                  : <CategoryBadge icon={e.category?.icon ?? 'dots'} name={e.category?.name ?? 'Other'} size={40} />}
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Txt numberOfLines={1} style={{ fontSize: 15, fontFamily: fonts.semibold }}>{e.label}</Txt>
                  <Txt variant="small" numberOfLines={1} style={{ fontSize: 12.5 }}>{e.kind === 'income' ? 'Money in' : e.category?.name ?? 'Other'}</Txt>
                </View>
                <Txt style={{ fontFamily: fonts.semibold, fontSize: 15, color: e.kind === 'income' ? colors.success : colors.ink }}>{e.kind === 'income' ? `+ ${formatRs(e.amount)}` : `− ${formatRs(e.amount)}`}</Txt>
              </View>
            </Touch>)
              : <Touch label={`Nothing logged ${name(d.date, i).toLowerCase()}. Add an expense`} onPress={() => open(d.date)} style={{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: 12 }}>
                <Txt variant="small" style={{ fontSize: 13.5 }}>Nothing logged. <Txt style={{ fontSize: 13.5, fontFamily: fonts.semibold, color: colors.accent }}>Add an expense</Txt></Txt>
              </Touch>}
            {!pick && d.entries.length > 5 && <Touch label={`Show all ${d.entries.length}`} onPress={() => setPick(d.date)} style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
              <Txt style={{ fontSize: 13.5, fontFamily: fonts.semibold, color: colors.accent }}>Show all {d.entries.length}</Txt>
            </Touch>}
          </View>;
        })}
      </View>
    </>}
  </View>;
}
