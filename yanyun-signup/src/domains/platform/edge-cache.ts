/* Anonymous edge cache for the hub/dex GraphQL surfaces.
 *
 * When many viewers arrive together (event start, signup opening),
 * the anonymous hub and dex pages are the same bytes for everyone,
 * yet every request used to run the full session/locale/resolver
 * pipeline against D1. This module caches exactly those responses in
 * the colo-local Cache API (caches.default): 30s fresh, then up to
 * 60s stale-while-revalidate. The Cache API does not honor the SWR
 * directive itself, so freshness is tracked manually with a stored
 * timestamp and the refresh runs in waitUntil.
 *
 * Cacheability is deliberately narrow; anything outside it bypasses:
 * - POST, single (non-batched) GraphQL operation, query only --
 *   mutations and batches never cache.
 * - Anonymous only: a yy_session cookie (valid or not), an
 *   Authorization header, or a client D1 bookmark all bypass. The
 *   bookmark bypass is load-bearing: a client anchoring at its own
 *   write must never be served a snapshot from before that write.
 * - Root-field allowlist: hubPage / dexPage / bossPage (public game
 *   and directory data), plus the web hub operation AppViewerQuery
 *   whose sole root is viewer. Viewer-rooted queries in general are
 *   NOT cacheable -- viewer.guild carries seat data.
 * - Responses store only on HTTP 200 with no GraphQL errors and no
 *   Set-Cookie.
 *
 * The cache key covers hostname (guild subdomains/custom domains
 * share the worker), the exact query document, variables, operation
 * name, and the x-locale / x-tz headers, because copy and time text
 * are rendered per locale/tz on the server.
 *
 * A HIT/STALE response carries no x-d1-bookmark: the stored snapshot
 * predates whatever anchor the client already holds, and handing the
 * old bookmark back would regress its read-your-writes guarantee.
 * x-cache (HIT/STALE/MISS/BYPASS) is set for live verification.
 */
import { parse, Kind } from 'graphql';
import type {
  DocumentNode,
  FragmentDefinitionNode,
  OperationDefinitionNode,
  SelectionNode,
} from 'graphql';
import { D1_BOOKMARK_HEADER } from './d1-session.ts';
import { SESSION_COOKIE } from '../identity/auth.ts';

export const EDGE_CACHE_HEADER = 'x-cache';
const CACHED_AT_HEADER = 'x-edge-cached-at';
export const EDGE_CACHE_FRESH_MS = 30_000;
export const EDGE_CACHE_STALE_MS = 60_000;

const PUBLIC_ROOT_FIELDS = new Set(['hubPage', 'dexPage', 'bossPage']);
const HUB_OPERATION_NAME = 'AppViewerQuery';

export interface EdgeCacheLike {
  match: (request: Request) => Promise<Response | undefined>;
  put: (request: Request, response: Response) => Promise<void>;
}

/** The colo cache, or null outside Workers (tests/local node). */
export function defaultEdgeCache(): EdgeCacheLike | null {
  try {
    const caches = (globalThis as { caches?: { default?: EdgeCacheLike } }).caches;
    return caches?.default ?? null;
  } catch {
    return null;
  }
}

function hasSessionCookie(request: Request): boolean {
  const header = request.headers.get('cookie');
  if (!header) return false;
  return header.split(';').some((part) => {
    const eq = part.indexOf('=');
    const name = (eq === -1 ? part : part.slice(0, eq)).trim();
    return name === SESSION_COOKIE;
  });
}

/* Root field names of one operation, expanding root-level fragment
 * spreads/inline fragments. Null when a spread cannot be resolved or
 * a fragment is conditioned on a non-Query type (never cacheable). */
function rootFieldNames(
  operation: OperationDefinitionNode,
  fragments: Map<string, FragmentDefinitionNode>,
): string[] | null {
  const names: string[] = [];
  const visited = new Set<string>();
  const walk = (selections: readonly SelectionNode[]): boolean => {
    for (const selection of selections) {
      if (selection.kind === Kind.FIELD) {
        names.push(selection.name.value);
      } else if (selection.kind === Kind.INLINE_FRAGMENT) {
        const typeName = selection.typeCondition?.name.value;
        if (typeName && typeName !== 'Query') return false;
        if (!walk(selection.selectionSet.selections)) return false;
      } else {
        const fragName = selection.name.value;
        if (visited.has(fragName)) continue;
        visited.add(fragName);
        const fragment = fragments.get(fragName);
        if (!fragment) return false;
        if (fragment.typeCondition.name.value !== 'Query') return false;
        if (!walk(fragment.selectionSet.selections)) return false;
      }
    }
    return true;
  };
  return walk(operation.selectionSet.selections) ? names : null;
}

