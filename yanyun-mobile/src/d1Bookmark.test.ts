import { describe, expect, it } from 'vitest';
import { createD1BookmarkStore } from './d1Bookmark';

describe('createD1BookmarkStore (mobile, in-memory)', () => {
  it('starts empty and anchors after the first response bookmark', () => {
    const store = createD1BookmarkStore();
    expect(store.current()).toBeNull();
    store.accept(store.beginRequest(), 'bm-1');
    expect(store.current()).toBe('bm-1');
  });

  it('an out-of-order older response cannot regress the anchor', () => {
    const store = createD1BookmarkStore();
    const older = store.beginRequest();
    const newer = store.beginRequest();
    store.accept(newer, 'bm-after-mutation');
    store.accept(older, 'bm-before-mutation');
    expect(store.current()).toBe('bm-after-mutation');
  });

  it('sequential requests keep advancing; null/malformed change nothing', () => {
    const store = createD1BookmarkStore();
    store.accept(store.beginRequest(), 'bm-1');
    store.accept(store.beginRequest(), null);
    store.accept(store.beginRequest(), 'bad value');
    expect(store.current()).toBe('bm-1');
    store.accept(store.beginRequest(), 'bm-2');
    expect(store.current()).toBe('bm-2');
  });
});
