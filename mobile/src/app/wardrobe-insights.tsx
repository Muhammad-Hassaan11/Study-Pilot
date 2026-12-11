// Wardrobe insights (spec mobile/025, FR-I1..I6). No invented money figures.
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useWardrobe } from '@/features/wardrobe/store';
import { costPerWear, groupCounts, leastWorn, mostWorn, outfitsCreated, unworn, versatility, wornColors } from '@/features/wardrobe/insights';
import { COLOR_SWATCHES } from '@/features/wardrobe/colors';
import { Btn, Card, Chip, Chips, Empty, Page, Photo, Press, T, W, nav } from '@/features/wardrobe/ui';
import { MoneySavedCard } from '@/features/wardrobe/money';

const swatch = (name: string) => COLOR_SWATCHES.find(([n]) => n === name)?.[1] ?? '#B9BEC4';

function Donut({ parts }: { parts: { name: string; share: number }[] }) {
  const r = 52, c = 2 * Math.PI * r;
  const lens = parts.map(p => c * p.share / 100);
  const starts = lens.map((_, i) => lens.slice(0, i).reduce((a, b) => a + b, 0));
  return <Svg width={130} height={130}>
    <Circle cx={65} cy={65} r={r} stroke={W.border} strokeWidth={16} fill="none" />
    {parts.map((p, i) => <Circle key={p.name} cx={65} cy={65} r={r} stroke={swatch(p.name)} strokeWidth={16} fill="none" strokeDasharray={`${lens[i]} ${c}`} strokeDashoffset={-starts[i]} transform="rotate(-90 65 65)" />)}
  </Svg>;
}

export default function WardrobeInsights() {
  const w = useWardrobe(), s = w.store;
  const [range, setRange] = useState<'month' | 'all'>('month');
  const from = range === 'month' ? w.today.slice(0, 8) + '01' : '0000-01-01';
  const colors = useMemo(() => wornColors(s, from, w.today), [s, from, w.today]);
  const monthStart = Date.parse(w.today.slice(0, 8) + '01T00:00:00');
  const created = outfitsCreated(s, monthStart);
  // Outfits created per week of this month, for the small trend line.
  const weeks = [0, 1, 2, 3, 4].map(k => s.outfits.filter(o => o.createdAt >= monthStart + k * 7 * 864e5 && o.createdAt < monthStart + (k + 1) * 7 * 864e5).length);
  const max = Math.max(1, ...weeks);
  const top = mostWorn(s.items), bottom = leastWorn(s.items), idle = unworn(s.items, w.today), cpw = costPerWear(s.items);
  const versatile = useMemo(() => versatility(s.items).slice(0, 3).filter(v => v.outfits > 0), [s.items]);
  const counts = groupCounts(s.items);

  if (!s.items.length) return <Page title="Wardrobe insights"><Empty title="No insights yet" text="Add clothes and mark outfits as worn to see your patterns." action={<Btn title="Add item" onPress={nav.add} />} /></Page>;
  return <Page title="Wardrobe insights">
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><T weight="700">Most worn colours</T><Chips><Chip label="This month" on={range === 'month'} onPress={() => setRange('month')} /><Chip label="All time" on={range === 'all'} onPress={() => setRange('all')} /></Chips></View>
      {colors.total ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <Donut parts={colors.colors} />
        <View style={{ flex: 1, gap: 6 }}>{colors.colors.map(c => <View key={c.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: swatch(c.name) }} /><T style={{ flex: 1 }}>{c.name}</T><T weight="700">{c.share}%</T></View>)}</View>
      </View> : <T color={W.muted} size={13}>Mark outfits as worn to see your colours.</T>}
    </Card>
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <Card style={{ flex: 1 }}>
        <T weight="700">Outfits created</T><T size={26} weight="800" color={W.teal}>{created}</T><T size={12} color={W.muted}>This month</T>
        <Svg width={120} height={40}><Path d={weeks.map((v, i) => `${i ? 'L' : 'M'}${i * 28 + 4} ${36 - v / max * 30}`).join(' ')} stroke={W.teal} strokeWidth={2.5} fill="none" /></Svg>
      </Card>
      <Card style={{ flex: 1 }}>
        <T weight="700">Your wardrobe</T>
        {(Object.entries(counts) as [string, number][]).map(([g, n]) => <View key={g} style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T size={12} color={W.muted}>{g}</T><T size={12} weight="700">{n}</T></View>)}
      </Card>
    </View>
    <Card>
      <T weight="700">Wear frequency · top 5</T>
      {top.length ? top.map(i => <Press key={i.id} label={`Open ${i.name}`} onPress={() => nav.item(i.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Photo item={i} size={42} radius={10} /><View style={{ flex: 1, gap: 4 }}><T size={13} lines={1}>{i.name}</T><View style={{ height: 6, borderRadius: 3, backgroundColor: W.tealSoft }}><View style={{ height: 6, borderRadius: 3, backgroundColor: W.teal, width: `${i.wornCount / top[0].wornCount * 100}%` }} /></View></View><T size={12} weight="700">{i.wornCount}×</T>
      </Press>) : <T size={13} color={W.muted}>Nothing worn yet.</T>}
      {bottom.length ? <T size={12} color={W.muted}>Least worn: {bottom.map(i => i.name).join(', ')}</T> : null}
    </Card>
    {idle.length ? <Card>
      <T weight="700">Not worn in 60+ days</T>
      {idle.slice(0, 5).map(i => <View key={i.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Photo item={i} size={42} radius={10} /><T style={{ flex: 1 }} lines={1}>{i.name}</T><Btn title="Make an outfit" kind="outline" onPress={() => nav.outfit({ items: i.id })} /></View>)}
    </Card> : null}
    {versatile.length ? <Card><T weight="700">Most versatile</T>{versatile.map(v => <T key={v.item.id} size={13}>{v.item.name} · works in {v.outfits} outfits</T>)}</Card> : null}
    <MoneySavedCard />
    <Card>
      <T weight="700">Cost per wear</T>
      {cpw.length ? cpw.slice(0, 5).map(c => <View key={c.item.id} style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T size={13} lines={1} style={{ flex: 1 }}>{c.item.name}</T><T size={13} weight="700">PKR {c.perWear.toLocaleString('en-US')} / wear</T></View>)
        : <T size={13} color={W.muted}>Add prices to items to see cost per wear. Nothing is estimated without your prices.</T>}
      {cpw.length ? <T size={11} color={W.muted}>From prices you added.</T> : null}
    </Card>
  </Page>;
}
