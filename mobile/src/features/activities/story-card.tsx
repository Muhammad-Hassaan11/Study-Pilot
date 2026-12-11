// Share Story cards (spec mobile/026, REQ-ACT-022/023, owner references 2026-11-26): full 9:16 story layouts.
// Classic: title, route over the background, stats strip. Film Print: paper frame, framed picture, serif stats.
// Field Notes: cream editorial with big serif title, duotone photo, maroon stats bar. Night Signal: big stats on top.
import type { ReactNode } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import { RouteMap } from './map';
import { average, clock, km, type Session } from './model';
import { back, go } from './ui';

export const STORY_STYLES = ['Classic', 'Film Print', 'Field Notes', 'Night Signal'] as const;
export type StoryStyle = (typeof STORY_STYLES)[number];
export type StoryBg = 'Map' | 'My photo' | 'Route only';

const SERIF = 'serif';
const stats = (s: Session) => [
  ['Distance', `${km(s.meters)} km`],
  ['Moving time', clock(s.seconds)],
  [s.kind === 'Cycle' ? 'Avg speed' : 'Avg pace', average(s)],
] as const;

// Background area: map tiles, the student's photo (with an optional tint) or a plain gradient-like colour.
function Backdrop({ s, bg, photo, line, plain, tint, children }: { s: Session; bg: StoryBg; photo: string; line: string; plain: string; tint?: string; children?: ReactNode }) {
  return <View style={{ flex: 1, overflow: 'hidden', backgroundColor: plain }}>
    {bg === 'My photo' && photo ? <Image source={{ uri: photo }} style={{ position: 'absolute', width: '100%', height: '100%' }} resizeMode="cover" /> : null}
    {bg === 'My photo' && photo && tint ? <View style={{ position: 'absolute', inset: 0, backgroundColor: tint }} /> : null}
    {bg === 'Route only' ? <View style={{ position: 'absolute', inset: 0, backgroundColor: plain }} /> : null}
    <RouteMap points={s.points} tiles={bg === 'Map'} color={line} />
    {children}
  </View>;
}

function StatRow({ s, ink, label, serif, divider }: { s: Session; ink: string; label: string; serif?: boolean; divider: string }) {
  return <View style={{ flexDirection: 'row' }}>
    {stats(s).map(([l, v], i) => <View key={l} style={{ flex: 1, paddingHorizontal: 8, borderLeftWidth: i ? 1 : 0, borderLeftColor: divider, alignItems: serif ? 'center' : 'flex-start' }}>
      <Text style={{ color: label, fontSize: 13, fontFamily: serif ? SERIF : undefined, fontStyle: serif ? 'italic' : 'normal' }}>{l}</Text>
      <Text style={{ color: ink, fontSize: 24, fontWeight: serif ? '600' : '800', fontFamily: serif ? SERIF : undefined }} numberOfLines={1} adjustsFontSizeToFit>{v}</Text>
    </View>)}
  </View>;
}

