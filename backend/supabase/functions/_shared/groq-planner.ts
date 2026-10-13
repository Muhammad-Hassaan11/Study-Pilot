type Message = { role: string; text: string; createdAt: string };

export const defaultPlannerModel = 'openai/gpt-oss-120b';

export function groqPlannerConfig(env: (name: string) => string | undefined) {
  const key = env('GROQ_API_KEY')?.trim() ?? '';
  const model = env('AI_PLANNER_GROQ_MODEL')?.trim() || defaultPlannerModel;
  return { key, model, enabled: env('AI_PLANNER_ENABLED') === 'true' && Boolean(key) };
}

export async function groqPlan(key: string, model: string, instruction: string, messages: Message[], schema: unknown, request: typeof fetch = fetch) {
  let response: Response;
  try {
    response = await request('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key.trim()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: model.trim(),
        messages: [
          { role: 'system', content: instruction },
          ...messages.map(message => ({
            role: message.role === 'user' ? 'user' : 'assistant',
            content: `${message.createdAt}: ${message.text ?? ''}`,
          })),
        ],
        response_format: { type: 'json_schema', json_schema: { name: 'study_plan', strict: true, schema } },
        max_completion_tokens: 4096,
        stream: false,
      }),
      signal: AbortSignal.timeout(45000),
    });
  } catch {
    throw new Error('Groq planning could not connect or took too long. Nothing was saved. Please try again.');
  }
  // Never forward provider bodies: they can contain private prompt data.
  if (!response.ok) {
    if (response.status === 429) throw new Error('Groq planning usage limit reached. Nothing was saved. Please try again later.');
    if (response.status === 401 || response.status === 403) throw new Error('Groq planning access failed. Check GROQ_API_KEY and model permissions in the backend. Nothing was saved.');
    if (response.status === 400 || response.status === 404) throw new Error('Groq planning configuration failed. Check AI_PLANNER_GROQ_MODEL supports strict structured output. Nothing was saved.');
    throw new Error('Groq planning is temporarily unavailable. Nothing was saved. Please try again later.');
  }
  const result = await response.json().catch(() => null);
  const choice = result?.choices?.[0];
  if (choice?.finish_reason !== 'stop' || choice?.message?.refusal || choice?.message?.tool_calls?.length) {
    throw new Error('Groq could not complete this instruction. Nothing was saved.');
  }
  const text = choice?.message?.content;
  if (typeof text !== 'string' || !text.trim()) throw new Error('Groq returned no plan. Nothing was saved.');
  let plan: unknown;
  try { plan = JSON.parse(text); } catch { throw new Error('Groq returned an invalid plan. Nothing was saved.'); }
  const tokens = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined;
  return { plan, usage: { inputTokens: tokens(result?.usage?.prompt_tokens), outputTokens: tokens(result?.usage?.completion_tokens) } };
}
