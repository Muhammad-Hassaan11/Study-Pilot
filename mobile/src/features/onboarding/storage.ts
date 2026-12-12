import AsyncStorage from '@react-native-async-storage/async-storage';
import { draftKey, finalValues, parseDraft, type Draft, type RoleChange } from './model';

export const loadDraft = (owner: string) => AsyncStorage.getItem(draftKey(owner)).then(parseDraft, () => null);
// A phone that cannot store the draft still finishes the steps; only resuming is lost.
export const keepDraft = (owner: string, draft: Draft) => { void AsyncStorage.setItem(draftKey(owner), JSON.stringify(draft)).catch(() => {}); };
/** Saves the answers to the account. The draft stays until that worked. */
export async function sendDraft(owner: string, draft: Draft, accountName: string | undefined, save: (change: RoleChange) => Promise<void>) {
  await save(finalValues(draft, accountName));
  await AsyncStorage.removeItem(draftKey(owner)).catch(() => {});
}
