import { emptyProgress } from '../domain/progress.ts';
import type { ProgressData } from '../domain/types.ts';

const CURRENT_VERSION = 3;

export interface KeyValueStorage {
  readonly getItem: (key: string) => string | null;
  readonly setItem: (key: string, value: string) => void;
}

export function migrateProgress(raw: any): ProgressData {
  if (!raw) return { ...emptyProgress };

  const version = raw.version ?? 1;
  const data = { ...raw };

  if (version < 2) {
    data.collectionCards = data.collectionCards ?? [];
    data.version = 2;
  }

  if (version < 3) {
    data.seenBeatIds = data.seenBeatIds ?? [];
    data.companionProgress = data.companionProgress ?? {};
    data.dailyCommissions = data.dailyCommissions ?? [];
    data.version = 3;
  }

  return { ...emptyProgress, ...data } as ProgressData;
}

export class ProgressStore {
  private readonly storage: KeyValueStorage;
  private readonly key: string;

  constructor(storage: KeyValueStorage, key = 'repair-master.progress.v1') {
    this.storage = storage;
    this.key = key;
  }

  load(): ProgressData {
    const raw = this.storage.getItem(this.key);
    if (!raw) return { ...emptyProgress };

    try {
      const parsed = JSON.parse(raw);
      return migrateProgress(parsed);
    } catch {
      // On parse error, return empty progress to prevent data corruption
      return { ...emptyProgress };
    }
  }

  save(progress: ProgressData): void {
    this.storage.setItem(this.key, JSON.stringify(progress));
  }
}

export class MemoryStorage implements KeyValueStorage {
  private readonly values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
}