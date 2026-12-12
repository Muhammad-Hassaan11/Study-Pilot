// Item details (spec mobile/025, FR-A4/A5/A8, FR-D1..D3). New items get AI tag suggestions the student confirms.
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Platform, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { useOffline } from '@/lib/network';
import { isNetworkError } from '@/lib/network-error';
import { aiRequest } from '@/features/ai/client';
import { useWardrobe } from '@/features/wardrobe/store';
import { capture, forAi, store as keepPhotos, storeBack, discard, type Shot } from '@/features/wardrobe/photo';
import { CATEGORY_NAMES, OCCASIONS, PATTERNS, SEASONS, addItem, markWorn, removeItem, updateItem, type Item, type Occasion, type Season } from '@/features/wardrobe/model';
import { COLOR_SWATCHES, colorName } from '@/features/wardrobe/colors';
import { Btn, Card, Chip, Chips, Note, Page, Press, T, W, nav } from '@/features/wardrobe/ui';

type Draft = { name: string; category: string; colorName: string; colorHex: string; pattern: string; occasions: Occasion[]; seasons: Season[]; tags: string[]; price: string };
const blank: Draft = { name: '', category: '', colorName: '', colorHex: '', pattern: 'Solid', occasions: [], seasons: ['All season'], tags: [], price: '' };
type Tags = { category: string; colorName: string; colorHex: string; pattern: string; occasions: string[]; seasons: string[]; name: string };

