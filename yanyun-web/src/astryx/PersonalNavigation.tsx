import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { ChevronLeftIcon } from '@heroicons/react/24/outline';
import { effectiveLocaleTag } from '../lib/locale';

export function myPublicSquadsLabel() {
  return effectiveLocaleTag().startsWith('zh') ? '我参与的公开车' : 'My public squads';
}

export function personalRoot(path: string, search: string, fromHome = false) {
  if (path === '/recruit') return fromHome ? 'home' : 'guilds';
  if (path === '/create') return 'guilds';
  if (path !== '/') return '';
  const params = new URLSearchParams(search);
  const tab = params.get('tab');
  if (tab === 'lobby' && params.get('mine') !== '1') return 'lobby';
  if (tab === 'gear' || tab === 'dex' || tab === 'tools') return 'tools';
  if (tab === 'guilds' || tab === 'find') return 'guilds';
  if (tab === 'account' || tab === 'logs' || tab === 'my-cars' ||
      (tab === 'lobby' && params.get('mine') === '1' && !fromHome)) return 'account';
  return 'home';
}

// Record only links we push. A direct visit must never send the player
// back to another site, and browser Back must not loop through a child.
export function usePersonalLink() {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  return (to: string) => navigate(to, { state: { personalLink: pathname === '/',
    guildLink: pathname !== '/',
    fromHome: personalRoot('/', search) === 'home' } });
}

export function useParentAction(fallback?: string) {
  const { pathname, search, state } = useLocation();
  const navigate = useNavigate();
  const root = personalRoot(pathname, search, state?.fromHome);
  const target = fallback ?? (root === 'home' ? '/' : '/?tab=' + root);
  return () => {
    if (state?.personalLink || state?.guildLink) navigate(-1);
    else navigate(target, { replace: true });
  };
}

export function ParentButton({ fallback }: { fallback?: string }) {
  const goBack = useParentAction(fallback);
  return <Button variant="ghost" size="md" isIconOnly
    label={effectiveLocaleTag().startsWith('zh') ? '返回' : 'Back'}
    icon={<Icon icon={ChevronLeftIcon} size="md" />}
    onClick={goBack} />;
}
