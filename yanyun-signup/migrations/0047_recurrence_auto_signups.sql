-- 0047: auto-signup opt-ins for weekly recurring groupings.
--
-- grouping_recurrence_auto_signups: one row per (series, user) who
-- opted in at signup time ("also sign me up next week"). When the
-- next instance of the series is materialized, opted-in members are
-- auto-seated in opt-in order (created_at, then id) with the seat
-- identity snapshotted here from their original signup (nickname /
-- weapon / role), subject to the same capacity guard and the same
-- same-week duplicate rule as a manual signup: overflow and
-- week-duplicate members are skipped for that instance and keep
-- their opt-in for later weeks. Opting out deletes the row;
-- leaving one instance's seat does not.
--
-- user_id is the platform typed user ID (the opt-in belongs to the
-- account); discord_id is the true Discord ID stamped onto the
-- auto-seated signup row for reminder mentions — Discord-boundary
-- IDs are stored verbatim, never remapped. The unique
-- (recurrence_id, user_id) index states the one-opt-in-per-series
-- rule in the schema.
--
-- Pure expand: one new table and two indexes; the previous release
-- never reads any of it.

CREATE TABLE grouping_recurrence_auto_signups (
  id INTEGER PRIMARY KEY,
  tenant INTEGER NOT NULL DEFAULT 0,
  recurrence_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  discord_id TEXT NOT NULL DEFAULT '',
  nickname TEXT NOT NULL DEFAULT '',
  weapon TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);

CREATE UNIQUE INDEX grouping_recurrence_auto_signups_unique
  ON grouping_recurrence_auto_signups (recurrence_id, user_id);

CREATE INDEX idx_grouping_recurrence_auto_signups_order
  ON grouping_recurrence_auto_signups (recurrence_id, created_at, id);