export function StoryCard({ s, style, bg, photo }: { s: Session; style: StoryStyle; bg: StoryBg; photo: string }) {
  const title = s.title || `${s.kind}`;
  if (style === 'Film Print') return <View style={{ flex: 1, backgroundColor: '#EFE3CC', padding: 18, gap: 14 }}>
    <Backdrop s={s} bg={bg} photo={photo} line="#F06A1D" plain="#173A52" />
    <StatRow s={s} ink="#1E1A16" label="#3A322A" serif divider="#B9A88E" />
    <Text style={{ textAlign: 'center', color: '#3A322A', fontFamily: SERIF, fontStyle: 'italic', fontSize: 14 }}>— Kaivo Activities —</Text>
  </View>;
  if (style === 'Field Notes') return <View style={{ flex: 1, backgroundColor: '#F7E9D7' }}>
    <View style={{ paddingHorizontal: 20, paddingTop: 16 }}>
      <Text style={{ alignSelf: 'flex-end', color: '#6A1532', fontWeight: '600', fontSize: 13 }}>Kaivo Activities</Text>
      <Text style={{ color: '#6A1532', fontFamily: SERIF, fontStyle: 'italic', fontSize: 52, lineHeight: 54, marginTop: 6 }}>Field{'\n'}Notes</Text>
      <View style={{ width: 120, height: 2, backgroundColor: '#6A1532', marginTop: 8 }} />
    </View>
    <Backdrop s={s} bg={bg} photo={photo} line="#6A1532" plain="#F7E9D7" tint="rgba(140,40,60,0.28)" />
    <View style={{ backgroundColor: '#6A1532', paddingVertical: 16, paddingHorizontal: 8 }}><StatRow s={s} ink="#FFF3E6" label="#F2D7C8" divider="rgba(255,255,255,0.35)" /></View>
  </View>;
  if (style === 'Night Signal') return <View style={{ flex: 1, backgroundColor: '#0E2A3D' }}>
    <Backdrop s={s} bg={bg} photo={photo} line="#FF7A1A" plain="#0E2A3D" tint="rgba(8,20,35,0.35)">
      <View style={{ position: 'absolute', top: 24, left: 0, right: 0, alignItems: 'center', gap: 2 }}>
        {stats(s).map(([l, v]) => <View key={l} style={{ alignItems: 'center', marginBottom: 6 }}>
          <Text style={{ color: '#E7EEF5', fontSize: 15 }}>{l}</Text>
          <Text style={{ color: '#FFFFFF', fontSize: 38, fontWeight: '900', textShadowColor: 'rgba(0,0,0,0.35)', textShadowRadius: 6 }}>{v}</Text>
        </View>)}
      </View>
      <Text style={{ position: 'absolute', bottom: 20, left: 0, right: 0, textAlign: 'center', color: '#FFFFFF', fontSize: 15, fontWeight: '600' }}>Kaivo Activities</Text>
    </Backdrop>
  </View>;
  // Classic
  const dark = bg !== 'Map';
  return <View style={{ flex: 1, backgroundColor: dark ? '#0B1640' : '#FFFFFF' }}>
    <Backdrop s={s} bg={bg} photo={photo} line={bg === 'Map' ? '#1E4BFF' : bg === 'My photo' ? '#FF8A1F' : '#5BEA9E'} plain="#0B1640" tint="rgba(0,0,0,0.18)">
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, padding: 18, backgroundColor: bg === 'Map' ? 'rgba(255,255,255,0.92)' : 'transparent' }}>
        <Text style={{ color: dark ? '#FFFFFF' : '#14181C', fontWeight: '700', fontSize: 14 }}>Kaivo Activities</Text>
        <Text style={{ color: dark ? '#FFFFFF' : '#14181C', fontWeight: '800', fontSize: 30, marginTop: 4 }} numberOfLines={1}>{title}</Text>
      </View>
    </Backdrop>
    <View style={{ backgroundColor: dark ? 'rgba(6,12,40,0.92)' : '#FFFFFF', paddingVertical: 16, paddingHorizontal: 8 }}>
      <StatRow s={s} ink={dark ? '#FFFFFF' : '#14181C'} label={dark ? '#C9D2F0' : '#3A4048'} divider={dark ? 'rgba(255,255,255,0.3)' : '#D6DADF'} />
    </View>
  </View>;
}

// Top-right Back and Home icons (owner request 2026-11-26).
export function CornerNav({ title, ink = '#063E2B' }: { title?: string; ink?: string }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: 16 }}>
    <Text style={{ flex: 1, color: ink, fontSize: 18, fontWeight: '700' }} numberOfLines={1}>{title}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={back} hitSlop={8} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name="arrow-left" size={24} color={ink} /></Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel="Activities home" onPress={() => go('home', {}, true)} hitSlop={8} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name="home-outline" size={24} color={ink} /></Pressable>
  </View>;
}
