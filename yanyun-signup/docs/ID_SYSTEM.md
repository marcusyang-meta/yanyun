# Typed public IDs — design and migration inventory

Status: ruled by marcus 2026-10-28 (04:12–04:17). This document is the
single source for the ID format, the type-code registry, and the
renumber migration's scope. The registry in code lives in
`src/domains/platform/ids.ts` and must match this file.

## Format

An entity ID is an 11-digit decimal integer:

```
[ type code: 2 ][ day index: 4 ][ daily sequence: 5 ]
id = typeCode * 1_000_000_000 + dayIndex * 100_000 + sequence
```

- `dayIndex` = whole days between 2026-01-01 (day 0) and the creation
  day, UTC. Range 0..9999 (~27 years).
- `sequence` = per-(type code, day) serial, starting at 1, range
  1..99999.
- The layout is 11 digits wide and < 2^53, so IDs are exact JS
  numbers end to end and store as plain D1 INTEGER primary keys. The
  0x root codes occupy the layout's leading zero (a guild ID is the
  10-digit number 1xxxxxxxxx, zero-padded to 010xxxxxxxx in fixed
  width); the parser reads the code as the first field either way.
  There is no side "public id" column and no mapping layer at
  runtime: the ID *is* the primary key.
- Parsing is prefix-driven and lives in exactly one function,
  `parsePublicId` (data layer). Type codes 90–99 are the reserved
  extension segment: minting with them is refused, and the parser
  rejects them as "extension layout not defined" rather than guessing.
  A future layout widens whichever dimension runs out under a 9x code;
  existing IDs keep parsing under the layout of their own prefix and
  are never renumbered.

## Type-code registry

| Code | Entity | Table |
|-----:|--------|-------|
| 01 | guild | `tenants` (new `id` PK; `slug` becomes a UNIQUE handle) |
| 02 | user | `users` (new `id` PK; `discord_id` becomes a UNIQUE identity column) |
| 10 | grouping | `events` |
| 11 | grouping template | `grouping_templates` |
| 12 | signup (seat) | `signups` |
| 13 | race result | `results` |
| 14 | custom signup field | `grouping_custom_fields` |
| 15 | rotation advice record | `rotation_advice_records` |
| 16 | grouping recap | `grouping_recaps` |
| 17 | combat encounter | `combat_encounters` |
| 18 | grouping recurrence | `grouping_recurrences` |
| 19 | grouping recurrence auto-signup opt-in | `grouping_recurrence_auto_signups` |
| 20 | guild announcement (retired 2026-12-28 with the feature; code reserved, never reused) | `guild_announcements` |
| 30 | gear item | `user_gear_items` |
| 31 | gear build | `user_gear_builds` |
| 32 | gear standard | `guild_gear_standards` |
| 33 | graduation plan | `user_graduation_plans` |
| 40 | recruit application | `guild_applications` |
| 41 | mentor pairing (retired 2026-12-28 with the feature; code reserved, never reused) | `mentor_pairings` |
| 42 | roster entry | `guild_roster_entries` |
| 43 | roster import batch | `roster_import_batches` |
| 44 | roster import row | `roster_import_rows` |
| 45 | member note | `guild_member_notes` |
| 46 | member season goal | `member_season_goals` |
| 47 | officer board post | `guild_officer_posts` |
| 48 | guild audit event | `guild_audit_events` |
| 50 | alliance | `guild_alliances` |
| 51 | fill offer (retired 2026-12-28 with the fill market; codes 51-53 reserved, never reused) | `fill_offers` |
| 52 | fill request | `fill_requests` |
| 53 | fill invite | `fill_invites` |
| 60 | lottery | `lotteries` |
| 61 | time poll (retired 2026-12-28, code reserved) | `time_polls` |
| 62 | time poll option | `time_poll_options` |
| 63 | guild message | `guild_messages` |
| 70 | feedback | `feedback` |
| 71 | platform announcement | `platform_announcements` |
| 80 | ops nudge send | `ops_nudge_sends` |
| 81 | agent API token | `user_agent_tokens` |
| 82 | OAuth client | `oauth_clients` |
| 83 | OAuth authorization code | `oauth_auth_codes` |
| 90–99 | RESERVED extension segment | — |

