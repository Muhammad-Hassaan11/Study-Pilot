import { useState } from 'react';
import { View } from 'react-native';
import { Button, Field, Notice, Touch, Txt } from '@/components/ui';
import { fonts } from '@/theme/tokens';
import { useHisaab } from '../provider';
import { addEntry, addPerson, addReturn, remaining, type LedgerKind } from '../model';
import { addDays, formatRs, isDate, shortDate } from '../format';
import { Choice, Sheet, parseAmount } from './parts';
import { useHisaabColors } from './palette';

const DUE = [['None', 0], ['Tomorrow', 1], ['In 3 days', 3], ['In a week', 7], ['In 2 weeks', 14]] as const;

// Add a Credit (I lent) or Debit (I borrowed) entry, for a new or existing person.
export function EntrySheet({ person, onClose }: { person?: string; onClose: () => void }) {
  const hisaab = useHisaab(), { colors, h } = useHisaabColors();
  const [kind, setKind] = useState<LedgerKind>('credit');
  const [who, setWho] = useState(person ?? ''), [name, setName] = useState('');
  const [amount, setAmount] = useState(''), [note, setNote] = useState('');
  const [due, setDue] = useState(0), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const people = hisaab.store.people;
  async function save() {
    setError('');
    const value = parseAmount(amount);
    if (!who && !name.trim()) return setError('Choose a person or type a name.');
    if (!value || value > 1000000) return setError('Enter an amount from Rs 1 to Rs 1,000,000.');
    setBusy(true);
    try {
      await hisaab.update(s => {
        const existing = who || s.people.find(p => p.name.toLowerCase() === name.trim().toLowerCase())?.id;
        const id = existing ?? hisaab.newId();
        const withPerson = existing ? s : addPerson(s, { id, name: name.trim() });
        return addEntry(withPerson, { id: hisaab.newId(), person: id, kind, amount: value, note: note.trim(), date: hisaab.today, ...(due ? { due: addDays(hisaab.today, due) } : {}), returns: [], createdAt: Date.now() });
      });
      onClose();
    } catch (e) { setError(e instanceof Error ? e.message : 'Couldn’t save. Try again.'); } finally { setBusy(false); }
  }
  return <Sheet visible title="Add entry" onClose={onClose}>
    <Choice label="Credit or Debit" value={kind} onChange={setKind} options={[{ value: 'credit', label: 'Credit — I lent', color: h.credit, bg: h.creditSoft }, { value: 'debit', label: 'Debit — I borrowed', color: h.debit, bg: h.debitSoft }]} />
    <Txt variant="small" style={{ fontSize: 13 }}>{kind === 'credit' ? 'Credit is money you will get back.' : 'Debit is money you have to pay back.'} It doesn’t change your budgets.</Txt>
    {!person && <>
      <Txt variant="label">Who</Txt>
      {people.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{people.map(p => <Touch key={p.id} label={p.name} selected={who === p.id} onPress={() => { setWho(who === p.id ? '' : p.id); setName(''); }} style={{ borderRadius: 999, paddingHorizontal: 14, backgroundColor: who === p.id ? colors.accent : colors.surface, borderWidth: 1, borderColor: who === p.id ? colors.accent : colors.border }}><Txt style={{ fontSize: 14, color: who === p.id ? colors.onAccent : colors.ink }}>{p.name}</Txt></Touch>)}</View>}
      {!who && <Field label={people.length ? 'Or a new name' : 'Name'} value={name} onChangeText={setName} placeholder="Ali" maxLength={40} />}
    </>}
    <Field label="Amount (Rs)" keyboardType="number-pad" value={amount} onChangeText={setAmount} placeholder="1500" />
    <Field label="For (optional)" value={note} onChangeText={setNote} placeholder="canteen" maxLength={60} />
    <Txt variant="label">Due</Txt>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{DUE.map(([label, days]) => <Touch key={label} label={`Due ${label}`} selected={due === days} onPress={() => setDue(days)} style={{ borderRadius: 999, paddingHorizontal: 12, backgroundColor: due === days ? colors.mint : colors.surface, borderWidth: 1, borderColor: due === days ? colors.accent : colors.border }}><Txt style={{ fontSize: 13, fontFamily: due === days ? fonts.semibold : fonts.regular }}>{label}{days ? ` · ${shortDate(addDays(hisaab.today, days))}` : ''}</Txt></Touch>)}</View>
    {!!error && <Notice error>{error}</Notice>}
    <Button title="Save" busy={busy} onPress={() => void save()} />
  </Sheet>;
}

// Mark money returned (Credit) or paid back (Debit), fully or in part.
export function ReturnSheet({ person, kind, onClose }: { person: string; kind: LedgerKind; onClose: () => void }) {
  const hisaab = useHisaab();
  const left = hisaab.store.ledger.filter(e => e.person === person && e.kind === kind).reduce((s, e) => s + remaining(e), 0);
  const [amount, setAmount] = useState(String(left)), [error, setError] = useState('');
  const date = hisaab.today;
  async function save() {
    const value = parseAmount(amount);
    if (!value) return setError('Enter an amount.');
    try { await hisaab.update(s => addReturn(s, person, kind, value, isDate(date) ? date : hisaab.today, hisaab.newId)); onClose(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Couldn’t save. Try again.'); }
  }
  return <Sheet visible title={kind === 'credit' ? 'Mark returned' : 'Mark paid back'} onClose={onClose}>
    <Txt variant="muted" style={{ fontSize: 14 }}>{formatRs(left)} is open. Change the amount for a part payment.</Txt>
    <Field label="Amount (Rs)" keyboardType="number-pad" value={amount} onChangeText={setAmount} error={error} />
    <Button title="Save" onPress={() => void save()} />
  </Sheet>;
}
