import { itineraryPage } from '../../packages/itinerary';
import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { fetchPersonalHome, type HomeOptions, type PersonalHomeData } from './api';
import { onLocaleChanged } from './locale';
import { isUpdateRequiredError } from './updateRequired';
import { useSession } from './session';

type Pages = Partial<Record<'mine' | 'leading' | 'find' | 'reserved', string[]>>;

export function useHomeData(options: HomeOptions, guildRefreshTick?: number) {
  const [home, setHome] = useState<PersonalHomeData | null>(null);
  const [synced, setSynced] = useState<Date>();
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState(false);
  // Render only committed history. A fresh request object also lets the
  // same cursor retry after failure without duplicating a history entry.
  const [pages, setPages] = useState<Pages>({});
  const [requested, requestPages] = useState<Pages>({});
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
      const query: HomeOptions = JSON.parse(key);
      for (const lane of Object.keys(requested) as (keyof Pages)[]) {
        const cursor = requested[lane]?.at(-1);
        query[lane] = lane === 'mine' ? itineraryPage(cursor).guild : cursor;
      }
      const data = await fetchPersonalHome(query);
      if (request !== generation.current) return;
      setHome(data);
      setPages(requested);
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
  }, [key, filters, refresh, requested]);
  // Mutations can finish after the user switches filters. Route their
  // refresh through the focused query, never the initiating render.
  const focusedLoad = useRef<typeof load | null>(null);
  const reload = useCallback(async () => focusedLoad.current?.(), []);
  useFocusEffect(useCallback(() => {
    focusedLoad.current = load;
    void load();
    // The guild socket already signals foreground, reconnect and
    // grouping changes. Personal home has no such subscription.
    const listener = guildRefreshTick === undefined && AppState.addEventListener('change', state => {
      if (state === 'active') void load();
    });
    const unsubscribe = onLocaleChanged(() => { void load(); });
    return () => {
      focusedLoad.current = null;
      generation.current++;
      if (listener) listener.remove();
      unsubscribe();
    };
  }, [load, guildRefreshTick]));
  return { home, pages, requestPages, synced, failed, pending, load: reload, matchesFilters: filters === loadedFilters };
}
