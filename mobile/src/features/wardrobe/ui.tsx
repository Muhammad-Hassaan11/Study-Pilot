// Wardrobe shared UI (approved mockup, 2026-11-17): dark teal header, white cards, teal accent, own bottom tabs.
import type { ReactNode } from 'react';
import { Pressable, ScrollView, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { router, usePathname } from 'expo-router';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { Icon, type IconName } from '@/components/icon';
import type { Item } from './model';
import { useWardrobe } from './store';

export const W = { dark: '#0B1F24', dark2: '#12303A', teal: '#11806A', tealSoft: '#E3F2EC', bg: '#F6F7F8', card: '#FFFFFF', ink: '#14181C', muted: '#6B737B', border: '#E6E8EB', danger: '#C0392B', photo: '#F4F4F6' };
const go = (path: string, params?: Record<string, string>) => router.push((params ? { pathname: path, params } : path) as never);
export const nav = { home: () => go('/wardrobe'), items: (p?: Record<string, string>) => go('/wardrobe-items', p), add: () => go('/wardrobe-add'), review: () => go('/wardrobe-review'), item: (id: string) => go('/wardrobe-item', { id }), outfit: (p: Record<string, string>) => go('/wardrobe-outfit', p), outfits: () => go('/wardrobe-outfits'), stylist: (p?: Record<string, string>) => go('/wardrobe-stylist', p), colors: () => go('/wardrobe-colors'), insights: () => go('/wardrobe-insights') };

export function T({ children, size = 14, weight = '400', color = W.ink, style, lines }: { children: ReactNode; size?: number; weight?: TextStyle['fontWeight']; color?: string; style?: StyleProp<TextStyle>; lines?: number }) {
  return <Text numberOfLines={lines} style={[{ fontSize: size, fontWeight: weight, color }, style]}>{children}</Text>;
}

export function Press({ children, onPress, label, style, disabled, testID }: { children: ReactNode; onPress?: () => void; label: string; style?: StyleProp<ViewStyle>; disabled?: boolean; testID?: string }) {
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={({ pressed }) => [{ opacity: disabled ? 0.45 : pressed ? 0.7 : 1 }, style]}>{children}</Pressable>;
}

export function Btn({ title, onPress, kind = 'primary', busy, disabled, icon }: { title: string; onPress: () => void; kind?: 'primary' | 'outline' | 'ghost'; busy?: boolean; disabled?: boolean; icon?: IconName }) {
  const primary = kind === 'primary';
  return <Press label={title} onPress={onPress} disabled={disabled || busy} style={{ flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', minHeight: 46, paddingHorizontal: 16, borderRadius: 12, backgroundColor: primary ? W.teal : 'transparent', borderWidth: kind === 'outline' ? 1 : 0, borderColor: W.border }}>
    {icon ? <Icon name={icon} size={17} color={primary ? '#FFFFFF' : W.ink} /> : null}
    <T weight="600" color={primary ? '#FFFFFF' : W.ink}>{busy ? 'Please wait…' : title}</T>
  </Press>;
}

export function Chip({ label, on, onPress }: { label: string; on?: boolean; onPress?: () => void }) {
  return <Press label={label} onPress={onPress} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: on ? W.teal : W.card, borderWidth: 1, borderColor: on ? W.teal : W.border }}>
    <T size={13} weight={on ? '600' : '400'} color={on ? '#FFFFFF' : W.ink}>{label}</T>
  </Press>;
}
export const Chips = ({ children }: { children: ReactNode }) => <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 8 }}>{children}</ScrollView>;
export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[{ backgroundColor: W.card, borderRadius: 18, borderWidth: 1, borderColor: W.border, padding: 14, gap: 10 }, style]}>{children}</View>;

export function Header({ title, back = true, right, dark = false }: { title: string; back?: boolean; right?: ReactNode; dark?: boolean }) {
  const insets = useSafeAreaInsets();
  const fg = dark ? '#FFFFFF' : W.ink;
  return <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: dark ? W.dark : W.bg }}>
    {back ? <Press label="Back" onPress={() => router.canGoBack() ? router.back() : nav.home()} style={{ padding: 4 }}><Icon name="back" size={22} color={fg} /></Press> : null}
    <T size={18} weight="700" color={fg} style={{ flex: 1 }} lines={1}>{title}</T>
    {right}
  </View>;
}

