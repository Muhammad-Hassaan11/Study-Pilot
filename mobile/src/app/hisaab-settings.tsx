import { useState, type ReactNode } from 'react';
import { Switch, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Button, Field, Notice, Screen, Touch, Txt } from '@/components/ui';
import { TitleHeader } from '@/components/title-header';
import { Icon } from '@/components/icon';
import { fonts } from '@/theme/tokens';
import { useHisaab } from '@/features/hisaab/provider';
import { useNotifications } from '@/features/rooms/notifications';
import { MAX_AMOUNT, MAX_CATEGORIES, addIncome, changePlan, forgetWord, moveCategory, removeIncome, saveCategories, updateSettings, type Category, type Frequency } from '@/features/hisaab/model';
import { budgetTotal, cycleOf, planOn } from '@/features/hisaab/stats';
import { WEEKDAYS, clockLabel, formatRs, shortDate } from '@/features/hisaab/format';
import { CategoryBadge } from '@/features/hisaab/components/art';
import { Choice, Sheet, cardStyle, parseAmount, useGate } from '@/features/hisaab/components/parts';
import { useHisaabColors } from '@/features/hisaab/components/palette';

const TIMES = ['19:00', '20:00', '21:00', '22:00', '23:00'];

export default function HisaabSettings() {
  const gate = useGate();
  return <Screen tab="Hisaab" decorated={false}>
    <View style={{ gap: 18 }}>
      <TitleHeader title="Settings" subtitle="Hisaab" />
      {gate ?? <Body />}
    </View>
  </Screen>;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const { colors } = useHisaabColors();
  return <View style={{ gap: 10 }}><Txt variant="section" style={{ fontSize: 19 }}>{title}</Txt><View style={[cardStyle(colors), { gap: 12 }]}>{children}</View></View>;
}

