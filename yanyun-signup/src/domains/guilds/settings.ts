// Settings repository: the single access path for the settings entity
// (tenant-scoped key/value; tenant 0 — the invalid-ID sentinel — is
// the global scope).
//
// This replaces the hand-written settings SQL that used to be scattered
// across worker.js / graphql.js / prim.js / reminder.js / auth.js.
// Semantics intentionally mirror the legacy helpers they replace:
//   - getSettingValue swallows all errors and returns '' (the legacy
//     getTenantSetting / getReminderSetting contract);
//   - setSettingValue upserts and lets errors propagate (the legacy
//     setTenantSetting contract);
//   - scan helpers return rows in storage order, like the legacy .all()
//     calls they replace.
//
// Queries are built as drizzle sql templates over the schema objects, so
// table/column names come from the single source of truth in
// src/db/schema.ts while execution stays on the prepare/bind/all/run
// surface that D1 (and the harness FakeDBs) implement.
import { sql } from 'drizzle-orm';
import { createDb } from '../../db/client.ts';
import { settings } from './schema.ts';

interface ValueRow { value: string }
interface TenantValueRow { tenant: number; value: string }
interface KeyValueRow { key: string; value: string }

export async function getSettingValue(
  d1: D1Database,
  tenant: number,
  key: string,
): Promise<string> {
  try {
    const db = createDb(d1);
    const row = await db.get<ValueRow>(
      sql`SELECT ${settings.value} FROM ${settings}
          WHERE ${settings.tenant} = ${tenant} AND ${settings.key} = ${key}`,
    );
    return row ? String(row.value || '') : '';
  } catch {
    return '';
  }
}

export async function setSettingValue(
  d1: D1Database,
  tenant: number,
  key: string,
  value: string,
): Promise<void> {
  const db = createDb(d1);
  // INSERT column lists / ON CONFLICT targets / SET left-hand sides
  // must be bare column names in SQLite (a table-qualified name is
  // a syntax error), so these three spots interpolate
  // sql.identifier rather than column objects.
  await db.run(
    sql`INSERT INTO ${settings} (${sql.identifier('tenant')}, ${sql.identifier('key')}, ${sql.identifier('value')})
        VALUES (${tenant}, ${key}, ${String(value ?? '')})
        ON CONFLICT (${sql.identifier('tenant')}, ${sql.identifier('key')})
        DO UPDATE SET ${sql.identifier('value')} = excluded.value`,
  );
}

/** All (tenant, value) rows for one key, in storage order. */
export async function listSettingsByKey(
  d1: D1Database,
  key: string,
): Promise<TenantValueRow[]> {
  const db = createDb(d1);
  const rows = await db.all<TenantValueRow>(
    sql`SELECT ${settings.tenant}, ${settings.value} FROM ${settings}
        WHERE ${settings.key} = ${key}`,
  );
  return rows || [];
}

/** Same scan, restricted to rows with a non-empty value. */
export async function listNonEmptySettingsByKey(
  d1: D1Database,
  key: string,
): Promise<TenantValueRow[]> {
  const db = createDb(d1);
  const rows = await db.all<TenantValueRow>(
    sql`SELECT ${settings.tenant}, ${settings.value} FROM ${settings}
        WHERE ${settings.key} = ${key} AND ${settings.value} != ''`,
  );
  return rows || [];
}

/** Distinct values stored under one key across all tenants. */
export async function listDistinctSettingValues(
  d1: D1Database,
  key: string,
): Promise<string[]> {
  try {
    const db = createDb(d1);
    const rows = await db.all<ValueRow>(
      sql`SELECT DISTINCT ${settings.value} FROM ${settings}
          WHERE ${settings.key} = ${key}`,
    );
    return (rows || []).map((r) => String(r.value || '')).filter(Boolean);
  } catch {
    return [];
  }
}

/** Global-scope (tenant 0) rows for the given keys. */
export async function listGlobalSettings(
  d1: D1Database,
  keys: string[],
): Promise<KeyValueRow[]> {
  const db = createDb(d1);
  const keyList = sql.join(keys.map((k) => sql`${k}`), sql`, `);
  const rows = await db.all<KeyValueRow>(
    sql`SELECT ${settings.key}, ${settings.value} FROM ${settings}
        WHERE ${settings.tenant} = 0 AND ${settings.key} IN (${keyList})`,
  );
  return rows || [];
}

export interface SettingPairRow { tenant: number; key: string; value: string }

/** Batch read for the per-request settings loader: rows for a set of
 * (tenant, key) pairs in one statement. The IN/IN shape may return
 * cross pairs nobody asked for; the loader exact-maps by pair and
 * never exposes the rest. Errors propagate — the loader applies
 * getSettingValue's error-to-'' contract for the whole batch. */
export async function listSettingValuesByPairs(
  d1: D1Database,
  pairs: { tenant: number; key: string }[],
): Promise<SettingPairRow[]> {
  if (!pairs.length) return [];
  const db = createDb(d1);
  const tenantList = sql.join([...new Set(pairs.map((p) => p.tenant))].map((t) => sql`${t}`), sql`, `);
  const keyList = sql.join([...new Set(pairs.map((p) => p.key))].map((k) => sql`${k}`), sql`, `);
  const rows = await db.all<SettingPairRow>(
    sql`SELECT ${settings.tenant}, ${settings.key}, ${settings.value} FROM ${settings}
        WHERE ${settings.tenant} IN (${tenantList}) AND ${settings.key} IN (${keyList})`,
  );
  return (rows || []).map((r) => ({ tenant: Number(r.tenant), key: String(r.key), value: String(r.value || '') }));
}
