// D1 Sessions API wiring (read replication): constraint selection,
// feature detection against bindings/test doubles without withSession,
// and bookmark readback. The GraphQL entry is the only consumer; cron,
// backup and DO paths keep the raw primary binding by construction
// (they never call withD1Session).
import { describe, it, expect } from 'vitest';
import {
  withD1Session,
  d1SessionConstraint,
  D1_BOOKMARK_HEADER,
} from '../src/domains/platform/d1-session.ts';
import type { Env } from '../src/domains/platform/context.ts';

function requestWithBookmark(bookmark: string | null): Request {
  const headers: Record<string, string> = {};
  if (bookmark !== null) headers[D1_BOOKMARK_HEADER] = bookmark;
  return new Request('https://yanyun.app/graphql', { method: 'POST', headers });
}

/* Session-capable fake binding: records the constraint it was opened
 * with and serves prepare() from the session object itself, so tests
 * can prove the env swap actually routes through the session. */
function fakeBinding(bookmark: string | null = 'bm-after') {
  const opened: string[] = [];
  const session = {
    prepare: (sql: string) => ({ sql, via: 'session' }),
    batch: async () => [],
    getBookmark: () => bookmark,
  };
  const db = {
    prepare: (sql: string) => ({ sql, via: 'primary' }),
    batch: async () => [],
    exec: async () => ({ count: 0, duration: 0 }),
    withSession: (constraint: string) => {
      opened.push(constraint);
      return session;
    },
  };
  return { db, session, opened };
}

function envWith(db: unknown): Env {
  return { DB: db } as Env;
}

describe('d1SessionConstraint', () => {
  it('defaults to first-unconstrained without a bookmark header', () => {
    expect(d1SessionConstraint(requestWithBookmark(null))).toBe('first-unconstrained');
  });

  it('passes a well-formed client bookmark through', () => {
    expect(d1SessionConstraint(requestWithBookmark('0000007f-abc_DEF.123+/=')))
      .toBe('0000007f-abc_DEF.123+/=');
  });

  it('drops malformed or oversized bookmarks instead of wedging requests', () => {
    expect(d1SessionConstraint(requestWithBookmark('has space'))).toBe('first-unconstrained');
    // The Headers constructor itself rejects control characters, so a
    // raw header map stands in for a hand-crafted wire request.
    const raw = { headers: new Map([[D1_BOOKMARK_HEADER, 'line\nbreak']]) };
    const rawRequest = { headers: { get: (k: string) => raw.headers.get(k) ?? null } };
    expect(d1SessionConstraint(rawRequest as Request)).toBe('first-unconstrained');
    expect(d1SessionConstraint(requestWithBookmark('x'.repeat(1025)))).toBe('first-unconstrained');
    expect(d1SessionConstraint(requestWithBookmark(''))).toBe('first-unconstrained');
  });
});

describe('withD1Session', () => {
  it('swaps env.DB for a session anchored at the client bookmark', () => {
    const { db, opened } = fakeBinding();
    const env = envWith(db);
    const d1 = withD1Session(env, requestWithBookmark('bm-before'));
    expect(opened).toEqual(['bm-before']);
    expect(d1.env).not.toBe(env);
    expect(d1.env.DB).not.toBe(db);
    // Queries route through the session, not the primary binding.
    const stmt = (d1.env.DB as unknown as { prepare: (s: string) => { via: string } })
      .prepare('SELECT 1');
    expect(stmt.via).toBe('session');
    // Other bindings ride along untouched.
    expect(d1.env.ASSETS).toBe(env.ASSETS);
  });

  it('opens unconstrained when the client sends no bookmark', () => {
    const { db, opened } = fakeBinding();
    withD1Session(envWith(db), requestWithBookmark(null));
    expect(opened).toEqual(['first-unconstrained']);
  });

  it('reads back the latest session bookmark for the response header', () => {
    const { db } = fakeBinding('bm-latest');
    const d1 = withD1Session(envWith(db), requestWithBookmark(null));
    expect(d1.bookmark()).toBe('bm-latest');
  });

  it('bookmark is null before any query ran (session reports null)', () => {
    const { db } = fakeBinding(null);
    const d1 = withD1Session(envWith(db), requestWithBookmark(null));
    expect(d1.bookmark()).toBeNull();
  });

  it('falls back to the raw binding when withSession is absent (FakeDB/local)', () => {
    const db = { prepare: () => ({}), batch: async () => [] };
    const env = envWith(db);
    const d1 = withD1Session(env, requestWithBookmark('bm-before'));
    expect(d1.env).toBe(env);
    expect(d1.bookmark()).toBeNull();
  });

  it('falls back to the raw binding when withSession throws', () => {
    const db = {
      prepare: () => ({}),
      withSession: () => { throw new Error('no sessions here'); },
    };
    const env = envWith(db);
    const d1 = withD1Session(env, requestWithBookmark(null));
    expect(d1.env).toBe(env);
    expect(d1.bookmark()).toBeNull();
  });

  it('bookmark readback never throws', () => {
    const db = {
      prepare: () => ({}),
      withSession: () => ({
        prepare: () => ({}),
        batch: async () => [],
        getBookmark: () => { throw new Error('boom'); },
      }),
    };
    const d1 = withD1Session(envWith(db), requestWithBookmark(null));
    expect(d1.bookmark()).toBeNull();
  });
});