function Body() {
  const hisaab = useHisaab(), notifications = useNotifications(), { colors, h } = useHisaabColors();
  const store = hisaab.store, setup = store.setup!, today = hisaab.today;
  const plan = planOn(setup, today), cycle = cycleOf(setup, today);
  const [error, setError] = useState('');
  const [allowance, setAllowance] = useState(String(plan.allowance)), [frequency, setFrequency] = useState<Frequency>(plan.frequency), [payday, setPayday] = useState(plan.payday), [now, setNow] = useState(false);
  const [incomeLabel, setIncomeLabel] = useState(''), [incomeAmount, setIncomeAmount] = useState('');
  const [category, setCategory] = useState<Category | 'new' | null>(null), [erasing, setErasing] = useState(false);
  const run = (change: Parameters<typeof hisaab.update>[0]) => hisaab.update(change).then(() => setError(''), e => setError(e instanceof Error ? e.message : 'Couldn’t save. Try again.'));
  const incomes = store.incomes.filter(i => i.date >= cycle.start && i.date <= cycle.end);
  const total = budgetTotal(store), learned = Object.entries(store.settings.learned);
  const visible = store.categories.filter(c => !c.hidden).length;

  function savePlan() {
    const value = parseAmount(allowance);
    if (!value || value > MAX_AMOUNT) return setError('Enter an allowance from Rs 1 to Rs 1,000,000.');
    void run(s => changePlan(s, { allowance: value, frequency, payday: frequency === 'monthly' ? Math.min(28, Math.max(1, payday)) : Math.min(6, payday) }, now ? null : cycle.nextPayday));
  }
  function move(index: number, by: number) {
    const list = [...store.categories], [item] = list.splice(index, 1);
    list.splice(index + by, 0, item);
    void run(s => saveCategories(s, list));
  }

  return <>
    {!!error && <Notice error>{error}</Notice>}
    <Section title="Allowance">
      <Field label="Amount (Rs)" keyboardType="number-pad" value={allowance} onChangeText={setAllowance} />
      <Choice label="How often" value={frequency} onChange={v => { setFrequency(v); setPayday(1); }} options={[{ value: 'monthly', label: 'Monthly' }, { value: 'weekly', label: 'Weekly' }]} />
      <Txt variant="label">Payday</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {(frequency === 'monthly' ? Array.from({ length: 28 }, (_, i) => i + 1) : [0, 1, 2, 3, 4, 5, 6]).map(d => <Touch key={d} label={frequency === 'monthly' ? `Day ${d}` : WEEKDAYS[d]} selected={payday === d} onPress={() => setPayday(d)} style={{ minWidth: 44, paddingHorizontal: 8, alignItems: 'center', borderRadius: 10, backgroundColor: payday === d ? colors.accent : colors.surface, borderWidth: 1, borderColor: payday === d ? colors.accent : colors.border }}><Txt style={{ color: payday === d ? colors.onAccent : colors.ink, fontSize: 14 }}>{frequency === 'monthly' ? d : WEEKDAYS[d].slice(0, 3)}</Txt></Touch>)}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Txt style={{ flex: 1, fontSize: 14 }}>Apply to this cycle too</Txt><Switch accessibilityLabel="Apply to this cycle too" value={now} onValueChange={setNow} trackColor={{ true: h.gaugeStart, false: colors.border }} thumbColor={colors.surface} /></View>
      {setup.pending && <Notice>From {shortDate(setup.pending.from)}: {formatRs(setup.pending.allowance)} {setup.pending.frequency}.</Notice>}
      <Button title="Save allowance" onPress={savePlan} />
    </Section>

    <Section title="Extra income">
      <Txt variant="muted" style={{ fontSize: 13 }}>One-off money this cycle, like Eid money or a gift.</Txt>
      {incomes.map(i => <View key={i.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Txt style={{ flex: 1, fontSize: 15 }}>{i.label || 'Extra'} · {shortDate(i.date)}</Txt><Txt style={{ fontFamily: fonts.semibold }}>{formatRs(i.amount)}</Txt><Touch label={`Delete ${i.label}`} onPress={() => void run(s => removeIncome(s, i.id))}><Icon name="trash" size={18} color={colors.danger} /></Touch></View>)}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><Field label="What" value={incomeLabel} onChangeText={setIncomeLabel} placeholder="Eid money" maxLength={40} /></View>
        <View style={{ width: 120 }}><Field label="Rs" keyboardType="number-pad" value={incomeAmount} onChangeText={setIncomeAmount} placeholder="2000" /></View>
      </View>
      <Button title="Add income" secondary onPress={() => { const value = parseAmount(incomeAmount); if (!value) return setError('Enter the extra amount.'); void run(s => addIncome(s, { id: hisaab.newId(), date: today, label: incomeLabel.trim().slice(0, 40), amount: value })).then(() => { setIncomeLabel(''); setIncomeAmount(''); }); }} />
    </Section>

    <Section title="Categories">
      {total > plan.allowance && <Notice error>Your budgets add up to {formatRs(total)}, more than your {formatRs(plan.allowance)} allowance.</Notice>}
      {store.categories.map((c, i) => <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, opacity: c.hidden ? 0.5 : 1 }}>
        <CategoryBadge icon={c.icon} name={c.name} size={38} />
        <Touch label={`Edit ${c.name}`} onPress={() => setCategory(c)} style={{ flex: 1, alignItems: 'flex-start' }}><Txt style={{ fontSize: 15, fontFamily: fonts.semibold }}>{c.name}</Txt><Txt variant="small">{c.hidden ? 'Hidden' : c.budget ? `Budget ${formatRs(c.budget)}` : 'No budget'}</Txt></Touch>
        <Touch label={`Move ${c.name} up`} disabled={i === 0} onPress={() => move(i, -1)} style={{ opacity: i === 0 ? 0.3 : 1, alignItems: 'center' }}><Txt style={{ fontSize: 16 }}>↑</Txt></Touch>
        <Touch label={`Move ${c.name} down`} disabled={i === store.categories.length - 1} onPress={() => move(i, 1)} style={{ opacity: i === store.categories.length - 1 ? 0.3 : 1, alignItems: 'center' }}><Txt style={{ fontSize: 16 }}>↓</Txt></Touch>
      </View>)}
      <Button title="+ Add category" secondary disabled={visible >= MAX_CATEGORIES} onPress={() => setCategory('new')} />
    </Section>

    <Section title="Evening reminder">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Txt style={{ flex: 1, fontSize: 15 }}>Remind me to do my report</Txt><Switch accessibilityLabel="Evening reminder" value={store.settings.reminder.on} onValueChange={on => void run(s => updateSettings(s, { reminder: { ...s.settings.reminder, on } }))} trackColor={{ true: h.gaugeStart, false: colors.border }} thumbColor={colors.surface} /></View>
      {store.settings.reminder.on && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{TIMES.map(t => <Touch key={t} label={clockLabel(t)} selected={store.settings.reminder.time === t} onPress={() => void run(s => updateSettings(s, { reminder: { on: true, time: t } }))} style={{ paddingHorizontal: 12, borderRadius: 999, backgroundColor: store.settings.reminder.time === t ? colors.mint : colors.surface, borderWidth: 1, borderColor: store.settings.reminder.time === t ? colors.accent : colors.border }}><Txt style={{ fontSize: 13 }}>{clockLabel(t)}</Txt></Touch>)}</View>}
      {store.settings.reminder.on && notifications.ready && notifications.permission !== 'granted' && <Touch label="Turn on notifications" onPress={() => router.push('/notification-settings' as Href)}><Txt variant="small" style={{ color: colors.danger }}>Notifications are off for StudyPilot. Tap to turn them on.</Txt></Touch>}
    </Section>

    <Section title="Boosts">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><View style={{ flex: 1 }}><Txt style={{ fontSize: 15 }}>Round ups</Txt><Txt variant="small">Spare change from each report goes to your active goal.</Txt></View><Switch accessibilityLabel="Round ups" value={store.settings.roundUp.on} onValueChange={on => void run(s => updateSettings(s, { roundUp: { ...s.settings.roundUp, on } }))} trackColor={{ true: h.gaugeStart, false: colors.border }} thumbColor={colors.surface} /></View>
      {store.settings.roundUp.on && <Choice label="Round to" value={store.settings.roundUp.step} onChange={step => void run(s => updateSettings(s, { roundUp: { on: true, step } }))} options={[{ value: 10, label: 'Rs 10' }, { value: 50, label: 'Rs 50' }, { value: 100, label: 'Rs 100' }]} />}
    </Section>

    <Section title="Learned words">
      {!learned.length && <Txt variant="muted" style={{ fontSize: 14 }}>When you change an item’s category, Hisaab remembers the word here.</Txt>}
      {learned.map(([word, cat]) => <View key={word} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Txt style={{ flex: 1, fontSize: 15 }}>{word} → {store.categories.find(c => c.id === cat)?.name ?? 'Other'}</Txt><Touch label={`Forget ${word}`} onPress={() => void run(s => forgetWord(s, word))}><Icon name="close" size={16} color={colors.secondary} /></Touch></View>)}
    </Section>

    <Notice>Saved privately on this device. It won’t appear on your other devices yet.</Notice>
    <Button title="Erase Hisaab data" danger onPress={() => setErasing(true)} />

    {category && <CategorySheet category={category === 'new' ? null : category} onClose={() => setCategory(null)} />}
    {erasing && <Sheet visible title="Erase Hisaab data?" onClose={() => setErasing(false)}>
      <Txt variant="muted" style={{ fontSize: 14 }}>This permanently removes your allowance, every report, budget, goal, and Debit / Credit entry from this device. It can’t be undone.</Txt>
      <Button title="Erase everything" danger onPress={() => void hisaab.erase().then(() => router.replace('/hisaab-setup' as Href), e => setError(e.message))} />
      <Button title="Keep my data" secondary onPress={() => setErasing(false)} />
    </Sheet>}
  </>;
}

