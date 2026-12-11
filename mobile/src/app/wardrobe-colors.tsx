// Colour check (spec mobile/025, FR-C1..C3). Offline rules, no AI.
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useWardrobe } from '@/features/wardrobe/store';
import { checkColors } from '@/features/wardrobe/colors';
import { slotOf } from '@/features/wardrobe/model';
import { Btn, Card, Empty, Note, Page, Photo, Press, ScoreRing, T, W, nav } from '@/features/wardrobe/ui';

export default function WardrobeColors() {
  const w = useWardrobe(), s = w.store;
  const [ids, setIds] = useState<string[]>([]);
  const chosen = ids.map(id => s.items.find(i => i.id === id)!).filter(Boolean);
  const check = checkColors(chosen.map(i => i.colorHex));
  const toggle = (id: string) => setIds(ids.includes(id) ? ids.filter(x => x !== id) : ids.length < 4 ? [...ids, id] : ids);
  // FR-C3: for a clash, suggest an owned neutral in the same slot as the second clashing item.
  const fix = check.clash ? (() => {
    const bad = chosen[check.clash![1]];
    return s.items.find(i => i.id !== bad.id && slotOf(i.category) === slotOf(bad.category) && checkColors(chosen.filter(c => c.id !== bad.id).map(c => c.colorHex).concat(i.colorHex)).type !== 'clash');
  })() : undefined;

  return <Page title="Colour check">
    {!s.items.length ? <Empty title="No clothes yet" text="Add a few items to check colour combinations." action={<Btn title="Add item" onPress={nav.add} />} /> : <>
      <T color={W.muted}>Pick 2–4 items</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
        {s.items.map(i => <Press key={i.id} label={`${ids.includes(i.id) ? 'Remove' : 'Add'} ${i.name}`} onPress={() => toggle(i.id)} style={{ alignItems: 'center', gap: 4, width: 76, opacity: ids.length >= 4 && !ids.includes(i.id) ? 0.4 : 1 }}>
          <View style={{ borderRadius: 16, borderWidth: 3, borderColor: ids.includes(i.id) ? W.teal : 'transparent' }}><Photo item={i} size={66} /></View>
          <T size={11} lines={1}>{i.name}</T>
        </Press>)}
      </ScrollView>
      {chosen.length >= 2 ? <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <ScoreRing score={check.score} size={72} />
          <View style={{ flex: 1, gap: 4 }}>
            <T weight="700" size={16}>Harmony {check.score}/10</T>
            <T size={13} color={W.muted}>Contrast: {check.contrast} · {check.type[0].toUpperCase() + check.type.slice(1)}</T>
          </View>
        </View>
        <View style={{ flexDirection: 'row' }}>{chosen.map((i, n) => <View key={i.id} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: i.colorHex, marginLeft: n ? -12 : 0, borderWidth: 2, borderColor: '#FFFFFF' }} accessibilityLabel={i.colorName} />)}</View>
        <T>{check.explanation}</T>
        {check.clash ? <Note error>{chosen[check.clash[0]].colorName} + {chosen[check.clash[1]].colorName} clash.{fix ? ` Try your ${fix.name} instead.` : ' A neutral piece would fix it.'}</Note> : null}
        <Btn title="See it on my model" kind="outline" onPress={() => nav.outfit({ items: ids.join(',') })} />
      </Card> : <Note>Pick at least two items to see how they go together.</Note>}
    </>}
  </Page>;
}
