// Outfits list (spec mobile/025, FR-O4): saved, favourites, history; plus Build your own.
import { useState } from 'react';
import { View } from 'react-native';
import { useWardrobe } from '@/features/wardrobe/store';
import { saveOutfit } from '@/features/wardrobe/model';
import { scoreOutfit } from '@/features/wardrobe/scoring';
import { Btn, Chip, Chips, Empty, OutfitThumb, Page, Press, ScoreRing, T, W, nav } from '@/features/wardrobe/ui';

export default function WardrobeOutfits() {
  const w = useWardrobe(), s = w.store;
  const [tab, setTab] = useState<'saved' | 'fav' | 'history'>('saved');
  const list = tab === 'history'
    ? s.wears.slice(0, 50).map(x => ({ key: x.id, title: x.date, items: x.items, id: x.outfit ?? '', fav: false, occasion: '' }))
    : s.outfits.filter(o => tab === 'saved' || o.favorite).map(o => ({ key: o.id, title: o.name, items: o.items, id: o.id, fav: o.favorite, occasion: o.occasion }));
  return <Page title="Outfits" back={false} right={<Press label="Ask the stylist" onPress={() => nav.stylist()}><T color={W.teal} weight="600">✦ Ideas</T></Press>}>
    <Chips>{([['saved', 'Saved'], ['fav', 'Favourites'], ['history', 'Worn history']] as const).map(([k, l]) => <Chip key={k} label={l} on={tab === k} onPress={() => setTab(k)} />)}</Chips>
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <View style={{ flex: 1 }}><Btn title="Build your own" kind="outline" onPress={() => nav.outfit({ items: '' })} /></View>
      <View style={{ flex: 1 }}><Btn title="Colour check" kind="outline" onPress={nav.colors} /></View>
    </View>
    {!list.length ? <Empty title={tab === 'history' ? 'Nothing worn yet' : 'No outfits yet'} text={tab === 'history' ? 'Mark an outfit as worn to start your history.' : 'Ask the stylist for ideas or build your own.'} action={<Btn title="Get outfit ideas" onPress={() => nav.stylist()} />} />
      : list.map(o => {
        const items = o.items.map(id => s.items.find(i => i.id === id)!).filter(Boolean);
        const sc = scoreOutfit(items, o.occasion);
        return <Press key={o.key} label={`Open ${o.title}`} onPress={() => o.id ? nav.outfit({ id: o.id }) : nav.outfit({ items: o.items.join(',') })} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: W.card, borderRadius: 16, borderWidth: 1, borderColor: W.border, padding: 10 }}>
          <OutfitThumb outfitItems={o.items} size={64} />
          <View style={{ flex: 1, gap: 2 }}>
            <T weight="700" lines={1}>{o.title}</T>
            <T size={12} color={W.muted} lines={2}>{items.map(i => i.name).join(' · ')}</T>
            <T size={12} color={W.teal}>{sc.label}</T>
          </View>
          <View style={{ alignItems: 'center', gap: 6 }}>
            <ScoreRing score={sc.score} size={48} />
            {o.id && tab !== 'history' ? <Press label={o.fav ? 'Unfavourite' : 'Favourite'} onPress={() => { const x = s.outfits.find(y => y.id === o.id); if (x) void w.update(st => saveOutfit(st, { ...x, favorite: !x.favorite })); }}><T size={16} color={o.fav ? '#E0457B' : W.muted}>{o.fav ? '♥' : '♡'}</T></Press> : null}
          </View>
        </Press>;
      })}
  </Page>;
}
