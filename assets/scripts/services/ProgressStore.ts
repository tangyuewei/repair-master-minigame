import { emptyProgress } from '../domain/progress.ts';
import type { ProgressData } from '../domain/types.ts';

export interface KeyValueStorage {
  readonly getItem: (key: string) => string | null;
  readonly setItem: (key: string, value: string) => void;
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
    if (!raw) {
      return emptyProgress;
    }

    try {
      return { ...emptyProgress, ...JSON.parse(raw) } as ProgressData;
    } catch {
      return emptyProgress;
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
