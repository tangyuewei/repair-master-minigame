import { describe, it, mock } from 'node:test';
import assert from 'node:assert';
import { ProgressStore, migrateProgress, MemoryStorage } from '../assets/scripts/services/ProgressStore.ts';

describe('ProgressStore v2 migration', () => {
  it('migrates v1 data (no version) to v2 with defaults', () => {
    const v1Data = { completedLevels: {}, totalStars: 10 };
    const migrated = migrateProgress(v1Data);
    assert.ok('collectionCards' in migrated);
    assert.strictEqual(migrated.collectionCards.length, 0);
    assert.strictEqual(migrated.version, 2);
  });

  it('migrates explicit v1 data to v2', () => {
    const v1Data = { version: 1, completedLevels: {}, totalStars: 5 };
    const migrated = migrateProgress(v1Data);
    assert.ok('collectionCards' in migrated);
    assert.strictEqual(migrated.version, 2);
  });

  it('keeps v2 data as-is', () => {
    const v2Data = { version: 2, collectionCards: ['card_1', 'card_2'] };
    const migrated = migrateProgress(v2Data);
    assert.strictEqual(migrated.version, 2);
    assert.deepStrictEqual(migrated.collectionCards, ['card_1', 'card_2']);
  });

  it('load() uses migration', () => {
    const storage = new MemoryStorage();
    storage.setItem('test', JSON.stringify({ version: 1, totalStars: 5 }));
    const store = new ProgressStore(storage, 'test');
    const loaded = store.load();
    assert.strictEqual(loaded.version, 2);
    assert.ok('collectionCards' in loaded);
  });
});