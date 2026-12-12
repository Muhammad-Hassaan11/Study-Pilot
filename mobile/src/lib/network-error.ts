// Pure rules for telling "no connection" apart from a real problem (spec mobile/030). No React or Expo imports, so tests can load it.
// Only whole, known phrases count. A server refusal, a validation message or a storage error is never treated as a network error.

/** Shown in small grey text when a request could not be completed because of the connection. */
export const UNREACHABLE = "Couldn't reach the server. Try again.";
/** Shown when a screen has nothing to display until it can reach the server. */
export const NOT_LOADED = 'Connect to the internet to load this.';

// Kaivo's own quiet messages. They are shown as written.
const quiet = /^(Needs internet\.|Couldn't reach the server\.|Connect to the internet\b)/;
// What fetch, React Native, Supabase and the browsers report when a request never got an answer. The whole text must match.
const platform = /^(?:[A-Za-z]*Error: )?(?:Network request (?:failed|timed out)|Failed to fetch(?: \([\w.-]+\))?|fetch failed|Load failed(?: \([\w.-]+\))?|NetworkError when attempting to fetch resource|Failed to send a request to the Edge Function|Aborted|The operation was aborted|The user aborted a request|signal is aborted without reason|signal timed out|The network connection was lost|The Internet connection appears to be offline|Unable to resolve host "[^"]*".*)\.?$/;

export function isNetworkMessage(message: unknown): boolean {
  return typeof message === 'string' && (quiet.test(message) || platform.test(message));
}

/** The words to show for a message: the grey line for a raw platform network error, anything else unchanged. */
export function quietText(message: string): string {
  return platform.test(message) ? UNREACHABLE : message;
}

const gatewayStatus = new Set([0, 408, 502, 503, 504, 522, 524]);
// Connection-level codes: Supabase's "no answer", our own offline marker, Postgres connection exceptions (class 08).
const networkCode = /^(0|408|502|503|504|522|524|OFFLINE|NETWORK|ECONN\w*|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|08\w{3})$/;

/** True when the request never got an answer. `status` is the HTTP status when the caller has it. */
export function isNetworkError(error: unknown, status?: number): boolean {
  if (!error) return false;
  if (typeof error === 'string') return isNetworkMessage(error);
  if (typeof error !== 'object') return false;
  const e = error as { name?: string; message?: string; code?: unknown; status?: unknown };
  const code = e.code === undefined || e.code === null ? '' : String(e.code);
  if (networkCode.test(code)) return true;
  // Any other code came from the server or the database: it answered, so this is a real refusal.
  if (/^([0-9A-Z]{5}|PGRST\w*)$/.test(code)) return false;
  if (e.name === 'FunctionsFetchError' || e.name === 'AuthRetryableFetchError' || e.name === 'AbortError' || e.name === 'TimeoutError') return true;
  if (status !== undefined && gatewayStatus.has(status)) return true;
  return isNetworkMessage(e.message);
}

/** A Supabase failure as an Error: the quiet line when nothing answered, the given words (or the server's own) when it did. */
export function serverError(error: { message: string; code?: string }, status?: number, refused = error.message, unreachable = UNREACHABLE): Error {
  return new Error(isNetworkError(error, status) ? unreachable : refused);
}
export const DRAFT_KEPT = "Couldn't reach the server. Your draft is kept here.";
export const OFFLINE_DRAFT = 'Needs internet. Your draft is kept here.';

/** True only when the server answered and refused this login. An outage, a busy server or a missing function is not a refusal. */
export function isLoginRefusal(error: unknown, status?: number): boolean {
  if (!error || isNetworkError(error, status)) return false;
  const e = error as { name?: string; status?: number };
  return e.name === 'AuthSessionMissingError' || [401, 403].includes(status ?? e.status ?? 0);
}
