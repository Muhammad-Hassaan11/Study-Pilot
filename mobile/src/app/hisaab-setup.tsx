import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Button, Field, Notice, Screen, Touch, Txt } from '@/components/ui';
import { TitleHeader } from '@/components/title-header';
import { fonts } from '@/theme/tokens';
import { useHisaab } from '@/features/hisaab/provider';
import { DEFAULT_CATEGORIES, MAX_AMOUNT, MAX_GOAL, completeSetup, suggestedBudget, type Category, type Frequency, type Goal, type GoalIcon } from '@/features/hisaab/model';
import { cycleOf } from '@/features/hisaab/stats';
import { WEEKDAYS, formatRs, shortDate } from '@/features/hisaab/format';
import { CategoryBadge, Gullak, GoalBadge } from '@/features/hisaab/components/art';
import { Choice, parseAmount, useGate } from '@/features/hisaab/components/parts';
import { useHisaabColors } from '@/features/hisaab/components/palette';

const newGoal = (fields: Omit<Goal, 'createdAt' | 'active'>): Goal => ({ ...fields, active: true, createdAt: Date.now() });
const STEPS = ['How much pocket money do you get?', 'When does it come?', 'Plan your categories.', 'Saving for something?'];

export default function HisaabSetup() {
  const hisaab = useHisaab(), gate = useGate(false), { colors } = useHisaabColors();
  const [step, setStep] = useState(0);
  const [allowanceText, setAllowanceText] = useState('');
  const [frequency, setFrequency] = useState<Frequency>('monthly');
  const [payday, setPayday] = useState(1);
  const [openingText, setOpeningText] = useState('');
  const [budgets, setBudgets] = useState<Record<string, string>>({});
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const [goalName, setGoalName] = useState(''), [goalIcon, setGoalIcon] = useState<GoalIcon>('piggy'), [goalTarget, setGoalTarget] = useState(''), [goalMonthly, setGoalMonthly] = useState('');
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);

  const allowance = parseAmount(allowanceText) ?? 0;
  const opening = openingText.trim() ? parseAmount(openingText) : null;
  const preview = allowance ? cycleOf({ allowance, frequency, payday, startedOn: hisaab.today }, hisaab.today) : null;

  function next() {
    setError('');
    if (step === 0) {
      if (!(allowance >= 1 && allowance <= MAX_AMOUNT)) return setError('Enter an amount from Rs 1 to Rs 1,000,000.');
      setBudgets(Object.fromEntries(DEFAULT_CATEGORIES.map(c => [c.id, suggestedBudget(allowance, c.share)?.toString() ?? ''])));
    }
    if (step === 1 && openingText.trim() && (opening === null || opening < 0 || opening > MAX_AMOUNT)) return setError('Enter how much is left, or leave it empty.');
    if (step === 2) for (const c of DEFAULT_CATEGORIES) if (budgets[c.id]?.trim() && !parseAmount(budgets[c.id])) return setError(`Check the ${c.name} budget.`);
    setStep(s => s + 1);
  }

  async function finish(withGoal: boolean) {
    setError('');
    let goal: Goal | undefined;
    if (withGoal) {
      const target = parseAmount(goalTarget), monthly = goalMonthly.trim() ? parseAmount(goalMonthly) : null;
      if (!goalName.trim()) return setError('Give your goal a name.');
      if (!target || target > MAX_GOAL) return setError('Enter a target amount.');
      if (goalMonthly.trim() && !monthly) return setError('Check the monthly amount.');
      goal = newGoal({ id: hisaab.newId(), name: goalName.trim().slice(0, 40), icon: goalIcon, target, monthly });
    }
    const categories: Category[] = DEFAULT_CATEGORIES.map(({ share: _share, ...c }) => ({ ...c, budget: parseAmount(budgets[c.id] ?? '') || null, hidden: !!hidden[c.id] && c.id !== 'other' }));
    setBusy(true);
    try {
      await hisaab.update(s => completeSetup(s, { allowance, frequency, payday, startedOn: hisaab.today, ...(opening !== null && opening !== allowance ? { opening } : {}) }, categories, goal));
      router.replace('/hisaab' as never);
    } catch (e) { setError(e instanceof Error ? e.message : 'Couldn’t save. Try again.'); } finally { setBusy(false); }
  }

  const footer = !gate && <View style={{ gap: 10 }}>
    {!!error && <Notice error>{error}</Notice>}
    {step < 3 ? <Button title={step === 2 ? 'Next' : 'Continue'} onPress={next} /> : <><Button title="Start Hisaab" busy={busy} onPress={() => void finish(!!goalName.trim() || !!goalTarget.trim())} /><Button title="Skip" secondary disabled={busy} onPress={() => void finish(false)} /></>}
    {step === 2 && <Button title="Skip budgets" secondary onPress={() => { setBudgets({}); setStep(3); }} />}
  </View>;

  return <Screen tab="Hisaab" decorated={false} footer={footer || undefined}>
    <View style={{ gap: 16 }}>
      <TitleHeader title="Hisaab" subtitle="Your pocket money, planned." onBack={step ? () => setStep(s => s - 1) : undefined} />
      {gate ?? <>
        <View style={{ flexDirection: 'row', gap: 6 }} accessibilityLabel={`Step ${step + 1} of 4`}>{STEPS.map((_, i) => <View key={i} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: i <= step ? colors.accent : colors.border }} />)}</View>
        {step === 0 && <Gullak level={0.72} size={150} coin={1} coinOnMount label="A glass gullak, ready to plan your money" />}
        <Txt variant="section" accessibilityRole="header" style={{ fontSize: 22 }}>{STEPS[step]}</Txt>

        {step === 0 && <View style={{ gap: 14 }}>
          <Field label="Allowance (Rs)" keyboardType="number-pad" value={allowanceText} onChangeText={setAllowanceText} placeholder="15000" autoFocus />
          <Choice label="How often" value={frequency} onChange={v => { setFrequency(v); setPayday(v === 'monthly' ? 1 : 1); }} options={[{ value: 'monthly', label: 'Monthly' }, { value: 'weekly', label: 'Weekly' }]} />
        </View>}

        {step === 1 && <View style={{ gap: 14 }}>
          {frequency === 'monthly'
            ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{Array.from({ length: 28 }, (_, i) => i + 1).map(d => <Touch key={d} label={`Day ${d}`} selected={payday === d} onPress={() => setPayday(d)} style={{ width: '12.5%', flexGrow: 1, alignItems: 'center', borderRadius: 10, backgroundColor: payday === d ? colors.accent : colors.surface, borderWidth: 1, borderColor: payday === d ? colors.accent : colors.border }}><Txt style={{ color: payday === d ? colors.onAccent : colors.ink, fontFamily: fonts.medium }}>{d}</Txt></Touch>)}</View>
            : <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{WEEKDAYS.map((name, d) => <Touch key={name} label={name} selected={payday === d} onPress={() => setPayday(d)} style={{ flexGrow: 1, paddingHorizontal: 10, alignItems: 'center', borderRadius: 10, backgroundColor: payday === d ? colors.accent : colors.surface, borderWidth: 1, borderColor: payday === d ? colors.accent : colors.border }}><Txt style={{ color: payday === d ? colors.onAccent : colors.ink, fontFamily: fonts.medium }}>{name.slice(0, 3)}</Txt></Touch>)}</View>}
          {frequency === 'monthly' && <Txt variant="small">Pick 28 for end-of-month pay.</Txt>}
          {preview && <Notice>Your next payday is {shortDate(preview.nextPayday)}.</Notice>}
          <Field label="How much of it is left right now? (optional)" keyboardType="number-pad" value={openingText} onChangeText={setOpeningText} placeholder={allowance ? String(allowance) : ''} hint="Leave empty if you just got your pocket money." />
        </View>}

        {step === 2 && <View style={{ gap: 10 }}>
          <Txt variant="muted" style={{ fontSize: 14 }}>Suggested budgets for {formatRs(allowance)}. Change, clear, or hide any of them.</Txt>
          {DEFAULT_CATEGORIES.filter(c => c.id !== 'other').map(c => <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, opacity: hidden[c.id] ? 0.5 : 1 }}>
            <CategoryBadge icon={c.icon} name={c.name} size={40} />
            <Txt style={{ flex: 1, fontFamily: fonts.semibold, fontSize: 15 }}>{c.name}</Txt>
            <TextInput accessibilityLabel={`${c.name} budget`} keyboardType="number-pad" value={budgets[c.id] ?? ''} onChangeText={t => setBudgets(b => ({ ...b, [c.id]: t }))} placeholder="No budget" placeholderTextColor={colors.secondary} editable={!hidden[c.id]} style={{ width: 110, minHeight: 44, borderWidth: 1, borderColor: colors.border, borderRadius: 11, paddingHorizontal: 12, fontSize: 16, fontFamily: fonts.regular, color: colors.ink, backgroundColor: colors.surface }} />
            <Touch label={hidden[c.id] ? `Show ${c.name}` : `Hide ${c.name}`} onPress={() => setHidden(h => ({ ...h, [c.id]: !h[c.id] }))}><Txt variant="small" style={{ color: colors.accent, fontFamily: fonts.semibold }}>{hidden[c.id] ? 'Show' : 'Hide'}</Txt></Touch>
          </View>)}
        </View>}

        {step === 3 && <View style={{ gap: 14 }}>
          <Txt variant="muted" style={{ fontSize: 14 }}>Optional. You can add goals later too.</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{(['piggy', 'laptop', 'phone', 'bike', 'plane', 'gift', 'book', 'star'] as GoalIcon[]).map(i => <Touch key={i} label={`Icon ${i}`} selected={goalIcon === i} onPress={() => setGoalIcon(i)} style={{ borderRadius: 18, borderWidth: 2, borderColor: goalIcon === i ? colors.gold : 'transparent' }}><GoalBadge icon={i} size={44} /></Touch>)}</View>
          <Field label="Goal" value={goalName} onChangeText={setGoalName} placeholder="New laptop" maxLength={40} />
          <Field label="Target (Rs)" keyboardType="number-pad" value={goalTarget} onChangeText={setGoalTarget} placeholder="60000" />
          <Field label="Save each month (Rs, optional)" keyboardType="number-pad" value={goalMonthly} onChangeText={setGoalMonthly} placeholder="4200" />
        </View>}
      </>}
    </View>
  </Screen>;
}