Free segments for future entities: 03–09 (platform roots), 19,
21–29, 33–39, 49, 54–59, 64–69, 72–79, 84–89.

Codes 15, 16, 32, 47 and 48 were assigned when this migration was
rebased over the premium wave (migrations 0027/0029/0034/0035 landed
after the registry's first draft): the rotation advice records and
grouping recaps join the grouping block, the gear standards join the
gear block, and the officer board posts and guild audit events join
the guild-administration block. All five are served as a GraphQL
`id` (posts and standards are also accepted as mutation input), so
the held-surface test (never served, never input) does not apply to
them. `guild_officer_grants` has a composite (guild, member) key and
no row id, and `guild_custom_domains` is keyed by the guild itself;
neither takes a code — their tenant/member columns remap like every
other reference column.

## Minting

- New rows are minted by the data layer before insert
  (`mintPublicId` in `src/domains/platform/id-mint.ts`): one atomic
  upsert against `id_mint_counters` (`INSERT … ON CONFLICT(type_code,
  day_index) DO UPDATE SET seq = seq + 1 RETURNING seq`); the caller
  then inserts its row carrying the composed ID as the explicit
  primary key. The counter upsert is a single atomic statement and D1
  serializes writes per database, so concurrent minters can never
  receive the same sequence; a failed entity insert merely burns a
  sequence number (IDs must be unique, never dense). No repository
  relies on `autoIncrement` for a registered entity any more.
- The mint day is the insertion day (UTC), independent of any
  `created_at` column value.
- Sequence exhaustion (> 99999 in one day for one type) throws; it is
  the signal to open an extension layout under a 9x code, never to
  wrap or reuse.

## Backfill rules (migration 0036)

Existing rows receive IDs by the same formula, deterministically:

- Effective day = UTC day of the row's `created_at`. Text timestamps
  (`events`, `signups`, `results`: `datetime('now')` strings; tenants
  and users: unix-seconds-as-text) and integer unix-second timestamps
  are all normalized to a UTC day.
- `created_at = 0` means "never stamped", not a 1970 creation: the row
  inherits its parent entity's day when it has one
  (`roster_import_rows` ← its batch), otherwise it lands in day 0.
  Sequence order inside a (type, day) group is old-id order, which is
  insertion order.
- A row with `0 < created_at < 2026-01-01` would be real pre-epoch
  data: the migration asserts none exist (guard statement fails the
  migration rather than minting a negative day). Production's first
  rows date from the platform's launch in October 2026.
- A (type, day) group larger than 99999 rows fails the same guard.

## Renumbered tables

The tables in the registry above (26). `tenants` and `users` change
primary-key *kind* (text → typed integer); the rest keep an integer PK
whose values are re-minted. Tables not listed keep their existing
primary keys; their reference columns still remap (next section).

## Remapped reference columns

### Tenant class — slug text → guild ID (01), column name `tenant` kept

Every `tenant` column in: `settings` (PK part), `events`,
`grouping_templates`,
`short_links`, `lotteries`, `time_polls`, `guild_roster_entries`,
`roster_import_batches`, `roster_import_rows`, `guild_announcements`,
`guild_announcement_reads`, `guild_announcement_translations`,
`season_checklist_checks`, `guild_applications`, `mentor_pairings`,
`guild_mentors` (PK part), `guild_member_notes`, `member_season_goals`,
`fill_requests`, `fill_invites`, `guild_avatars` (PK), `ops_nudge_sends`,
`season_rollovers`, `contribution_rules`, `contribution_entries`,
`guild_entitlements` (PK), `heirloom_item_pushes` (PK part),
`heirloom_set_state` (PK part), `member_availability` (PK part),
`error_log`, `hub_audit_log`, `creator_backfill_log`.
Plus the alliance pair columns: `guild_alliances.guild_low`,
`guild_alliances.guild_high` (the low/high ordering rule becomes
numeric order on guild IDs), `guild_alliances.requested_by_tenant`,
`guild_alliances.ended_by_tenant`; and `fill_offers.home_tenant`.
Premium-wave tables (migrations 0027/0029/0033/0034/0035, landed
after the first draft of this inventory): `rotation_advice_records`,
`grouping_recaps`, `guild_gear_standards`, `guild_custom_domains`
(the tenant column IS the primary key), `guild_officer_grants`
(PK part), `guild_officer_posts`, `guild_audit_events`.

### Discord class A — Discord-boundary columns, NOT remapped

These columns keep real Discord IDs forever: their consumers hand the
value to Discord itself. Internal code that holds a user ID (02) and
reaches one of these boundaries resolves the Discord ID through the
`users` row — the only sanctioned conversion point.

| Column | Consumer (evidence) |
|--------|---------------------|
| `signups.discord_id` | Departure reminders build `<@id>` mentions from seat rows (`src/domains/groupings/reminder.ts`) |
| `lottery_entries.discord_id` | Winner announcement broadcasts |
| `lottery_winners.discord_id` | Winner announcement broadcasts |
| `ops_nudge_sends.recipient_ids` (JSON array values) | Targeted-nudge sends address Discord users |
| `creator_backfill_log.resolved_discord_id` | Historical audit snapshot of a resolved Discord identity |
| `guild_members.discord_id` | Roster synced from Discord; membership verdicts compare Discord IDs at the boundary (members may have no platform user row) |
| `user_guild_nicks.discord_id` | Discord-side nick snapshot, keyed by Discord user + Discord server |
| `hub_audit_log.actor` | Free-text actor label (`hub` / admin name), not a join key |
| `guild_audit_events.actor_discord_id` | Actor snapshot paired with `actor_name` (the governance migration's stated design); written from the acting user's Discord identity, never compared, filtered or resolved in code — display history only |
| `guild_officer_grants.granted_by` | Write-only snapshot companion of `granted_by_name`; never read back, compared or served |
| `guild_audit_events.target_id` when `target_type` is `member` / `guide` / `guild` / `season` | `member` targets carry a Discord ID, `guide` a school name, `guild`/`season` carry state/key strings — none is an entity reference (entity-typed targets ARE rewritten, see below) |

### Discord class B — internal association columns, remapped to user ID (02)

Renamed to a `*_user_id` integer column so the stored meaning is
unmistakable (the `users.discord_id` column itself keeps its name and
now-unique Discord value):

| Column | Becomes |
|--------|---------|
| `users` PK / `user_oauth.discord_id` (PK) | `users.id` (02) / `user_oauth.user_id` |
| `push_tokens.discord_id` (PK part) | `user_id` |
| `usage_counters.discord_id` (PK part) | `user_id` — dual-scope: `guild:<slug>` counter rows resolve through the guild map, plain values through the user map (generator action `S:`); post-migration, guild counters are keyed by the numeric guild ID and user counters by the user ID in the same INTEGER column |
| `feedback.discord_id` | `user_id` |
| `events.creator_discord_id` | `creator_user_id` |
| `grouping_templates.creator_discord_id` | `creator_user_id` |
| `user_gear_items.discord_id` | `user_id` |
| `user_gear_builds.discord_id` | `user_id` |
| `build_share_links.discord_id` | `user_id` |
| `heirloom_item_pushes.discord_id` (PK part) | `user_id` |
| `heirloom_set_state.discord_id` (PK part) | `user_id` |
| `member_availability.discord_id` (PK part) | `user_id` |
| `guild_announcement_reads.discord_id` (PK part) | `user_id` |
| `guild_announcements.author_discord_id` | `author_user_id` |
| `guild_applications.discord_id` | `user_id` |
| `guild_applications.reviewed_by` | `reviewed_by_user_id` |
| `mentor_pairings.mentor_discord_id` / `mentee_discord_id` / `created_by` | `mentor_user_id` / `mentee_user_id` / `created_by_user_id` |
| `ops_nudge_sends.sent_by` | `sent_by_user_id` (the recipient list stays class A) |
| `roster_import_rows.created_by` | `created_by_user_id` |
| `guild_mentors.discord_id` (PK part) | `user_id` |
| `guild_member_notes.member_discord_id` / `author_discord_id` | `member_user_id` / `author_user_id` |
| `member_season_goals.discord_id` | `user_id` |
| `guild_roster_entries.created_by` | `created_by_user_id` |
| `roster_import_batches.created_by` | `created_by_user_id` |
| `fill_offers.discord_id` | `user_id` |
| `fill_invites.from_discord_id` / `to_discord_id` | `from_user_id` / `to_user_id` |
| `guild_alliances.requested_by` | `requested_by_user_id` |
| `time_poll_votes.discord_id` | `user_id` |
| `contribution_entries.discord_id` | `user_id` |
| `contribution_rules.updated_by` | `updated_by_user_id` |
| `season_rollovers.created_by` | `created_by_user_id` |
| `season_checklist_checks.checked_by` | `checked_by_user_id` |
| `lotteries.created_by` | `created_by_user_id` |
| `time_polls.created_by` | `created_by_user_id` |
| `fill_requests.created_by` | `created_by_user_id` |
| `guild_officer_grants.discord_id` (PK part) | `user_id` — the capability verdict's live lookup key |
| `guild_officer_posts.author_discord_id` | `author_user_id` — live ownership verdicts (`mine` / `canDelete` / delete) compare it |
| `rotation_advice_records.created_by` | `created_by_user_id` (the pre-reform `omni` marker lands on the 0 sentinel) |
| `grouping_recaps.generated_by` | `generated_by_user_id` |
| `guild_gear_standards.created_by` | `created_by_user_id` |
| `guild_custom_domains.created_by` | `created_by_user_id` |

Class-B judgement calls worth a second look (treated B, flagged in
the PR): `guild_roster_entries.matched_discord_id` and
`roster_import_rows.matched_discord_id` are **kept as Discord IDs**
(class A in effect): they link a roster name to a Discord server
member who may never have registered, so no user row need exist.
`contribution_entries.dedupe_key` values embed IDs in three known
shapes (`leading:<event id>:<creator discord id>`,
`attendance:<event id>:<seat discord id>`,
`mentoring:pairing:<pairing id>:<mentor discord id>`) and ARE
rewritten through the maps (generator action `DEDUPE`): leaving them
untouched would let the post-migration ledger re-credit stock events
under new-format keys and double-count points. Runtime writers emit
the same shapes with the new IDs (`leading:{eventId}:{creatorUserId}`,
`attendance:{eventId}:{seatUserId}`,
`mentoring:pairing:{pairingId}:{mentorUserId}`); Discord IDs inside
stock keys join orphan collection like any class-B reference.

### Entity foreign-key class — values remapped to the target's new ID

`signups.event_id`, `results.event_id`, `event_reminders.event_id`,
`signup_answers.event_id`, `signup_answers.field_id` (→ custom field),
`grouping_custom_fields.owner_id` (polymorphic: remapped through the
events map when `owner_kind = 'event'`, through the templates map
when `owner_kind = 'template'`), `short_links.event_id`,
`lotteries.source_event_id`, `fill_requests.event_id`,
`fill_invites.request_id` / `offer_id` / `event_id`,
`time_poll_options.poll_id`, `time_poll_votes.poll_id` / `option_id`,
`lottery_entries.lottery_id`, `lottery_winners.lottery_id`,
`roster_import_rows.batch_id`, `roster_import_rows.created_entry_id`
(→ roster entry), `guild_announcement_reads.announcement_id`,
`guild_announcement_translations.announcement_id`,
`ops_nudge_sends.event_id`, `contribution_entries.event_id`,
`build_share_links.build_id` (→ gear build), `creator_backfill_log.event_id`,
`rotation_advice_records.event_id`, `grouping_recaps.event_id`.

One embedded reference rides along: `guild_audit_events.target_id`
is a polymorphic TEXT reference keyed by `target_type`. Rows naming
a renumbered entity (`announcement`, `application`, `board`,
`event`, `lottery`, `pairing`, `result`, `signup`, and `roster` —
the import batch for `roster.import`, the roster entry otherwise)
are rewritten through that entity's map (generator action
`AUDITTARGET`); every other row keeps its value byte-identical.
Runtime writers pass the target's (already typed) ID, so no writer
changes shape.

One settings payload is the exception to "`settings.value` is
opaque": the platform-admin roster (global scope, key
`platform_admin_discord_ids`) stores identity keys, and the admin
gate's subject becomes the user ID (02) with this migration — so
0036 rewrites that one row's JSON array from Discord IDs to user
IDs (values orphan-collected first, like any class-B reference).
The env floor `PLATFORM_ADMIN_DISCORD_IDS` keeps Discord IDs, true
to its name; the gate resolves floor entries through the `users`
row at verdict time. This is the reconciliation point PR #94's
admin-gate header leaves open.

