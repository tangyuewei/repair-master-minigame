import { describe, it, mock } from 'node:test';
import assert from 'node:assert';
import { ProgressStore, migrateProgress, MemoryStorage } from '../assets/scripts/services/ProgressStore.ts';

describe('ProgressStore migration', () => {
  it('migrates v1 data (no version) to v3 with defaults', () => {
    const v1Data = { completedLevels: {}, totalStars: 10 };
    const migrated = migrateProgress(v1Data);
    assert.ok('collectionCards' in migrated);
    assert.strictEqual(migrated.collectionCards.length, 0);
    assert.ok('seenBeatIds' in migrated);
    assert.deepStrictEqual(migrated.seenBeatIds, []);
    assert.ok('companionProgress' in migrated);
    assert.deepStrictEqual(migrated.companionProgress, {});
    assert.ok('dailyCommissions' in migrated);
    assert.deepStrictEqual(migrated.dailyCommissions, []);
    assert.strictEqual(migrated.version, 3);
  });

  it('migrates explicit v1 data to v3', () => {
    const v1Data = { version: 1, completedLevels: {}, totalStars: 5 };
    const migrated = migrateProgress(v1Data);
    assert.ok('collectionCards' in migrated);
    assert.ok('seenBeatIds' in migrated);
    assert.strictEqual(migrated.version, 3);
  });

  it('keeps v2 data and migrates to v3', () => {
    const v2Data = { version: 2, collectionCards: ['card_1', 'card_2'] };
    const migrated = migrateProgress(v2Data);
    assert.strictEqual(migrated.version, 3);
    assert.deepStrictEqual(migrated.collectionCards, ['card_1', 'card_2']);
    assert.ok('seenBeatIds' in migrated);
    assert.deepStrictEqual(migrated.seenBeatIds, []);
  });

  it('keeps v3 data as-is', () => {
    const v3Data = {
      version: 3,
      collectionCards: ['card_1'],
      seenBeatIds: ['beat_1', 'beat_2'],
      companionProgress: { tool_scraper: { level: 3, exp: 100, favorability: 50, strokeCount: 100, lastFavorabilityDate: '2026-07-24' } },
      dailyCommissions: [],
    };
    const migrated = migrateProgress(v3Data);
    assert.strictEqual(migrated.version, 3);
    assert.deepStrictEqual(migrated.collectionCards, ['card_1']);
    assert.deepStrictEqual(migrated.seenBeatIds, ['beat_1', 'beat_2']);
    assert.strictEqual(migrated.companionProgress.tool_scraper.level, 3);
  });

  it('load() uses migration', () => {
    const storage = new MemoryStorage();
    storage.setItem('test', JSON.stringify({ version: 1, totalStars: 5 }));
    const store = new ProgressStore(storage, 'test');
    const loaded = store.load();
    assert.strictEqual(loaded.version, 3);
    assert.ok('seenBeatIds' in loaded);
    assert.ok('companionProgress' in loaded);
  });
});