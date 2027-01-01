import * as SecureStore from 'expo-secure-store';
import type { Href } from 'expo-router';

// One pending visit across all sign-in flows. Keep the previous key so
// upgrading during a browser round trip can still resume the public list.
const key = 'yy_lobby_return';
export type LobbyPosition = { ride?: string; after?: string };
export type LoginPage = 'feedback' | 'profile' | 'create' | 'guilds' | 'guild' | 'grouping' | 'admin' | 'recruit' | 'mine';
type Visit = LobbyPosition & { page: LoginPage; slug?: string; id?: string; section?: string; tab?: string };

// Restore only navigation. GuildAdminScreen checks the fresh response
// for access and for the current set of visible panels.
const adminTabs = ['profile', 'discord', 'events', 'guides', 'stats', 'insights', 'tools', 'season', 'recruit', 'roster', 'reminders'];

// Rebuild from an allowlist on both write and read. Never restore a URL,
// nickname, seat selection, booking action or account-management action.
function safeVisit({ page, slug, id, section, tab, ride, after }: Visit): Visit | null {
  if (page === 'feedback' || page === 'profile' || page === 'create' || page === 'guilds') return { page };
  if (page === 'mine') return {
    page,
    ...(typeof ride === 'string' && /^[0-9a-f-]{36}$/.test(ride) && { ride }),
    ...(typeof after === 'string' && /^\d{10}:[0-9a-f-]{36}$/.test(after) && { after }),
  };
  if (typeof slug !== 'string' || !/^[a-z0-9][a-z0-9-]{0,38}[a-z0-9]$/.test(slug)) return null;
  if (page === 'recruit') return { page, slug };
  if (page === 'admin') return { page, slug, ...(tab && adminTabs.includes(tab) && { tab }) };
  if (page === 'grouping' && typeof id === 'string' && /^[1-9]\d{0,18}$/.test(id)) return { page, slug, id };
  if (page === 'guild') return {
    page, slug, ...(section && ['reserved', 'allies', 'insights'].includes(section) && { section }),
  };
  return null;
}

async function save(target: Visit | LobbyPosition | null) {
  try {
    if (target) await SecureStore.setItemAsync(key, JSON.stringify({ ...target, expires: Date.now() + 600000 }));
    else await SecureStore.deleteItemAsync(key);
  } catch { /* Ordinary sign-in keeps the current screen in memory. */ }
}

export function saveLoginReturn(visit: Visit | null) {
  return save(visit && safeVisit(visit));
}

export function saveLobbyReturn(position: LobbyPosition | null) {
  return save(position && { ride: position.ride, after: position.after });
}

export async function takeLoginReturn(): Promise<Href | null> {
  try {
    const value = await SecureStore.getItemAsync(key);
    if (!value) return null;
    await SecureStore.deleteItemAsync(key);
    const target = JSON.parse(value);
    const { ride, after, expires } = target;
    if (typeof expires !== 'number' || expires <= Date.now()) return null;
    if (!('page' in target)) return { pathname: '/lobby', params: {
      ...(typeof ride === 'string' && { ride }),
      ...(typeof after === 'string' && { after }),
    } };
    const visit = safeVisit(target);
    if (!visit) return null;
    const { page, slug, id, section, tab } = visit;
    switch (page) {
      case 'feedback': return '/feedback';
      case 'profile': return '/profile';
      case 'guilds': return { pathname: '/', params: { tab: 'guilds' } };
      case 'create': return '/create';
      case 'mine': return { pathname: '/lobby', params: {
        mine: '1', ...(visit.ride && { ride: visit.ride }), ...(visit.after && { after: visit.after }),
      } };
      case 'recruit': return { pathname: '/home-recruit/[slug]', params: { slug } };
      case 'admin': return { pathname: '/guild/[slug]/admin', params: { slug, ...(tab && { tab }) } };
      case 'grouping': return { pathname: '/guild/[slug]/grouping/[id]', params: { slug, id } };
      case 'guild': return { pathname: '/guild/[slug]', params: { slug, ...(section && { section }) } };
    }
  } catch { return null; }
}
