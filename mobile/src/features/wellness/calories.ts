// Calorie target and offline meal estimates (SRS §3.7). Pure. Estimates only — not medical advice.

export type Sex = 'male' | 'female';
export type Activity = 'low' | 'light' | 'moderate' | 'high' | 'very-high';
export type Goal = 'lose' | 'keep' | 'gain';
export type CalorieProfile = { age: number; sex: Sex; heightCm: number; weightKg: number; activity: Activity; goal: Goal };
export const ACTIVITY_FACTOR: Record<Activity, number> = { low: 1.2, light: 1.375, moderate: 1.55, high: 1.725, 'very-high': 1.9 };
export const MIN_AGE = 16;
export const FLOOR = 1200;

export function checkProfile(p: CalorieProfile): string | null {
  if (!Number.isFinite(p.age) || p.age < 10 || p.age > 100) return 'Enter an age between 10 and 100.';
  if (!Number.isFinite(p.heightCm) || p.heightCm < 100 || p.heightCm > 250) return 'Enter a height between 100 and 250 cm.';
  if (!Number.isFinite(p.weightKg) || p.weightKg < 25 || p.weightKg > 300) return 'Enter a weight between 25 and 300 kg.';
  if (!(p.activity in ACTIVITY_FACTOR) || !['male', 'female'].includes(p.sex) || !['lose', 'keep', 'gain'].includes(p.goal)) return 'Choose all options.';
  return null;
}

// Mifflin–St Jeor BMR × activity, ±500 for the goal, never below 1,200. Null under 16 (FR-W5).
export function dailyTarget(p: CalorieProfile): { bmr: number; maintain: number; target: number } | null {
  if (checkProfile(p) || p.age < MIN_AGE) return null;
  const bmr = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'male' ? 5 : -161);
  const maintain = bmr * ACTIVITY_FACTOR[p.activity];
  const target = Math.max(FLOOR, maintain + (p.goal === 'lose' ? -500 : p.goal === 'gain' ? 500 : 0));
  const round = (n: number) => Math.round(n / 10) * 10;
  return { bmr: Math.round(bmr), maintain: round(maintain), target: round(target) };
}

