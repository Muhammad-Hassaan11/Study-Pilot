// Serialize native scheduling so a late schedule cannot undo a newer cancellation.
// Each request captures its own owner; switching accounts never redirects work.
export function createReminderQueue(
  cancel: (owner: string) => Promise<void>,
  schedule: (owner: string, expiry: number) => Promise<void>,
) {
  let tail = Promise.resolve();
  return (owner: string, expiry: number | null, current: () => boolean = () => true) => {
    const result = tail.catch(() => {}).then(async () => {
      await cancel(owner);
      if (expiry !== null && current()) await schedule(owner, expiry);
    });
    tail = result;
    return result;
  };
}
