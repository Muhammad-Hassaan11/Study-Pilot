export type CachedDomain = 'academics' | 'planner' | 'grading';
export async function cacheVerifiedProfile(_owner: string, _profileJson: string): Promise<void> {}
export async function readCachedProfile(_owner: string): Promise<string | null> { return null; }
export async function cacheDomainSnapshot(_owner: string, _domain: CachedDomain, _json: string, _revision: number): Promise<void> {}
export async function readCachedDomain(_owner: string, _domain: CachedDomain): Promise<string | null> { return null; }
export async function clearCachedOwner(_owner: string): Promise<void> {}
