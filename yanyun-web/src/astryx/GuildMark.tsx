// Guild identity mark: one component for every guild surface
// (sidebar, hub rows, guild header, admin, server picker). The
// backend resolves avatarUrl (custom upload > bound Discord
// server icon > null); with no image the fallback is the designed
// ink-and-gold monogram in app.css (.guild-mark) — the same
// palette and serif glyph for every guild, never a per-guild
// random tone. People keep the avatar-tone palette; guilds do not.
import { Avatar } from '@astryxdesign/core/Avatar';

export function GuildMark({ name, src, size = 'md' }: {
  name: string;
  src?: string | null;
  size?: 'sm' | 'md' | 'lg';
}) {
  return (
    <Avatar
      name={name}
      src={src ?? undefined}
      shape="rounded"
      size={size}
      tooltip={false}
      className="guild-mark"
    />
  );
}
