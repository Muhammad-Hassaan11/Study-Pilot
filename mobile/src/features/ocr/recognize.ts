// Web has no on-device text recognition: return null so callers use the existing server scan (spec 029 REQ-OCR).
import type { OcrResult } from './text';

export async function recognizeText(_uri: string): Promise<OcrResult | null> {
  return null;
}
