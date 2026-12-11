import { readPrivate, writePrivate } from '../writing/private-storage';
import { createCorrectionStore } from './suggest-queue';

// Encrypted the same way as the Hisaab data. An old plain-text value fails to parse and is overwritten.
const store = createCorrectionStore({ read: readPrivate, write: writePrivate });
export const loadCorrections = store.load;
export const saveCorrection = store.save;
