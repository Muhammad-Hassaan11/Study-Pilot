export type StudyPage = { number: number; text: string; quality: 'text' | 'no-text' | 'failed' };
export type SourceState = 'extracting' | 'source-ready' | 'partial' | 'insufficient' | 'failed' | 'cancelled';
export type StudyRevision = {
  id: string; documentId: string; title: string; filename: string; size: number;
  createdAt: number; state: SourceState; error: string; pages: StudyPage[];
};
export type StudyDocument = { id: string; title: string; currentRevision: string; revisions: StudyRevision[] };
export type StudyLibrary = { documents: StudyDocument[]; attemptsRemaining: number; resetsAt: number };
export const STUDY_LIMITS = { bytes: 10_000_000, pages: 50, dailyAttempts: 10, revisions: 20, storedBytes: 100_000_000 } as const;
export const COVERAGE_NOTE = 'Text extraction only. Images, scans, diagrams, formulas and reading order may be incomplete. Check the original page. No OCR is performed.';