// About 60 common foods, kcal per typical portion (FR-W4).
export const FOODS: Record<string, { kcal: number; unit: string; words: string[] }> = {
  roti: { kcal: 120, unit: 'roti', words: ['roti', 'chapati', 'chapatti', 'phulka'] },
  naan: { kcal: 260, unit: 'naan', words: ['naan', 'nan'] },
  paratha: { kcal: 300, unit: 'paratha', words: ['paratha', 'parontha', 'parātha'] },
  puri: { kcal: 140, unit: 'puri', words: ['puri', 'poori'] },
  rice: { kcal: 200, unit: 'plate', words: ['chawal', 'rice'] },
  biryani: { kcal: 450, unit: 'plate', words: ['biryani', 'biriyani'] },
  pulao: { kcal: 380, unit: 'plate', words: ['pulao', 'pilaf'] },
  daal: { kcal: 180, unit: 'bowl', words: ['daal', 'dal', 'dhal'] },
  chana: { kcal: 220, unit: 'bowl', words: ['chana', 'chanay', 'cholay', 'chole'] },
  sabzi: { kcal: 150, unit: 'bowl', words: ['sabzi', 'sabji', 'aloo', 'bhindi', 'palak', 'gobhi'] },
  qeema: { kcal: 300, unit: 'bowl', words: ['qeema', 'keema'] },
  karahi: { kcal: 380, unit: 'bowl', words: ['karahi', 'karhai'] },
  korma: { kcal: 400, unit: 'bowl', words: ['korma', 'qorma'] },
  nihari: { kcal: 450, unit: 'bowl', words: ['nihari'] },
  haleem: { kcal: 350, unit: 'bowl', words: ['haleem'] },
  salan: { kcal: 280, unit: 'bowl', words: ['salan', 'curry', 'shorba'] },
  kabab: { kcal: 180, unit: 'piece', words: ['kabab', 'kebab', 'seekh', 'shami'] },
  tikka: { kcal: 250, unit: 'piece', words: ['tikka', 'boti'] },
  egg: { kcal: 80, unit: 'egg', words: ['egg', 'eggs', 'anda', 'anday', 'anday'] },
  omelette: { kcal: 160, unit: 'omelette', words: ['omelette', 'omelet', 'khagina'] },
  chai: { kcal: 90, unit: 'cup', words: ['chai', 'tea'] },
  coffee: { kcal: 110, unit: 'cup', words: ['coffee'] },
  milk: { kcal: 150, unit: 'glass', words: ['milk', 'doodh'] },
  lassi: { kcal: 220, unit: 'glass', words: ['lassi'] },
  juice: { kcal: 120, unit: 'glass', words: ['juice'] },
  soda: { kcal: 140, unit: 'can', words: ['coke', 'pepsi', 'sprite', 'soda', 'cold drink', 'colddrink', 'dew'] },
  samosa: { kcal: 260, unit: 'samosa', words: ['samosa', 'samosay'] },
  pakora: { kcal: 75, unit: 'piece', words: ['pakora', 'pakoray', 'pakoda'] },
  'roll': { kcal: 350, unit: 'roll', words: ['roll', 'paratha roll', 'shawarma'] },
  burger: { kcal: 450, unit: 'burger', words: ['burger', 'zinger'] },
  pizza: { kcal: 280, unit: 'slice', words: ['pizza'] },
  fries: { kcal: 320, unit: 'portion', words: ['fries', 'chips'] },
  sandwich: { kcal: 300, unit: 'sandwich', words: ['sandwich'] },
  bread: { kcal: 75, unit: 'slice', words: ['bread', 'double roti', 'toast'] },
  rusk: { kcal: 45, unit: 'rusk', words: ['rusk', 'papay'] },
  biscuit: { kcal: 40, unit: 'biscuit', words: ['biscuit', 'biscuits', 'cookie'] },
  cake: { kcal: 300, unit: 'slice', words: ['cake'] },
  halwa: { kcal: 300, unit: 'bowl', words: ['halwa'] },
  kheer: { kcal: 250, unit: 'bowl', words: ['kheer'] },
  jalebi: { kcal: 150, unit: 'piece', words: ['jalebi'] },
  gulab: { kcal: 175, unit: 'piece', words: ['gulab jamun', 'gulab'] },
  icecream: { kcal: 200, unit: 'cup', words: ['ice cream', 'icecream', 'kulfi'] },
  chaat: { kcal: 250, unit: 'plate', words: ['chaat', 'dahi baray', 'gol gappay', 'golgappay'] },
  dahi: { kcal: 100, unit: 'bowl', words: ['dahi', 'yogurt', 'raita'] },
  banana: { kcal: 105, unit: 'banana', words: ['banana', 'kela'] },
  apple: { kcal: 95, unit: 'apple', words: ['apple', 'saib', 'seb'] },
  mango: { kcal: 200, unit: 'mango', words: ['mango', 'aam'] },
  orange: { kcal: 60, unit: 'orange', words: ['orange', 'kinnow', 'malta'] },
  dates: { kcal: 25, unit: 'date', words: ['khajoor', 'khajur', 'dates'] },
  nuts: { kcal: 170, unit: 'handful', words: ['nuts', 'badam', 'almonds', 'peanuts', 'moongphali'] },
  chicken: { kcal: 250, unit: 'piece', words: ['chicken', 'murgh', 'broast'] },
  fish: { kcal: 220, unit: 'piece', words: ['fish', 'machli'] },
  daalchawal: { kcal: 400, unit: 'plate', words: ['daal chawal', 'dal chawal'] },
  noodles: { kcal: 380, unit: 'pack', words: ['noodles', 'maggi', 'knorr'] },
  pasta: { kcal: 350, unit: 'plate', words: ['pasta', 'macaroni'] },
  oats: { kcal: 150, unit: 'bowl', words: ['oats', 'daliya', 'dalia'] },
  cornflakes: { kcal: 200, unit: 'bowl', words: ['cornflakes', 'cereal'] },
  paratha_egg: { kcal: 400, unit: 'plate', words: ['anda paratha', 'egg paratha'] },
  halwa_puri: { kcal: 700, unit: 'plate', words: ['halwa puri'] },
  salad: { kcal: 50, unit: 'bowl', words: ['salad', 'kachumber'] },
};

const NUMBER_WORDS: Record<string, number> = { ek: 1, one: 1, aik: 1, do: 2, two: 2, teen: 3, three: 3, char: 4, chaar: 4, four: 4, paanch: 5, panch: 5, five: 5, half: 0.5, aadha: 0.5, adha: 0.5 };

export type MealItem = { name: string; qty: string; kcal: number };
// Offline estimate. `unknown` lists parts it could not read, so the app can offer AI (FR-W3).
export function estimateMeal(input: string): { items: MealItem[]; total: number; unknown: string[] } {
  const parts = input.toLowerCase().replace(/\b(aur|and|&|with|ke saath|sath)\b/g, ',').split(/[,+\n;]/).map(s => s.trim()).filter(Boolean);
  const items: MealItem[] = []; const unknown: string[] = [];
  for (const part of parts) {
    // Longest food word first, so "daal chawal" beats "daal".
    const match = Object.entries(FOODS).flatMap(([id, f]) => f.words.map(w => ({ id, f, w }))).filter(x => new RegExp(`(^|\\s)${x.w.replace(/\s+/g, '\\s+')}(\\s|$)`).test(part)).sort((a, b) => b.w.length - a.w.length)[0];
    if (!match) { unknown.push(part); continue; }
    const num = part.match(/(\d+(?:\.\d+)?)/);
    const word = part.split(/\s+/).find(w => w in NUMBER_WORDS);
    const qty = Math.min(20, num ? Number(num[1]) : word ? NUMBER_WORDS[word] : 1);
    items.push({ name: match.w.replace(/^./, c => c.toUpperCase()), qty: `${qty} ${match.f.unit}`, kcal: Math.round(qty * match.f.kcal) });
  }
  return { items, total: items.reduce((s, i) => s + i.kcal, 0), unknown };
}
