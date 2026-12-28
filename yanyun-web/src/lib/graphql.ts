// Plain-document GraphQL transport for the Astryx app (no Relay).
//
// Documents come from src/operations.ts: the production client's 165
// operations + 5 fragments, verbatim. Relay documents are not directly
// executable — the compiler consumed @arguments / @module /
// @argumentDefinitions / @match and inlined the fragment closure into
// each request. documentFor() reproduces that assembly here:
// transitive fragment closure (a fragment spread inside an included
// fragment pulls that fragment in too), Relay-only directives
// stripped, and @arguments variable bindings renamed onto the
// operation's variables. graphql.test.ts parses and validates every
// assembled document against schema.graphql, so a document that would
// not execute fails the test suite, not production.
//
// Wire behavior matches the Relay transport it replaces (lib/relay.ts
// sendGraphQLBatch): same-origin POST /graphql, credentials included,
// x-locale (account mirror else browser language), x-tz, and the D1
// session bookmark threaded through lib/d1Bookmark.ts. Same-tick
// queries coalesce into one array POST via lib/graphqlBatch.ts;
// mutations always go solo.
import { useCallback, useEffect, useRef, useState } from 'react';
import { fragments, operations, type OperationName } from '../operations';
import { createBatchedFetchGraphQL, type GraphQLBatchItem } from './graphqlBatch';
import { d1BookmarkStore, D1_BOOKMARK_HEADER } from './d1Bookmark';
import { clientTimeZone, effectiveLocaleTag, onLocaleChanged } from './locale';
import { emitSessionExpired, payloadHasLoginRequired } from './sessionExpiry';

export type { OperationName };

const RELAY_ONLY_DIRECTIVES = ['arguments', 'module', 'argumentDefinitions', 'match'];

/**
 * Remove Relay-only directives (with their argument lists) from a
 * document. The scan is string-aware and balances parentheses, so
 * nested inputs like @argumentDefinitions(slug: {type: "String!"})
 * and string defaults containing parens are handled.
 */
export function normalizeDocument(document: string): string {
  let out = '';
  let i = 0;
  while (i < document.length) {
    const ch = document[i];
    if (ch === '"') {
      // Copy string literals (incl. block strings) untouched: a
      // directive-looking token inside a string is data, not syntax.
      const end = stringEnd(document, i);
      out += document.slice(i, end);
      i = end;
      continue;
    }
    if (ch === '@') {
      const nameMatch = /^@([A-Za-z_][A-Za-z0-9_]*)/.exec(document.slice(i));
      if (nameMatch && RELAY_ONLY_DIRECTIVES.includes(nameMatch[1])) {
        i += nameMatch[0].length;
        // Skip whitespace, then the balanced argument list if present.
        let j = i;
        while (j < document.length && /\s/.test(document[j])) j += 1;
        if (document[j] === '(') {
          i = balancedEnd(document, j);
        }
        continue;
      }
    }
    out += ch;
    i += 1;
  }
  return out;
}

function stringEnd(document: string, start: number): number {
  if (document.startsWith('"""', start)) {
    const close = document.indexOf('"""', start + 3);
    return close === -1 ? document.length : close + 3;
  }
  let i = start + 1;
  while (i < document.length) {
    if (document[i] === '\\') i += 2;
    else if (document[i] === '"') return i + 1;
    else i += 1;
  }
  return document.length;
}

/** Index just past the ')' balancing the '(' at start. */
function balancedEnd(document: string, start: number): number {
  let depth = 0;
  let i = start;
  while (i < document.length) {
    const ch = document[i];
    if (ch === '"') {
      i = stringEnd(document, i);
      continue;
    }
    if (ch === '(') depth += 1;
    else if (ch === ')') {
      depth -= 1;
      if (depth === 0) return i + 1;
    }
    i += 1;
  }
  return document.length;
}

interface FragmentSpread {
  name: string;
  /** @arguments bindings: fragment variable -> operation variable. */
  bindings: Record<string, string>;
}

