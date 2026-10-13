import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groqPlan, groqPlannerConfig, defaultPlannerModel } from '../supabase/functions/_shared/groq-planner.ts';
import { parsePlan, planSchema } from '../supabase/functions/_shared/ai-engine.ts';

const plan = { kind: 'question', text: 'What time?', actions: [] };
const success = (content = JSON.stringify(plan), extra = {}) => ({ choices: [{ finish_reason: 'stop', message: { content } }], ...extra });
const call = request => groqPlan(' test-key ', defaultPlannerModel, 'Plan safely', [
  { role: 'assistant', text: 'Hello', createdAt: 'today' },
  { role: 'user', text: 'Add class', createdAt: 'today' },
], planSchema, request);

test('Groq configuration works without Gemini and ignores stale Gemini model settings', () => {
  const env = { GROQ_API_KEY: ' key ', AI_PLANNER_ENABLED: 'true', AI_PLANNER_MODEL: 'gemini-old' };
  assert.deepEqual(groqPlannerConfig(name => env[name]), { enabled: true, key: 'key', model: defaultPlannerModel });
  env.AI_PLANNER_GROQ_MODEL = ' openai/gpt-oss-20b ';
  assert.equal(groqPlannerConfig(name => env[name]).model, 'openai/gpt-oss-20b');
  env.GROQ_API_KEY = '  ';
  assert.equal(groqPlannerConfig(name => env[name]).enabled, false);
  env.GROQ_API_KEY = 'key'; env.AI_PLANNER_ENABLED = 'false';
  assert.equal(groqPlannerConfig(name => env[name]).enabled, false);
});

test('Groq sends strict canonical schema, authenticated messages and bounded completion budget', async () => {
  const result = await call(async (url, options) => {
    assert.equal(url, 'https://api.groq.com/openai/v1/chat/completions');
    assert.equal(options.headers.Authorization, 'Bearer test-key');
    const body = JSON.parse(options.body);
    assert.equal(body.model, defaultPlannerModel);
    assert.deepEqual(body.messages.map(m => m.role), ['system', 'assistant', 'user']);
    assert.equal(body.messages[2].content, 'today: Add class');
    assert.deepEqual(body.response_format.json_schema, { name: 'study_plan', strict: true, schema: planSchema });
    assert.equal(body.max_completion_tokens, 4096);
    assert.equal(body.stream, false);
    assert.ok(options.signal instanceof AbortSignal);
    return Response.json(success(undefined, { usage: { prompt_tokens: 100, completion_tokens: 30 } }));
  });
  assert.deepEqual(parsePlan(result.plan), plan);
  assert.deepEqual(result.usage, { inputTokens: 100, outputTokens: 30 });
});

test('Groq rejects refusals, truncation, tool calls, missing and malformed output', async () => {
  for (const body of [null, {}, success(''), success('invalid'),
    { choices: [{ finish_reason: 'length', message: { content: JSON.stringify(plan) } }] },
    { choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(plan), refusal: 'private' } }] },
    { choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(plan), tool_calls: [{}] } }] },
  ]) await assert.rejects(call(async () => Response.json(body)), /Nothing was saved/);
  await assert.rejects(call(async () => new Response('invalid envelope')), /Nothing was saved/);
});

test('Groq HTTP and transport errors are safe and never retried', async () => {
  for (const status of [400, 401, 403, 404, 429, 500, 503]) {
    let attempts = 0;
    await assert.rejects(call(async () => { attempts++; return new Response('private-provider-detail', { status }); }), error => {
      assert.ok(!error.message.includes('private-provider-detail'));
      assert.match(error.message, /Nothing was saved/);
      if (status === 429) assert.match(error.message, /usage limit/);
      return true;
    });
    assert.equal(attempts, 1);
  }
  await assert.rejects(call(async () => { throw new Error('private-network-detail'); }), /could not connect or took too long/);
});

test('Groq output still passes domain parsing; invalid action schemas cannot be trusted', async () => {
  const result = await call(async () => Response.json(success(JSON.stringify({ kind: 'plan', text: 'Done', actions: [{ kind: 'delete_everything' }] }))));
  assert.throws(() => parsePlan(result.plan));
});
