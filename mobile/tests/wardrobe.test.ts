import test from 'node:test';
import assert from 'node:assert/strict';
import { addItem, dress, emptyWardrobe, markWorn, parseWardrobe, removeItem, saveOutfit, sceneFor, withItem, type Item } from '../src/features/wardrobe/model.ts';
import { checkColors, colorName, isNeutral, pairType } from '../src/features/wardrobe/colors.ts';
import { missingForOutfits, ruleOutfits, scoreOutfit, validOutfit } from '../src/features/wardrobe/scoring.ts';
import { costPerWear, groupCounts, unworn, wornColors } from '../src/features/wardrobe/insights.ts';

const item = (id: string, category: string, colorHex: string, extra: Partial<Item> = {}): Item => ({
  id, name: id, category, colorName: colorName(colorHex), colorHex, secondary: [], pattern: 'Solid', occasions: ['Casual'], seasons: ['All season'], tags: [],
  price: null, favorite: false, photo: `file:///${id}.jpg`, original: '', thumb: '', cutout: true, tagged: true, wornCount: 0, lastWorn: '', createdAt: Date.parse('2026-08-01'), ...extra,
});
const black = item('black-shirt', 'Shirt', '#111111'), beige = item('beige', 'Trousers', '#D8C3A0'), white = item('sneakers', 'Sneakers', '#F5F5F5');
const red = item('red-tee', 'T-shirt', '#D11F2A'), green = item('green-shorts', 'Shorts', '#1FA33A'), jeans = item('jeans', 'Jeans', '#4A6A8F');

test('the store parses safely and keeps owner, avatar and scene', () => {
  let s = emptyWardrobe('u');
  s = addItem(s, black); s = addItem(s, beige);
  const back = parseWardrobe(JSON.stringify({ ...s, avatar: { ...s.avatar, scene: 'campus', heightCm: 999 } }), 'u');
  assert.equal(back.items.length, 2); assert.equal(back.avatar.scene, 'campus'); assert.equal(back.avatar.heightCm, 175);
  assert.equal(parseWardrobe(JSON.stringify(s), 'other').items.length, 0, 'another owner gets an empty store');
  assert.equal(parseWardrobe('garbage', 'u').items.length, 0);
  assert.throws(() => addItem(s, { ...black, id: 'x', category: 'Spaceship' }));
});

test('removing an item cleans outfits; wearing counts once a day', () => {
  let s = [black, beige, white].reduce(addItem, emptyWardrobe('u'));
  s = saveOutfit(s, { id: 'o1', name: 'Smart', occasion: 'Casual', items: ['black-shirt', 'beige', 'sneakers'], reason: '', source: 'manual', favorite: false, createdAt: 1 });
  s = markWorn(s, ['black-shirt', 'beige'], '2026-11-17', 'w1', 'o1');
  s = markWorn(s, ['black-shirt'], '2026-11-17', 'w2');
  assert.equal(s.items.find(i => i.id === 'black-shirt')!.wornCount, 1);
  assert.equal(s.items.find(i => i.id === 'black-shirt')!.lastWorn, '2026-11-17');
  s = removeItem(s, 'beige');
  assert.deepEqual(s.outfits[0].items, ['black-shirt', 'sneakers']);
});

test('the model wears a white shirt and black trousers by default', () => {
  const d = dress([]);
  assert.equal(d.top, 'default'); assert.equal(d.bottom, 'default'); assert.equal(d.shoes, null);
  const withJeans = dress([jeans]);
  assert.equal(withJeans.bottom, jeans); assert.equal(withJeans.top, 'default');
  assert.deepEqual(withItem(['black-shirt', 'beige'], jeans, [black, beige, jeans]), ['black-shirt', 'jeans'], 'same slot is replaced');
  assert.equal(sceneFor({ gender: 'male', body: 'regular', heightCm: 175, skin: 1, hair: 0, scene: 'studio', matchOccasion: true, created: true }, 'University'), 'campus');
  assert.equal(sceneFor({ gender: 'male', body: 'regular', heightCm: 175, skin: 1, hair: 0, scene: 'park', matchOccasion: false, created: true }, 'University'), 'park');
});

