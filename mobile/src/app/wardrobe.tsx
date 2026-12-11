// Wardrobe Home (spec mobile/025, FR-H1..H6). No weather.
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar as Face } from '@/components/ui';
import { Icon, type IconName } from '@/components/icon';
import { useFoundation } from '@/features/foundation/provider';
import { useWardrobe } from '@/features/wardrobe/store';
import { groupCounts } from '@/features/wardrobe/insights';
import { missingForOutfits, ruleOutfits } from '@/features/wardrobe/scoring';
import { Btn, Card, OutfitThumb, Photo, Press, T, Tabs, W, nav } from '@/features/wardrobe/ui';
import { MoneySavedCard } from '@/features/wardrobe/money';

export default function WardrobeHome() {
  const { account } = useFoundation();
  const w = useWardrobe(), insets = useSafeAreaInsets();
  const s = w.store;
  const [hour] = useState(() => new Date().getHours());
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const counts = useMemo(() => groupCounts(s.items), [s.items]);
  // Today's idea: the best rule-scored outfit, rotated by date so it changes daily (AI ideas are on the stylist screen).
  const idea = useMemo(() => {
    const list = ruleOutfits(s.items, 'Casual', [], 12);
    if (!list.length) return null;
    const day = Number(w.today.replaceAll('-', ''));
    return list[day % Math.min(list.length, 4)];
  }, [s.items, w.today]);
  const ideaItems = idea ? idea.items.map(id => s.items.find(i => i.id === id)!).filter(Boolean) : [];
  const recent = s.outfits.slice(0, 6);
  const missing = missingForOutfits(s.items);

  const quick: [IconName, string, () => void][] = [['plus', 'Add item', nav.add], ['sparkle', 'Outfit ideas', () => nav.stylist()], ['chart', 'Insights', nav.insights], ['eye', 'Colour check', nav.colors]];

  return <View style={{ flex: 1, backgroundColor: W.bg }}>
    <ScrollView contentContainerStyle={{ paddingBottom: 28 }}>
      <View style={{ backgroundColor: W.dark, paddingTop: insets.top + 10, paddingHorizontal: 16, paddingBottom: 22, gap: 16, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Press label="Back to Kaivo" onPress={() => router.canGoBack() ? router.back() : router.replace('/overview')}><Icon name="back" size={22} color="#FFFFFF" /></Press>
          <View style={{ flex: 1 }}>
            <T size={20} weight="700" color="#FFFFFF">{greeting}{w.firstName ? `, ${w.firstName}` : ''}</T>
            <T size={13} color="#A8C7C0">Your AI Stylist ✦</T>
          </View>
          <Face name={w.firstName} size={40} userId={account?.id} />
        </View>
        <View style={{ backgroundColor: W.dark2, borderRadius: 18, padding: 14, gap: 10 }}>
          <T weight="700" color="#FFFFFF">Outfit idea for today ✦</T>
          {idea ? <>
            <View style={{ flexDirection: 'row', gap: 8, backgroundColor: '#FFFFFF', borderRadius: 14, padding: 8 }}>
              {ideaItems.map(i => <Photo key={i.id} item={i} size={66} radius={10} />)}
            </View>
            <T weight="600" color="#FFFFFF">{idea.score.type === 'neutral' ? 'Clean smart casual look' : 'Easy casual look'}</T>
            <T size={12} color="#A8C7C0">Built from your wardrobe · {idea.score.label}</T>
            <Btn title="View outfit" onPress={() => nav.outfit({ items: idea.items.join(','), occasion: 'Casual' })} />
          </> : <>
            <T size={13} color="#A8C7C0">{s.items.length ? `Add ${missing.join(' and ')} to get outfit ideas.` : 'Add a few clothes to get your first outfit idea.'}</T>
            <Btn title="Add clothes" onPress={nav.add} icon="plus" />
          </>}
        </View>
      </View>

      <View style={{ padding: 16, gap: 14 }}>
        <Card>
          <T weight="700">Wardrobe overview</T>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
            <View><T size={28} weight="800">{s.items.length}</T><T size={12} color={W.muted}>Items</T></View>
            {(Object.entries(counts) as [string, number][]).map(([g, n]) => <View key={g} style={{ alignItems: 'center' }}><T weight="700">{n}</T><T size={11} color={W.muted}>{g}</T></View>)}
          </View>
          <Btn title="Open my wardrobe" kind="outline" onPress={() => nav.items()} />
        </Card>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {quick.map(([icon, label, onPress]) => <Press key={label} label={label} onPress={onPress} style={{ flexGrow: 1, minWidth: '30%', alignItems: 'center', gap: 6, paddingVertical: 12, backgroundColor: W.card, borderRadius: 14, borderWidth: 1, borderColor: W.border }}>
            <Icon name={icon} size={20} color={W.teal} /><T size={12}>{label}</T>
          </Press>)}
        </View>

        <MoneySavedCard compact />


        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T weight="700" size={16}>Recent outfits</T>{recent.length ? <Press label="See all outfits" onPress={nav.outfits}><T color={W.teal} size={13}>See all</T></Press> : null}</View>
        {recent.length ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
          {recent.map(o => <Press key={o.id} label={`Open ${o.name}`} onPress={() => nav.outfit({ id: o.id })} style={{ backgroundColor: W.card, borderRadius: 14, borderWidth: 1, borderColor: W.border, overflow: 'hidden', width: 112 }}>
            <OutfitThumb outfitItems={o.items} size={110} />
            <View style={{ padding: 6 }}><T size={12} weight="600" lines={1}>{o.name}</T></View>
          </Press>)}
        </ScrollView> : <T color={W.muted} size={13}>Saved and worn outfits will show here.</T>}
      </View>
    </ScrollView>
    <Tabs />
  </View>;
}