Explicitly NOT remapped: `member_season_goals.dungeon_id` (dungeons
are not renumbered — see held surfaces), `user_guild_nicks.guild_id`
(a *Discord server* id — an external system's key, not a tenant
reference), `users.guilds_json` (Discord server ids from OAuth),
`settings.value` (opaque per-key payloads; Discord-server bindings in
values are external keys), `tenants.discord_webhook` (external URL).

## Held surfaces （暂留） and reasons

| Surface | Reason |
|---------|--------|
| `dungeons`, `bosses` PKs | Reference catalog with no `created_at` (the day segment is underivable); written by offline data pipelines outside the Worker; never shared as user-facing identifiers (events reference dungeons by name). Flagged for a follow-up ruling. |
| `error_log`, `hub_audit_log`, `creator_backfill_log`, `season_rollovers`, `contribution_rules`, `contribution_entries`, `lottery_entries`, `lottery_winners`, `time_poll_votes`, `signup_answers`, `guild_announcement_reads`, `guild_announcement_translations`, `event_reminders` PKs | Internal row ids: never served as a GraphQL `id`, never accepted as API input, referenced by nothing. Their reference *columns* still remap. |
| Short-link codes (`short_links.code`, `build_share_links.code`) | Random base62 aliases by design; out of scope per ruling. |
| `signups.uid` | Per-seat join token; out of scope per ruling. |
| Discord-server-keyed data (`user_guild_nicks.guild_id`, `users.guilds_json`, settings binding values) | External system's key space — not ours to renumber. |
| Session/JWT contents | Carry the user ID (02) and, per request, the resolved guild ID (01). Discord IDs appear only in the OAuth callback, which resolves (or first-registers) the user row and mints the session from it. Pre-migration sessions die at deploy (one forced re-login), which the migration window accepts. |
| GuildHub Durable Object name | Stays `guild:<slug>` — the slug is the public handle and the DO name is an edge address, resolved to the guild ID before any data access. |

