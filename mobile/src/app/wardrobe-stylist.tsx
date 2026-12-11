// AI Recommendations (spec mobile/025, FR-R1..R7). AI picks owned items; the app computes every score.
// Offline or if AI fails, the rule-based recommender gives honest best matches and says so.
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { useOffline } from '@/lib/offline/connectivity';
import { aiRequest } from '@/features/ai/client';
import { useWardrobe } from '@/features/wardrobe/store';
import { missingForOutfits, ruleOutfits, scoreOutfit } from '@/features/wardrobe/scoring';
import { Btn, Chip, Chips, Note, Page, Photo, Press, ScoreRing, T, W, nav } from '@/features/wardrobe/ui';

const OCC = ['Casual', 'University', 'Office', 'Party', 'Wedding', 'Gym', 'Date'];
type Idea = { name: string; items: string[]; reason: string };

export default function WardrobeStylist() {
  const w = useWardrobe(), s = w.store, offline = useOffline();
  const params = useLocalSearchParams<{ occasion?: string }>();
  const [occasion, setOccasion] = useState(params.occasion && OCC.includes(params.occasion) ? params.occasion : 'Casual');
  const [text, setText] = useState(''), [ideas, setIdeas] = useState<Idea[]>([]), [busy, setBusy] = useState(false), [note, setNote] = useState('');
  const shown = useRef<string[][]>([]);
  const missing = missingForOutfits(s.items);

  async function run(fresh: boolean) {
    if (missing.length) return;
    if (fresh) shown.current = [];
    setBusy(true); setNote('');
    const fallback = (why: string) => {
      const r = ruleOutfits(s.items, occasion, shown.current, 5).map(o => ({ name: o.score.label, items: o.items, reason: o.score.explanation }));
      setIdeas(r); setNote(r.length ? why : 'No new combinations left — add more clothes for more ideas.');
    };
    try {
      if (offline) return fallback('Offline: these are the best matches by colour and occasion rules.');
      const items = s.items.map(i => ({ id: i.id, name: i.name, category: i.category, color: i.colorName, occasions: i.occasions, seasons: i.seasons }));
      const r = await aiRequest<{ outfits: Idea[] }>({ action: 'wardrobe-recommend', id: randomUUID(), occasion, text: text.trim(), items, avoid: shown.current });
      if (!r.outfits.length) return fallback('The stylist had no new ideas, so here are the best matches by rules.');
      setIdeas(r.outfits);
    } catch { fallback('The AI stylist is unavailable right now, so these are the best matches by rules.'); }
    finally { setBusy(false); }
  }
  useEffect(() => { shown.current = [...shown.current, ...ideas.map(i => i.items)]; }, [ideas]);
  useEffect(() => { const t = setTimeout(() => void run(true), 0); return () => clearTimeout(t); }, [occasion]); // eslint-disable-line react-hooks/exhaustive-deps

  return <Page title="✦ AI Recommendations" footer={missing.length ? undefined : <Btn title="Regenerate" icon="refresh" busy={busy} onPress={() => void run(false)} />}>
    <T color={W.muted}>Where are you going?</T>
    <Chips>{OCC.map(o => <Chip key={o} label={o} on={occasion === o} onPress={() => setOccasion(o)} />)}</Chips>
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <TextInput value={text} onChangeText={setText} placeholder="Or ask: something formal with my black shirt…" placeholderTextColor={W.muted} maxLength={300} accessibilityLabel="Ask the stylist" onSubmitEditing={() => void run(true)}
        style={{ flex: 1, borderWidth: 1, borderColor: W.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, color: W.ink, backgroundColor: W.card }} />
      <Btn title="Ask" onPress={() => void run(true)} disabled={busy || !text.trim()} />
    </View>
    {missing.length ? <Note>Add {missing.join(' and ')} to get outfit ideas.</Note> : null}
    {busy ? <View style={{ padding: 20, alignItems: 'center' }}><ActivityIndicator color={W.teal} /></View> : null}
    {note ? <Note>{note}</Note> : null}
    {!busy ? <T weight="700" size={16}>Recommended outfits</T> : null}
    {!busy ? ideas.map((idea, n) => {
      const items = idea.items.map(id => s.items.find(i => i.id === id)!).filter(Boolean);
      const sc = scoreOutfit(items, occasion);
      return <Press key={n} label={`Open ${idea.name}`} testID="wardrobe-idea" onPress={() => nav.outfit({ items: idea.items.join(','), occasion, name: idea.name, reason: idea.reason })} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: W.card, borderRadius: 16, borderWidth: 1, borderColor: W.border, padding: 10 }}>
        <View style={{ flexDirection: 'row', gap: 4 }}>{items.slice(0, 3).map(i => <Photo key={i.id} item={i} size={52} radius={10} />)}</View>
        <View style={{ flex: 1, gap: 2 }}>
          <T weight="700" lines={1}>{idea.name}</T>
          {items.map(i => <T key={i.id} size={12} color={W.muted} lines={1}>{i.name}</T>)}
        </View>
        <View style={{ alignItems: 'center', gap: 2 }}><ScoreRing score={sc.score} size={48} /><T size={10} color={W.muted}>{sc.label}</T></View>
      </Press>;
    }) : null}
    <T size={11} color={W.muted} style={{ textAlign: 'center' }}>Only uses clothes in your wardrobe · scores are calculated from colour and occasion rules</T>
  </Page>;
}