test('colour rules: neutrals, names, clash', () => {
  for (const h of ['#111111', '#F5F5F5', '#D8C3A0', '#1C2A4A', '#4A6A8F']) assert.equal(isNeutral(h), true, h);
  assert.equal(isNeutral('#D11F2A'), false);
  assert.equal(colorName('#101010'), 'Black'); assert.equal(colorName('#D9C4A2'), 'Beige'); assert.equal(colorName('#C0262D'), 'Red');
  assert.equal(pairType('#D11F2A', '#1FA33A'), 'clash');
  const good = checkColors(['#111111', '#D8C3A0', '#F5F5F5']);
  assert.ok(good.score >= 8, String(good.score)); assert.equal(good.type, 'neutral'); assert.equal(good.contrast, 'High');
  const bad = checkColors(['#D11F2A', '#1FA33A']);
  assert.ok(bad.score <= 4, String(bad.score)); assert.equal(bad.type, 'clash'); assert.deepEqual(bad.clash, [0, 1]);
});

test('outfit scores come from the rules and outfits must be valid', () => {
  const s = scoreOutfit([black, beige, white], 'Casual');
  assert.ok(s.score >= 8.5, String(s.score)); assert.equal(s.occasionFit, 100);
  assert.ok(scoreOutfit([red, green, white], 'Casual').score < 6.5);
  assert.equal(validOutfit(['black-shirt', 'beige', 'sneakers'], [black, beige, white]).ok, true);
  assert.match(validOutfit(['black-shirt', 'red-tee', 'beige', 'sneakers'], [black, red, beige, white]).reason, /same slot/);
  assert.match(validOutfit(['black-shirt', 'nope'], [black]).reason, /do not own/);
  assert.match(validOutfit(['black-shirt', 'beige'], [black, beige]).reason, /shoes/);
  assert.equal(validOutfit(['red-tee', 'green-shorts'], [red, green], 'Gym').ok, true);
  assert.deepEqual(missingForOutfits([black]), ['trousers or jeans', 'a pair of shoes']);
  const rules = ruleOutfits([black, red, beige, jeans, white], 'Casual');
  assert.equal(rules.length, 4); assert.ok(rules[0].score.score >= rules[3].score.score);
  assert.equal(ruleOutfits([black, beige, white], 'Casual', [['black-shirt', 'beige', 'sneakers']]).length, 0, 'excluded sets are skipped');
});

test('insights: counts, colours, unworn and cost per wear only with prices', () => {
  let s = [black, beige, white, jeans].reduce(addItem, emptyWardrobe('u'));
  s = markWorn(s, ['black-shirt', 'beige', 'sneakers'], '2026-11-10', 'w1');
  s = markWorn(s, ['black-shirt', 'jeans'], '2026-11-12', 'w2');
  assert.deepEqual(groupCounts(s.items), { Tops: 1, Bottoms: 2, Shoes: 1, Outerwear: 0, Accessories: 0 });
  const c = wornColors(s, '2026-11-01', '2026-11-30');
  assert.equal(c.total, 5); assert.deepEqual(c.colors[0], { name: 'Black', share: 40 });
  assert.equal(unworn(s.items, '2026-11-17').length, 0);
  assert.equal(unworn(s.items, '2027-02-01').length, 4);
  assert.deepEqual(costPerWear(s.items), [], 'no prices, no money figures');
  s = { ...s, items: s.items.map(i => i.id === 'black-shirt' ? { ...i, price: 3000 } : i) };
  assert.equal(costPerWear(s.items)[0].perWear, 1500);
});

import { addSaving, checkSaving, moneySaved, removeSaving, rupees } from '../src/features/wardrobe/savings.ts';

test('money saved comes only from Didn\'t-buy entries', () => {
  let s = emptyWardrobe('u');
  assert.equal(moneySaved(s.savings), null, 'no entries, no figure');
  const a = checkSaving(' Sneakers ', 'Rs 3,000', '2026-11-20'); const b = checkSaving('Jacket', '1500', '2026-11-21');
  assert.ok(a.ok && b.ok);
  if (!a.ok || !b.ok) return;
  s = addSaving(s, { id: '1', ...a.value }); s = addSaving(s, { id: '2', ...b.value }); s = addSaving(s, { id: '2', ...b.value });
  const t = moneySaved(s.savings)!;
  assert.equal(t.total, 4500); assert.equal(t.count, 2); assert.equal(rupees(t.total), 'PKR 4,500');
  assert.equal(moneySaved(s.savings, '2026-11-21', '2026-11-30')!.total, 1500);
  assert.equal(checkSaving('', '100', '2026-11-20').ok, false); assert.equal(checkSaving('x', '0', '2026-11-20').ok, false);
  assert.equal(parseWardrobe(JSON.stringify(s), 'u').savings.length, 2);
  assert.equal(removeSaving(s, '1').savings.length, 1);
});
