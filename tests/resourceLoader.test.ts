import { describe, it, mock, afterEach } from 'node:test';
import assert from 'node:assert';

describe('ResourceLoader', () => {
  afterEach(() => { mock.restoreAll(); });

  it('loads JSON and parses', async () => {
    const { ResourceLoader } = await import('../assets/scripts/cocos/ResourceLoader.ts');
    const mockLoad = mock.fn((_path: string, cb: (err: Error | null, data: any) => void) => {
      cb(null, { json: { beats: [] } });
    });
    const loader = new ResourceLoader(mockLoad);
    const data = await loader.loadJson<{ beats: any[] }>('stories/1');
    assert.deepStrictEqual(data, { beats: [] });
  });

  it('rejects on error', async () => {
    const { ResourceLoader } = await import('../assets/scripts/cocos/ResourceLoader.ts');
    const mockLoad = mock.fn((_path: string, cb: (err: Error | null, data: any) => void) => {
      cb(new Error('Not found'), null);
    });
    const loader = new ResourceLoader(mockLoad);
    await assert.rejects(loader.loadJson('invalid'), /Not found/);
  });

  it('caches loaded resources', async () => {
    const { ResourceLoader } = await import('../assets/scripts/cocos/ResourceLoader.ts');
    const mockLoad = mock.fn((_path: string, cb: (err: Error | null, data: any) => void) => {
      cb(null, { json: { beats: [] } });
    });
    const loader = new ResourceLoader(mockLoad);
    await loader.loadJson('stories/1');
    await loader.loadJson('stories/1');
    assert.strictEqual(mockLoad.mock.callCount(), 1);
  });

  it('deduplicates concurrent requests for same path', async () => {
    const { ResourceLoader } = await import('../assets/scripts/cocos/ResourceLoader.ts');
    let callCount = 0;
    const mockLoad = mock.fn((_path: string, cb: (err: Error | null, data: any) => void) => {
      callCount++;
      // Simulate async delay by calling back immediately (test runner handles promises)
      cb(null, { json: { callIndex: callCount } });
    });
    const loader = new ResourceLoader(mockLoad);
    // Fire two concurrent loads for same path
    const [r1, r2] = await Promise.all([
      loader.loadJson<{ callIndex: number }>('stories/1'),
      loader.loadJson<{ callIndex: number }>('stories/1'),
    ]);
    assert.strictEqual(mockLoad.mock.callCount(), 1);
    assert.deepStrictEqual(r1, { callIndex: 1 });
    assert.deepStrictEqual(r2, { callIndex: 1 });
  });

  it('clearCache clears specific path', async () => {
    const { ResourceLoader } = await import('../assets/scripts/cocos/ResourceLoader.ts');
    const mockLoad = mock.fn((_path: string, cb: (err: Error | null, data: any) => void) => {
      cb(null, { json: { v: 1 } });
    });
    const loader = new ResourceLoader(mockLoad);
    await loader.loadJson('stories/1');
    assert.strictEqual(mockLoad.mock.callCount(), 1);
    loader.clearCache('stories/1');
    await loader.loadJson('stories/1');
    assert.strictEqual(mockLoad.mock.callCount(), 2);
  });

  it('clearCache without path clears all', async () => {
    const { ResourceLoader } = await import('../assets/scripts/cocos/ResourceLoader.ts');
    const mockLoad = mock.fn((_path: string, cb: (err: Error | null, data: any) => void) => {
      cb(null, { json: { v: 1 } });
    });
    const loader = new ResourceLoader(mockLoad);
    await loader.loadJson('a');
    await loader.loadJson('b');
    assert.strictEqual(mockLoad.mock.callCount(), 2);
    loader.clearCache();
    await loader.loadJson('a');
    await loader.loadJson('b');
    assert.strictEqual(mockLoad.mock.callCount(), 4);
  });
});
