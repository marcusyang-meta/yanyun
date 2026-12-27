// Guild switcher for the shell's top-left corner (marcus ruling
// 2026-12-27): the corner names the guild currently selected, not
// the static site title, and opens a dropdown listing every guild
// the viewer belongs to. The viewer's Discord name rides under the
// guild name (and heads the dropdown as the identity row), so the
// corner answers both "which guild" and "who am I" at a glance.
// Adding or creating a guild is never inline clutter here: the
// dropdown's last row leaves for the separate /create page, which
// is also the only destination offered when the viewer has no
// guilds yet. The hub stays one row above it.
import { Avatar } from '@astryxdesign/core/Avatar';
import { Badge } from '@astryxdesign/core/Badge';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import {
  CheckIcon, ChevronUpDownIcon, HomeIcon, PlusIcon,
} from '@heroicons/react/24/outline';
import type { Viewer } from '../lib/viewer';
import type { ViewerUser } from '../lib/user';
import { avatarToneClass } from './avatarTone';
import { GuildMark } from './GuildMark';

// First path segments that are platform routes, never guild slugs.
const RESERVED_SEGMENTS = new Set([
  'terms', 'privacy', 'create', 'settings', 'gear', 'b', 's',
]);

// The guild the current route selects: the subdomain guild wins,
// otherwise the first path segment unless it is a platform route.
export function currentGuildSlug(path: string, hostSlug: string | null): string | null {
  if (hostSlug) return hostSlug;
  const segment = path.split('/').filter(Boolean)[0];
  if (!segment || RESERVED_SEGMENTS.has(segment)) return null;
  return segment;
}

export function GuildSwitcher({ viewer, user, path, hostSlug, navigate }: {
  viewer: Viewer;
  user: ViewerUser;
  path: string;
  hostSlug: string | null;
  navigate: (to: string) => void;
}) {
  const slug = currentGuildSlug(path, hostSlug);
  const current = viewer.guilds.find((guild) => guild.slug === slug) ?? null;
  // On the hub (or a platform page) no guild is selected, so the
  // corner names the collection; on a guild the viewer does not
  // belong to, the shell payload carries no display name for it and
  // the slug the member navigated to is the honest label.
  const primary = current?.name ?? slug ?? viewer.pickerMyGuildsLabel;

  const items = [
    ...viewer.guilds.map((guild) => ({
      id: guild.slug,
      label: guild.name ?? guild.slug,
      icon: <GuildMark name={guild.name ?? guild.slug} src={guild.avatarUrl} size="sm" />,
      endContent: (
        <HStack gap={2} vAlign="center">
          <Text type="supporting" color="secondary" hasTabularNumbers>
            {guild.memberCount}
          </Text>
          {guild.slug === slug
            ? <Icon icon={CheckIcon} size="sm" color="inherit" />
            : null}
        </HStack>
      ),
      onClick: () => navigate(`/${guild.slug}`),
    })),
    ...(viewer.guilds.length > 0 ? [{ type: 'divider' as const }] : []),
    {
      id: 'hub',
      label: viewer.pickerMyGuildsLabel,
      icon: <Icon icon={HomeIcon} size="md" color="inherit" />,
      endContent: viewer.guilds.length > 0
        ? <Badge label={String(viewer.guilds.length)} />
        : undefined,
      onClick: () => navigate('/'),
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
      header={(
        <HStack gap={2} vAlign="center" className="guild-switcher-identity">
          <Avatar
            name={user.name}
            src={user.avatar ?? undefined}
            shape="circle"
            size="md"
            tooltip={false}
            className={avatarToneClass(user.discordId)}
          />
          <VStack gap={0}>
            <Text weight="semibold" maxLines={1}>{user.name}</Text>
            <Text type="supporting" color="secondary" maxLines={1}>
              {viewer.siteTitle}
            </Text>
          </VStack>
        </HStack>
      )}
      items={items}
      // aria-label keeps the menu (and the mobile sheet heading)
      // named by the guild alone, not the whole identity row.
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
            <span className="guild-switcher-user">{user.name}</span>
          </span>
          <Icon icon={ChevronUpDownIcon} size="sm" color="inherit" />
        </button>
      )}
    />
  );
}
