import type { useRouter } from 'expo-router';

type GuildRouter = Pick<ReturnType<typeof useRouter>, 'canGoBack' | 'back' | 'replace'>;

// A notification or external link can start directly on a child screen.
export function returnFromGuildChild(router: GuildRouter, slug: string) {
  if (router.canGoBack()) router.back();
  else router.replace({ pathname: '/guild/[slug]', params: { slug } });
}
