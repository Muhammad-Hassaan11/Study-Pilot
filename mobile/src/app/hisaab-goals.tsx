import { useState } from 'react';
import { View } from 'react-native';
import { Button, Field, Notice, Screen, Touch, Txt } from '@/components/ui';
import { TitleHeader } from '@/components/title-header';
import { fonts } from '@/theme/tokens';
import { useHisaab } from '@/features/hisaab/provider';
import { GOAL_ICONS, MAX_GOAL, MAX_GOALS, addGoal, addIncome, finishGoal, goalSaved, moveGoalMoney, removeGoal, setActiveGoal, updateGoal, type Goal, type GoalIcon } from '@/features/hisaab/model';
import { cycleOf, etaLine } from '@/features/hisaab/stats';
import { formatRs } from '@/features/hisaab/format';
import { GoalBadge } from '@/features/hisaab/components/art';
import { Bar, Chip, Sheet, cardStyle, parseAmount, useGate } from '@/features/hisaab/components/parts';
import { useHisaabColors } from '@/features/hisaab/components/palette';

type Mode = { kind: 'new' } | { kind: 'edit'; goal: Goal } | { kind: 'add' | 'take'; goal: Goal } | { kind: 'delete'; goal: Goal };

export default function HisaabGoals() {
  const hisaab = useHisaab(), gate = useGate(), { colors } = useHisaabColors();
  const [mode, setMode] = useState<Mode | null>(null), [error, setError] = useState('');
  const goals = hisaab.store.goals, open = goals.filter(g => !g.doneAt), done = goals.filter(g => g.doneAt);
  const run = (change: Parameters<typeof hisaab.update>[0]) => hisaab.update(change).catch(e => setError(e instanceof Error ? e.message : 'Couldn’t save. Try again.'));
  return <Screen tab="Hisaab" decorated={false} footer={gate ? undefined : <Button title="+ New goal" disabled={open.length >= MAX_GOALS} onPress={() => setMode({ kind: 'new' })} />}>
    <View style={{ gap: 16 }}>
      <TitleHeader title="Goals" subtitle="What you're saving for" />
      {gate ?? <>
        {!!error && <Notice error>{error}</Notice>}
        {open.length >= MAX_GOALS && <Notice>You can save for up to {MAX_GOALS} goals at a time.</Notice>}
        {!goals.length && <View style={cardStyle(colors)}><Txt style={{ fontFamily: fonts.display, fontSize: 17 }}>Start a goal</Txt><Txt variant="muted" style={{ fontSize: 14 }}>A laptop, a trip, a gift. Add money whenever you like, or turn on round ups.</Txt></View>}
        {open.map(goal => {
          const saved = goalSaved(hisaab.store, goal.id);
          return <View key={goal.id} style={[cardStyle(colors), { gap: 10 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <GoalBadge icon={goal.icon} />
              <View style={{ flex: 1, gap: 2, alignItems: 'flex-start' }}><Txt style={{ fontFamily: fonts.display, fontSize: 18 }}>{goal.name}</Txt><Txt variant="small" style={{ fontSize: 13 }}>{formatRs(saved)} of {formatRs(goal.target)}</Txt>{goal.active && <Chip tone="gold" style={{ paddingVertical: 1, paddingHorizontal: 8 }}>Round ups go here</Chip>}</View>
            </View>
            <Bar pct={saved / goal.target} color={colors.gold} height={8} />
            <Txt style={{ fontSize: 13 }}>{etaLine(goal, saved, hisaab.today)}</Txt>
            {saved >= goal.target && <Notice>Goal reached! 🎉 Mark it done when you buy it.</Notice>}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Chip tone="mint" onPress={() => setMode({ kind: 'add', goal })} label={`Add money to ${goal.name}`}>Add money</Chip>
              {saved > 0 && <Chip onPress={() => setMode({ kind: 'take', goal })} label={`Take money out of ${goal.name}`}>Take out</Chip>}
              <Chip onPress={() => setMode({ kind: 'edit', goal })} label={`Edit ${goal.name}`}>Edit</Chip>
              {!goal.active && <Chip onPress={() => void run(s => setActiveGoal(s, goal.id))} label={`Make ${goal.name} active`}>Make active</Chip>}
              <Chip onPress={() => void run(s => finishGoal(s, goal.id, Date.now()))} label={`Mark ${goal.name} done`}>Mark done</Chip>
              <Chip tone="red" onPress={() => setMode({ kind: 'delete', goal })} label={`Delete ${goal.name}`}>Delete</Chip>
            </View>
          </View>;
        })}
        {done.length > 0 && <View style={{ gap: 8 }}>
          <Txt variant="section" style={{ fontSize: 19 }}>Completed</Txt>
          {done.map(goal => <View key={goal.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 }}>
            <GoalBadge icon={goal.icon} size={40} />
            <View style={{ flex: 1 }}><Txt style={{ fontFamily: fonts.semibold }}>{goal.name} 🎉</Txt><Txt variant="small">{formatRs(goalSaved(hisaab.store, goal.id))} saved · {new Date(goal.doneAt!).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</Txt></View>
          </View>)}
        </View>}
      </>}
    </View>
    {mode && (mode.kind === 'new' || mode.kind === 'edit') && <GoalSheet goal={mode.kind === 'edit' ? mode.goal : undefined} onClose={() => setMode(null)} />}
    {mode && (mode.kind === 'add' || mode.kind === 'take') && <MoneySheet goal={mode.goal} out={mode.kind === 'take'} onClose={() => setMode(null)} />}
    {mode?.kind === 'delete' && <DeleteSheet goal={mode.goal} onClose={() => setMode(null)} />}
  </Screen>;
}

function GoalSheet({ goal, onClose }: { goal?: Goal; onClose: () => void }) {
  const hisaab = useHisaab(), { colors } = useHisaabColors();
  const [name, setName] = useState(goal?.name ?? ''), [icon, setIcon] = useState<GoalIcon>(goal?.icon ?? 'piggy');
  const [target, setTarget] = useState(goal ? String(goal.target) : ''), [monthly, setMonthly] = useState(goal?.monthly ? String(goal.monthly) : '');
  const [error, setError] = useState('');
  const t = parseAmount(target), m = monthly.trim() ? parseAmount(monthly) : null;
  const preview = t && name.trim() ? etaLine({ id: '', name, icon, target: t, monthly: m, active: false, createdAt: 0 }, goal ? goalSaved(hisaab.store, goal.id) : 0, hisaab.today) : '';
  async function save() {
    if (!name.trim()) return setError('Give your goal a name.');
    if (!t || t > MAX_GOAL) return setError('Enter a target amount.');
    if (monthly.trim() && !m) return setError('Check the monthly amount.');
    try {
      await hisaab.update(s => goal ? updateGoal(s, goal.id, { name: name.trim().slice(0, 40), icon, target: t, monthly: m }) : addGoal(s, { id: hisaab.newId(), name: name.trim().slice(0, 40), icon, target: t, monthly: m, active: false, createdAt: Date.now() }));
      onClose();
    } catch (e) { setError(e instanceof Error ? e.message : 'Couldn’t save. Try again.'); }
  }
  return <Sheet visible title={goal ? 'Edit goal' : 'New goal'} onClose={onClose}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{GOAL_ICONS.map(i => <Touch key={i} label={`Icon ${i}`} selected={icon === i} onPress={() => setIcon(i)} style={{ borderRadius: 18, borderWidth: 2, borderColor: icon === i ? colors.gold : 'transparent' }}><GoalBadge icon={i} size={42} /></Touch>)}</View>
    <Field label="Goal" value={name} onChangeText={setName} placeholder="New laptop" maxLength={40} />
    <Field label="Target (Rs)" keyboardType="number-pad" value={target} onChangeText={setTarget} placeholder="60000" />
    <Field label="Save each month (Rs, optional)" keyboardType="number-pad" value={monthly} onChangeText={setMonthly} placeholder="4200" />
    {!!preview && <Notice>{preview}</Notice>}
    {!!error && <Notice error>{error}</Notice>}
    <Button title="Save goal" onPress={() => void save()} />
  </Sheet>;
}

function MoneySheet({ goal, out, onClose }: { goal: Goal; out: boolean; onClose: () => void }) {
  const hisaab = useHisaab();
  const [amount, setAmount] = useState(''), [error, setError] = useState('');
  async function save() {
    const value = parseAmount(amount);
    if (!value) return setError('Enter an amount.');
    try { await hisaab.update(s => moveGoalMoney(s, { id: hisaab.newId(), goal: goal.id, amount: out ? -value : value, date: hisaab.today, kind: 'manual' })); onClose(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Couldn’t save. Try again.'); }
  }
  return <Sheet visible title={out ? `Take out of ${goal.name}` : `Add to ${goal.name}`} onClose={onClose}>
    <Txt variant="muted" style={{ fontSize: 14 }}>{out ? 'This goes back to your free money for this cycle.' : 'This comes out of your free money for this cycle. It is not counted as spending.'}</Txt>
    <Field label="Amount (Rs)" keyboardType="number-pad" value={amount} onChangeText={setAmount} autoFocus error={error} />
    <Button title={out ? 'Take out' : 'Add money'} onPress={() => void save()} />
  </Sheet>;
}

function DeleteSheet({ goal, onClose }: { goal: Goal; onClose: () => void }) {
  const hisaab = useHisaab(), saved = goalSaved(hisaab.store, goal.id);
  const [error, setError] = useState('');
  async function remove() {
    // Money still in the goal goes back to free money today. Removing the goal drops its moves, which
    // returns this cycle's part; money set aside in earlier cycles comes back as income today.
    try {
      await hisaab.update(s => {
        const { start, end } = cycleOf(s.setup!, hisaab.today);
        const thisCycle = s.goalMoves.reduce((sum, m) => m.goal === goal.id && m.date >= start && m.date <= end ? sum + m.amount : sum, 0);
        const earlier = saved - thisCycle, next = removeGoal(s, goal.id);
        return earlier > 0 ? addIncome(next, { id: hisaab.newId(), date: hisaab.today, label: `Back from ${goal.name}`.slice(0, 40), amount: earlier }) : next;
      });
      onClose();
    } catch (e) { setError(e instanceof Error ? e.message : 'Couldn’t save. Try again.'); }
  }
  return <Sheet visible title={`Delete ${goal.name}?`} onClose={onClose}>
    <Txt variant="muted" style={{ fontSize: 14 }}>{saved > 0 ? `${formatRs(saved)} saved here will move back to your free money.` : 'This removes the goal.'}</Txt>
    {!!error && <Notice error>{error}</Notice>}
    <Button title="Delete goal" danger onPress={() => void remove()} />
    <Button title="Keep it" secondary onPress={onClose} />
  </Sheet>;
}
