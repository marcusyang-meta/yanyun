import type { useRouter } from 'expo-router';

type LobbyRouter = Pick<ReturnType<typeof useRouter>, 'canGoBack' | 'back' | 'replace'>;

export function returnFromLobby(router: LobbyRouter, mine: boolean, dismiss: (() => void) | null, source: 'header' | 'hardware') {
  if (dismiss) dismiss();
  else if (!router.canGoBack()) router.replace(mine ? { pathname: '/', params: { tab: 'my' } } : '/');
  else if (source === 'hardware') return false; // Let the native stack pop exactly once.
  else router.back();
  return true;
}
