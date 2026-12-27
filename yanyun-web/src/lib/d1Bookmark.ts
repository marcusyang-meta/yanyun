/* D1 session bookmark threading (read replication).
 *
 * The backend runs each GraphQL request in a D1 session and returns
 * the session's latest bookmark in the x-d1-bookmark response header.
 * Sending it back on the next request anchors that session at-or-after
 * everything this client has observed or written, which is what makes
 * read-your-writes hold when reads land on a lagging replica (sign up
 * for a seat, refresh, still see your seat).
 *
 * The bookmark is an opaque version token, not a credential: it is
 * persisted in localStorage (same mirror pattern as locale/theme) so
 * a reload keeps the anchor instead of falling back to an
 * unconstrained replica read.
 *
 * Concurrency guard: responses can arrive out of order, and an older
 * in-flight request must not regress the anchor a newer response
 * already advanced. Each send takes a sequence number; a response
 * bookmark is accepted only from a send at least as new as the last
 * accepted one. Bookmarks are opaque and cannot be compared
 * directly, so send order is the ordering we have.
 */

export const D1_BOOKMARK_HEADER = 'x-d1-bookmark';
const STORAGE_KEY = 'yy_d1_bookmark';
const BOOKMARK_PATTERN = /^[A-Za-z0-9._\-+/=]{1,1024}$/;

export interface BookmarkStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

function defaultStorage(): BookmarkStorage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export interface D1BookmarkStore {
  /** Bookmark to send on the next request, null before the first. */
  current: () => string | null;
  /** Sequence number for one outgoing request. */
  beginRequest: () => number;
  /** Accept a response bookmark, subject to the ordering guard. */
  accept: (seq: number, bookmark: string | null) => void;
}

export function createD1BookmarkStore(
  storage: BookmarkStorage | null = defaultStorage(),
): D1BookmarkStore {
  let current: string | null = null;
  try {
    const stored = storage?.getItem(STORAGE_KEY);
    if (stored && BOOKMARK_PATTERN.test(stored)) current = stored;
  } catch { /* private mode etc: in-memory only */ }
  let sendSeq = 0;
  let acceptedSeq = 0;
  return {
    current: () => current,
    beginRequest: () => {
      sendSeq += 1;
      return sendSeq;
    },
    accept: (seq, bookmark) => {
      if (!bookmark || !BOOKMARK_PATTERN.test(bookmark)) return;
      if (seq < acceptedSeq) return;
      acceptedSeq = seq;
      current = bookmark;
      try {
        storage?.setItem(STORAGE_KEY, bookmark);
      } catch { /* persistence is best-effort; memory still anchors */ }
    },
  };
}

/** App-wide singleton used by the Relay transport. */
export const d1BookmarkStore = createD1BookmarkStore();
