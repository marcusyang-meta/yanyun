/* D1 session bookmark threading (read replication), mobile twin of
 * yanyun-web/src/lib/d1Bookmark.ts.
 *
 * The backend runs each GraphQL request in a D1 session and returns
 * the session's latest bookmark in the x-d1-bookmark response header.
 * Sending it back anchors the next session at-or-after everything
 * this client has observed or written, which is what makes
 * read-your-writes hold when reads land on a lagging replica.
 *
 * In-memory only, deliberately: the app's persistent stores are the
 * session-token SecureStore and chunked gear-build storage, and a
 * bookmark is neither a credential nor user data worth that
 * machinery. The cost is one unconstrained replica read after a cold
 * start; the first response re-anchors the session. Web persists it
 * because localStorage makes that free there.
 *
 * Concurrency guard: responses can arrive out of order, and an older
 * in-flight request must not regress the anchor a newer response
 * already advanced. Each send takes a sequence number; a response
 * bookmark is accepted only from a send at least as new as the last
 * accepted one.
 */

export const D1_BOOKMARK_HEADER = 'x-d1-bookmark';
const BOOKMARK_PATTERN = /^[A-Za-z0-9._\-+/=]{1,1024}$/;

export interface D1BookmarkStore {
  current: () => string | null;
  beginRequest: () => number;
  accept: (seq: number, bookmark: string | null) => void;
}

export function createD1BookmarkStore(): D1BookmarkStore {
  let current: string | null = null;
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
    },
  };
}

/** App-wide singleton used by the Relay fetch function. */
export const d1BookmarkStore = createD1BookmarkStore();
