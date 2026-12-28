// In-page session expiry signal. The shell fetches the viewer once
// at load; if the session dies while the page stays open (14-day
// TTL, a voided Discord grant, sign-out in another tab), writes
// come back with a loginRequired error code and reads compose
// anonymous shells, while the page still shows the member. The
// transport scans every payload for that code and emits here; the
// shell (which knows the page loaded signed in) turns the signal
// into a re-login prompt over the untouched page, so unsubmitted
// form state survives. Anonymous pages emit too but the shell
// ignores the signal there — they were never signed in.

const LOGIN_REQUIRED_CODES = new Set(['loginRequired', 'loginRequiredShort']);

/** True when any nested payload object carries a login-required code. */
export function payloadHasLoginRequired(data: unknown): boolean {
  if (!data || typeof data !== 'object') return false;
  if (Array.isArray(data)) return data.some(payloadHasLoginRequired);
  const record = data as Record<string, unknown>;
  if (typeof record.errorCode === 'string' && LOGIN_REQUIRED_CODES.has(record.errorCode)) {
    return true;
  }
  return Object.values(record).some(payloadHasLoginRequired);
}

type Listener = () => void;
const listeners = new Set<Listener>();

export function emitSessionExpired(): void {
  for (const listener of [...listeners]) listener();
}

export function onSessionExpired(listener: Listener): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
