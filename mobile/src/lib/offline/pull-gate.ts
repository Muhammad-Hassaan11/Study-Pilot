// Mount, app foreground and web focus can all ask for the same domain at once. Callers for the same key
// share one in-flight pull, and a pull that succeeded moments ago is not repeated. Callers still read the
// current local projection afterwards, so a skipped pull can never hide a newer local edit.
export function createPullGate({ freshFor, now }: { freshFor: number; now: () => number }) {
  const inFlight = new Map<string, Promise<void>>();
  const pulledAt = new Map<string, number>();
  function run(key: string, pull: () => Promise<void>): Promise<void> {
    const running = inFlight.get(key);
    if (running) return running;
    const last = pulledAt.get(key);
    if (last !== undefined && now() - last < freshFor) return Promise.resolve();
    const promise = pull().then(() => { pulledAt.set(key, now()); }).finally(() => { inFlight.delete(key); });
    inFlight.set(key, promise);
    return promise;
  }
  return { run };
}
