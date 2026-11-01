import { Image } from 'react-native';

// Bundled Noto Emoji images (Apache 2.0), so faces look the same on every phone instead of
// depending on the system emoji font.
const SOURCES = {
  great: require('../../assets/emoji/great.png'),
  good: require('../../assets/emoji/good.png'),
  okay: require('../../assets/emoji/okay.png'),
  low: require('../../assets/emoji/low.png'),
  tired: require('../../assets/emoji/tired.png'),
  easy: require('../../assets/emoji/easy.png'),
  right: require('../../assets/emoji/right.png'),
  tough: require('../../assets/emoji/tough.png'),
  flame: require('../../assets/emoji/flame.png'),
} as const;
export type EmojiName = keyof typeof SOURCES;

// The five moods shared by Wellness and the Daily Journal.
export type Mood = 'great' | 'good' | 'okay' | 'low' | 'tired';
export const MOODS: Mood[] = ['great', 'good', 'okay', 'low', 'tired'];
export const MOOD_LABEL: Record<Mood, string> = { great: 'Great', good: 'Good', okay: 'Okay', low: 'Low', tired: 'Tired' };
export const isMood = (value: string): value is Mood => (MOODS as string[]).includes(value);

export function Emoji({ name, size }: { name: EmojiName; size: number }) {
  return <Image source={SOURCES[name]} style={{ width: size, height: size }} accessibilityIgnoresInvertColors />;
}
