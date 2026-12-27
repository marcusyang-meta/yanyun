import { useState } from 'react';
import {
  confirmThemePref,
  resolveThemePref,
  writeThemeMirror,
  type ThemePref,
} from './theme';
import { executeOperation } from './graphql';

// The ONE theme-save path: every surface that saves the account theme
// — the settings dialog's theme picker and the shell appearance
// toggle — goes through this hook, so the mechanism can never diverge
// between callers:
//   - the pick applies immediately: the caller maps it onto the
//     Astryx appearance (glass -> dark, classic -> light,
//     lib/appearance.ts; html[data-theme] is Astryx's light/dark
//     attribute and must never carry the glass/classic marker), and
//     this hook writes the yy_theme_pref mirror;
//   - the catalogued useThemeSaveMutation runs over the plain
//     transport (lib/graphql.ts); callers refetch on confirmation so
//     viewer.myThemePref / settingsPage.themePref republish the
//     confirmed value;
//   - on success the confirmed value is anchored for the session
//     (confirmThemePref): a query response whose snapshot predates
//     the save can land afterwards, and reconciliation holds the
//     anchor over that stale snapshot (lib/theme.ts);
//   - on failure the mirror rolls back to the caller's pre-save server
//     truth (rollbackTo), and the caller rolls its appearance back.
export interface ThemeSaveCallbacks {
  // The caller's pre-save server truth: a failed save rolls the
  // applied theme and mirror back to it.
  rollbackTo: ThemePref;
  onConfirmed?: (effective: ThemePref) => void;
  // Receives the payload's localized error when the server answered
  // with one; undefined for transport-level failures (the caller
  // substitutes its generic error copy).
  onFailed?: (error?: string) => void;
}

type ThemePayload = { ok?: unknown; error?: unknown; themePref?: unknown };

export function useThemeSave() {
  const [inFlight, setInFlight] = useState(false);

  const saveTheme = (value: ThemePref, callbacks: ThemeSaveCallbacks) => {
    writeThemeMirror(value);
    setInFlight(true);
    const settle = (payload: ThemePayload | null | undefined) => {
      setInFlight(false);
      if (payload?.ok) {
        const effective = resolveThemePref(payload.themePref);
        confirmThemePref(effective);
        writeThemeMirror(effective);
        callbacks.onConfirmed?.(effective);
      } else {
        writeThemeMirror(callbacks.rollbackTo);
        callbacks.onFailed?.(
          typeof payload?.error === 'string' && payload.error ? payload.error : undefined,
        );
      }
    };
    const fail = () => {
      setInFlight(false);
      writeThemeMirror(callbacks.rollbackTo);
      callbacks.onFailed?.(undefined);
    };
    executeOperation<{ updateMyTheme?: ThemePayload }>('useThemeSaveMutation', { theme: value })
      .then((data) => settle(data?.updateMyTheme))
      .catch(fail);
  };

  return { saveTheme, themeSaveInFlight: inFlight };
}
