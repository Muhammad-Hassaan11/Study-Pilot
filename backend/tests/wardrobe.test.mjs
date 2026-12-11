import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkImage, checkItems, cleanRecommend, cleanTags } from '../supabase/functions/_shared/wardrobe.ts';

test('tags are cleaned against the allowed lists', () => {
  const t = cleanTags({ category: 'shirt', colorName: 'black', colorHex: '#111111', secondary: ['#ffffff', 'nope'], pattern: 'solid', occasions: ['casual', 'Office', 'Space'], seasons: ['All season'], fabric: 'Cotton', name: '' });
  assert.equal(t.category, 'Shirt'); assert.equal(t.colorName, 'Black'); assert.deepEqual(t.secondary, ['#FFFFFF']);
  assert.deepEqual(t.occasions, ['Casual', 'Office']); assert.equal(t.name, 'Black Shirt');
  assert.throws(() => cleanTags({ category: 'cat' }), /clothing item/);
  assert.equal(cleanTags({ category: 'Jeans', colorHex: 'blue' }).colorHex, '#808080');
});

test('images must be base64 and small', () => {
  assert.throws(() => checkImage('abc'), /600 KB/);
  assert.throws(() => checkImage('a'.repeat(900000)), /600 KB/);
  assert.equal(checkImage('A'.repeat(5000)).length, 5000);
});

const items = checkItems([
  { id: 'a', name: 'Black Shirt', category: 'Shirt', color: 'Black', occasions: ['Casual'] },
  { id: 'b', name: 'Beige Trousers', category: 'Trousers', color: 'Beige' },
  { id: 'c', name: 'White Sneakers', category: 'Sneakers', color: 'White' },
  { id: 'd', name: 'Blue Jeans', category: 'Jeans', color: 'Blue' },
  { id: 'e', name: 'Red Tee', category: 'T-shirt', color: 'Red' },
  { id: 'bad', name: 'x', category: 'Rocket' },
]);

test('recommendations keep only owned, complete, new outfits', () => {
  assert.equal(items.length, 5);
  const r = cleanRecommend({ outfits: [
    { name: 'Smart casual', items: ['a', 'b', 'c'], reason: 'Neutral' },
    { name: 'Invented', items: ['a', 'zzz', 'c'], reason: '' },
    { name: 'Two tops', items: ['a', 'e', 'b', 'c'], reason: '' },
    { name: 'No shoes', items: ['a', 'd'], reason: '' },
    { name: 'Repeat', items: ['c', 'b', 'a'], reason: '' },
    { name: 'Denim', items: ['e', 'd', 'c'], reason: 'Easy' },
  ] }, items, 'Casual', [['e', 'd', 'c']]);
  assert.deepEqual(r.outfits.map(o => o.name), ['Smart casual']);
  assert.equal(cleanRecommend({ outfits: [{ name: 'Gym', items: ['e', 'd'], reason: '' }] }, items, 'Gym').outfits.length, 1);
  assert.throws(() => checkItems([]), /top/);
});
