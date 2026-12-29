import React, {
  createContext, useCallback, useContext, useEffect, useMemo, useState,
} from 'react';
import { Platform, useColorScheme } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { useSession } from './session';
import { isAppearance, palettes, resolveMode, type Appearance, type Mode, type Palette } from './theme';

// Appearance state (light / dark / system): stored on-device under
// the same key web uses; until the member picks locally, the
// account theme preference seeds it (glass -> dark, classic ->
// light). A stored local choice then wins over the seed, exactly
// like web. Components read the resolved palette through
// useTheme(); style factories memoize on it via useStyles().
const STORAGE_KEY = 'yanyun-appearance';

type AppearanceState = {
  // The member's local choice; null = still following the seed.
  appearance: Appearance | null;
  mode: Mode;
  palette: Palette;
  setAppearance: (next: Appearance) => void;
};

const Ctx = createContext<AppearanceState>({
  appearance: null,
  mode: 'light',
  palette: palettes.light,
  setAppearance: () => {},
});

export function useAppearance(): AppearanceState {
  return useContext(Ctx);
}

export function useTheme(): Palette {
  return useContext(Ctx).palette;
}

/** Memoize a palette-keyed style factory for the showing mode. */
export function useStyles<T>(factory: (palette: Palette) => T): T {
  const palette = useTheme();
  return useMemo(() => factory(palette), [factory, palette]);
}

function readStoredSync(): Appearance | null {
  if (Platform.OS !== 'web') return null;
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return isAppearance(value) ? value : null;
  } catch {
    return null;
  }
}

export function AppearanceProvider({ children }: { children: React.ReactNode }) {
  const { themePref } = useSession();
  const systemScheme = useColorScheme();
  const [appearance, setAppearanceState] = useState<Appearance | null>(() => readStoredSync());

  // Native storage is async: load the stored choice once; until it
  // lands the seed shows (same first-frame rule as web's mirror).
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let live = true;
    SecureStore.getItemAsync(STORAGE_KEY)
      .then((value) => {
        if (live && isAppearance(value)) setAppearanceState(value);
      })
      .catch(() => { /* unreadable storage: keep following the seed */ });
    return () => { live = false; };
  }, []);

  const setAppearance = useCallback((next: Appearance) => {
    setAppearanceState(next);
    if (Platform.OS === 'web') {
      try { window.localStorage.setItem(STORAGE_KEY, next); } catch { /* private mode */ }
    } else {
      SecureStore.setItemAsync(STORAGE_KEY, next).catch(() => { /* choice just does not persist */ });
    }
  }, []);

  const mode = resolveMode(appearance, systemScheme, themePref);
  const value = useMemo<AppearanceState>(() => ({
    appearance,
    mode,
    palette: palettes[mode],
    setAppearance,
  }), [appearance, mode, setAppearance]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