const SPREAD_RE = /\.\.\.([A-Za-z_][A-Za-z0-9_]*)(\s*@arguments\s*\()?/g;

/** Fragment spreads in a document, with any @arguments bindings. */
function fragmentSpreads(document: string): FragmentSpread[] {
  const spreads: FragmentSpread[] = [];
  for (const match of document.matchAll(SPREAD_RE)) {
    const name = match[1];
    if (name === 'on') continue; // inline fragment: ... on Type
    const bindings: Record<string, string> = {};
    if (match[2]) {
      const open = match.index + match[0].length - 1;
      const args = document.slice(open + 1, balancedEnd(document, open) - 1);
      for (const arg of args.matchAll(/([A-Za-z_][A-Za-z0-9_]*)\s*:\s*\$([A-Za-z_][A-Za-z0-9_]*)/g)) {
        bindings[arg[1]] = arg[2];
      }
    }
    spreads.push({ name, bindings });
  }
  return spreads;
}

/**
 * Assemble an executable document for an operation: the operation plus
 * its transitive fragment closure, Relay-only directives stripped.
 * A fragment bound through @arguments(k: $v) has its $k references
 * renamed to $v (identity in the current catalog: slug -> $slug);
 * including one fragment under two different bindings is rejected
 * rather than silently producing a wrong document.
 */
export function documentFor(name: OperationName): string {
  const operation = operations[name];
  const included = new Map<string, { text: string; bindingsKey: string }>();
  const queue: FragmentSpread[] = fragmentSpreads(operation);
  while (queue.length > 0) {
    const spread = queue.shift() as FragmentSpread;
    const fragment = (fragments as Record<string, string>)[spread.name];
    if (!fragment) {
      throw new Error(`Unknown fragment ${spread.name} in ${name}`);
    }
    const bindingsKey = JSON.stringify(spread.bindings);
    const existing = included.get(spread.name);
    if (existing) {
      if (existing.bindingsKey !== bindingsKey) {
        throw new Error(`Fragment ${spread.name} included with conflicting @arguments in ${name}`);
      }
      continue;
    }
    let text = fragment;
    for (const [fragmentVar, operationVar] of Object.entries(spread.bindings)) {
      if (fragmentVar !== operationVar) {
        text = text.replace(new RegExp(`\\$${fragmentVar}\\b`, 'g'), `$${operationVar}`);
      }
    }
    included.set(spread.name, { text, bindingsKey });
    queue.push(...fragmentSpreads(text));
  }
  return normalizeDocument([operation, ...[...included.values()].map((f) => f.text)].join('\n\n'));
}

type GraphQLPayload<T> = { data?: T; errors?: Array<{ message: string }> };

/* One HTTP request carrying 1..N operations; a single item goes as a
 * single-object POST, 2+ as an array POST mapped back by index (the
 * pre-existing wire format — see lib/graphqlBatch.ts). */
async function sendGraphQLBatch(items: GraphQLBatchItem[]): Promise<GraphQLPayload<unknown>[]> {
  const tz = clientTimeZone();
  const bookmarkSeq = d1BookmarkStore.beginRequest();
  const bookmark = d1BookmarkStore.current();
  const res = await fetch('/graphql', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'content-type': 'application/json',
      ...(bookmark ? { [D1_BOOKMARK_HEADER]: bookmark } : {}),
      'x-locale': effectiveLocaleTag(),
      ...(tz ? { 'x-tz': tz } : {}),
    },
    body: JSON.stringify(items.length === 1 ? items[0] : items),
  });
  d1BookmarkStore.accept(bookmarkSeq, res.headers?.get(D1_BOOKMARK_HEADER));
  let json: unknown;
  try {
    json = await res.json();
  } catch {
    throw new Error(`GraphQL HTTP ${res.status}`);
  }
  const payloads = items.length === 1
    ? [json as GraphQLPayload<unknown>]
    : Array.isArray(json) ? json as GraphQLPayload<unknown>[] : null;
  if (payloads) {
    // In-page session expiry: any login-required verdict in the
    // batch means the session behind this page is gone. Signal the
    // shell; the payload still resolves to its caller as usual.
    if (payloads.some((payload) => payloadHasLoginRequired(payload?.data))) {
      emitSessionExpired();
    }
    return payloads;
  }
  const errors = (json as GraphQLPayload<unknown> | null)?.errors;
  throw new Error(errors?.[0]?.message ?? `GraphQL HTTP ${res.status}`);
}

const fetchGraphQL = createBatchedFetchGraphQL<GraphQLPayload<unknown>>(sendGraphQLBatch);

function operationKindOf(document: string): 'query' | 'mutation' | 'subscription' {
  const match = /^\s*(query|mutation|subscription)\b/.exec(document);
  return (match?.[1] as 'query' | 'mutation' | 'subscription' | undefined) ?? 'query';
}

/**
 * Execute a catalogued operation against same-origin /graphql.
 * Resolves with the payload's data; rejects on transport failure or a
 * GraphQL errors array (first message). Mutation payloads that carry
 * their own ok/error fields resolve normally — callers judge those.
 */
export async function executeOperation<T>(
  name: OperationName,
  variables: Record<string, unknown> = {},
): Promise<T> {
  const document = documentFor(name);
  const payload = await fetchGraphQL(
    { text: document, operationKind: operationKindOf(document) },
    variables,
  );
  if (!payload.data) throw new Error('GraphQL response had no data');
  return payload.data as T;
}

/**
 * Execute a raw document (the error-boundary chrome copy query, which
 * is not part of the operation catalog). Same transport and headers.
 */
export async function executeRawQuery<T>(query: string): Promise<T> {
  const payload = await fetchGraphQL({ text: query, operationKind: 'query' }, {});
  if (!payload.data) throw new Error('GraphQL response had no data');
  return payload.data as T;
}

export interface OperationQueryState<T> {
  data: T | null;
  error: Error | null;
  loading: boolean;
  refetch: () => void;
}

/**
 * Fetch an operation on mount and whenever its variables change;
 * refetches on locale change so copy switches language in place (the
 * Relay transport's executed-query refetch, per-hook). Pass
 * enabled=false to hold the fetch (login-gated placeholders).
 */
export function useOperationQuery<T>(
  name: OperationName,
  variables: Record<string, unknown> = {},
  enabled = true,
): OperationQueryState<T> {
  const variablesKey = JSON.stringify(variables);
  const [state, setState] = useState<{ data: T | null; error: Error | null; loading: boolean }>({
    data: null,
    error: null,
    loading: enabled,
  });
  const [nonce, setNonce] = useState(0);
  const refetch = useCallback(() => setNonce((n) => n + 1), []);
  const generation = useRef(0);

  useEffect(() => onLocaleChanged(refetch), [refetch]);

  useEffect(() => {
    if (!enabled) {
      setState({ data: null, error: null, loading: false });
      return;
    }
    const gen = ++generation.current;
    setState((prev) => ({ ...prev, loading: true }));
    executeOperation<T>(name, JSON.parse(variablesKey) as Record<string, unknown>)
      .then((data) => {
        if (generation.current === gen) setState({ data, error: null, loading: false });
      })
      .catch((error: unknown) => {
        if (generation.current === gen) {
          setState({
            data: null,
            error: error instanceof Error ? error : new Error(String(error)),
            loading: false,
          });
        }
      });
  }, [name, variablesKey, enabled, nonce]);

  return { ...state, refetch };
}
