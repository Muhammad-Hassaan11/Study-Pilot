import { useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Switch, TextInput, View } from 'react-native';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Field, Notice, Screen, Touch, Txt } from '@/components/ui';
import { Icon } from '@/components/icon';
import { fonts, layout } from '@/theme/tokens';
import { useHisaab } from '@/features/hisaab/provider';
import { parseSpend, type ParsedItem } from '@/features/hisaab/parser';
import { useSmartSettings } from '@/features/smart/use-smart-settings';
import { useCategorySuggestion } from '@/features/hisaab/use-suggestion';
import { SHORT_NAME, canEditDate, goalSaved, learnWord, updateSettings } from '@/features/hisaab/model';
import { activeGoal, etaLine, frequentItems, streak, summary, week } from '@/features/hisaab/stats';
import { addDays, dayLabel, formatRs, isDate, longDate } from '@/features/hisaab/format';
import { CategoryBadge, DuskSky, GoalBadge } from '@/features/hisaab/components/art';
import { Bar, Chip, Receipt, Sheet, WeekBars, cardStyle, parseAmount, useGate } from '@/features/hisaab/components/parts';
import { useHisaabColors } from '@/features/hisaab/components/palette';

const textOf = (items: { label: string; amount: number | null }[]) => items.map(i => `${i.label}${i.amount ? ` ${i.amount}` : ''}`).join(', ');

export default function HisaabReport() {
  const gate = useGate(), { date } = useLocalSearchParams<{ date?: string }>();
  if (gate) return <Screen tab="Hisaab" decorated={false}>{gate}</Screen>;
  return <Report key={date ?? 'today'} />;
}

