export type Citation = { page: number; quote: string };
export type QuizQuestion = { id: string; prompt: string; options: { id: string; text: string }[]; correctId: string; explanation: string; citations: Citation[] };
export type Quiz = { id: string; source: string; version: number; created: number; requested: number; focus: number | null; questions: QuizQuestion[]; model: string };
export type Score = { total: number; correct: number; incorrect: number; unanswered: number; percent: number | null };
export type Attempt = { id: string; quiz: string; version: number; finished: boolean; created: number; answers: Record<string,string>; order: Record<string,string[]> };
export type PublicQuestion = Omit<QuizQuestion,'correctId'|'explanation'|'citations'> & { feedback?: Pick<QuizQuestion,'correctId'|'explanation'|'citations'> };
export type PracticeView = { quiz: Omit<Quiz,'questions'> & { questions: PublicQuestion[] }; attempt: Attempt; score: Score | null; oldSource: boolean; issues: { question: string; state: string; note: string }[] };
export type GenerationJob = { id: string; source: string; state: 'generating'|'ready'|'failed'|'insufficient'|'cancelled'; error: string; quiz: string | null; created: number };
export type PracticeLibrary = { quizzes: { id: string; version: number; created: number; count: number; source: string }[]; attempts: { id: string; quiz: string; finished: boolean; created: number }[]; jobs: GenerationJob[]; documentsRemaining: number; attemptsRemaining: number; resetsAt: number };
export type AskDraft = { question: string; excerpt: string; include: boolean; page: number; version: number };
export const PRACTICE_LIMITS = { documents: 3, attempts: 8, perSource: 4, globalAttempts: 100, inputCharacters: 60_000, question: 4000, excerpt: 8000 };
export const EXTERNAL_PROVIDERS = { ChatGPT: 'https://chatgpt.com/', Claude: 'https://claude.ai/' } as const;
export function askPayload(title: string, page: number, draft: Pick<AskDraft,'question'|'excerpt'|'include'>) {
  return `Question:\n${draft.question}\n\nSource: ${title}\nPage: ${page}${draft.include ? `\n\nSelected excerpt:\n${draft.excerpt}` : ''}`;
}
export function scoreQuiz(quiz: Pick<Quiz,'questions'>, answers: Record<string,string>): Score {
  const total = quiz.questions.length;
  const correct = quiz.questions.filter(q => answers[q.id] === q.correctId).length;
  const incorrect = quiz.questions.filter(q => answers[q.id] && answers[q.id] !== q.correctId).length;
  return { total, correct, incorrect, unanswered: total-correct-incorrect, percent: total ? 100*correct/total : null };
}
