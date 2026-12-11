// Money saved card + "Didn't buy" form (spec mobile/025, requirements R-$1..R-$5, design.md §3.5).
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { useWardrobe } from './store';
import { addSaving, checkSaving, moneySaved, removeSaving, rupees } from './savings';
import { Btn, Card, Chip, Chips, Note, Press, T, W } from './ui';

export function MoneySavedCard({ compact = false }: { compact?: boolean }) {
  const w = useWardrobe(), s = w.store;
  const [range, setRange] = useState<'month' | 'all'>('month');
  const [open, setOpen] = useState(false), [what, setWhat] = useState(''), [price, setPrice] = useState(''), [look, setLook] = useState('');
  const [error, setError] = useState(''), [list, setList] = useState(false);
  const from = range === 'month' ? w.today.slice(0, 8) + '01' : '0000-01-01';
  const total = moneySaved(s.savings, from, w.today);
  const input = { borderWidth: 1, borderColor: W.border, borderRadius: 10, padding: 10, color: W.ink } as const;
  async function save() {
    const r = checkSaving(what, price, w.today);
    if (!r.ok) return setError(r.error);
    await w.update(x => addSaving(x, { id: w.newId(), ...r.value, ...(look ? { look } : {}) }));
    setWhat(''); setPrice(''); setLook(''); setError(''); setOpen(false);
  }
  return <Card>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <T weight="700">Money saved</T>
      {!compact ? <Chips><Chip label="This month" on={range === 'month'} onPress={() => setRange('month')} /><Chip label="All time" on={range === 'all'} onPress={() => setRange('all')} /></Chips> : null}
    </View>
    {total ? <>
      <T size={26} weight="800" color={W.teal}>{rupees(total.total)}</T>
      <T size={12} color={W.muted}>From {total.count} {total.count === 1 ? 'thing' : 'things'} you didn’t buy</T>
    </> : <T size={13} color={W.muted}>Log something you didn’t buy to start counting.</T>}
    {open ? <View style={{ gap: 8 }}>
      <TextInput value={what} onChangeText={setWhat} placeholder="What were you going to buy?" placeholderTextColor={W.muted} maxLength={60} accessibilityLabel="What you didn't buy" style={input} />
      <TextInput value={price} onChangeText={v => setPrice(v.replace(/[^\d]/g, ''))} placeholder="Price (PKR)" placeholderTextColor={W.muted} keyboardType="number-pad" maxLength={8} accessibilityLabel="Price" style={input} />
      {s.outfits.length ? <>
        <T size={12} color={W.muted}>Wore instead (optional)</T>
        <Chips>{s.outfits.slice(0, 10).map(o => <Chip key={o.id} label={o.name} on={look === o.id} onPress={() => setLook(look === o.id ? '' : o.id)} />)}</Chips>
      </> : null}
      {error ? <Note error>{error}</Note> : null}
      <View style={{ flexDirection: 'row', gap: 10 }}><View style={{ flex: 1 }}><Btn title="Save" onPress={() => void save()} /></View><View style={{ flex: 1 }}><Btn title="Cancel" kind="outline" onPress={() => { setOpen(false); setError(''); }} /></View></View>
    </View> : <Btn title="+ Didn’t buy" kind="outline" onPress={() => setOpen(true)} />}
    {!compact && s.savings.length ? <Press label={list ? 'Hide entries' : 'Show entries'} onPress={() => setList(!list)}><T size={12} color={W.teal}>{list ? 'Hide entries' : `Show ${s.savings.length} entries`}</T></Press> : null}
    {list ? s.savings.slice(0, 30).map(x => <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <T size={13} style={{ flex: 1 }} lines={1}>{x.what} · {x.date}</T><T size={13} weight="700">{rupees(x.price)}</T>
      <Press label={`Delete ${x.what}`} onPress={() => void w.update(st => removeSaving(st, x.id))}><T size={13} color={W.danger}>✕</T></Press>
    </View>) : null}
  </Card>;
}
