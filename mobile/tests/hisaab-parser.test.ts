import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSpend, detectCategory } from '../src/features/hisaab/parser.ts';
import { defaultCategories } from '../src/features/hisaab/model.ts';

const cats = defaultCategories();
const parse = (text: string, learned = {}) => parseSpend(text, cats, learned);

test('a one-line report becomes several sorted items', () => {
  const r = parse('chai 60, rickshaw 150, photocopy 40');
  assert.equal(r.items.length, 3);
  assert.equal(r.total, 250);
  assert.deepEqual(r.items.map(i => [i.label, i.amount, i.category]), [['Chai', 60, 'canteen'], ['Rickshaw', 150, 'transport'], ['Photocopy', 40, 'books']]);
});

test('amount forms: Rs, commas, k, hazar, lakh', () => {
  assert.equal(parse('Rs 60 chai').items[0].amount, 60);
  assert.equal(parse('rs.60 chai').items[0].amount, 60);
  assert.equal(parse('fee 1,200').items[0].amount, 1200);
  assert.equal(parse('laptop fund 1.5k').items[0].amount, 1500);
  assert.equal(parse('fees 2k').items[0].amount, 2000);
  assert.equal(parse('fees 2 hazar').items[0].amount, 2000);
  assert.equal(parse('fees 2 hazaar').items[0].amount, 2000);
  assert.equal(parse('admission 1 lakh').items[0].amount, 100000);
  assert.equal(parse('60 chai').items[0].label, 'Chai');
});

test('nothing today saves an empty report', () => {
  for (const t of ['nothing', 'Nothing today', 'kuch nahi', 'kuch nai', 'zero', '0', 'no spend']) assert.equal(parse(t).nothing, true, t);
  assert.equal(parse('').nothing, false);
});

test('and, aur, + split items only when both sides have an amount', () => {
  assert.equal(parse('chai 60 and bus 50').items.length, 2);
  assert.equal(parse('chai 60 aur bus 50').items.length, 2);
  assert.equal(parse('chai 60 + bus 50').items.length, 2);
  const joined = parse('samosa and chai 120');
  assert.equal(joined.items.length, 1);
  assert.equal(joined.items[0].label, 'Samosa & chai');
  assert.equal(joined.items[0].category, 'canteen');
  assert.equal(parse('samosa & chai 120').items[0].label, 'Samosa & chai');
});

test('several amounts in one segment become several items', () => {
  assert.deepEqual(parse('chai 60 samosa 40').items.map(i => [i.label, i.amount]), [['Chai', 60], ['Samosa', 40]]);
  assert.deepEqual(parse('60 chai 40 samosa').items.map(i => [i.label, i.amount]), [['Chai', 60], ['Samosa', 40]]);
});

test('missing or out-of-range amounts are flagged', () => {
  const r = parse('chai 60, samosa');
  assert.equal(r.items[1].error, 'no-amount');
  assert.equal(r.total, 60);
  assert.equal(parse('car 5000000').items[0].error, 'range');
});

test('typed category names, learned words, then keywords; unknown is Other with a question', () => {
  assert.equal(parse('canteen 200').items[0].category, 'canteen');
  assert.equal(parse('books 300').items[0].category, 'books');
  assert.equal(parse('mobile 100').items[0].category, 'load');
  const unknown = parse('zinger 450').items[0];
  assert.deepEqual([unknown.category, unknown.uncertain, unknown.word], ['other', true, 'zinger']);
  assert.equal(parse('zinger 450', { zinger: 'canteen' }).items[0].category, 'canteen');
  assert.equal(parse('photocopies 140').items[0].category, 'books');
  assert.equal(parse('easyload 100').items[0].category, 'load');
  assert.equal(parse('bundle 300').items[0].category, 'load');
});

test('filler words are removed from labels', () => {
  assert.equal(parse('chai ka 60').items[0].label, 'Chai');
  assert.equal(parse('60 for rickshaw').items[0].label, 'Rickshaw');
});

test('at most 30 items in one report', () => {
  const r = parse(Array.from({ length: 35 }, (_, i) => `chai ${i + 1}`).join(', '));
  assert.equal(r.items.length, 30);
  assert.equal(r.tooMany, true);
});

// Spec SC-3: at least 85% of typical student items are sorted without falling back to Other.
const FIXTURES: [string, string][] = [
  ['chai', 'canteen'], ['samosa', 'canteen'], ['biryani', 'canteen'], ['shawarma', 'canteen'], ['paratha roll', 'canteen'], ['cold drink', 'canteen'], ['lunch', 'canteen'],
  ['nashta', 'canteen'], ['juice', 'canteen'], ['fries', 'canteen'], ['lassi', 'canteen'], ['pakoray', 'canteen'], ['ice cream', 'canteen'], ['biscuits', 'canteen'], ['anda shami', 'canteen'],
  ['rickshaw', 'transport'], ['bus', 'transport'], ['careem', 'transport'], ['indrive', 'transport'], ['petrol', 'transport'], ['metro', 'transport'], ['qingqi', 'transport'], ['van fare', 'transport'], ['bykea', 'transport'],
  ['photocopy', 'books'], ['printout', 'books'], ['notes', 'books'], ['register', 'books'], ['pen', 'books'], ['assignment binding', 'books'], ['lab manual', 'books'], ['stationery', 'books'],
  ['load', 'load'], ['jazz package', 'load'], ['internet bundle', 'load'], ['easyload', 'load'], ['zong', 'load'],
  ['movie', 'outings'], ['pizza', 'outings'], ['birthday treat', 'outings'], ['kfc', 'outings'], ['gaming', 'outings'],
  ['exam fee', 'fees'], ['fine', 'fees'], ['society dues', 'fees'], ['registration', 'fees'],
  ['haircut', 'other'], ['medicine', 'other'],
];

test('the keyword table sorts at least 85% of the fixture list correctly', () => {
  const right = FIXTURES.filter(([label, want]) => detectCategory(label, cats, {}).category === want).length;
  const wrong = FIXTURES.filter(([label, want]) => detectCategory(label, cats, {}).category !== want).map(([l]) => l);
  assert.ok(right / FIXTURES.length >= 0.85, `only ${right}/${FIXTURES.length}; wrong: ${wrong.join(', ')}`);
});
