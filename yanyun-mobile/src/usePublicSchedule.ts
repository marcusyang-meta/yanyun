import { useCallback, useRef, useState } from 'react';
import { useLobbyLive } from './live';
import { useFocusEffect } from 'expo-router';
import { fetchLobby } from './api';

// The public and guild APIs fail independently. Never infer an empty
// agenda from a failed fetch or retain guest names in this preview.
export function usePublicSchedule(scope: 'public' | { account?: string }, after?: string) {
  const mine = scope !== 'public';
  const account = mine ? scope.account : undefined;
  const enabled = !mine || !!account;
  const current = useRef<() => void>(() => {});
  const refresh = useCallback(() => current.current(), []);
  useLobbyLive(refresh, enabled);
  const [snapshot, setSnapshot] = useState<{
    mine: boolean; account?: string; after?: string;
    rides?: Pick<Awaited<ReturnType<typeof fetchLobby>>[number],
      'code' | 'title' | 'departure' | 'host' | 'occupied' | 'capacity' | 'next'>[];
  }>();
  useFocusEffect(useCallback(() => {
    if (!enabled) return;
    let generation = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = () => {
      clearTimeout(timer);
      const request = ++generation;
      fetchLobby(mine, after).then(rows => {
        if (request !== generation) return;
        const rides = rows.map(({ code, title, departure, host, occupied, capacity, next }) =>
          ({ code, title, departure, host, occupied, capacity, next }));
        setSnapshot({ mine, account, after, rides });
        if (rides.length) {
          const delay = rides[0].departure * 1000 - Date.now();
          timer = setTimeout(load, Math.min(2147483647, Math.max(1000, delay + 500)));
        }
      }).catch(() => { if (request === generation) setSnapshot({ mine, account, after }); });
    };
    current.current = load;
    load();
    return () => {
      generation++;
      current.current = () => {};
      clearTimeout(timer);
    };
  }, [account, after, enabled, mine]));
  const currentPage = snapshot?.mine === mine && snapshot.account === account && snapshot?.after === after ? snapshot : undefined;
  return { rides: currentPage?.rides, failed: !!currentPage && !currentPage.rides, refresh };
}
