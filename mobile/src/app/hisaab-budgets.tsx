import { useState } from 'react';
import { View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Button, Field, Notice, Screen, Touch, Txt } from '@/components/ui';
import { TitleHeader } from '@/components/title-header';
import { fonts } from '@/theme/tokens';
import { useHisaab } from '@/features/hisaab/provider';
import { budgets, cycleOf, type BudgetRow } from '@/features/hisaab/stats';
import { canEditDate, removeExpense, saveCategories } from '@/features/hisaab/model';
import { dayLabel, formatRs } from '@/features/hisaab/format';
import { Gauge } from '@/features/hisaab/components/art';
import { BudgetLine, Sheet, parseAmount, useGate } from '@/features/hisaab/components/parts';
import { useHisaabColors } from '@/features/hisaab/components/palette';

export default function HisaabBudgets() {
  const hisaab = useHisaab(), gate = useGate(), { colors } = useHisaabColors();
  const [open, setOpen] = useState<string | null>(null);
  const s = hisaab.summary;
  const word = hisaab.store.setup?.frequency === 'weekly' ? 'week' : 'month';
  const rows = gate ? [] : budgets(hisaab.store, hisaab.today);
  const picked = rows.find(r => r.category.id === open);
  return <Screen tab="Hisaab" decorated={false}>
    <View style={{ gap: 16 }}>
      <TitleHeader title="Budgets" subtitle={s ? `${formatRs(s.spent)} of ${formatRs(s.money)} spent` : 'Your spending plan'} />
      {gate ?? <>
        <View style={{ alignItems: 'center' }}>
          <Gauge pct={s!.gaugePct} label={`${s!.gaugePct}% of this ${word}'s money spent, day ${s!.cycle.dayIndex} of ${s!.cycle.days}`} />
          <View style={{ marginTop: -78, alignItems: 'center' }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            <Txt style={{ fontFamily: fonts.display, fontSize: 40, lineHeight: 48 }}>{s!.gaugePct}%</Txt>
            <Txt variant="small" style={{ fontSize: 13 }}>of {word} spent, day {s!.cycle.dayIndex} of {s!.cycle.days}</Txt>
          </View>
        </View>
        <View style={{ marginTop: 10 }}>{rows.map(row => <BudgetLine key={row.category.id} row={row} onPress={() => setOpen(row.category.id)} />)}</View>
        <Touch label="Edit budgets" onPress={() => router.push('/hisaab-settings' as Href)} style={{ alignSelf: 'center' }}><Txt style={{ color: colors.accent, fontFamily: fonts.semibold }}>Edit budgets</Txt></Touch>
      </>}
    </View>
    {picked && <CategorySheet row={picked} onClose={() => setOpen(null)} />}
  </Screen>;
}

function CategorySheet({ row, onClose }: { row: BudgetRow; onClose: () => void }) {
  const hisaab = useHisaab(), { colors } = useHisaabColors();
  const { start, end } = cycleOf(hisaab.store.setup!, hisaab.today);
  const items = hisaab.store.expenses.filter(e => e.category === row.category.id && e.date >= start && e.date <= end).sort((a, b) => b.date.localeCompare(a.date));
  const [budget, setBudget] = useState(row.budget ? String(row.budget) : ''), [error, setError] = useState('');
  async function saveBudget() {
    const value = budget.trim() ? parseAmount(budget) : null;
    if (budget.trim() && !value) return setError('Enter an amount, or leave it empty for no budget.');
    try { await hisaab.update(s => saveCategories(s, s.categories.map(c => c.id === row.category.id ? { ...c, budget: value } : c))); onClose(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Couldn’t save. Try again.'); }
  }
  return <Sheet visible title={row.category.name} onClose={onClose}>
    <Field label="Budget this cycle (Rs)" keyboardType="number-pad" value={budget} onChangeText={setBudget} placeholder="No budget" error={error} />
    <Button title="Save budget" onPress={() => void saveBudget()} />
    <Txt variant="label">Spent this cycle · {formatRs(row.spent)}</Txt>
    {!items.length && <Txt variant="muted" style={{ fontSize: 14 }}>Nothing yet.</Txt>}
    {items.map(e => <View key={e.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: colors.border, paddingVertical: 8 }}>
      <View style={{ flex: 1 }}><Txt style={{ fontSize: 15 }}>{e.label}</Txt><Txt variant="small">{dayLabel(e.date)}</Txt></View>
      <Txt style={{ fontFamily: fonts.semibold }}>{formatRs(e.amount)}</Txt>
      {canEditDate(e.date, hisaab.today) && <Touch label={`Edit ${e.label} in its report`} onPress={() => { onClose(); router.push(`/hisaab-report?date=${e.date}` as Href); }}><Txt style={{ color: colors.accent, fontSize: 13, fontFamily: fonts.semibold }}>Edit</Txt></Touch>}
      {canEditDate(e.date, hisaab.today) && <Touch label={`Delete ${e.label}`} onPress={() => void hisaab.update(s => removeExpense(s, e.id)).catch(err => setError(err.message))}><Txt style={{ color: colors.danger, fontSize: 13, fontFamily: fonts.semibold }}>Delete</Txt></Touch>}
    </View>)}
    {!!error && <Notice error>{error}</Notice>}
  </Sheet>;
}
