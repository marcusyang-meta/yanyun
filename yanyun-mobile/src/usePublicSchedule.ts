import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { fetchLobby } from './api';

// The public and guild APIs fail independently. Never infer an empty
// agenda from a failed fetch or retain guest names in this preview.
export function usePublicSchedule(account?: string) {
  const current = useRef<() => void>(() => {});
  const refresh = useCallback(() => current.current(), []);
  const [snapshot, setSnapshot] = useState<{
    account: string; rides?: { title: string; departure: number }[];
  }>();
  useFocusEffect(useCallback(() => {
    if (!account) return;
    let generation = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = () => {
      clearTimeout(timer);
      const request = ++generation;
      fetchLobby(true).then(rows => {
        if (request !== generation) return;
        const rides = rows.map(({ title, departure }) => ({ title, departure }));
        setSnapshot({ account, rides });
        if (rides.length) {
          const delay = rides[0].departure * 1000 - Date.now();
          timer = setTimeout(load, Math.min(2147483647, Math.max(1000, delay + 500)));
        }
      }).catch(() => { if (request === generation) setSnapshot({ account }); });
    };
    current.current = load;
    load();
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') load();
    });
    return () => {
      generation++;
      current.current = () => {};
      listener.remove();
      clearTimeout(timer);
    };
  }, [account]));
  return { rides: snapshot?.account === account ? snapshot?.rides : undefined, refresh };
}
