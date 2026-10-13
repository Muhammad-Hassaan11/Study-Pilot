export const defaultTranscriptionModel = 'whisper-large-v3-turbo';

export async function groqTranscribe(key: string, model: string, audio: Blob, request: typeof fetch = fetch) {
  const extension = ({ 'audio/mp4': 'm4a', 'audio/webm': 'webm', 'audio/wav': 'wav' } as Record<string, string>)[audio.type];
  if (!extension) throw new Error('Use a supported microphone recording.');
  const form = new FormData();
  form.append('file', audio, `instruction.${extension}`);
  form.append('model', model);
  form.append('response_format', 'verbose_json');
  form.append('timestamp_granularities[]', 'segment');
  form.append('language', 'en');
  const response = await request('https://api.groq.com/openai/v1/audio/transcriptions', {
    method: 'POST', headers: { Authorization: `Bearer ${key}` }, body: form,
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) {
    if (response.status === 429) throw new Error('Voice usage limit reached. Please try again later or type.');
    if ([400, 401, 403, 404].includes(response.status)) throw new Error('Voice configuration failed. Check the backend Groq API key, model and API access.');
    throw new Error('Transcription could not finish. Please record again or type.');
  }
  const result = await response.json();
  if (typeof result.text !== 'string' || !result.text.trim() || result.text.length > 4000 || !Number.isFinite(result.duration) || result.duration <= 0 || result.duration > 60) {
    throw new Error('Use a clear recording shorter than 60 seconds.');
  }
  // Require confidence metadata before allowing a transcript to become a saved action.
  if (!Array.isArray(result.segments) || !result.segments.length || result.segments.some((s: { no_speech_prob?: number; avg_logprob?: number } | null) =>
    !s || !Number.isFinite(s.no_speech_prob) || !Number.isFinite(s.avg_logprob) || s.no_speech_prob! > 0.6 || s.avg_logprob! < -1)) {
    throw new Error('Some words were unclear. Please repeat or type the instruction.');
  }
  return { text: result.text.trim() as string, duration: result.duration as number };
}
