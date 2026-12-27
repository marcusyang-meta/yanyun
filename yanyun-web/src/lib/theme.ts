// Frontend mirror of the account UI theme preference (chrome variant).
// The truth lives on the server: users.theme_pref (account-level,
// 'classic' | 'glass', NULL = classic), delivered via GraphQL
// viewer.myThemePref / settingsPage.themePref and written through
// updateMyTheme (lib/useThemeSave.ts). Unlike the locale preference
// there is no "automatic" state: the effective theme is always one of
// the two values, and 'classic' is the default for anonymous viewers
// and members without a stored choice alike.
//
// The Astryx shell maps the preference onto its own appearance
// (glass -> dark, classic -> light, lib/appearance.ts); html[data-theme]
// is Astryx's light/dark attribute, never the classic/glass marker the
// legacy Relay surfaces used. The localStorage mirror exists only to
// avoid a first-frame flash: the inline script in index.html seeds the
// appearance from it before first paint, and the shell then reconciles
// the mirror against the server value, which always wins.
//
// One exception to "the server value always wins": the
// session-confirmed anchor below (the pre-Astryx guard, restored).
// A query response carries no version — it publishes whatever the
// server held when the request was PROCESSED, whenever it happens to
// arrive. The locale-change refetch (useOperationQuery re-fetches on
// locale change) and the refetch-on-confirm can both have a slow
// AppViewerQuery / SettingsDialogQuery from before a theme save land
// after the save's mutation, republishing the pre-save theme;
// reconciliation trusting that snapshot then rewrites the mirror to
// the old value (so even the next boot starts regressed) and hands
// callers a pre-save "server truth" to roll back to. The anchor is
// the effective theme of the most recent updateMyTheme the server
// confirmed during this page load: once set, an incoming value that
// contradicts it is a stale snapshot, not the truth, and
// reconciliation keeps the anchor. The anchor is module state, so a
// fresh page load clears it and the stored server value rules again —
// a change made on another device lands on the next load, as before.
export type ThemePref = 'classic' | 'glass';

const PREF_KEY = 'yy_theme_pref';

// Any value that is not exactly 'glass' resolves to 'classic': stored
// values can be dirty (older builds, manual edits) and the shipped
// default must win over an unknown string, never the other way round.
export function resolveThemePref(value: unknown): ThemePref {
  return value === 'glass' ? 'glass' : 'classic';
}

export function isThemePref(value: unknown): value is ThemePref {
  return value === 'classic' || value === 'glass';
}

// Minimal storage seam so the mirror logic can be unit-tested in plain
// Node without a DOM; production callers omit it and get
// window.localStorage.
export interface ThemeStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function defaultStorage(): ThemeStorage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch { return null; }
}

export function readThemeMirror(storage: ThemeStorage | null = defaultStorage()): ThemePref | null {
  try {
    const v = storage?.getItem(PREF_KEY) ?? null;
    return isThemePref(v) ? v : null;
  } catch { return null; }
}

export function writeThemeMirror(theme: ThemePref, storage: ThemeStorage | null = defaultStorage()) {
  try {
    storage?.setItem(PREF_KEY, theme);
  } catch { /* if the write fails (e.g. private mode), ignore it — the server is still the truth */ }
}

// Session-confirmed anchor (see the file header): the effective theme
// of the most recent updateMyTheme the server confirmed in this page
// load, or null when this session has not saved a theme. Set only from
// the theme save's completion path (lib/useThemeSave.ts) — never from
// a query response, whose snapshot may predate the save it would
// contradict.
let sessionConfirmedTheme: ThemePref | null = null;

export function confirmThemePref(value: unknown): ThemePref {
  sessionConfirmedTheme = resolveThemePref(value);
  return sessionConfirmedTheme;
}

export function getSessionConfirmedTheme(): ThemePref | null {
  return sessionConfirmedTheme;
}

// Test seam (the storage seam above exists for the same reason):
// module state otherwise outlives a single test case.
export function clearSessionConfirmedTheme() {
  sessionConfirmedTheme = null;
}

// Guarded read of a server-delivered theme value: while a
// session-confirmed anchor exists, an incoming value that contradicts
// it is a stale snapshot (a pre-save query response that landed late
// — see the file header) and the anchor wins; otherwise the incoming
// value is the truth. Pure: callers that only need the effective
// server theme (rollback target, picker state) use this, callers
// reconciling the mirror use syncThemeFromServer.
export function guardedServerThemePref(value: unknown): ThemePref {
  const incoming = resolveThemePref(value);
  return sessionConfirmedTheme !== null && incoming !== sessionConfirmedTheme
    ? sessionConfirmedTheme
    : incoming;
}

// Reconciliation entry: the server's effective theme is the truth, so
// align the local mirror to it in one step — through the guard, so a
// late stale snapshot can never talk the mirror (or the appearance
// seeded from the returned value) out of a confirmed save.
export function syncThemeFromServer(
  value: unknown,
  storage: ThemeStorage | null = defaultStorage(),
): ThemePref {
  const theme = guardedServerThemePref(value);
  writeThemeMirror(theme, storage);
  return theme;
}
