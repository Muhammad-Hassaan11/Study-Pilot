type Message = { role: string; text: string; createdAt: string };

export async function geminiPlan(key: string, model: string, instruction: string, messages: Message[], schema: unknown, request: typeof fetch = fetch) {
  model = model.trim().replace(/^models\//, '');
  key = key.trim();
  const response = await request(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: instruction }] },
      contents: messages.map(message => ({
        role: message.role === 'user' ? 'user' : 'model',
        parts: [{ text: `${message.createdAt}: ${message.text ?? ''}` }],
      })),
      generationConfig: {
        responseMimeType: 'application/json',
        responseJsonSchema: schema,
        maxOutputTokens: 8192,
      },
    }),
    signal: AbortSignal.timeout(45000),
  });
  // Do not forward provider bodies: they may contain request data or credentials.
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    const reason = detail?.error?.details?.find((entry: { reason?: string }) => entry?.reason)?.reason;
    const message = typeof detail?.error?.message === 'string' ? detail.error.message : '';
    // Classify provider details locally; never expose raw messages or credentials.
    if (reason === 'API_KEY_INVALID' || /API key not valid|API key expired/i.test(message)) throw new Error('Gemini API key is invalid or expired. Replace GEMINI_API_KEY in Supabase Secrets with a Google AI Studio API key.');
    if (/leaked/i.test(message)) throw new Error('Google has blocked this Gemini API key as exposed. Create a replacement key and update GEMINI_API_KEY in Supabase Secrets.');
    if (response.status === 429) throw new Error('Gemini usage limit reached. Please try again later.');
    if (response.status === 401) throw new Error('Gemini authentication failed (401). Check GEMINI_API_KEY in Supabase Secrets.');
    if (response.status === 403) throw new Error('Gemini access denied (403). Check API key restrictions, Gemini API enablement and model access in your Google project.');
    if (response.status === 404) throw new Error('Gemini model not found (404). Set AI_PLANNER_MODEL to an available generateContent model ID.');
    if (response.status === 400) {
      if (/response_?format|response_?schema|response_?json_?schema|schema/i.test(message)) throw new Error('Gemini rejected the structured output configuration (400). Check that AI_PLANNER_MODEL supports JSON structured output.');
      throw new Error('Gemini rejected the request (400). Check the API key, model support and Google project region or billing requirements.');
    }
    throw new Error(`Gemini provider returned HTTP ${response.status}. Please try again or check Google AI Studio status and quota.`);
  }
  const result = await response.json();
  const candidate = result.candidates?.[0];
  if (result.promptFeedback?.blockReason || candidate?.finishReason !== 'STOP') {
    throw new Error('Gemini could not complete this instruction. Nothing was saved.');
  }
  const text = candidate.content?.parts?.filter((part: { text?: string; thought?: boolean }) => typeof part.text === 'string' && !part.thought).map((part: { text: string }) => part.text).join('');
  if (!text) throw new Error('Gemini returned no plan. Nothing was saved.');
  let plan: unknown;
  try { plan = JSON.parse(text); } catch { throw new Error('Gemini returned an invalid plan. Nothing was saved.'); }
  return { plan, usage: result.usageMetadata };
}
