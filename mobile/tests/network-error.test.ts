import assert from 'node:assert/strict';
import test from 'node:test';
import { DRAFT_KEPT, isNetworkError, isNetworkMessage, NOT_LOADED, OFFLINE_DRAFT, quietText, serverError, UNREACHABLE } from '../src/lib/network-error.ts';
import { LONG_WAIT, quietDelay, syncProblem } from '../src/lib/offline/sync-retry.ts';

const named = (name: string, message = 'x') => Object.assign(new Error(message), { name });

test('requests that never got an answer are network errors', () => {
  for (const message of ['Network request failed', 'TypeError: Network request failed', 'TypeError: Failed to fetch', 'Failed to fetch (abc.supabase.co)', 'Load failed',
    'NetworkError when attempting to fetch resource.', 'fetch failed', 'AbortError: Aborted', 'Failed to send a request to the Edge Function',
    'Unable to resolve host "abc.supabase.co": No address associated with hostname', UNREACHABLE, NOT_LOADED, DRAFT_KEPT, OFFLINE_DRAFT])
    assert.ok(isNetworkMessage(message), message);
  assert.ok(isNetworkError(new TypeError('Failed to fetch')));
  for (const name of ['FunctionsFetchError', 'AuthRetryableFetchError', 'AbortError', 'TimeoutError']) assert.ok(isNetworkError(named(name)), name);
  for (const code of ['NETWORK', 'OFFLINE', '0', '503', '08006']) assert.ok(isNetworkError({ code, message: 'x' }), code);
  assert.ok(isNetworkError({ message: 'x', code: '' }, 0));
  assert.ok(isNetworkError({ message: '<html>Bad gateway</html>' }, 502));
});
test('real problems stay visible, even when their words mention a network or a connection', () => {
  for (const message of ['Wrong email or password.', 'Invalid login credentials', 'Enter a title of 1–160 characters.', 'You are not a member of this network club.',
    'This connection is already in use.', 'Load failed because the file is damaged.', 'Local storage is unavailable', 'Failed to fetch the rows you may not see', 'Aborted by the club owner',
    'Access ended. Reload Rooms or sign in again.', 'The change could not be saved. Your draft is kept here.', 'Project collaboration needs a server update.', ''])
    assert.ok(!isNetworkMessage(message), message);
  assert.ok(!isNetworkError({ code: '42501', message: 'Failed to fetch' }), 'the server answered with a code');
  assert.ok(!isNetworkError({ code: 'PGRST301', message: 'JWT expired' }, 401));
  assert.ok(!isNetworkError({ code: '22023', message: 'Invalid' }, 400));
  assert.ok(!isNetworkError(new TypeError("Cannot read properties of undefined (reading 'id')")), 'a bug is not a network error');
  assert.ok(!isNetworkError(null) && !isNetworkError(undefined));
  assert.ok(!isNetworkMessage(['Failed to fetch']));
});
test('words shown for a network failure', () => {
  assert.equal(quietText('TypeError: Network request failed'), UNREACHABLE);
  assert.equal(quietText(OFFLINE_DRAFT), OFFLINE_DRAFT);
  assert.equal(quietText('Only the owner can do this.'), 'Only the owner can do this.');
  assert.equal(serverError({ message: 'TypeError: Failed to fetch', code: '' }, 0).message, UNREACHABLE);
  assert.equal(serverError({ message: 'TypeError: Failed to fetch', code: '' }, 0, 'Refused', DRAFT_KEPT).message, DRAFT_KEPT);
  assert.equal(serverError({ message: 'Only members can post.', code: '42501' }, 403).message, 'Only members can post.');
  assert.equal(serverError({ message: 'secret detail', code: 'XX000' }, 500, 'Try again later.').message, 'Try again later.');
});
test('quiet retry waits 5 s, 30 s, then 2 minutes', () => {
  assert.deepEqual([0, 1, 2, 3, 50].map(quietDelay), [5000, 30000, 120000, 120000, 120000]);
});
test('Sync status speaks up only for a refusal or after a day', () => {
  const now = 1_700_000_000_000, base = { pending: 2, failure: UNREACHABLE, failingSince: now - 60_000, now };
  assert.equal(syncProblem(base), '');
  assert.equal(syncProblem({ ...base, failingSince: now - LONG_WAIT }), '');
  assert.match(syncProblem({ ...base, failingSince: now - LONG_WAIT - 1 }), /more than a day/);
  assert.equal(syncProblem({ ...base, pending: 0, failingSince: now - 2 * LONG_WAIT }), '', 'nothing is waiting');
  assert.equal(syncProblem({ ...base, failure: 'Permission denied' }), 'Permission denied');
});