function CategorySheet({ category, onClose }: { category: Category | null; onClose: () => void }) {
  const hisaab = useHisaab(), { colors } = useHisaabColors(), store = hisaab.store;
  const [name, setName] = useState(category?.name ?? ''), [budget, setBudget] = useState(category?.budget ? String(category.budget) : ''), [hidden, setHidden] = useState(category?.hidden ?? false);
  const [moveTo, setMoveTo] = useState<string | null>(null), [error, setError] = useState('');
  const used = category ? store.expenses.some(e => e.category === category.id) : false;
  async function save() {
    const value = budget.trim() ? parseAmount(budget) : null;
    if (!name.trim()) return setError('Enter a name.');
    if (budget.trim() && !value) return setError('Enter a budget, or leave it empty.');
    if (store.categories.some(c => c.id !== category?.id && c.name.toLowerCase() === name.trim().toLowerCase())) return setError('You already have a category with that name.');
    const next: Category = category ? { ...category, name: name.trim().slice(0, 30), budget: value, hidden: category.id === 'other' ? false : hidden } : { id: hisaab.newId(), name: name.trim().slice(0, 30), icon: 'letter', budget: value, hidden: false, builtin: false };
    try { await hisaab.update(s => saveCategories(s, category ? s.categories.map(c => c.id === category.id ? next : c) : [...s.categories.slice(0, -1), next, ...s.categories.slice(-1)])); onClose(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Couldn’t save. Try again.'); }
  }
  async function remove() {
    if (!category) return;
    try {
      await hisaab.update(s => {
        const moved = used && moveTo ? moveCategory(s, category.id, moveTo) : s;
        return saveCategories(moved, moved.categories.filter(c => c.id !== category.id));
      });
      onClose();
    } catch (e) { setError(e instanceof Error ? e.message : 'Couldn’t save. Try again.'); }
  }
  return <Sheet visible title={category ? `Edit ${category.name}` : 'New category'} onClose={onClose}>
    <Field label="Name" value={name} onChangeText={setName} maxLength={30} />
    <Field label="Budget per cycle (Rs)" keyboardType="number-pad" value={budget} onChangeText={setBudget} placeholder="No budget" />
    {category && category.id !== 'other' && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Txt style={{ flex: 1, fontSize: 15 }}>Hide this category</Txt><Switch accessibilityLabel="Hide this category" value={hidden} onValueChange={setHidden} /></View>}
    {hidden && <Txt variant="small">Hidden categories keep their spending, and it still counts.</Txt>}
    {!!error && <Notice error>{error}</Notice>}
    <Button title="Save" onPress={() => void save()} />
    {category && !category.builtin && <>
      {used && <><Txt variant="label">Move its spending to</Txt><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{store.categories.filter(c => c.id !== category.id).map(c => <Touch key={c.id} label={c.name} selected={moveTo === c.id} onPress={() => setMoveTo(c.id)} style={{ paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: moveTo === c.id ? colors.accent : colors.border, backgroundColor: moveTo === c.id ? colors.mint : colors.surface }}><Txt style={{ fontSize: 13 }}>{c.name}</Txt></Touch>)}</View></>}
      <Button title="Delete category" danger disabled={used && !moveTo} onPress={() => void remove()} />
    </>}
  </Sheet>;
}