function isAllowlisted(operationName: string | null, roots: string[]): boolean {
  const fields = roots.filter((name) => name !== '__typename');
  if (!fields.length) return false;
  if (operationName === HUB_OPERATION_NAME) {
    return fields.every((name) => name === 'viewer');
  }
  return fields.every((name) => PUBLIC_ROOT_FIELDS.has(name));
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value) ?? 'null';
  }
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(',')}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`);
  return `{${entries.join(',')}}`;
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Synthetic cache-key URL for an anonymous cacheable GraphQL request,
 * or null when the request must bypass the cache. `bodyText` is the
 * raw request body (the caller clones before reading).
 */
export async function anonymousCacheKey(
  request: Request,
  bodyText: string,
): Promise<string | null> {
  if (request.method !== 'POST') return null;
  if (hasSessionCookie(request)) return null;
  if (request.headers.get('authorization')) return null;
  if (request.headers.get(D1_BOOKMARK_HEADER)) return null;

  let body: unknown;
  try {
    body = JSON.parse(bodyText);
  } catch {
    return null;
  }
  // Batched (array) requests and non-object bodies never cache.
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const { query, variables, operationName } = body as {
    query?: unknown;
    variables?: unknown;
    operationName?: unknown;
  };
  if (typeof query !== 'string' || !query) return null;
  if (operationName !== undefined && operationName !== null
    && typeof operationName !== 'string') return null;
  if (variables !== undefined && variables !== null
    && (typeof variables !== 'object' || Array.isArray(variables))) return null;

  let document: DocumentNode;
  try {
    document = parse(query);
  } catch {
    return null;
  }
  const operations = document.definitions.filter(
    (d): d is OperationDefinitionNode => d.kind === Kind.OPERATION_DEFINITION,
  );
  const operation = operationName
    ? operations.find((op) => op.name?.value === operationName)
    : operations.length === 1 ? operations[0] : undefined;
  if (!operation || operation.operation !== 'query') return null;

  const fragments = new Map<string, FragmentDefinitionNode>();
  for (const definition of document.definitions) {
    if (definition.kind === Kind.FRAGMENT_DEFINITION) {
      fragments.set(definition.name.value, definition);
    }
  }
  const roots = rootFieldNames(operation, fragments);
  if (!roots || !isAllowlisted(operation.name?.value ?? null, roots)) return null;

  const material = stableStringify([
    new URL(request.url).hostname,
    query,
    variables ?? {},
    operationName ?? '',
    request.headers.get('x-locale') ?? '',
    request.headers.get('x-tz') ?? '',
  ]);
  return `https://edge-cache.yanyun.internal/graphql/${await sha256Hex(material)}`;
}

async function isStorable(response: Response): Promise<boolean> {
  if (response.status !== 200) return false;
  if (response.headers.get('set-cookie')) return false;
  try {
    const json: unknown = await response.clone().json();
    if (!json || typeof json !== 'object') return false;
    const errors = (json as { errors?: unknown }).errors;
    if (Array.isArray(errors) && errors.length > 0) return false;
    return 'data' in json;
  } catch {
    return false;
  }
}

function withCacheStatus(response: Response, status: string): Response {
  const headers = new Headers(response.headers);
  headers.set(EDGE_CACHE_HEADER, status);
  headers.delete(CACHED_AT_HEADER);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export interface ServeCachedOptions {
  cache: EdgeCacheLike;
  keyUrl: string;
  /** Runs the real GraphQL pipeline; called on miss and SWR refresh. */
  produce: () => Promise<Response>;
  waitUntil?: (promise: Promise<unknown>) => void;
  now?: () => number;
}

export async function serveAnonymousCached(
  options: ServeCachedOptions,
): Promise<Response> {
  const now = options.now ?? Date.now;
  const key = new Request(options.keyUrl, { method: 'GET' });
  const background = (promise: Promise<unknown>) => {
    if (options.waitUntil) options.waitUntil(promise.catch(() => {}));
    else void promise.catch(() => {});
  };

  const store = async (response: Response): Promise<void> => {
    if (!(await isStorable(response))) return;
    const headers = new Headers();
    const contentType = response.headers.get('content-type');
    if (contentType) headers.set('content-type', contentType);
    // Retain through the whole fresh+stale window; freshness itself
    // is judged by the stored timestamp, not by Cache-Control.
    headers.set(
      'cache-control',
      `public, max-age=${(EDGE_CACHE_FRESH_MS + EDGE_CACHE_STALE_MS) / 1000}`,
    );
    headers.set(CACHED_AT_HEADER, String(now()));
    // Deliberately no x-d1-bookmark / set-cookie in the stored copy.
    const body = await response.clone().text();
    await options.cache.put(key, new Response(body, { status: 200, headers }));
  };

  let cached: Response | undefined;
  try {
    cached = await options.cache.match(key);
  } catch {
    cached = undefined;
  }
  if (cached) {
    const cachedAt = Number(cached.headers.get(CACHED_AT_HEADER));
    const age = Number.isFinite(cachedAt) ? now() - cachedAt : Infinity;
    if (age <= EDGE_CACHE_FRESH_MS) {
      return withCacheStatus(cached, 'HIT');
    }
    if (age <= EDGE_CACHE_FRESH_MS + EDGE_CACHE_STALE_MS) {
      background((async () => {
        await store(await options.produce());
      })());
      return withCacheStatus(cached, 'STALE');
    }
  }

  const response = await options.produce();
  background(store(response.clone()));
  return withCacheStatus(response, 'MISS');
}