function Report() {
  const hisaab = useHisaab(), { colors, h } = useHisaabColors(), insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ date?: string }>();
  const today = hisaab.today, store = hisaab.store;
  const date = isDate(params.date) && params.date <= today && params.date >= store.setup!.startedOn ? params.date : today;
  const editable = canEditDate(date, today);
  const existing = useMemo(() => store.expenses.filter(e => e.date === date), [store.expenses, date]);
  // Categories the student picks are kept by the item's main word, so re-reading the text keeps them.
  const [learned, setLearned] = useState<Record<string, string>>(() => ({ ...store.settings.learned, ...Object.fromEntries(existing.map(e => [parseSpend(e.label, store.categories).items[0]?.word ?? '', e.category]).filter(([w]) => w)) }));
  const [text, setText] = useState(() => textOf(existing));
  const [parsedText, setParsedText] = useState(text);
  const [editing, setEditing] = useState<number | null>(null);
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ roundUp: number } | null>(null);
  const input = useRef<TextInput>(null);

  useEffect(() => { const t = setTimeout(() => setParsedText(text), 250); return () => clearTimeout(t); }, [text]);
  const parsed = useMemo(() => parseSpend(parsedText, store.categories, learned), [parsedText, store.categories, learned]);
  const invalid = parsed.items.some(i => i.error);
  // The safe amount at the start of the day, ignoring what this report replaces.
  const safe = useMemo(() => summary({ ...store, expenses: store.expenses.filter(e => e.date !== date), goalMoves: store.goalMoves.filter(m => !(m.kind === 'roundup' && m.date === date)) }, date)?.safeToday ?? 0, [store, date]);
  const yesterday = store.expenses.filter(e => e.date === addDays(date, -1));
  const quick = frequentItems(store, today);
  const starters = quick.length ? quick : [{ label: 'Chai', amount: 60 }, { label: 'Bus', amount: 50 }];
  const append = (piece: string) => setText(t => (t.trim() ? `${t.trim().replace(/,$/, '')}, ` : '') + piece);
  const catName = (id: string) => store.categories.find(c => c.id === id)?.name ?? 'Other';

  async function save(nothing: boolean) {
    setError('');
    if (!nothing && (invalid || !parsed.items.length) && !parsed.nothing) return;
    setBusy(true);
    try {
      const items = nothing || parsed.nothing ? [] : parsed.items.map(i => ({ label: i.label, amount: i.amount!, category: i.category }));
      // Remember the categories the student chose for new words.
      const taught = parsed.items.filter(i => i.word && learned[i.word] === i.category && parseSpend(`${i.word} 1`, store.categories, store.settings.learned).items[0]?.category !== i.category);
      if (taught.length) await hisaab.update(s => taught.reduce((acc, i) => learnWord(acc, i.word, i.category), s));
      setDone(await hisaab.saveReport(date, items, nothing || parsed.nothing));
    } catch (e) { setError(e instanceof Error ? e.message : 'Couldn’t save. Try again.'); } finally { setBusy(false); }
  }

  function editItem(index: number, next: { label: string; amount: number | null; category: string } | null) {
    const items = parsed.items.map(i => ({ label: i.label, amount: i.amount }));
    if (next) {
      items[index] = { label: next.label, amount: next.amount };
      const word = parseSpend(`${next.label} 1`, store.categories).items[0]?.word;
      if (word) setLearned(l => ({ ...l, [word]: next.category }));
    } else items.splice(index, 1);
    const value = textOf(items);
    setText(value); setParsedText(value); setEditing(null);
  }

  if (done) return <Done roundUp={done.roundUp} date={date} />;

  const footer = editable && <View style={{ gap: 8 }}>
    {!!error && <Notice error>{error}</Notice>}
    {parsed.tooMany && <Notice error>One report can hold up to 30 items.</Notice>}
    <Button title={date === today ? "Save tonight's report" : `Save ${dayLabel(date)}`} busy={busy} disabled={!parsed.nothing && (!parsed.items.length || invalid)} onPress={() => void save(false)} />
  </View>;

  return <View style={{ flex: 1, backgroundColor: colors.background }}>
    <KeyboardAvoidingView style={{ flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
        <View style={{ paddingTop: insets.top + 10, paddingHorizontal: layout.inset, paddingBottom: 54, minHeight: 230, overflow: 'hidden' }}>
          <DuskSky />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Touch label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/hisaab' as Href))} style={{ width: 44 }}><Icon name="back" size={22} color={h.onDusk} /></Touch>
            <View style={{ backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 }}><Txt style={{ fontSize: 13, fontFamily: fonts.semibold, color: h.duskChipInk }}>Safe to spend {formatRs(date === today ? hisaab.summary!.remainingToday : safe)}</Txt></View>
          </View>
          <Txt accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: 32, lineHeight: 40, color: h.onDusk, marginTop: 18, maxWidth: 230 }}>How did today go?</Txt>
          <Txt style={{ color: h.onDusk, opacity: 0.9, fontSize: 15, marginTop: 4 }}>{longDate(date)}</Txt>
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
            {Array.from({ length: 7 }, (_, i) => addDays(today, -i)).filter(d => d >= store.setup!.startedOn).map(d => <Touch key={d} label={`Report for ${dayLabel(d)}`} selected={d === date} onPress={() => router.setParams({ date: d })} style={{ minHeight: 30, borderRadius: 999, paddingHorizontal: 10, backgroundColor: d === date ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.18)' }}><Txt style={{ fontSize: 12, color: d === date ? h.duskChipInk : h.onDusk, fontFamily: fonts.medium }}>{d === today ? 'Today' : dayLabel(d).slice(0, 3)}</Txt></Touch>)}
          </View>
        </View>

        <View style={{ marginTop: -34, backgroundColor: colors.background, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: layout.inset, paddingTop: 18, gap: 18 }}>
          {!editable && <Notice>Reports older than 7 days can’t be changed.</Notice>}
          {(parsed.items.length > 0 || parsed.nothing) && <View style={cardStyle(colors)}>
            <Txt style={{ fontFamily: fonts.display, fontSize: 18, marginBottom: 6 }}>{parsed.nothing ? 'Nothing spent today 🙌' : `I found ${parsed.items.length} thing${parsed.items.length === 1 ? '' : 's'} · ${formatRs(parsed.total)}`}</Txt>
            {parsed.items.map((item, i) => <View key={i}><Touch disabled={!editable} label={`${item.label}, ${catName(item.category)}, ${item.amount ? formatRs(item.amount) : 'no amount'}. Edit`} onPress={() => setEditing(i)} style={{ borderRadius: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
                <Txt numberOfLines={2} style={{ flex: 1, fontSize: 15 }}>
                  {item.label} · <Txt style={{ fontSize: 15, color: item.uncertain ? colors.warningLabel : colors.ink, backgroundColor: item.uncertain ? colors.warningMuted : undefined }}>{item.uncertain ? 'Other ?' : catName(item.category)}</Txt> · {item.error === 'no-amount' ? <Txt style={{ fontSize: 15, color: colors.warningLabel, backgroundColor: colors.warningMuted }}>Add an amount</Txt> : item.error === 'range' ? <Txt style={{ fontSize: 15, color: colors.danger }}>Check amount</Txt> : formatRs(item.amount!)}
                </Txt>
                <CategoryBadge icon={store.categories.find(c => c.id === item.category)?.icon ?? 'dots'} name={catName(item.category)} size={30} />
              </View>
            </Touch>
              {editable && <RowSuggest item={item} onPick={category => editItem(i, { label: item.label, amount: item.amount, category })} />}
            </View>)}
          </View>}

          {editable && <>
            <View style={{ gap: 10 }}>
              <Txt variant="section" style={{ fontSize: 19 }}>Quick add</Txt>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {yesterday.length > 0 && <Chip tone="outline" onPress={() => append(textOf(yesterday))} label="Same as yesterday" style={{ borderColor: h.gaugeStart, minHeight: 40 }}>Same as yesterday</Chip>}
                {starters.map(q => <Chip key={q.label} tone="outline" onPress={() => append(`${q.label.toLowerCase()} ${q.amount}`)} label={`Add ${q.label}, ${formatRs(q.amount)}`} style={{ borderColor: h.gaugeStart, minHeight: 40 }}><Txt style={{ fontSize: 13, fontFamily: fonts.medium }}>{q.label} </Txt><Txt style={{ fontSize: 12, color: colors.secondary }}>Rs {q.amount}</Txt></Chip>)}
              </View>
            </View>
            <View style={{ gap: 10 }}>
              <Txt variant="section" style={{ fontSize: 19 }}>Categories</Txt>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
                {store.categories.filter(c => !c.hidden && c.id !== 'other').map(c => <Touch key={c.id} label={`Add to ${c.name}`} onPress={() => { append(`${(SHORT_NAME[c.id] ?? c.name).toLowerCase()} `); input.current?.focus(); }} style={{ alignItems: 'center', gap: 4, width: 62 }}>
                  <CategoryBadge icon={c.icon} name={c.name} size={50} />
                  <Txt numberOfLines={1} style={{ fontSize: 12 }}>{SHORT_NAME[c.id] ?? c.name}</Txt>
                </Touch>)}
              </ScrollView>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: 16, paddingLeft: 14 }}>
              <TextInput ref={input} value={text} onChangeText={setText} placeholder="chai 60, rickshaw 150, photocopy 40" placeholderTextColor={colors.secondary} accessibilityLabel="Today's spending in one line" multiline style={{ flex: 1, minHeight: 52, fontSize: 16, fontFamily: fonts.regular, color: colors.ink, paddingVertical: 12 }} />
              <Touch label="Speak instead: opens the keyboard so you can use its microphone" onPress={() => input.current?.focus()} style={{ width: 48 }}><Icon name="mic" size={20} color={colors.secondary} /></Touch>
            </View>
            <Touch label="I spent nothing today" onPress={() => void save(true)} style={{ alignSelf: 'center' }}><Txt style={{ color: colors.accent, fontFamily: fonts.semibold, fontSize: 14 }}>I spent nothing today</Txt></Touch>
          </>}
        </View>
      </ScrollView>
      {footer && <View style={{ paddingHorizontal: layout.inset, paddingTop: 8, paddingBottom: Math.max(insets.bottom, 14), backgroundColor: colors.background }}>{footer}</View>}
    </KeyboardAvoidingView>
    {editing !== null && parsed.items[editing] && <ItemSheet item={parsed.items[editing]} onClose={() => setEditing(null)} onSave={next => editItem(editing, next)} onDelete={() => editItem(editing, null)} />}
  </View>;
}

function ItemSheet({ item, onClose, onSave, onDelete }: { item: ParsedItem; onClose: () => void; onSave: (next: { label: string; amount: number | null; category: string }) => void; onDelete: () => void }) {
  const hisaab = useHisaab(), { colors } = useHisaabColors();
  const [label, setLabel] = useState(item.label), [amount, setAmount] = useState(item.amount ? String(item.amount) : ''), [category, setCategory] = useState(item.category);
  const [error, setError] = useState(''), [picked, setPicked] = useState(false), taken = useRef(''), smart = useSmartSettings();
  const { suggestion, record } = useCategorySuggestion({ title: label, amount: parseAmount(amount) || null, skip: picked, enabled: smart.value?.hisaab === true });
  const suggestedName = suggestion && hisaab.store.categories.find(c => c.id === suggestion.category)?.name;
  return <Sheet visible title="Edit item" onClose={onClose}>
    <Field label="What" value={label} onChangeText={setLabel} maxLength={40} />
    <Field label="Amount (Rs)" keyboardType="number-pad" value={amount} onChangeText={setAmount} error={error} />
    <Txt variant="label">Category</Txt>
    {!!suggestion && !!suggestedName && suggestion.category !== category && <Chip tone="outline" label={`Suggested category: ${suggestedName}. Tap to use it`} onPress={() => { setCategory(suggestion.category); taken.current = suggestion.category; record(label, suggestion.category); }} style={{ alignSelf: 'flex-start', minHeight: 40 }}>{`${suggestedName}?`}</Chip>}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {hisaab.store.categories.filter(c => !c.hidden || c.id === category).map(c => <Touch key={c.id} label={c.name} selected={c.id === category} onPress={() => { setCategory(c.id); setPicked(true); }} style={{ alignItems: 'center', width: 70, gap: 4, paddingVertical: 6, borderRadius: 14, borderWidth: 2, borderColor: c.id === category ? colors.accent : 'transparent' }}>
        <CategoryBadge icon={c.icon} name={c.name} size={40} /><Txt numberOfLines={1} style={{ fontSize: 11 }}>{SHORT_NAME[c.id] ?? c.name}</Txt>
      </Touch>)}
    </View>
    <Button title="Save" onPress={() => { const value = parseAmount(amount); if (!value || value > 1000000) return setError('Enter an amount from Rs 1 to Rs 1,000,000.'); if (!label.trim()) return setError('Say what it was.'); if (picked && taken.current !== category) record(label.trim(), category); onSave({ label: label.trim(), amount: value, category }); }} />
    <Button title="Delete item" secondary onPress={onDelete} />
  </Sheet>;
}

function RowSuggest({ item, onPick }: { item: ParsedItem; onPick: (category: string) => void }) {
  const hisaab = useHisaab(), smart = useSmartSettings();
  const { suggestion, record } = useCategorySuggestion({ title: item.label, amount: item.amount, enabled: smart.value?.hisaab === true });
  const name = suggestion && hisaab.store.categories.find(c => c.id === suggestion.category)?.name;
  if (!suggestion || !name || suggestion.category === item.category) return null;
  return <Chip tone="outline" label={`Suggested category for ${item.label}: ${name}. Tap to use it`} onPress={() => { record(item.label, suggestion.category); onPick(suggestion.category); }} style={{ alignSelf: 'flex-start', minHeight: 44, marginBottom: 6 }}>{`${name}?`}</Chip>;
}

function Done({ roundUp, date }: { roundUp: number; date: string }) {
  const hisaab = useHisaab(), { colors, h } = useHisaabColors();
  const store = hisaab.store, today = hisaab.today, report = store.reports[date];
  const s = summary(store, today)!, goal = activeGoal(store), days = streak(store, today), w = week(store, date);
  const spent = report?.total ?? 0, safe = report?.safeAtStart ?? 0, diff = safe - spent;
  const [error, setError] = useState('');
  return <Screen tab="Hisaab" decorated={false} footer={<Button title="Done" onPress={() => router.replace('/hisaab' as Href)} />}>
    <View style={{ gap: 18 }}>
      <Receipt title={date === today ? "Tonight's report" : `${dayLabel(date)} report`} footer={<View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <Txt style={{ fontSize: 13 }}>{date !== today ? 'Report saved' : s.tomorrow === null ? 'New cycle starts tomorrow' : `Tomorrow you can spend ${formatRs(s.tomorrow)}`}</Txt>
        {days > 0 && <Chip tone="orange" style={{ paddingVertical: 3 }}>{`🔥 ${days} day streak`}</Chip>}
      </View>}>
        <Txt style={{ fontFamily: fonts.display, fontSize: 21 }}>Spent {formatRs(spent)} · Safe {formatRs(safe)}</Txt>
        <Chip tone={diff > 0 ? 'mint' : diff < 0 ? 'red' : 'plain'}>{diff > 0 ? `Under by ${formatRs(diff)}` : diff < 0 ? `Over by ${formatRs(-diff)}` : 'Right on plan'}</Chip>
        {roundUp > 0 && goal && <Txt variant="small" style={{ fontSize: 13 }}>Round ups saved {formatRs(roundUp)} → {goal.name}</Txt>}
      </Receipt>

      <View style={{ gap: 8 }}>
        <Txt variant="section" style={{ fontSize: 19 }}>Saving for</Txt>
        {goal ? <Touch label={`Open goals. ${goal.name}, ${formatRs(goalSaved(store, goal.id))} of ${formatRs(goal.target)}`} onPress={() => router.push('/hisaab-goals' as Href)} style={[cardStyle(colors), { gap: 10 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><GoalBadge icon={goal.icon} /><View style={{ flex: 1 }}><Txt style={{ fontFamily: fonts.display, fontSize: 18 }}>{goal.name}</Txt><Txt variant="small" style={{ fontSize: 13 }}>{formatRs(goalSaved(store, goal.id))} of {formatRs(goal.target)}</Txt></View></View>
          <Bar pct={goalSaved(store, goal.id) / goal.target} color={colors.gold} height={8} />
          <Txt style={{ fontSize: 13 }}>{etaLine(goal, goalSaved(store, goal.id), today)}</Txt>
        </Touch> : <Touch label="Add a goal" onPress={() => router.push('/hisaab-goals' as Href)} style={cardStyle(colors)}><Txt style={{ fontSize: 14 }}>Saving for something? <Txt style={{ fontSize: 14, color: colors.accent, fontFamily: fonts.semibold }}>Add a goal</Txt></Txt></Touch>}
      </View>

      <View style={{ gap: 8 }}>
        <Txt variant="section" style={{ fontSize: 19 }}>Boosts</Txt>
        <View style={[cardStyle(colors), { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
          <View style={{ flex: 1 }}><Txt style={{ fontFamily: fonts.semibold, fontSize: 15 }}>Round ups</Txt><Txt variant="small" style={{ fontSize: 13 }}>{goal ? `spare change goes to your ${goal.name.toLowerCase()}` : 'Add a goal to use round ups'}</Txt></View>
          <Switch accessibilityLabel="Round ups" disabled={!goal} value={store.settings.roundUp.on && !!goal} onValueChange={on => void hisaab.update(st => updateSettings(st, { roundUp: { ...st.settings.roundUp, on } })).catch(e => setError(e.message))} trackColor={{ true: h.gaugeStart, false: colors.border }} thumbColor={colors.surface} />
        </View>
        {!!error && <Notice error>{error}</Notice>}
      </View>

      <View style={[cardStyle(colors), { gap: 12 }]}>
        <Txt variant="section" style={{ fontSize: 19 }}>This week</Txt>
        <WeekBars days={w.days} safe={s.safeToday} />
      </View>
    </View>
  </Screen>;
}
