// Map tiles (spec mobile/026, REQ-ACT-026). OpenStreetMap's volunteer servers block app traffic and CARTO's basemaps now
// require a key, so the app uses a keyed provider set in .env.local (not committed):
//   EXPO_PUBLIC_MAP_TILE_URL=https://api.maptiler.com/maps/streets-v2/256/{z}/{x}/{y}@2x.png?key=...
// Without it there are no tiles: the map shows "Map tiles unavailable" and still draws the route.
export const TILE_URL = process.env.EXPO_PUBLIC_MAP_TILE_URL || '';
export const TILE_ATTRIBUTION = process.env.EXPO_PUBLIC_MAP_TILE_ATTRIBUTION || '© OpenStreetMap contributors';
export const ATTRIBUTION_LINK = 'https://www.openstreetmap.org/copyright';
const SUBDOMAINS = ['a', 'b', 'c', 'd'];

export function tileUrl(z: number, x: number, y: number) {
  return TILE_URL.replace('{s}', SUBDOMAINS[(x + y) % SUBDOMAINS.length]).replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y));
}
