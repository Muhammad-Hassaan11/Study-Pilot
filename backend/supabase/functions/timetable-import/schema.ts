import { z } from 'npm:zod@4.3.6';

export const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;
const text = z.string().trim().min(1).max(160).nullable();
const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/).nullable();
export const extractionSchema = z.object({
  timetable_found: z.boolean(),
  classes: z.array(z.object({
    course: text,
    day: z.enum(days).nullable(),
    start: time,
    end: time,
    room: text,
    needs_review: z.boolean(),
    review_reason: z.string().trim().max(300).nullable(),
  }).strict()).max(60),
}).strict().refine(v => v.timetable_found || v.classes.length === 0, 'No timetable must have no classes');
export type ExtractedClass = z.infer<typeof extractionSchema>['classes'][number];
export function parseExtraction(value: unknown) {
  const result = extractionSchema.parse(value);
  return { ...result, classes: result.classes.map(c => {
    const missing = ['course', 'day', 'start', 'end'].filter(k => !c[k as keyof ExtractedClass]);
    const invalidInterval = c.start && c.end && c.end <= c.start;
    const reason = missing.length ? `Check ${missing.join(', ')}.` : invalidInterval ? 'End time must follow start time.' : null;
    return { ...c, needs_review: c.needs_review || !!reason, review_reason: reason || c.review_reason || (c.needs_review ? 'Please compare this class with the photo.' : null) };
  }) };
}


