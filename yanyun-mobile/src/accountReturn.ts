import type { useRouter } from 'expo-router';

type AccountRouter = Pick<ReturnType<typeof useRouter>, 'canGoBack' | 'back' | 'replace'>;

// Deep links may have no history. Keep a feedback → profile → account
// path in that case, but preserve the actual caller during in-app use.
export function returnFromAccountPage(router: AccountRouter, page: 'profile' | 'feedback') {
  if (router.canGoBack()) router.back();
  else if (page === 'feedback') router.replace('/profile');
  else router.replace({ pathname: '/', params: { tab: 'account' } });
}