export default function WardrobeItem() {
  const w = useWardrobe(), offline = useOffline();
  const { id, fresh } = useLocalSearchParams<{ id?: string; fresh?: string }>();
  const existing = id ? w.store.items.find(i => i.id === id) : undefined;
  const shot = fresh ? w.pending : null;
  const [draft, setDraft] = useState<Draft>(() => existing ? { name: existing.name, category: existing.category, colorName: existing.colorName, colorHex: existing.colorHex, pattern: existing.pattern, occasions: existing.occasions, seasons: existing.seasons, tags: existing.tags, price: existing.price ? String(existing.price) : '' } : blank);
  const [ai, setAi] = useState<'idle' | 'busy' | 'done' | 'offline' | 'failed'>('idle'), [aiError, setAiError] = useState('');
  const [back, setBack] = useState<Shot | null>(null), [side, setSide] = useState<'front' | 'back'>('front'), [backBusy, setBackBusy] = useState(false);
  const [flip] = useState(() => new Animated.Value(0));
  const [tag, setTag] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState(''), [confirmDelete, setConfirmDelete] = useState(false);
  const asked = useRef(false);

  // AI suggestions for a new photo (FR-A4). Offline: the student fills in the form; nothing is guessed.
  useEffect(() => {
    if (!shot || asked.current) return;
    asked.current = true;
    const t = setTimeout(() => {
      if (offline) { setAi('offline'); return; }
      setAi('busy');
      void forAi(shot.processed).then(image => aiRequest<Tags>({ action: 'wardrobe-tag', id: randomUUID(), image })).then(r => {
        setDraft(d => ({ ...d, name: d.name || r.name, category: d.category || r.category, colorName: d.colorName || r.colorName, colorHex: d.colorHex || r.colorHex, pattern: r.pattern || d.pattern,
          occasions: d.occasions.length ? d.occasions : r.occasions.filter((o): o is Occasion => (OCCASIONS as readonly string[]).includes(o)),
          seasons: r.seasons.length ? r.seasons.filter((o): o is Season => (SEASONS as readonly string[]).includes(o)) : d.seasons }));
        setAi('done');
      }).catch(e => { if (isNetworkError(e)) { setAi('offline'); return; } setAi('failed'); setAiError(e instanceof Error ? e.message : 'AI could not read the photo.'); });
    }, 0);
    return () => clearTimeout(t);
  }, [shot, offline]);

  if (!existing && !shot) return <Page title="Item" tabs={false}><Note>This item isn’t available.</Note><Btn title="Back to wardrobe" onPress={() => nav.items()} /></Page>;
  const photo = existing ? existing.photo : shot!.processed;
  const set = (patch: Partial<Draft>) => setDraft(d => ({ ...d, ...patch }));
  const backPhoto = back?.processed ?? existing?.back;
  // Front/Back flip (design.md §3.1): rotate to 90°, swap the photo, rotate back.
  function turn(k: 'front' | 'back') {
    if (k === side) return;
    Animated.timing(flip, { toValue: 0.5, duration: 175, useNativeDriver: true }).start(() => { setSide(k); Animated.timing(flip, { toValue: 1, duration: 175, useNativeDriver: true }).start(() => flip.setValue(0)); });
  }
  async function addBack() {
    setBackBusy(true); setError('');
    try { const b = await capture(Platform.OS !== 'web', w.store.settings.autoCutout); if (b) { setBack(b); setSide('back'); } }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not add the back photo.'); }
    finally { setBackBusy(false); }
  }
  const toggle = <K extends 'occasions' | 'seasons'>(key: K, v: Draft[K][number]) => set({ [key]: (draft[key] as string[]).includes(v) ? (draft[key] as string[]).filter(x => x !== v) : [...draft[key], v] } as Partial<Draft>);

  async function save() {
    if (!draft.category) return setError('Choose a category.');
    if (!draft.colorHex) return setError('Choose a colour.');
    const price = draft.price.trim() ? Number(draft.price.replace(/[^\d]/g, '')) : null;
    if (price !== null && !(price > 0 && price <= 10000000)) return setError('Enter a price in rupees, or leave it empty.');
    const fields = { name: draft.name.trim() || `${draft.colorName} ${draft.category}`, category: draft.category, colorName: draft.colorName || colorName(draft.colorHex), colorHex: draft.colorHex, pattern: draft.pattern, occasions: draft.occasions, seasons: draft.seasons, tags: draft.tags, price };
    setBusy(true); setError('');
    try {
      if (existing) {
        const backUri = back ? await storeBack(back, w.owner, existing.id) : undefined;
        await w.update(s => updateItem(s, existing.id, { ...fields, ...(backUri ? { back: backUri } : {}) })); router.back(); return;
      }
      const itemId = w.newId();
      const files = await keepPhotos(shot!, w.owner, itemId);
      const backUri = back ? await storeBack(back, w.owner, itemId) : undefined;
      const item: Item = { id: itemId, ...fields, secondary: [], favorite: false, ...files, ...(backUri ? { back: backUri } : {}), cutout: shot!.cutout, tagged: ai === 'done', wornCount: 0, lastWorn: '', createdAt: Date.now() };
      await w.update(s => addItem(s, item));
      w.setPending(null);
      router.replace({ pathname: '/wardrobe-items', params: { group: '' } } as never);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save.'); }
    finally { setBusy(false); }
  }

  return <Page title={existing ? 'Item details' : 'New item'} tabs={false} footer={<>
    {error ? <Note error>{error}</Note> : null}
    <Btn title={existing ? 'Save changes' : 'Save to wardrobe'} onPress={() => void save()} busy={busy} />
  </>}>
    <Animated.View style={{ backgroundColor: W.photo, borderRadius: 20, overflow: 'hidden', aspectRatio: 1.25, transform: [{ perspective: 900 }, { rotateY: flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['0deg', '90deg', '0deg'] }) }] }}>
      <Image source={{ uri: side === 'back' && backPhoto ? backPhoto : photo }} style={{ width: '100%', height: '100%' }} contentFit="contain" accessibilityLabel={side === 'back' ? 'Back photo' : 'Item photo'} />
      {ai === 'done' ? <View style={{ position: 'absolute', top: 10, left: 10, backgroundColor: W.tealSoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}><T size={12} weight="600" color={W.teal}>✦ AI suggested — check it</T></View> : null}
    </Animated.View>
    {backPhoto ? <View style={{ flexDirection: 'row', gap: 8, alignSelf: 'center' }}>
      {(['front', 'back'] as const).map(k => <Chip key={k} label={k === 'front' ? 'Front' : 'Back'} on={side === k} onPress={() => turn(k)} />)}
    </View> : <Btn title={backBusy ? 'Removing background…' : 'Add back photo (optional)'} kind="outline" busy={backBusy} onPress={() => void addBack()} />}
    {ai === 'busy' ? <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><ActivityIndicator color={W.teal} /><T color={W.muted}>Reading the item…</T></View> : null}
    {ai === 'offline' ? <T size={12} color={W.muted}>Fill in the details yourself. Suggestions need internet.</T> : null}
    {ai === 'failed' ? <Note>{aiError} You can fill in the details yourself.</Note> : null}

    {existing ? <Card style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <View><T weight="700">Worn {existing.wornCount} {existing.wornCount === 1 ? 'time' : 'times'}</T><T size={12} color={W.muted}>{existing.lastWorn ? 'Last worn ' + existing.lastWorn : 'Not worn yet'}</T></View>
      <Btn title="Worn today" kind="outline" onPress={() => void w.update(s => markWorn(s, [existing.id], w.today, w.newId()))} />
    </Card> : null}

    <Card>
      <T size={13} color={W.muted}>Name</T>
      <TextInput value={draft.name} onChangeText={name => set({ name })} placeholder={draft.colorName && draft.category ? `${draft.colorName} ${draft.category}` : 'e.g. Black Shirt'} placeholderTextColor={W.muted} maxLength={60} accessibilityLabel="Name" style={{ borderWidth: 1, borderColor: W.border, borderRadius: 10, padding: 10, color: W.ink }} />
      <T size={13} color={W.muted}>Category</T>
      <Chips>{CATEGORY_NAMES.map(c => <Chip key={c} label={c} on={draft.category === c} onPress={() => set({ category: c })} />)}</Chips>
      <T size={13} color={W.muted}>Colour {draft.colorName ? `· ${draft.colorName}` : ''}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {draft.colorHex && !COLOR_SWATCHES.some(([, h]) => h === draft.colorHex) ? <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: draft.colorHex, borderWidth: 3, borderColor: W.teal }} accessibilityLabel={`Detected colour ${draft.colorName}`} /> : null}
        {COLOR_SWATCHES.map(([n, h]) => <Press key={n} label={`Colour ${n}`} onPress={() => set({ colorHex: h, colorName: n })} style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: h, borderWidth: draft.colorHex === h ? 3 : 1, borderColor: draft.colorHex === h ? W.teal : W.border }}><View /></Press>)}
      </View>
      <T size={13} color={W.muted}>Pattern</T>
      <Chips>{PATTERNS.map(p => <Chip key={p} label={p} on={draft.pattern === p} onPress={() => set({ pattern: p })} />)}</Chips>
      <T size={13} color={W.muted}>Occasion</T>
      <Chips>{OCCASIONS.map(o => <Chip key={o} label={o} on={draft.occasions.includes(o)} onPress={() => toggle('occasions', o)} />)}</Chips>
      <T size={13} color={W.muted}>Season</T>
      <Chips>{SEASONS.map(o => <Chip key={o} label={o} on={draft.seasons.includes(o)} onPress={() => toggle('seasons', o)} />)}</Chips>
      <T size={13} color={W.muted}>Tags (optional)</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {draft.tags.map(t => <Chip key={t} label={`${t} ✕`} onPress={() => set({ tags: draft.tags.filter(x => x !== t) })} />)}
        <TextInput value={tag} onChangeText={setTag} placeholder="+ Add tag" placeholderTextColor={W.muted} maxLength={24} accessibilityLabel="Add tag" onSubmitEditing={() => { const t = tag.trim(); if (t && !draft.tags.includes(t) && draft.tags.length < 8) set({ tags: [...draft.tags, t] }); setTag(''); }} style={{ minWidth: 110, borderWidth: 1, borderColor: W.border, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, color: W.ink }} />
      </View>
      <T size={13} color={W.muted}>Price (optional, PKR) — used only for cost per wear</T>
      <TextInput value={draft.price} onChangeText={price => set({ price: price.replace(/[^\d]/g, '') })} keyboardType="number-pad" placeholder="e.g. 2500" placeholderTextColor={W.muted} maxLength={8} accessibilityLabel="Price" style={{ borderWidth: 1, borderColor: W.border, borderRadius: 10, padding: 10, color: W.ink }} />
    </Card>

    {existing ? (confirmDelete
      ? <Card><T weight="600">Delete {existing.name}? It is removed from your outfits too. This can’t be undone.</T><View style={{ flexDirection: 'row', gap: 10 }}><View style={{ flex: 1 }}><Btn title="Delete" onPress={() => void w.update(s => removeItem(s, existing.id)).then(() => { discard(w.owner, existing.id); router.back(); })} /></View><View style={{ flex: 1 }}><Btn title="Keep" kind="outline" onPress={() => setConfirmDelete(false)} /></View></View></Card>
      : <Btn title="Delete item" kind="ghost" onPress={() => setConfirmDelete(true)} />) : null}
  </Page>;
}
