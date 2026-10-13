// SDK 57 web SQLite needs a separate WASM/headers setup. Native storage must not
// pull expo-sqlite into the existing mobile web build by accident.
export type OfflineDatabase = never;
export type DatabaseState =
  | { status: 'initializing' }
  | { status: 'ready'; version: number }
  | { status: 'migration-failed' | 'storage-failed'; error: Error };

export function getDatabaseState(): DatabaseState {
  return { status: 'storage-failed', error: new Error('Offline SQLite is available in the native app only.') };
}

export async function openOfflineDatabase(): Promise<OfflineDatabase> {
  throw new Error('Offline SQLite is available in the native app only.');
}

export type LocalChange = {
  owner: string; domain: string; entityId: string; operationId: string; operationKind: string;
  payloadVersion: number; payloadJson: string; projectedJson: string;
  documentSchemaVersion: number; baseRevision: number | null; dependenciesJson?: string;
};

export async function saveLocalChange(_change: LocalChange): Promise<void> {
  throw new Error('Offline SQLite is available in the native app only.');
}
