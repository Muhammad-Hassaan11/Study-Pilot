import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Button, Notice, Screen, Touch, Txt } from '@/components/ui';
import { TitleHeader } from '@/components/title-header';
import { fonts } from '@/theme/tokens';
import { useHisaab } from '@/features/hisaab/provider';
import { ledgerTotals } from '@/features/hisaab/stats';
import type { LedgerKind } from '@/features/hisaab/model';
import { formatRs } from '@/features/hisaab/format';
import { remind } from '@/features/hisaab/whatsapp';
import { LedgerRow, PersonAvatar, cardStyle, useGate } from '@/features/hisaab/components/parts';
import { EntrySheet } from '@/features/hisaab/components/entry-sheet';
import { useHisaabColors } from '@/features/hisaab/components/palette';

export default function HisaabLedger() {
  const hisaab = useHisaab(), gate = useGate(), { colors, h } = useHisaabColors();
  const [filter, setFilter] = useState<LedgerKind | null>(null), [adding, setAdding] = useState(false), [error, setError] = useState('');
  const totals = gate ? null : ledgerTotals(hisaab.store);
  const rows = totals ? totals.rows.filter(r => !filter || (filter === 'credit' ? r.credit > 0 : r.debit > 0)) : [];
  const tile = (kind: LedgerKind) => {
    const credit = kind === 'credit', on = filter === kind, amount = credit ? totals!.credit : totals!.debit;
    return <Touch label={`${credit ? 'Credit, you will get' : 'Debit, you owe'} ${formatRs(amount)}. ${on ? 'Showing only these. Tap to show all' : 'Tap to show only these'}`} selected={on} onPress={() => setFilter(on ? null : kind)} style={{ flex: 1, borderRadius: 18, padding: 14, gap: 4, backgroundColor: credit ? h.creditSoft : h.debitSoft, borderWidth: 2, borderColor: on ? (credit ? h.creditRing : h.debitRing) : 'transparent' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Txt style={{ fontSize: 16, color: credit ? h.credit : h.debit }}>{credit ? '↓' : '↑'}</Txt><Txt style={{ fontFamily: fonts.semibold, fontSize: 15, color: credit ? h.credit : h.debit }}>{credit ? 'Credit' : 'Debit'}</Txt></View>
      <Txt variant="small" style={{ fontSize: 12 }}>{credit ? "You'll get" : 'You owe'}</Txt>
      <Txt style={{ fontFamily: fonts.display, fontSize: 22, color: credit ? h.credit : h.debit }}>{formatRs(amount)}</Txt>
    </Touch>;
  };
  return <Screen tab="Hisaab" decorated={false} footer={gate ? undefined : <Button title="+ Add entry" onPress={() => setAdding(true)} />}>
    <View style={{ gap: 16 }}>
      <TitleHeader title="Debit / Credit" subtitle="Money between you and friends" />
      {gate ?? (totals && <>
        <View style={{ flexDirection: 'row', gap: 10 }}>{tile('credit')}{tile('debit')}</View>
        {!!error && <Notice error>{error}</Notice>}
        {totals.rows.some(r => r.open.length) && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
          {totals.rows.filter(r => r.open.length).map(r => <Touch key={r.person.id} label={`Open ${r.person.name}`} onPress={() => router.push(`/hisaab-person?id=${r.person.id}` as Href)} style={{ alignItems: 'center', gap: 4, width: 58 }}><PersonAvatar name={r.person.name} net={r.net} size={50} /><Txt numberOfLines={1} style={{ fontSize: 12 }}>{r.person.name.split(' ')[0]}</Txt></Touch>)}
        </ScrollView>}
        {!totals.rows.length && <View style={cardStyle(colors)}>
          <Txt style={{ fontFamily: fonts.display, fontSize: 17 }}>Nothing yet</Txt>
          <Txt variant="muted" style={{ fontSize: 14 }}>Lent a friend money, or borrowed some? Add it here so nobody forgets. <Txt style={{ fontSize: 14, color: h.credit, fontFamily: fonts.semibold }}>Credit</Txt> = you’ll get it back. <Txt style={{ fontSize: 14, color: h.debit, fontFamily: fonts.semibold }}>Debit</Txt> = you owe it.</Txt>
        </View>}
        <View>{rows.map(r => <LedgerRow key={r.person.id} row={r} today={hisaab.today} onPress={() => router.push(`/hisaab-person?id=${r.person.id}` as Href)} onRemind={() => void remind(r)?.catch(() => setError('WhatsApp couldn’t open.'))} />)}</View>
        {filter && !rows.length && <Txt variant="muted">No open {filter} entries.</Txt>}
      </>)}
    </View>
    {adding && <EntrySheet onClose={() => setAdding(false)} />}
  </Screen>;
}
