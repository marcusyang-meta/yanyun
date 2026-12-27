// Last selected guild, mirrored in localStorage (same mirror
// pattern as locale/theme) so the root route can land a signed-in
// member back in the guild they were last using instead of a
// picker. The mirror is only a hint: the landing resolver always
// validates it against the viewer's current guild list, so a stale
// slug (left the guild, another account on this browser) falls
// back to the first guild rather than redirecting somewhere the
// viewer no longer belongs.

export const LAST_GUILD_STORAGE_KEY = 'yy_last_guild';

export function readLastGuildSlug(
  storage: Pick<Storage, 'getItem'> | null = defaultStorage(),
): string | null {
  try {
    const value = storage?.getItem(LAST_GUILD_STORAGE_KEY);
    return value ? value : null;
  } catch {
    return null;
  }
}

export function writeLastGuildSlug(
  slug: string,
  storage: Pick<Storage, 'setItem'> | null = defaultStorage(),
): void {
  try {
    storage?.setItem(LAST_GUILD_STORAGE_KEY, slug);
  } catch { /* private mode: landing just falls back to first guild */ }
}

/**
 * The guild the root route lands on: the last selected one while
 * the viewer still belongs to it, otherwise their first guild,
 * otherwise null (no guilds — the onboarding hub renders instead).
 */
export function resolveLandingGuildSlug(
  guilds: ReadonlyArray<{ slug: string }>,
  lastSlug: string | null,
): string | null {
  if (lastSlug && guilds.some((guild) => guild.slug === lastSlug)) {
    return lastSlug;
  }
  return guilds[0]?.slug ?? null;
}

function defaultStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}
