// Wardrobe data (spec mobile/025, SRS §3 and §5). Pure: no React or Expo imports.

export type Slot = 'top' | 'outer' | 'bottom' | 'shoes' | 'watch' | 'accessory';
export const CATEGORIES: Record<string, { slot: Slot; formality: number; group: 'Tops' | 'Bottoms' | 'Shoes' | 'Outerwear' | 'Accessories' }> = {
  'T-shirt': { slot: 'top', formality: 1, group: 'Tops' },
  Shirt: { slot: 'top', formality: 3, group: 'Tops' },
  Polo: { slot: 'top', formality: 2, group: 'Tops' },
  Kurta: { slot: 'top', formality: 3, group: 'Tops' },
  Jacket: { slot: 'outer', formality: 3, group: 'Outerwear' },
  Hoodie: { slot: 'outer', formality: 1, group: 'Outerwear' },
  Sweater: { slot: 'outer', formality: 2, group: 'Outerwear' },
  Waistcoat: { slot: 'outer', formality: 4, group: 'Outerwear' },
  Trousers: { slot: 'bottom', formality: 3, group: 'Bottoms' },
  Jeans: { slot: 'bottom', formality: 2, group: 'Bottoms' },
  Shorts: { slot: 'bottom', formality: 1, group: 'Bottoms' },
  Shalwar: { slot: 'bottom', formality: 3, group: 'Bottoms' },
  Sneakers: { slot: 'shoes', formality: 1, group: 'Shoes' },
  'Formal shoes': { slot: 'shoes', formality: 4, group: 'Shoes' },
  Loafers: { slot: 'shoes', formality: 3, group: 'Shoes' },
  Sandals: { slot: 'shoes', formality: 1, group: 'Shoes' },
  Watch: { slot: 'watch', formality: 3, group: 'Accessories' },
  Belt: { slot: 'accessory', formality: 3, group: 'Accessories' },
  Cap: { slot: 'accessory', formality: 1, group: 'Accessories' },
  Sunglasses: { slot: 'accessory', formality: 2, group: 'Accessories' },
  Bag: { slot: 'accessory', formality: 2, group: 'Accessories' },
};
export const CATEGORY_NAMES = Object.keys(CATEGORIES);
export const GROUPS = ['Tops', 'Bottoms', 'Shoes', 'Outerwear', 'Accessories'] as const;
export const OCCASIONS = ['Casual', 'University', 'Office', 'Party', 'Wedding', 'Gym', 'Date', 'Formal'] as const;
export const SEASONS = ['Summer', 'Winter', 'All season', 'Monsoon'] as const;
export const PATTERNS = ['Solid', 'Stripes', 'Checks', 'Print', 'Other'] as const;
export type Occasion = typeof OCCASIONS[number];
export type Season = typeof SEASONS[number];

export type Item = {
  id: string; name: string; category: string; colorName: string; colorHex: string; secondary: string[];
  pattern: string; occasions: Occasion[]; seasons: Season[]; tags: string[]; price: number | null; favorite: boolean;
  photo: string; original: string; thumb: string; back?: string; cutout: boolean; tagged: boolean;
  wornCount: number; lastWorn: string; createdAt: number;
};
export type Outfit = { id: string; name: string; occasion: string; items: string[]; reason: string; source: 'ai' | 'manual'; favorite: boolean; createdAt: number; thumb?: string; colors?: Partial<Record<'shirt' | 'pants', string>> };
export type Wear = { id: string; date: string; outfit: string | null; items: string[] };
export type Gender = 'male' | 'female';
export type Body = 'slim' | 'regular' | 'athletic' | 'broad';
export type Scene = 'studio' | 'campus' | 'office' | 'street' | 'wedding' | 'gym' | 'park';
export const SCENES: Scene[] = ['studio', 'campus', 'office', 'street', 'wedding', 'gym', 'park'];
export const SKINS = ['#F6D7C3', '#E8B796', '#C98E68', '#A86F4C', '#7C4A2E', '#4E2E1C'];
export const HAIRS = 6;
export type Avatar = { gender: Gender; body: Body; heightCm: number; skin: number; hair: number; scene: Scene; matchOccasion: boolean; created: boolean };
export type Saving = { id: string; what: string; price: number; date: string; look?: string };
export type WardrobeStore = { version: 1; owner: string; items: Item[]; outfits: Outfit[]; wears: Wear[]; avatar: Avatar; settings: { autoCutout: boolean }; savings: Saving[] };

export const defaultAvatar = (): Avatar => ({ gender: 'male', body: 'regular', heightCm: 175, skin: 1, hair: 0, scene: 'studio', matchOccasion: true, created: false });
export const emptyWardrobe = (owner: string): WardrobeStore => ({ version: 1, owner, items: [], outfits: [], wears: [], avatar: defaultAvatar(), settings: { autoCutout: true }, savings: [] });
export const slotOf = (category: string): Slot => CATEGORIES[category]?.slot ?? 'accessory';
export const MAX_ITEMS = 500;

