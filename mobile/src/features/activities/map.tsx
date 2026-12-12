import { useState } from 'react';
import { Image, View, Text, StyleSheet, Linking } from 'react-native';
import Svg, { Path, Circle } from 'react-native-svg';
import type { Fix } from './model';
import { ATTRIBUTION_LINK, TILE_ATTRIBUTION, TILE_URL, tileUrl } from './tiles';
type MapPoint = Pick<Fix, 'lat' | 'lon'> & { segment?: number };
export function RouteMap({
  points,
  tiles = true,
  color = '#126337',
  muted = false,
  inset = { top: 0, bottom: 0 },
}: {
  points: MapPoint[];
  tiles?: boolean;
  color?: string;
  muted?: boolean;
  /** Parts of the map that are covered: the whole route is kept between them. */
  inset?: { top: number; bottom: number };
}) {
  const [size, setSize] = useState({ width: 0, height: 0 }),
    [unavailable, setUnavailable] = useState(false);
  const { width: w, height: h } = size, free = Math.max(60, h - inset.top - inset.bottom);
  const origin = points[0]?.lon ?? 0;
  const world = points.map((p) => {
    const lat = (Math.min(85, Math.max(-85, p.lat)) * Math.PI) / 180;
    return {
      x: (origin + (((p.lon - origin + 540) % 360) - 180) + 180) / 360,
      y: (1 - Math.asinh(Math.tan(lat)) / Math.PI) / 2,
      segment: p.segment,
    };
  });
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity;
  for (const p of world) {
    left = Math.min(left, p.x);
    right = Math.max(right, p.x);
    top = Math.min(top, p.y);
    bottom = Math.max(bottom, p.y);
  }
  const z = Math.max(
    0,
    Math.min(
      16,
      Math.floor(
        Math.log2(
          Math.max(
            1,
            Math.min(
              (w * 0.78) / Math.max(1e-9, right - left),
              (free * 0.78) / Math.max(1e-9, bottom - top),
            ),
          ) / 256,
        ),
      ),
    ),
  );
  const n = 2 ** z,
    scale = 256 * n,
    ox = ((left + right) * scale) / 2 - w / 2,
    oy = ((top + bottom) * scale) / 2 - (inset.top + free / 2);
  const pos = world.map((p) => ({
    x: p.x * scale - ox,
    y: p.y * scale - oy,
    segment: p.segment,
  }));
  const images = [];
  if (tiles && TILE_URL && world.length && w && h)
    for (let x = Math.floor(ox / 256); x <= Math.floor((ox + w) / 256); x++)
      for (
        let y = Math.max(0, Math.floor(oy / 256));
        y <= Math.min(n - 1, Math.floor((oy + h) / 256));
        y++
      ) {
        const uri = tileUrl(z, ((x % n) + n) % n, y);
        images.push(
          <Image
            key={uri}
            source={{ uri }}
            resizeMode="stretch"
            onError={() => setUnavailable(true)}
            style={{
              position: 'absolute',
              left: x * 256 - ox,
              top: y * 256 - oy,
              width: 256,
              height: 256,
              opacity: muted ? 0.42 : 0.82,
            }}
          />,
        );
      }
  const route = pos
    .map(
      (p, i) =>
        (i && p.segment === pos[i - 1].segment ? 'L' : 'M') +
        p.x.toFixed(2) +
        ' ' +
        p.y.toFixed(2),
    )
    .join(' ');
  return (
    <View
      style={[
        StyleSheet.absoluteFill,
        {
          overflow: 'hidden',
          backgroundColor: tiles ? '#e8ebe3' : 'transparent',
        },
      ]}
      onLayout={(e) => setSize(e.nativeEvent.layout)}
    >
      {images}
      {w > 0 && pos.length > 0 && (
        <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
          <Path
            d={route}
            stroke={color}
            strokeWidth={inset.top ? 6 : 4}
            strokeLinejoin="round"
            strokeLinecap="round"
            fill="none"
          />
          {[pos[0], pos[pos.length - 1]].map((p, i) => (
            <Circle
              key={i}
              cx={p.x}
              cy={p.y}
              r={6}
              fill={i ? color : 'white'}
              stroke={i ? 'white' : color}
              strokeWidth={2}
            />
          ))}
        </Svg>
      )}
      {tiles && !!points.length && (
        <Text
          accessibilityRole="link"
          onPress={() =>
            void Linking.openURL(ATTRIBUTION_LINK)
          }
          style={{
            position: 'absolute',
            bottom: 2,
            right: 2,
            fontSize: 10,
            color: '#263f36',
            backgroundColor: '#ffffffdd',
          }}
        >
          {!TILE_URL ? 'Map tiles unavailable · ' : unavailable ? 'Map not loaded · ' : ''}{TILE_ATTRIBUTION}
        </Text>
      )}
    </View>
  );
}
