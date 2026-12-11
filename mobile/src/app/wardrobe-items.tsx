// My Wardrobe grid (spec mobile/025, FR-W1..W4).
import { useMemo, useState } from 'react';
import { TextInput, View, useWindowDimensions } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Icon } from '@/components/icon';
import { useWardrobe } from '@/features/wardrobe/store';
import { CATEGORIES, GROUPS, OCCASIONS, updateItem } from '@/features/wardrobe/model';
import { Btn, Chip, Chips, Empty, Page, Photo, Press, T, W, nav } from '@/features/wardrobe/ui';
import { Rack } from '@/features/wardrobe/rack';

type Sort = 'recent' | 'most' | 'least';

export default function WardrobeItems() {
  const w = useWardrobe(), { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ group?: string }>();
  const [view, setView] = useState<'grid' | 'rack'>('grid');
  const [group, setGroup] = useState<string>(params.group && (GROUPS as readonly string[]).includes(params.group) ? params.group : 'All');
  const [query, setQuery] = useState(''), [occasion, setOccasion] = useState(''), [fav, setFav] = useState(false), [sort, setSort] = useState<Sort>('recent'), [filters, setFilters] = useState(false);
  const size = Math.floor((Math.min(width, 640) - 16 * 2 - 12) / 2);
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return w.store.items
      .filter(i => group === 'All' || CATEGORIES[i.category]?.group === group)
      .filter(i => !occasion || i.occasions.includes(occasion as never))
      .filter(i => !fav || i.favorite)
      .filter(i => !q || [i.name, i.category, i.colorName, ...i.tags].some(x => x.toLowerCase().includes(q)))
      .sort((a, b) => sort === 'most' ? b.wornCount - a.wornCount : sort === 'least' ? a.wornCount - b.wornCount : b.createdAt - a.createdAt);
  }, [w.store.items, group, occasion, fav, query, sort]);

  return <Page title="My Wardrobe" right={<Press label="Filters" onPress={() => setFilters(!filters)}><Icon name="sort" size={20} color={filters ? W.teal : W.ink} /></Press>}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: W.card, borderRadius: 12, borderWidth: 1, borderColor: W.border, paddingHorizontal: 12 }}>
      <Icon name="search" size={18} color={W.muted} />
      <TextInput value={query} onChangeText={setQuery} placeholder="Search name, colour or tag" placeholderTextColor={W.muted} accessibilityLabel="Search wardrobe" style={{ flex: 1, paddingVertical: 10, color: W.ink }} />
    </View>
    <Chips>{['All', ...GROUPS].map(g => <Chip key={g} label={g === 'Outerwear' ? 'Outerwear' : g} on={group === g} onPress={() => setGroup(g)} />)}</Chips>
    {filters ? <View style={{ gap: 8 }}>
      <Chips>{OCCASIONS.map(o => <Chip key={o} label={o} on={occasion === o} onPress={() => setOccasion(occasion === o ? '' : o)} />)}</Chips>
      <Chips>
        <Chip label="♥ Favourites" on={fav} onPress={() => setFav(!fav)} />
        {([['recent', 'Recently added'], ['most', 'Most worn'], ['least', 'Least worn']] as [Sort, string][]).map(([k, l]) => <Chip key={k} label={l} on={sort === k} onPress={() => setSort(k)} />)}
      </Chips>
    </View> : null}
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <T size={13} color={W.muted}>{list.length} {list.length === 1 ? 'item' : 'items'}</T>
      <View style={{ flexDirection: 'row', gap: 6 }}><Chip label="Grid" on={view === 'grid'} onPress={() => setView('grid')} /><Chip label="Rack" on={view === 'rack'} onPress={() => setView('rack')} /></View>
    </View>
    {!w.store.items.length ? <Empty title="Your wardrobe is empty" text="Lay a piece of clothing flat on a plain surface and take a photo. The background is removed on your phone." action={<Btn title="Add your first item" onPress={nav.add} icon="plus" />} />
      : !list.length ? <Empty title="Nothing matches" text="Try another category or clear the filters." />
      : view === 'rack' ? <Rack key={list.map(i => i.id).join(',')} items={list} onOpen={i => nav.item(i.id)} />
      : <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {list.map(i => <Press key={i.id} label={`Open ${i.name}`} onPress={() => nav.item(i.id)} style={{ width: size, backgroundColor: W.card, borderRadius: 16, borderWidth: 1, borderColor: W.border, padding: 8, gap: 6 }}>
          <View>
            <Photo item={i} size={size - 16} />
            <Press label={i.favorite ? `Unfavourite ${i.name}` : `Favourite ${i.name}`} onPress={() => void w.update(s => updateItem(s, i.id, { favorite: !i.favorite }))} style={{ position: 'absolute', top: 6, right: 6, backgroundColor: '#FFFFFFCC', borderRadius: 999, paddingHorizontal: 7, paddingVertical: 3 }}>
              <T size={14} color={i.favorite ? '#E0457B' : W.muted}>{i.favorite ? '♥' : '♡'}</T>
            </Press>
          </View>
          <T weight="600" lines={1}>{i.name}</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: i.colorHex, borderWidth: 1, borderColor: W.border }} />
            <T size={12} color={W.muted} lines={1}>{i.category} · {i.colorName}</T>
          </View>
        </Press>)}
      </View>}
  </Page>;
}
