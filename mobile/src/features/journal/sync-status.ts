export function journalSyncMessage(error: unknown): string {
 const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
 if (['PGRST205', 'PGRST202', '42P01', '42883'].includes(code)) {
  return 'Cloud journal setup is incomplete. You can keep writing and saving on this device. Sync will work after the server is updated.';
 }
 if (['PGRST301', 'PGRST303', '28000', '42501'].includes(code)) {
  return 'Cloud sync needs your account connection restored. You can keep writing and saving on this device. Reconnect and retry sync.';
 }
 return 'Cloud sync is temporarily unavailable. You can keep writing and saving on this device. Sync retries when you reconnect or reopen the app.';
}
