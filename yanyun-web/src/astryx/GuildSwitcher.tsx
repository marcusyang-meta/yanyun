// Top-left mode switcher (marcus rulings 2026-12-27 shell corner,
// 2026-12-31 personal-first home, then personal/guild as a switch):
// the corner names the current mode — personal (own home, cars,
// logs) or one guild — and the dropdown switches between them in
// two labelled sections, personal first, then every guild the
// viewer belongs to, then join-other (/recruit) and create
// (/create) as their own pages. The shell nav follows the mode:
// personal mode shows only personal destinations, guild mode only
// that guild's sections; the two never mix in one rail. On a guild
// subdomain / is that guild, so the personal section is absent
// there (the personal home lives at the apex). Personal info stays
// bottom-left; this corner is mode, not identity settings.
import { Avatar } from '@astryxdesign/core/Avatar';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import {
  CheckIcon, ChevronUpDownIcon, PlusIcon, UserGroupIcon, UsersIcon,
} from '@heroicons/react/24/outline';
import type { Viewer } from '../lib/viewer';
import { avatarToneClass } from './avatarTone';
import { GuildMark } from './GuildMark';

// First path segments that are platform routes, never guild slugs.
const RESERVED_SEGMENTS = new Set([
  'terms', 'privacy', 'create', 'recruit', 'settings', 'gear', 'sect', 'dex', 'b', 's',
]);

// Match App's explicit /:slug routes even on another guild's host.
// Only short routes and platform pages inherit the host context.
export function currentGuildSlug(path: string, hostSlug: string | null): string | null {
  const [segment, id, suffix] = path.split('/').filter(Boolean);
  if (!segment || RESERVED_SEGMENTS.has(segment)) return hostSlug;
  if (hostSlug && segment === 'admin' && !id) return hostSlug;
  if (hostSlug && segment === 'car' && id && (!suffix || suffix === 'report')) return hostSlug;
  return segment;
}

export type ShellMode = 'personal' | 'guild';

// Mode is a route verdict, not stored state: a guild route (or a
// guild subdomain) is guild mode; every apex platform route — the
// personal home, recruit, create, legal — is personal mode.
export function shellMode(path: string, hostSlug: string | null): ShellMode {
  return currentGuildSlug(path, hostSlug) ? 'guild' : 'personal';
}

export function GuildSwitcher({ viewer, path, hostSlug, navigate, fallbackGuild }: {
  viewer: Viewer;
  path: string;
  hostSlug: string | null;
  navigate: (to: string, options?: { replace?: boolean }) => void;
  fallbackGuild?: Viewer['guilds'][number] | null;
}) {
  const slug = currentGuildSlug(path, hostSlug);
  const mode = shellMode(path, hostSlug);
  const current = mode === 'guild'
    ? viewer.guilds.find((guild) => guild.slug === slug)
      ?? (slug ? null : fallbackGuild ?? null)
    : null;
  const user = viewer.user;
  const primary = mode === 'personal'
    ? viewer.personalModeLabel
    : current?.name ?? slug ?? viewer.siteTitle;
  // A person may be called differently in every Discord server:
  // guild mode names me by that guild's server nickname
  // (viewerNick, global name fallback), personal mode by the
  // global name.
  const myGuildName = current?.viewerNick?.trim() || user?.name || '';
  const secondary = mode === 'personal'
    ? user?.name ?? viewer.personalHomeNavLabel
    : myGuildName
      ? `${viewer.guildModeLabel} · ${myGuildName}`
      : viewer.guildModeLabel;

  const items = [
    ...(hostSlug ? [] : [{
      type: 'section' as const,
      id: 'mode-personal',
      title: viewer.personalModeLabel,
      items: [{
        id: 'my-cars',
        label: viewer.personalHomeNavLabel,
        icon: <Icon icon={UsersIcon} size="md" color="inherit" />,
        endContent: mode === 'personal'
          ? <Icon icon={CheckIcon} size="sm" color="inherit" />
          : undefined,
        // Scope switch swaps in place: replace, never push a page.
        onClick: () => navigate('/', { replace: true }),
      }],
    }]),
    ...(viewer.guilds.length > 0 ? [{
      type: 'section' as const,
      id: 'mode-guild',
      title: viewer.guildModeLabel,
      items: viewer.guilds.map((guild) => ({
        id: guild.slug,
        label: guild.name ?? guild.slug,
        description: guild.viewerNick?.trim()
          && guild.viewerNick.trim() !== user?.name
          ? guild.viewerNick.trim()
          : undefined,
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
        onClick: () => navigate(`/${guild.slug}`, { replace: true }),
      })),
    }] : []),
    { type: 'divider' as const },
    {
      id: 'recruit',
      label: viewer.homeRecruit.directoryTitle,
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
      renderTrigger={(props) => (
        <button
          type="button"
          className="guild-switcher"
          data-mode={mode}
          aria-label={`${primary} · ${secondary}`}
          {...props}
        >
          {mode === 'personal' && user ? (
            <Avatar
              name={user.name}
              src={user.avatar ?? undefined}
              shape="circle"
              size={32}
              tooltip={false}
              className={avatarToneClass(user.discordId)}
            />
          ) : (
            <GuildMark
              name={current?.name ?? slug ?? primary}
              src={current?.avatarUrl}
            />
          )}
          <span className="guild-switcher-text">
            <span className="guild-switcher-name">{primary}</span>
            <span className="guild-switcher-mode">{secondary}</span>
          </span>
          <Icon icon={ChevronUpDownIcon} size="sm" color="inherit" />
        </button>
      )}
    />
  );
}
