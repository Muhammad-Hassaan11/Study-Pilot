import { Linking, Platform, Share } from 'react-native';
import { reminderText } from './format';
import { remaining } from './model';
import type { PersonRow } from './stats';

export { reminderText };

// Opens WhatsApp with the text ready; the student picks the contact and presses Send.
export async function openWhatsApp(text: string) {
  const encoded = encodeURIComponent(text);
  if (Platform.OS === 'web') { await Linking.openURL(`https://wa.me/?text=${encoded}`); return; }
  try {
    await Linking.openURL(`whatsapp://send?text=${encoded}`);
  } catch {
    await Share.share({ message: text });
  }
}

// Reminds a person about everything they still owe the student (their open Credit entries).
export function remind(row: PersonRow) {
  const credit = row.open.filter(e => e.kind === 'credit').sort((a, b) => a.date.localeCompare(b.date));
  const left = credit.reduce((s, e) => s + remaining(e), 0), first = credit[0];
  if (first) return openWhatsApp(reminderText(row.person.name, left, credit.length === 1 ? first.note : '', first.date));
}
