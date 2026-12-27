/* D1 Sessions API wiring for read replication.
 *
 * The production D1 primary lives in ENAM while most viewers are in
 * APAC/WNAM, so every sequential query wave of a GraphQL request pays
 * a cross-region round trip to the primary. Read replication puts
 * read-only copies near viewers, but replicas only serve queries that
 * arrive through a D1 session (env.DB.withSession(...)); plain binding
 * calls keep going to the primary. This module is the one place that
 * turns a request into a session-scoped env:
 *
 * - The session constraint is the client's x-d1-bookmark header when
 *   present (the bookmark the previous response returned), so a read
 *   after a mutation is guaranteed to see that write
 *   (read-your-writes across requests). Without a bookmark the
 *   session starts 'first-unconstrained' and may land on a replica.
 * - The response carries the session's latest bookmark back in the
 *   same header; web/mobile Relay layers store and resend it.
 * - Feature-detected: test doubles and local/preview bindings without
 *   withSession fall back to the raw binding, byte-identical to the
 *   pre-replication behavior. With replication still disabled on the
 *   database, sessions are harmless: every query stays on the
 *   primary, so code ships first and replication is enabled after.
 *
 * Scope is the GraphQL entry only. Cron/backup, Durable Objects, the
 * WS access check, OAuth and the other REST routes keep the raw
 * primary binding: backup must read the latest primary state, and
 * permission checks must not observe a lagging replica.
 *
 * Type note: D1DatabaseSession exposes prepare/batch/getBookmark but
 * not exec/dump/withSession. The request path only ever calls
 * prepare/batch (Drizzle's D1 driver included), so the session is
 * cast into the Env.DB slot at this assembly edge instead of widening
 * Env.DB to a union that would ripple through every repository
 * signature. exec/dump callers live on the raw-binding paths above.
 */
import type { Env } from './context.ts';

export const D1_BOOKMARK_HEADER = 'x-d1-bookmark';

/* Bookmarks are opaque server-issued tokens. Anything that does not
 * look like one (oversized, whitespace, control characters) is
 * dropped to the unconstrained constraint rather than handed to D1,
 * so a corrupted client-side stored value can never wedge requests. */
const BOOKMARK_PATTERN = /^[A-Za-z0-9._\-+/=]{1,1024}$/;

export function d1SessionConstraint(request: Request): string {
  const raw = request.headers.get(D1_BOOKMARK_HEADER);
  if (raw && BOOKMARK_PATTERN.test(raw)) return raw;
  return 'first-unconstrained';
}

export interface D1SessionEnv {
  /** Env whose DB is the per-request session (or the raw binding). */
  env: Env;
  /** Latest session bookmark after execution, null when unavailable. */
  bookmark: () => string | null;
}

export function withD1Session(env: Env, request: Request): D1SessionEnv {
  const db = env?.DB as D1Database | undefined;
  if (!db || typeof db.withSession !== 'function') {
    return { env, bookmark: () => null };
  }
  let session: D1DatabaseSession;
  try {
    session = db.withSession(d1SessionConstraint(request));
  } catch {
    return { env, bookmark: () => null };
  }
  return {
    env: { ...env, DB: session as unknown as D1Database },
    bookmark: () => {
      try {
        return session.getBookmark();
      } catch {
        return null;
      }
    },
  };
}
