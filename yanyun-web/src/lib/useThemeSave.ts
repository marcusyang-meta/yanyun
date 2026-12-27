import { useContext, useState } from 'react';
import { ReactRelayContext, graphql } from 'react-relay';
import { commitMutation } from 'relay-runtime';
import {
  applyTheme,
  confirmThemePref,
  resolveThemePref,
  writeThemeBackToStore,
  writeThemeMirror,
  type ThemePref,
} from './theme';
import { executeOperation } from './graphql';

// The ONE theme-save path (extracted from SettingsDialog, which was
// its first caller): every surface that saves the account theme —
// the settings dialog's theme picker, the shell appearance toggle
// and the guild rail's more menu — goes through this hook, so the
// #153–#155 mechanism can never diverge between callers:
//   - the pick applies immediately: on the legacy Relay surfaces
//     that is the root data-theme marker; in the Astryx shell
//     html[data-theme] is Astryx's light/dark attribute and must
//     never carry the glass/classic marker, so there the caller
//     maps the pick onto appearance (glass -> dark, classic ->
//     light, lib/appearance.ts) and this hook only writes the
//     yy_theme_pref mirror;
//   - when a Relay environment is mounted (the legacy surfaces) the
//     updateMyTheme mutation carries the store updater
//     (writeThemeBackToStore), so the confirmed theme is published
//     into Viewer.myThemePref / SettingsPage.themePref in the same
//     store publish — without it their stale snapshots outvote the
//     pick for the rest of the session. The Astryx shell mounts no
//     Relay environment, so there the same catalogued operation runs
//     over the plain transport (lib/graphql.ts) and callers refetch;
//   - on success the confirmed value is anchored for the session
//     (confirmThemePref): a query response whose snapshot predates
//     the save can land afterwards, and reconciliation holds the
//     anchor over that stale snapshot;
//   - on failure the applied theme and the mirror roll back to the
//     caller's pre-save server truth (rollbackTo).
const UseThemeSaveMutationNode = graphql`
  mutation useThemeSaveMutation($theme: String!) {
    updateMyTheme(theme: $theme) {
      ok
      error
      errorCode
      themePref
    }
  }
`;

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
  const relayContext = useContext(ReactRelayContext);
  const [inFlight, setInFlight] = useState(false);

  const saveTheme = (value: ThemePref, callbacks: ThemeSaveCallbacks) => {
    const environment = relayContext?.environment;
    if (environment) applyTheme(value);
    writeThemeMirror(value);
    setInFlight(true);
    const settle = (payload: ThemePayload | null | undefined) => {
      setInFlight(false);
      if (payload?.ok) {
        const effective = resolveThemePref(payload.themePref);
        confirmThemePref(effective);
        if (environment) applyTheme(effective);
        writeThemeMirror(effective);
        callbacks.onConfirmed?.(effective);
      } else {
        if (environment) applyTheme(callbacks.rollbackTo);
        writeThemeMirror(callbacks.rollbackTo);
        callbacks.onFailed?.(
          typeof payload?.error === 'string' && payload.error ? payload.error : undefined,
        );
      }
    };
    const fail = () => {
      setInFlight(false);
      if (environment) applyTheme(callbacks.rollbackTo);
      writeThemeMirror(callbacks.rollbackTo);
      callbacks.onFailed?.(undefined);
    };
    if (environment) {
      commitMutation(environment, {
        mutation: UseThemeSaveMutationNode,
        variables: { theme: value },
        updater: (store, data) => { writeThemeBackToStore(store, data); },
        onCompleted: (resp: { updateMyTheme?: ThemePayload }) => settle(resp?.updateMyTheme),
        onError: fail,
      });
    } else {
      executeOperation<{ updateMyTheme?: ThemePayload }>('useThemeSaveMutation', { theme: value })
        .then((data) => settle(data?.updateMyTheme))
        .catch(fail);
    }
  };

  return { saveTheme, themeSaveInFlight: inFlight };
}
