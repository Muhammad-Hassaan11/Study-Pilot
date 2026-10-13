import { test } from 'node:test';
import assert from 'node:assert/strict';
import { geminiPlan } from '../supabase/functions/_shared/gemini.ts';

const plan = { kind: 'question', text: 'What time?', actions: [] };
const call = (request) => geminiPlan('test-only-key', 'gemini-test', 'Plan safely', [{ role: 'assistant', text: 'Hello', createdAt: 'today' }, { role: 'user', text: 'Add class', createdAt: 'today' }], { type: 'object' }, request);
test('Gemini sends authenticated structured requests and reads non-thought output', async () => {
  const result = await call(async (url, options) => {
    assert.equal(new URL(url).hostname, 'generativelanguage.googleapis.com');
    assert.ok(!url.includes('test-only-key'));
    assert.equal(options.headers['x-goog-api-key'], 'test-only-key');
    const body = JSON.parse(options.body);
    assert.deepEqual(body.contents.map(m => m.role), ['model', 'user']);
    assert.equal(body.generationConfig.responseMimeType, 'application/json');
    assert.deepEqual(body.generationConfig.responseJsonSchema, { type: 'object' });
    assert.equal(body.generationConfig.responseFormat, undefined);
    return Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ thought: true, text: 'private thought' }, { text: JSON.stringify(plan) }] } }] });
  });
  assert.deepEqual(result.plan, plan);
});
test('Gemini rejects blocked, truncated, empty and malformed responses', async () => {
  for (const body of [
    { promptFeedback: { blockReason: 'SAFETY' } },
    { candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: JSON.stringify(plan) }] } }] },
    { candidates: [{ finishReason: 'STOP', content: { parts: [] } }] },
    { candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'invalid' }] } }] },
  ]) await assert.rejects(call(async () => Response.json(body)), /Nothing was saved/);
});
test('Gemini HTTP errors never expose provider body', async () => {
  for (const status of [400, 401, 403, 404, 429, 500]) {
    await assert.rejects(call(async () => new Response('sensitive-provider-detail', { status })), error => {
      assert.ok(!error.message.includes('sensitive-provider-detail'));
      return /Gemini/.test(error.message);
    });
  }
});

test('Gemini identifies invalid keys and missing models without exposing provider text', async () => {
  await assert.rejects(call(async () => Response.json({ error: { message: 'private-key', details: [{ reason: 'API_KEY_INVALID' }] } }, { status: 400 })), /API key is invalid or expired/);
  await assert.rejects(call(async () => Response.json({ error: { message: 'private details' } }, { status: 404 })), /model not found/);
  await assert.rejects(call(async () => Response.json({ error: { message: 'key reported as leaked' } }, { status: 403 })), /blocked.*exposed/);
});

test('Gemini normalizes copied model resource names', async () => {
  await geminiPlan(' test-key ', ' models/gemini-test ', 'Plan', [], {}, async (url, options) => {
    assert.ok(url.endsWith('/models/gemini-test:generateContent'));
    assert.equal(options.headers['x-goog-api-key'], 'test-key');
    return Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(plan) }] } }] });
  });
});
