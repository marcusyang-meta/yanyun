import { describe, expect, it, vi } from 'vitest';
import { createD1BookmarkStore, type BookmarkStorage } from './d1Bookmark';

function fakeStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  const storage: BookmarkStorage = {
    getItem: vi.fn((key: string) => map.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => { map.set(key, value); }),
  };
  return { storage, map };
}

describe('createD1BookmarkStore', () => {
  it('starts empty and anchors after the first response bookmark', () => {
    const { storage } = fakeStorage();
    const store = createD1BookmarkStore(storage);
    expect(store.current()).toBeNull();
    const seq = store.beginRequest();
    store.accept(seq, 'bm-1');
    expect(store.current()).toBe('bm-1');
  });

  it('persists the bookmark so a reload keeps the anchor', () => {
    const { storage, map } = fakeStorage();
    const store = createD1BookmarkStore(storage);
    store.accept(store.beginRequest(), 'bm-1');
    expect(map.get('yy_d1_bookmark')).toBe('bm-1');
    const reloaded = createD1BookmarkStore(storage);
    expect(reloaded.current()).toBe('bm-1');
  });

  it('ignores a malformed stored value', () => {
    const { storage } = fakeStorage({ yy_d1_bookmark: 'not a bookmark!' });
    expect(createD1BookmarkStore(storage).current()).toBeNull();
  });

  it('an out-of-order older response cannot regress the anchor', () => {
    const { storage } = fakeStorage();
    const store = createD1BookmarkStore(storage);
    const older = store.beginRequest();
    const newer = store.beginRequest();
    // Newer request (e.g. a mutation) lands first and advances.
    store.accept(newer, 'bm-after-mutation');
    // The older in-flight query lands late with a pre-mutation anchor.
    store.accept(older, 'bm-before-mutation');
    expect(store.current()).toBe('bm-after-mutation');
  });

  it('sequential requests keep advancing the anchor', () => {
    const { storage } = fakeStorage();
    const store = createD1BookmarkStore(storage);
    store.accept(store.beginRequest(), 'bm-1');
    store.accept(store.beginRequest(), 'bm-2');
    expect(store.current()).toBe('bm-2');
  });

  it('null or malformed response bookmarks change nothing', () => {
    const { storage } = fakeStorage();
    const store = createD1BookmarkStore(storage);
    store.accept(store.beginRequest(), 'bm-1');
    store.accept(store.beginRequest(), null);
    store.accept(store.beginRequest(), 'bad value');
    expect(store.current()).toBe('bm-1');
  });

  it('works in-memory when storage is unavailable or throws', () => {
    const noStorage = createD1BookmarkStore(null);
    noStorage.accept(noStorage.beginRequest(), 'bm-1');
    expect(noStorage.current()).toBe('bm-1');

    const throwing: BookmarkStorage = {
      getItem: () => { throw new Error('private mode'); },
      setItem: () => { throw new Error('private mode'); },
    };
    const store = createD1BookmarkStore(throwing);
    expect(store.current()).toBeNull();
    store.accept(store.beginRequest(), 'bm-2');
    expect(store.current()).toBe('bm-2');
  });
});
