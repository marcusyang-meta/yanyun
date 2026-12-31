// Guild switcher for the shell's top-left corner (marcus rulings
// 2026-12-27, personal-first home 2026-12-31): the corner names
// the current context — the personal home at apex /, otherwise
// the guild currently selected — and opens a dropdown listing the
// personal home (apex only; on a guild subdomain / is that guild,
// not the personal home), every guild the viewer belongs to, and
// the two ways into another guild: join-other (the /recruit
// directory) and create (the separate /create page). No identity
// row (personal info lives bottom-left, where clicking yourself
// opens the settings dialog). Adding or creating a guild is never
// inline clutter here: both rows leave for their own pages.
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import {
  CheckIcon, ChevronUpDownIcon, HomeIcon, PlusIcon, UserGroupIcon,
} from '@heroicons/react/24/outline';
import type { Viewer } from '../lib/viewer';
import { GuildMark } from './GuildMark';

// First path segments that are platform routes, never guild slugs.
const RESERVED_SEGMENTS = new Set([
  'terms', 'privacy', 'create', 'recruit', 'settings', 'gear', 'b', 's',
]);

// The guild the current route selects: the subdomain guild wins,
// otherwise the first path segment unless it is a platform route.
export function currentGuildSlug(path: string, hostSlug: string | null): string | null {
  if (hostSlug) return hostSlug;
  const segment = path.split('/').filter(Boolean)[0];
  if (!segment || RESERVED_SEGMENTS.has(segment)) return null;
  return segment;
}

export function GuildSwitcher({ viewer, path, hostSlug, navigate, fallbackGuild }: {
  viewer: Viewer;
  path: string;
  hostSlug: string | null;
  navigate: (to: string) => void;
  // The guild the shell nav follows on platform pages (landing
  // guild); the corner names it too so switcher and nav agree.
  fallbackGuild?: Viewer['guilds'][number] | null;
}) {
  const slug = currentGuildSlug(path, hostSlug);
  const onPersonalHome = !hostSlug && path === '/';
  const current = onPersonalHome
    ? null
    : viewer.guilds.find((guild) => guild.slug === slug)
      ?? (slug ? null : fallbackGuild ?? null);
  // At apex / the corner names the personal home. On a guild the
  // viewer does not belong to, the shell payload carries no
  // display name for it and the slug the member navigated to is
  // the honest label.
  const primary = onPersonalHome
    ? viewer.personalHomeNavLabel
    : current?.name ?? slug ?? viewer.siteTitle;

  const items = [
    ...(hostSlug ? [] : [{
      id: 'home',
      label: viewer.personalHomeNavLabel,
      icon: <Icon icon={HomeIcon} size="md" color="inherit" />,
      endContent: onPersonalHome
        ? <Icon icon={CheckIcon} size="sm" color="inherit" />
        : undefined,
      onClick: () => navigate('/'),
    }]),
    ...viewer.guilds.map((guild) => ({
      id: guild.slug,
      label: guild.name ?? guild.slug,
      icon: <GuildMark name={guild.name ?? guild.slug} src={guild.avatarUrl} size="sm" />,
      endContent: (
        <HStack gap={2} vAlign="center">
          <Text type="supporting" color="secondary" hasTabularNumbers>
            {guild.memberCount}
          </Text>
          {guild.slug === current?.slug
            ? <Icon icon={CheckIcon} size="sm" color="inherit" />
            : null}
        </HStack>
      ),
      onClick: () => navigate(`/${guild.slug}`),
    })),
    ...(viewer.guilds.length > 0 ? [{ type: 'divider' as const }] : []),
    {
      id: 'recruit',
      label: viewer.pickerJoinOtherGuildLabel,
      icon: <Icon icon={UserGroupIcon} size="md" color="inherit" />,
      onClick: () => navigate('/recruit'),
    },
    {
      id: 'create',
      label: viewer.pickerCreateGuildLabel,
      icon: <Icon icon={PlusIcon} size="md" color="inherit" />,
      onClick: () => navigate('/create'),
    },
  ];

  return (
    <DropdownMenu
      presentation="adaptive"
      menuWidth={264}
      items={items}
      // aria-label keeps the menu (and the mobile sheet heading)
      // named by the guild alone.
      renderTrigger={(props) => (
        <button type="button" className="guild-switcher" aria-label={primary} {...props}>
          {current || slug ? (
            <GuildMark
              name={current?.name ?? slug ?? primary}
              src={current?.avatarUrl}
            />
          ) : (
            <GuildMark name={viewer.siteSealText} />
          )}
          <span className="guild-switcher-text">
            <span className="guild-switcher-name">{primary}</span>
          </span>
          <Icon icon={ChevronUpDownIcon} size="sm" color="inherit" />
        </button>
      )}
    />
  );
}
