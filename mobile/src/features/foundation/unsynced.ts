import AsyncStorage from '@react-native-async-storage/async-storage';
import { readPrivate } from '@/features/writing/private-storage';
import { careerKey } from '@/features/career/model';
import { notesKey } from '@/features/notes/model';
import { draftKey, parseDraft } from '@/features/onboarding/model';
import { roomDraftKey } from '@/features/rooms/local-model';
import { cvKey } from '@/features/cv/storage';
import { countUnsynced, findPhoneOnly } from '@/lib/offline/unsynced';
import { loadOfflineStudy, pendingOperations } from '@/lib/offline/sync-runtime';

/** Everything on this phone that signing out would delete before it reached the account. */
export const unsyncedWork = async (owner: string) => [...await countUnsynced({
  planner: async () => { await loadOfflineStudy(owner, await AsyncStorage.getItem(`studypilot.study.v1.${owner}`)); return pendingOperations(owner); },
  notes: async () => await readPrivate(owner, notesKey(owner) + '.encrypted') ?? AsyncStorage.getItem(notesKey(owner)),
  journal: () => readPrivate(owner, `studypilot.journal.v1.${owner}`),
  careers: () => AsyncStorage.getItem(careerKey(owner)),
}), ...await findPhoneOnly({
  hisaab: () => readPrivate(owner, `studypilot.hisaab.v1.${owner}`),
  cvs: () => readPrivate(owner, cvKey(owner)),
  oldCv: () => readPrivate(owner, `studypilot.cv.v1.${owner}`),
  wardrobe: () => readPrivate(owner, `studypilot.wardrobe.v1.${owner}`),
  wellness: () => readPrivate(owner, `studypilot.wellness.v1.${owner}`),
  activities: () => readPrivate(owner, `studypilot.activities.v1.${owner}`),
  roomDraft: () => AsyncStorage.getItem(roomDraftKey(owner)),
}), ...(parseDraft(await AsyncStorage.getItem(draftKey(owner)).catch(() => null))?.step === 'done' ? [{ name: 'Profile answers', count: 1, phoneOnly: true as const }] : [])];
