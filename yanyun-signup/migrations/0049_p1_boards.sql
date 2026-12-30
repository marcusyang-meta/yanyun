-- 0049: P1 home boards — guild message board + platform
-- announcement feed (hot-update).
--
-- guild_messages: one row per message on a guild's message board.
-- Tenant-scoped like every guild surface; the author identity is
-- the platform user id plus the display name snapshot at post
-- time (Discord-boundary ids are not stored here — the board
-- never mentions anyone). Deletion removes the row (lazy
-- deletion; nothing cascades).
--
-- platform_announcements: platform-level notices the clients
-- poll for hot update. The feed version is derived from the
-- newest row (id + updated_at), so posting or editing a notice
-- moves the version and every polling client re-renders without
-- an app update. Distinct from the retired guild announcements
-- feature (type code 20 stays reserved): these are platform
-- notices, authored only by platform admins.
--
-- Pure expand: two new tables; the previous release never reads
-- them, and rollback keeps them harmlessly.

CREATE TABLE guild_messages (
  id INTEGER PRIMARY KEY,
  tenant INTEGER NOT NULL DEFAULT 0,
  author_user_id INTEGER NOT NULL DEFAULT 0,
  author_name TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_guild_messages_tenant ON guild_messages (tenant, created_at);

CREATE TABLE platform_announcements (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  level TEXT NOT NULL DEFAULT 'info',
  author_user_id INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_platform_announcements_updated ON platform_announcements (updated_at);
