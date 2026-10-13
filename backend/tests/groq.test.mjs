import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groqTranscribe, defaultTranscriptionModel } from '../supabase/functions/_shared/groq.ts';

const valid = { text: ' Add a task ', duration: 3, segments: [{ no_speech_prob: 0.01, avg_logprob: -0.1 }] };
const call = request => groqTranscribe('test-key', defaultTranscriptionModel, new Blob(['audio'], { type: 'audio/mp4' }), request);
test('Groq uploads audio with confidence metadata requested and returns trimmed transcript', async () => {
  const result = await call(async (url, options) => {
    assert.equal(url, 'https://api.groq.com/openai/v1/audio/transcriptions');
    assert.equal(options.headers.Authorization, 'Bearer test-key');
    assert.equal(options.body.get('model'), 'whisper-large-v3-turbo');
    assert.equal(options.body.get('response_format'), 'verbose_json');
    assert.equal(options.body.get('timestamp_granularities[]'), 'segment');
    assert.equal(options.body.get('file').name, 'instruction.m4a');
    assert.equal(await options.body.get('file').text(), 'audio');
    return Response.json(valid);
  });
  assert.deepEqual(result, { text: 'Add a task', duration: 3 });
});
test('Groq rejects silent, uncertain, malformed and overlong recordings before saving', async () => {
  for (const override of [
    { text: '' }, { duration: 61 }, { duration: 0 }, { duration: '3' },
    { segments: [] }, { segments: null }, { segments: [{}] }, { segments: [null] },
    { segments: [{ no_speech_prob: 0.9, avg_logprob: -0.1 }] },
    { segments: [{ no_speech_prob: 0.01, avg_logprob: -2 }] },
  ]) await assert.rejects(call(async () => Response.json({ ...valid, ...override })));
});
test('Groq errors do not expose provider response details', async () => {
  for (const status of [400, 401, 403, 404, 429, 500]) {
    await assert.rejects(call(async () => new Response('private-provider-data', { status })), error => {
      assert.ok(!error.message.includes('private-provider-data'));
      return /Voice|Transcription/.test(error.message);
    });
  }
});
