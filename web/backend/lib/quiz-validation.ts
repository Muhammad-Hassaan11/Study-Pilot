import { randomUUID } from 'node:crypto';
import { StoreError } from './store-error';
import type { StudyPage } from './study-types';
import type { QuizQuestion } from './practice-types';
const normalized = (text: string) => text.normalize('NFKC').replace(/\s+/g,' ').trim().toLowerCase();
const fail = () => { throw new StoreError('Generated questions failed source/reference validation. No quiz was published.',422); };
export function validateQuiz(value: unknown, pages: StudyPage[], requested: number): QuizQuestion[] {
  if (!value || typeof value !== 'object' || !Array.isArray((value as {questions?:unknown}).questions)) return fail();
  const questions = (value as {questions: unknown[]}).questions;
  if (questions.length > requested || questions.length > 10) return fail();
  const seen = new Set<string>();
  return questions.map(raw => {
    if (!raw || typeof raw !== 'object') return fail();
    const q = raw as Record<string,unknown>;
    if (typeof q.prompt !== 'string' || !q.prompt.trim() || q.prompt.length > 1500 || typeof q.explanation !== 'string' || !q.explanation.trim() || q.explanation.length > 3000 || !Array.isArray(q.options) || q.options.length < 2 || q.options.length > 5 || !Number.isInteger(q.correctIndex) || Number(q.correctIndex) < 0 || Number(q.correctIndex) >= q.options.length || !Array.isArray(q.citations) || !q.citations.length || q.citations.length > 5) return fail();
    const prompt = normalized(q.prompt);
    if (seen.has(prompt)) return fail(); seen.add(prompt);
    const options = q.options.map(text => {
      if (typeof text !== 'string' || !text.trim() || text.length > 800) return fail();
      return { id: randomUUID(), text: text.trim() };
    });
    if (new Set(options.map(o => normalized(o.text))).size !== options.length) return fail();
    const citations = q.citations.map(c => {
      if (!c || typeof c !== 'object' || !Number.isInteger(c.page) || typeof c.quote !== 'string' || c.quote.trim().length < 10 || c.quote.length > 2000) return fail();
      const page = pages.find(p => p.number === c.page && p.quality === 'text');
      if (!page || !normalized(page.text).includes(normalized(c.quote))) return fail();
      return { page: c.page as number, quote: c.quote as string };
    });
    return { id: randomUUID(), prompt: q.prompt.trim(), explanation: q.explanation.trim(), options, correctId: options[Number(q.correctIndex)].id, citations };
  });
}
