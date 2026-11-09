import { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { Button, Field, Notice, Screen, Touch, Txt } from '@/components/ui';
import { TitleHeader } from '@/components/title-header';
import { Icon } from '@/components/icon';
import { fonts } from '@/theme/tokens';
import { useHisaab } from '@/features/hisaab/provider';
import { ledgerTotals, timeline } from '@/features/hisaab/stats';
import { removePerson, renamePerson } from '@/features/hisaab/model';
import { formatRs, shortDate } from '@/features/hisaab/format';
import { DueTag, PersonAvatar, Sheet, useGate } from '@/features/hisaab/components/parts';
import { EntrySheet, ReturnSheet } from '@/features/hisaab/components/entry-sheet';
import { useHisaabColors } from '@/features/hisaab/components/palette';
import { remind } from '@/features/hisaab/whatsapp';

export default function HisaabPerson() {
  const hisaab = useHisaab(), gate = useGate(), { colors, h } = useHisaabColors();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [sheet, setSheet] = useState<'add' | 'credit' | 'debit' | 'menu' | null>(null), [error, setError] = useState('');
  const row = gate ? null : ledgerTotals(hisaab.store).rows.find(r => r.person.id === id);
  if (!gate && !row) return <Screen tab="Hisaab" decorated={false}><TitleHeader title="Debit / Credit" subtitle="Person not found" /><Notice>This person was removed.</Notice></Screen>;
  const items = row ? timeline(hisaab.store, row.person.id) : [];
  const settled = !!row && !row.open.length;
  return <Screen tab="Hisaab" decorated={false} footer={row && <View style={{ gap: 8 }}>
    {row.credit > 0 && <Button title="Mark returned" onPress={() => setSheet('credit')} />}
    {row.debit > 0 && <Button title="Mark paid back" onPress={() => setSheet('debit')} />}
    {row.credit > 0 && <Button title="Remind on WhatsApp" secondary onPress={() => void remind(row)?.catch(() => setError('WhatsApp couldn’t open.'))} />}
    <Button title="+ Add entry" secondary onPress={() => setSheet('add')} />
  </View>}>
    <View style={{ gap: 16 }}>
      <TitleHeader title="Debit / Credit" subtitle="Your record together" right={row ? <Touch label="More options" onPress={() => setSheet('menu')}><Icon name="more-vertical" size={22} /></Touch> : undefined} />
      {gate ?? (row && <>
        <View style={{ alignItems: 'center', gap: 8 }}>
          <PersonAvatar name={row.person.name} net={settled ? 0 : row.net} size={78} />
          <Txt variant="section" style={{ fontSize: 24 }}>{row.person.name}</Txt>
          {settled ? <Txt style={{ fontSize: 16, color: colors.secondary, fontFamily: fonts.semibold }}>Settled ✓</Txt>
            : <Txt style={{ fontFamily: fonts.display, fontSize: 24, color: row.net >= 0 ? h.credit : h.debit }}>{row.net >= 0 ? 'Credit' : 'Debit'} {formatRs(row.net)}</Txt>}
          {!settled && row.credit > 0 && row.debit > 0 && <Txt variant="small">Credit {formatRs(row.credit)} · Debit {formatRs(row.debit)}</Txt>}
          {!settled && row.due && <DueTag due={row.due} today={hisaab.today} />}
        </View>
        {!!error && <Notice error>{error}</Notice>}
        <View style={{ gap: 0 }}>
          {items.map((item, i) => {
            const credit = item.kind === 'credit', color = credit ? h.creditRing : h.debitRing;
            const text = item.type === 'entry' ? `${credit ? 'Lent' : 'Borrowed'} ${formatRs(item.amount)}` : `${credit ? 'Returned' : 'Paid back'} ${formatRs(item.amount)}`;
            return <View key={item.id + item.type} style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ alignItems: 'center', width: 16 }}>
                <View style={{ width: 12, height: 12, borderRadius: 6, marginTop: 6, backgroundColor: item.type === 'entry' ? color : colors.surface, borderWidth: 2, borderColor: color }} />
                {i < items.length - 1 && <View style={{ flex: 1, width: 2, backgroundColor: colors.border }} />}
              </View>
              <View style={{ flex: 1, paddingBottom: 16, gap: 2 }}>
                <Txt style={{ fontFamily: fonts.semibold, fontSize: 15, color: item.type === 'entry' ? (credit ? h.credit : h.debit) : colors.ink }}>{text} <Txt style={{ fontSize: 12, color: colors.secondary }}>· {credit ? 'Credit' : 'Debit'}</Txt></Txt>
                <Txt variant="small" style={{ fontSize: 13 }}>{[item.note, shortDate(item.date), item.type === 'entry' && item.due ? `due ${shortDate(item.due)}` : ''].filter(Boolean).join(' · ')}</Txt>
              </View>
            </View>;
          })}
        </View>
      </>)}
    </View>
    {row && sheet === 'add' && <EntrySheet person={row.person.id} onClose={() => setSheet(null)} />}
    {row && (sheet === 'credit' || sheet === 'debit') && <ReturnSheet person={row.person.id} kind={sheet} onClose={() => setSheet(null)} />}
    {row && sheet === 'menu' && <PersonMenu id={row.person.id} name={row.person.name} settled={settled} onClose={() => setSheet(null)} />}
  </Screen>;
}

function PersonMenu({ id, name, settled, onClose }: { id: string; name: string; settled: boolean; onClose: () => void }) {
  const hisaab = useHisaab();
  const [value, setValue] = useState(name), [error, setError] = useState(''), [confirm, setConfirm] = useState(false);
  return <Sheet visible title={name} onClose={onClose}>
    <Field label="Name" value={value} onChangeText={setValue} maxLength={40} error={error} />
    <Button title="Rename" onPress={() => void hisaab.update(s => renamePerson(s, id, value)).then(onClose, e => setError(e.message))} />
    {settled ? (confirm
      ? <><Notice error>Delete {name} and all of their history? This can’t be undone.</Notice><Button title="Delete" danger onPress={() => void hisaab.update(s => removePerson(s, id)).then(() => { onClose(); router.replace('/hisaab-ledger' as Href); }, e => setError(e.message))} /></>
      : <Button title="Delete person" secondary onPress={() => setConfirm(true)} />)
      : <Txt variant="small">You can delete {name} once everything is settled.</Txt>}
  </Sheet>;
}