## Rehearsal protocol (gate for the migration)

`scripts/rehearse-id-migration.mjs` builds a production-shaped
snapshot (full chain 0001–0035 + seeded multi-guild data: seats with
Discord IDs, lotteries, alliances, fill market, gear, polls,
contributions), captures a pre-migration baseline (row counts, sample
relationship joins, and the reminder mention list for a seeded
grouping), applies migration 0036, and asserts:

1. `PRAGMA foreign_key_check` returns zero rows.
2. Every table's row count is unchanged.
3. Old↔new ID maps are bijective per renumbered table; every new ID
   parses under `parsePublicId` rules with the table's type code.
4. Sample relationships are equivalent before/after (member↔guild,
   signup↔grouping, gear↔owner, alliance pair symmetry, short-link
   target, contribution dedupe uniqueness).
5. The reminder mention list is byte-identical to the baseline and
   every mention is `<@` + a seeded real Discord ID + `>`.
6. Every tenant column value is an existing guild ID; every class-B
   user column value is an existing user ID; every class-A column is
   byte-identical to the snapshot.
7. Premium-wave coverage: the seeded officer grants resolve to the
   same members (by user ID) with identical capabilities, an officer
   post's author resolves to the same user, audit rows keep their
   actor snapshot byte-identical while entity-typed `target_id`
   values point at the targets' new IDs (`member` targets stay
   Discord IDs), the custom-domain row hangs off the guild ID, recap
   and rotation rows hang off the new grouping ID, and the seeded
   platform-admin roster row comes out as user IDs.
