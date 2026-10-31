const messages: Record<string, string> = {
  AUTH_REQUIRED: 'Your sign-in session has expired. Sign in again to scan your timetable.',
  DAILY_LIMIT_REACHED: 'You have used today’s three timetable scans.',
  INVALID_IMAGE: 'This image could not be read. Please choose another photo.',
  UPLOAD_TOO_LARGE: 'Choose an image smaller than 6 MB.',
  NO_TIMETABLE_FOUND: 'No classes were found. Choose a clear photo showing the whole timetable.',
  AI_CONFIGURATION_ERROR: 'Timetable scanning needs a service setup update. Please try again later.',
  AI_REQUEST_REJECTED: 'Timetable scanning is unavailable right now. You can still add classes manually.',
  AI_UNAVAILABLE:'Timetable scanning is unavailable right now. You can still add classes manually.',
  AI_TIMEOUT: 'Reading this timetable took too long. Please try again.',
  AI_INVALID_RESPONSE: 'We could not read this timetable reliably. Try a clearer photo.',
  INTERNAL_ERROR: 'Timetable scanning could not be completed. Please try again later.',
};

/** Handle both our nested errors and Supabase gateway responses without showing raw infrastructure details. */
export async function scanErrorMessage(error: unknown): Promise<string> {
  const context = (error as {context?: {status?: number; json?: () => Promise<unknown>}} | null)?.context;
  let body: {code?: string; error?: {code?: string; resets_at?: string}} = {};
  try {
    const value = await context?.json?.();
    if (value && typeof value === 'object') body = value as typeof body;
  } catch { /* Status still identifies HTML/empty gateway errors. */ }
  const status = context?.status;
  const code = body.error?.code || body.code;
  if (status === 404 || code === 'NOT_FOUND')
    return 'Timetable scanning is not available yet because its service has not been deployed. You can still add classes manually.';
  if (status === 401 || status === 403 || code === 'AUTH_REQUIRED') return messages.AUTH_REQUIRED;
  if (code && messages[code]) {
    const reset = code === 'DAILY_LIMIT_REACHED' && body.error?.resets_at ? new Date(body.error.resets_at) : null;
    return messages[code] + (reset && Number.isFinite(reset.getTime()) ? ` Available again ${reset.toLocaleString()}.` : '');
  }
  if (status === 413) return messages.UPLOAD_TOO_LARGE;
  if (status === 429) return 'Timetable scanning is receiving too many requests. Please try again later.';
  if (status === 504) return messages.AI_TIMEOUT;
  if (status && status >= 500) return messages.AI_UNAVAILABLE;
  if (status) return 'The scan could not be completed. Please try again or choose another image.';
  return 'Could not reach the timetable scanning service. Please check your connection and try again.';
}
