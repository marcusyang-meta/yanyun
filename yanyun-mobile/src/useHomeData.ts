import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { fetchPersonalHome, type HomeOptions, type PersonalHomeData } from './api';
import { onLocaleChanged } from './locale';
import { isUpdateRequiredError } from './updateRequired';
import { useSession } from './session';

export function useHomeData(options: HomeOptions) {
  const [home, setHome] = useState<PersonalHomeData | null>(null);
  const [synced, setSynced] = useState<Date>();
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState(false);
  const key = JSON.stringify(options);
  const { guild, from, until, free, dungeon } = options;
  const filters = JSON.stringify([guild, from, until, free, dungeon]);
  const [loadedFilters, setLoadedFilters] = useState<string>();
  const generation = useRef(0);
  const { refresh } = useSession();
  const load = useCallback(async () => {
    const request = ++generation.current;
    setPending(true);
    try {
      const data = await fetchPersonalHome(JSON.parse(key));
      if (request !== generation.current) return;
      setHome(data);
      setLoadedFilters(filters);
      setSynced(new Date());
      setFailed(false);
      return data;
    } catch (error) {
      if (request !== generation.current) return;
      setFailed(true);
      if (isUpdateRequiredError(error)) void refresh();
    } finally {
      if (request === generation.current) setPending(false);
    }
  }, [key, filters, refresh]);
  // Mutations can finish after the user switches filters. Route their
  // refresh through the focused query, never the initiating render.
  const focusedLoad = useRef<typeof load | null>(null);
  const reload = useCallback(async () => focusedLoad.current?.(), []);
  useFocusEffect(useCallback(() => {
    focusedLoad.current = load;
    void load();
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') void load();
    });
    const unsubscribe = onLocaleChanged(() => { void load(); });
    return () => {
      focusedLoad.current = null;
      generation.current++;
      listener.remove();
      unsubscribe();
    };
  }, [load]));
  return { home, synced, failed, pending, load: reload, matchesFilters: filters === loadedFilters };
}