export function Photo({ item, size, radius = 14 }: { item: Item; size: number; radius?: number }) {
  return <View style={{ width: size, height: size, borderRadius: radius, backgroundColor: W.photo, overflow: 'hidden' }}>
    <Image source={{ uri: size > 200 ? item.photo : item.thumb }} style={{ width: size, height: size }} contentFit="contain" accessibilityLabel={item.name} />
  </View>;
}

export function ScoreRing({ score, size = 56 }: { score: number; size?: number }) {
  const r = size / 2 - 4, c = 2 * Math.PI * r, frac = Math.max(0, Math.min(1, score / 10));
  return <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel={`Score ${score} out of 10`}>
    <Svg width={size} height={size} style={{ position: 'absolute' }}>
      <Circle cx={size / 2} cy={size / 2} r={r} stroke={W.tealSoft} strokeWidth={4} fill="none" />
      <Circle cx={size / 2} cy={size / 2} r={r} stroke={W.teal} strokeWidth={4} fill="none" strokeDasharray={`${c * frac} ${c}`} strokeLinecap="round" transform={`rotate(-90 ${size / 2} ${size / 2})`} />
    </Svg>
    <T size={size > 60 ? 18 : 14} weight="700" color={W.teal}>{score.toFixed(1)}</T>
  </View>;
}

const TABS: [string, IconName, string][] = [['/wardrobe', 'home', 'Home'], ['/wardrobe-items', 'folder', 'Wardrobe'], ['', 'plus', 'Add'], ['/wardrobe-outfits', 'sparkle', 'Outfits']];
export function Tabs() {
  const insets = useSafeAreaInsets(), path = usePathname();
  return <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingTop: 8, paddingBottom: insets.bottom + 8, backgroundColor: W.card, borderTopWidth: 1, borderColor: W.border }}>
    {TABS.map(([to, icon, label]) => !to
      ? <Press key={label} label="Add item" onPress={nav.add} style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: W.teal, alignItems: 'center', justifyContent: 'center', marginTop: -18 }}><Icon name="plus" size={24} color="#FFFFFF" /></Press>
      : <Press key={label} label={label} onPress={() => { if (path !== to) router.replace(to as never); }} style={{ alignItems: 'center', gap: 2, minWidth: 58 }}>
        <Icon name={icon} size={21} color={path === to ? W.teal : W.muted} />
        <T size={11} color={path === to ? W.teal : W.muted} weight={path === to ? '600' : '400'}>{label}</T>
      </Press>)}
  </View>;
}

// A full Wardrobe page: header, scrolling body, optional footer, and the tabs.
export function Page({ title, children, back = true, right, dark, tabs = true, footer }: { title: string; children: ReactNode; back?: boolean; right?: ReactNode; dark?: boolean; tabs?: boolean; footer?: ReactNode }) {
  return <View style={{ flex: 1, backgroundColor: W.bg }}>
    <Header title={title} back={back} right={right} dark={dark} />
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
    {footer ? <View style={{ padding: 16, paddingTop: 8, backgroundColor: W.bg, gap: 8 }}>{footer}</View> : null}
    {tabs ? <Tabs /> : null}
  </View>;
}

export function Empty({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return <Card style={{ alignItems: 'center', paddingVertical: 28 }}><Icon name="folder" size={30} color={W.teal} /><T size={16} weight="700">{title}</T><T color={W.muted} style={{ textAlign: 'center' }}>{text}</T>{action}</Card>;
}
export const Note = ({ children, error }: { children: ReactNode; error?: boolean }) => <View style={{ padding: 12, borderRadius: 12, backgroundColor: error ? '#FDECEA' : W.tealSoft }}><T size={13} color={error ? W.danger : W.ink}>{children}</T></View>;

/** Outfit thumbnail: the photo of its first item that still exists (replaces the removed 3D model still). */
export function OutfitThumb({ outfitItems, size }: { outfitItems: string[]; size: number }) {
  const { store } = useWardrobe();
  const first = outfitItems.map(id => store.items.find(i => i.id === id)).find(Boolean);
  return first ? <Photo item={first} size={size} radius={12} /> : <View style={{ width: size, height: size, borderRadius: 12, backgroundColor: W.photo }} />;
}
