// Outfit details / build your own (spec mobile/025, FR-O1..O3). Scores are computed by rules (scoring.ts).
import { useMemo, useRef, useState } from 'react';
import { ScrollView, Share, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useWardrobe } from '@/features/wardrobe/store';
import { removeOutfit, saveOutfit, markWorn, slotOf, stripOrder, withItem, type Slot } from '@/features/wardrobe/model';
import { scoreOutfit, validOutfit } from '@/features/wardrobe/scoring';
import { Btn, Card, Chip, Chips, Note, Page, Photo, Press, ScoreRing, T, W, nav } from '@/features/wardrobe/ui';

const SLOTS: [Slot, string][] = [['top', 'Top'], ['bottom', 'Bottom'], ['shoes', 'Shoes'], ['outer', 'Outer'], ['watch', 'Watch'], ['accessory', 'Extra']];

export default function WardrobeOutfit() {
  const w = useWardrobe(), s = w.store;
  const params = useLocalSearchParams<{ id?: string; items?: string; occasion?: string; name?: string; reason?: string }>();
  const saved = params.id ? s.outfits.find(o => o.id === params.id) : undefined;
  const [ids, setIds] = useState<string[]>(() => saved ? saved.items : (params.items ?? '').split(',').filter(Boolean));
  const [occasion, setOccasion] = useState(saved?.occasion || params.occasion || '');
  const [slot, setSlot] = useState<Slot | null>(null), [note, setNote] = useState(''), [savedId, setSavedId] = useState(saved?.id ?? '');
  const items = useMemo(() => stripOrder(ids.map(id => s.items.find(i => i.id === id)!).filter(Boolean)), [ids, s.items]);
  const score = scoreOutfit(items, occasion);
  const valid = validOutfit(items.map(i => i.id), s.items, occasion);
  const name = saved?.name || params.name || (score.type === 'neutral' ? 'Smart casual' : 'My outfit');
  const wearId = useRef(w.newId());

  async function save() {
    const id = savedId || w.newId();
    await w.update(x => saveOutfit(x, { id, name, occasion, items: items.map(i => i.id), reason: params.reason ?? saved?.reason ?? '', source: params.name ? 'ai' : 'manual', favorite: saved?.favorite ?? false, createdAt: saved?.createdAt ?? Date.now() }));
    setSavedId(id); setNote('Outfit saved.');
  }
  async function worn() {
    if (!savedId) await save();
    await w.update(x => markWorn(x, items.map(i => i.id), w.today, wearId.current, savedId || null));
    setNote('Marked as worn today. Insights are updated.');
  }

  return <Page title="Outfit details" right={<Press label="Share outfit" onPress={() => void Share.share({ message: `${name}: ${items.map(i => i.name).join(' + ')} — score ${score.score}/10 (Kaivo Wardrobe)` })}><T color={W.teal} weight="600">Share</T></Press>}
    footer={<View style={{ flexDirection: 'row', gap: 8 }}>
      <View style={{ flex: 1.3 }}><Btn title="Mark as worn" onPress={() => void worn()} disabled={!items.length} /></View>
      <View style={{ flex: 1 }}><Btn title={savedId ? 'Saved' : 'Save'} kind="outline" onPress={() => void save()} disabled={!items.length} /></View>
      <View style={{ flex: 1 }}><Btn title="Regenerate" kind="outline" onPress={() => nav.stylist({ occasion: occasion || 'Casual' })} /></View>
    </View>}>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
      {items.map(i => <Press key={i.id} label={`Swap ${i.name}`} onPress={() => setSlot(slotOf(i.category))} style={{ alignItems: 'center', gap: 4, width: 78 }}>
        <Photo item={i} size={72} /><T size={11} lines={1}>{i.name}</T>
      </Press>)}
      <Press label="Add or change an item" onPress={() => setSlot('top')} style={{ width: 72, height: 72, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: W.muted, alignItems: 'center', justifyContent: 'center' }}><T size={24} color={W.muted}>+</T></Press>
    </ScrollView>
    {slot ? <Card>
      <Chips>{SLOTS.map(([k, l]) => <Chip key={k} label={l} on={slot === k} onPress={() => setSlot(k)} />)}</Chips>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
        {s.items.filter(i => slotOf(i.category) === slot).map(i => <Press key={i.id} label={`Use ${i.name}`} onPress={() => setIds(withItem(ids, i, s.items))} style={{ alignItems: 'center', gap: 4, width: 74, opacity: ids.includes(i.id) ? 0.5 : 1 }}><Photo item={i} size={68} /><T size={11} lines={1}>{i.name}</T></Press>)}
        {ids.some(id => { const x = s.items.find(i => i.id === id); return x && slotOf(x.category) === slot; }) ? <Press label="Remove from outfit" onPress={() => setIds(ids.filter(id => { const x = s.items.find(i => i.id === id); return !x || slotOf(x.category) !== slot; }))} style={{ width: 68, height: 68, borderRadius: 14, backgroundColor: W.photo, alignItems: 'center', justifyContent: 'center' }}><T size={12} color={W.muted}>Remove</T></Press> : null}
      </ScrollView>
      {!s.items.some(i => slotOf(i.category) === slot) ? <T size={12} color={W.muted}>No items of this type yet.</T> : null}
      <Btn title="Done" kind="outline" onPress={() => setSlot(null)} />
    </Card> : null}
    <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      <View style={{ flex: 1, gap: 4 }}>
        <T weight="700" size={16}>{name}</T>
        <T weight="600" color={W.teal}>Outfit score · {score.label}</T>
        <T size={12} color={W.muted}>Colour harmony {score.harmony}/10 · {score.contrast} contrast{occasion ? ` · fits ${occasion} ${score.occasionFit}%` : ''}</T>
      </View>
      <ScoreRing score={score.score} size={66} />
    </Card>
    <Chips>{['Casual', 'University', 'Office', 'Party', 'Wedding', 'Gym', 'Date'].map(o => <Chip key={o} label={o} on={occasion === o} onPress={() => setOccasion(occasion === o ? '' : o)} />)}</Chips>
    <T size={13} color={W.muted}>{params.reason || saved?.reason || score.explanation}</T>
    {!valid.ok && items.length ? <Note>{valid.reason} The model shows the default white shirt or black trousers for empty slots.</Note> : null}
    {note ? <Note>{note}</Note> : null}
    {saved ? <Btn title="Delete outfit" kind="ghost" onPress={() => void w.update(x => removeOutfit(x, saved.id)).then(() => router.back())} /> : null}
  </Page>;
}