const str = (v: unknown, max = 60) => typeof v === 'string' ? v.trim().slice(0, max) : '';
const hex = (v: unknown) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toUpperCase() : '';
const pick = <T extends string>(v: unknown, list: readonly T[]) => Array.isArray(v) ? [...new Set(v.filter((x): x is T => list.includes(x as T)))] : [];
const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

export function normaliseItem(v: Record<string, unknown>): Item | null {
  const id = str(v.id, 64), category = CATEGORIES[str(v.category)] ? str(v.category) : '';
  if (!id || !category || !str(v.photo, 400)) return null;
  const price = typeof v.price === 'number' && Number.isInteger(v.price) && v.price > 0 && v.price <= 10000000 ? v.price : null;
  return {
    id, name: str(v.name, 60) || category, category, colorName: str(v.colorName, 30) || 'Other', colorHex: hex(v.colorHex) || '#808080',
    secondary: Array.isArray(v.secondary) ? v.secondary.map(hex).filter(Boolean).slice(0, 3) : [],
    pattern: (PATTERNS as readonly string[]).includes(v.pattern as string) ? v.pattern as string : 'Solid',
    occasions: pick(v.occasions, OCCASIONS), seasons: pick(v.seasons, SEASONS), tags: Array.isArray(v.tags) ? v.tags.map(t => str(t, 24)).filter(Boolean).slice(0, 8) : [],
    price, favorite: v.favorite === true, photo: str(v.photo, 400), original: str(v.original, 400) || str(v.photo, 400), thumb: str(v.thumb, 400) || str(v.photo, 400), ...(str(v.back, 400) ? { back: str(v.back, 400) } : {}),
    cutout: v.cutout === true, tagged: v.tagged === true,
    wornCount: typeof v.wornCount === 'number' && v.wornCount >= 0 ? Math.floor(v.wornCount) : 0,
    lastWorn: typeof v.lastWorn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.lastWorn) ? v.lastWorn : '',
    createdAt: typeof v.createdAt === 'number' ? v.createdAt : 0,
  };
}

export function parseWardrobe(raw: string | null, owner: string): WardrobeStore {
  const base = emptyWardrobe(owner);
  if (!raw) return base;
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    if (!obj(v) || v.owner !== owner) return base;
    const items = (Array.isArray(v.items) ? v.items : []).flatMap(x => { const i = obj(x) ? normaliseItem(x) : null; return i ? [i] : []; });
    const ids = new Set(items.map(i => i.id));
    const outfits = (Array.isArray(v.outfits) ? v.outfits : []).flatMap(x => {
      if (!obj(x) || !str(x.id, 64)) return [];
      const list = Array.isArray(x.items) ? x.items.filter((i): i is string => typeof i === 'string' && ids.has(i)) : [];
      const colors = obj(x.colors) ? Object.fromEntries((['shirt', 'pants'] as const).flatMap(k => hex((x.colors as Record<string, unknown>)[k]) ? [[k, hex((x.colors as Record<string, unknown>)[k])]] : [])) : undefined;
      return list.length || colors ? [{ id: str(x.id, 64), name: str(x.name, 60) || 'Outfit', occasion: str(x.occasion, 20), items: list, reason: str(x.reason, 240), source: x.source === 'ai' ? 'ai' as const : 'manual' as const, favorite: x.favorite === true, createdAt: typeof x.createdAt === 'number' ? x.createdAt : 0, ...(str(x.thumb, 400) ? { thumb: str(x.thumb, 400) } : {}), ...(colors && Object.keys(colors).length ? { colors } : {}) }] : [];
    });
    const wears = (Array.isArray(v.wears) ? v.wears : []).flatMap(x => obj(x) && typeof x.date === 'string' ? [{ id: str(x.id, 64), date: x.date, outfit: typeof x.outfit === 'string' ? x.outfit : null, items: Array.isArray(x.items) ? x.items.filter((i): i is string => typeof i === 'string') : [] }] : []);
    const a = obj(v.avatar) ? v.avatar : {};
    const avatar: Avatar = {
      gender: a.gender === 'female' ? 'female' : 'male',
      body: ['slim', 'regular', 'athletic', 'broad'].includes(a.body as string) ? a.body as Body : 'regular',
      heightCm: typeof a.heightCm === 'number' && a.heightCm >= 140 && a.heightCm <= 210 ? Math.round(a.heightCm) : 175,
      skin: typeof a.skin === 'number' && a.skin >= 0 && a.skin < SKINS.length ? a.skin : 1,
      hair: typeof a.hair === 'number' && a.hair >= 0 && a.hair < HAIRS ? a.hair : 0,
      scene: SCENES.includes(a.scene as Scene) ? a.scene as Scene : 'studio',
      matchOccasion: a.matchOccasion !== false, created: a.created === true,
    };
    const settings = { autoCutout: !(obj(v.settings) && v.settings.autoCutout === false) };
    const savings = (Array.isArray(v.savings) ? v.savings : []).flatMap(x => {
      if (!obj(x)) return [];
      const price = typeof x.price === 'number' && Number.isInteger(x.price) && x.price > 0 && x.price <= 10000000 ? x.price : 0;
      const date = typeof x.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.date) ? x.date : '';
      return str(x.id, 64) && str(x.what, 60) && price && date ? [{ id: str(x.id, 64), what: str(x.what, 60), price, date, ...(str(x.look, 64) ? { look: str(x.look, 64) } : {}) }] : [];
    });
    return { version: 1, owner, items, outfits, wears, avatar, settings, savings };
  } catch { return base; }
}

