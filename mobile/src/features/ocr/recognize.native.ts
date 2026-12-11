// On-device text recognition with Google ML Kit, Latin model only (spec 029 REQ-OCR-001, Task 4b). The photo stays
// on the phone; any failure (module missing before a native rebuild, unreadable image) returns null so the caller
// falls back (REQ-ML-003).
import { recognize } from '../../../modules/text-recognition';
import type { OcrResult } from './text';

export async function recognizeText(uri: string): Promise<OcrResult | null> {
  try {
    const result = await recognize(uri);
    if (!result) return null;
    return {
      text: result.text,
      blocks: result.blocks.map(b => ({ text: b.text, lines: b.lines.map(l => ({ text: l.text, ...(l.frame ? { frame: l.frame } : {}) })) })),
    };
  } catch {
    return null;
  }
}