export function addItem(s: WardrobeStore, item: Item): WardrobeStore {
  if (s.items.length >= MAX_ITEMS) throw new Error(`Your wardrobe can hold up to ${MAX_ITEMS} items.`);
  const clean = normaliseItem(item as unknown as Record<string, unknown>);
  if (!clean) throw new Error('Choose a category and add a photo.');
  return { ...s, items: [clean, ...s.items.filter(i => i.id !== clean.id)] };
}
export function updateItem(s: WardrobeStore, id: string, patch: Partial<Item>): WardrobeStore {
  return { ...s, items: s.items.map(i => i.id === id ? normaliseItem({ ...i, ...patch, id } as unknown as Record<string, unknown>) ?? i : i) };
}
// Deleting an item also removes it from outfits; outfits left empty are dropped.
export function removeItem(s: WardrobeStore, id: string): WardrobeStore {
  const outfits = s.outfits.map(o => ({ ...o, items: o.items.filter(i => i !== id) })).filter(o => o.items.length);
  return { ...s, items: s.items.filter(i => i.id !== id), outfits };
}
export function saveOutfit(s: WardrobeStore, o: Outfit): WardrobeStore {
  const ids = new Set(s.items.map(i => i.id));
  const items = o.items.filter(i => ids.has(i));
  if (!items.length && !(o.colors && Object.keys(o.colors).length)) throw new Error('An outfit needs at least one item.');
  return { ...s, outfits: [{ ...o, items }, ...s.outfits.filter(x => x.id !== o.id)].slice(0, 300) };
}
export const removeOutfit = (s: WardrobeStore, id: string): WardrobeStore => ({ ...s, outfits: s.outfits.filter(o => o.id !== id) });

// Wearing counts once per item per day.
export function markWorn(s: WardrobeStore, items: string[], date: string, wearId: string, outfit: string | null = null): WardrobeStore {
  const today = new Set(s.wears.filter(w => w.date === date).flatMap(w => w.items));
  const fresh = items.filter(i => !today.has(i) && s.items.some(x => x.id === i));
  if (!fresh.length) return s;
  return {
    ...s,
    wears: [{ id: wearId, date, outfit, items: fresh }, ...s.wears].slice(0, 2000),
    items: s.items.map(i => fresh.includes(i.id) ? { ...i, wornCount: i.wornCount + 1, lastWorn: i.lastWorn > date ? i.lastWorn : date } : i),
  };
}

// What the model wears: chosen items per slot, defaults for top and bottom.
export type Dressed = Record<Slot, Item | 'default' | null>;
export function dress(items: Item[]): Dressed {
  const out: Dressed = { top: 'default', bottom: 'default', outer: null, shoes: null, watch: null, accessory: null };
  for (const i of items) out[slotOf(i.category)] = i;
  return out;
}
export function withItem(current: string[], item: Item, all: Item[]): string[] {
  const slot = slotOf(item.category);
  return [...current.filter(id => { const x = all.find(a => a.id === id); return x && slotOf(x.category) !== slot; }), item.id];
}

export const OCCASION_SCENE: Record<string, Scene> = { Casual: 'street', University: 'campus', Office: 'office', Formal: 'office', Party: 'street', Wedding: 'wedding', Gym: 'gym', Date: 'park' };
export const sceneFor = (avatar: Avatar, occasion?: string): Scene => avatar.matchOccasion && occasion && OCCASION_SCENE[occasion] ? OCCASION_SCENE[occasion] : avatar.scene;

// Order of the item strip under the model (outer, top, bottom, shoes, watch, accessory).
const STRIP: Slot[] = ['outer', 'top', 'bottom', 'shoes', 'watch', 'accessory'];
export const stripOrder = (items: Item[]) => [...items].sort((a, b) => STRIP.indexOf(slotOf(a.category)) - STRIP.indexOf(slotOf(b.category)));
