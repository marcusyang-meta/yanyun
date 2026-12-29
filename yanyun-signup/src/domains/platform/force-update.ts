// Force-update gate for stale mobile clients.
//
// Policy (marcus, 2026-12-28): no server compatibility shims for
// retired schema surface — 改成最新的. When a shipped client's
// document no longer matches the schema (the ready/SetReadyAction
// removal is the motivating case), the client must be told to update
// instead of surfacing a raw GraphQL validation error. Two paths:
//
// 1. Document rewrite: a GraphQL validation error that can only mean
//    "this document was written against an older schema" (unknown
//    type/field/argument/fragment/directive, selection-shape drift,
//    a newly required argument) is rewritten to a single
//    UPDATE_REQUIRED error carrying catalog copy in the negotiated
//    locale. Old clients have no version header and no handling for
//    the code; they render the message, which is the point. Normal
//    business errors, variable-coercion errors, and parse errors are
//    never rewritten.
// 2. Version floor: clients that declare their blocks vocabulary
//    version (x-blocks-version, sent by mobile relay since this
//    change) below MIN_SUPPORTED_BLOCKS_VERSION are refused before
//    execution with the same UPDATE_REQUIRED payload, so a future
//    floor raise needs no document breakage to take effect. Clients
//    without the header (web, old mobile) are not gated here; path 1
//    covers old mobile, and web ships with the server.
//
// The CI operation-compat gate asserts this module's markers exist
// before it allows a breaking schema removal (see
// scripts/ci/check-operation-compat.mjs).
import { translateError } from './i18n.ts';

export const UPDATE_REQUIRED_CODE = 'UPDATE_REQUIRED';
export const BLOCKS_VERSION_HEADER = 'x-blocks-version';
// Vocabulary v5 (mobile rewrite Phase 0) is the floor: v5+ documents
// never selected the retired ready surface, and every schema change
// since has been additive for them. Raise deliberately when a future
// removal needs older clients gone; pre-header clients are covered
// by the document rewrite above regardless of this value.
export const MIN_SUPPORTED_BLOCKS_VERSION = 5;

export interface UpdateRequiredPayload {
  errors: [{ message: string; extensions: { code: string } }];
}

export function updateRequiredPayload(locale: string): UpdateRequiredPayload {
  return {
    errors: [{
      message: translateError('updateRequired', locale),
      extensions: { code: UPDATE_REQUIRED_CODE },
    }],
  };
}

/* Validation-error shapes that mean the document predates the current
 * schema. Deliberately not matched: syntax errors, variable coercion
 * (Variable $x ...), unknown operation names, and every business
 * error the resolvers produce. */
const STALE_DOCUMENT_PATTERNS: RegExp[] = [
  /^Unknown type "/,
  /^Cannot query field "/,
  /^Unknown argument "/,
  /^Unknown fragment "/,
  /^Unknown directive "@/,
  /^Field ".*" of type ".*" must have a selection of subfields/,
  /^Field ".*" must not have a selection since type /,
  /^Argument ".*" of required type ".*" was not provided/,
  /^Fragment ".*" cannot be spread here as objects of type /,
];

export function isStaleDocumentError(message: unknown): boolean {
  if (typeof message !== 'string') return false;
  return STALE_DOCUMENT_PATTERNS.some((re) => re.test(message));
}

function payloadHasStaleError(body: unknown): boolean {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return false;
  const errors = (body as { errors?: unknown }).errors;
  if (!Array.isArray(errors)) return false;
  return errors.some((e) => (
    !!e && typeof e === 'object'
    && isStaleDocumentError((e as { message?: unknown }).message)
  ));
}

/* Rewrite a parsed GraphQL response body (single object or batch
 * array): each operation whose errors mark its document as stale is
 * replaced wholesale by the single UPDATE_REQUIRED error (data from a
 * validation-failed operation does not exist, and a mixed payload
 * must not leak partial data next to an update demand). Returns null
 * when nothing is stale, i.e. the body must pass through untouched. */
export function rewriteStaleDocumentBody(
  body: unknown,
  locale: string,
): UpdateRequiredPayload | (UpdateRequiredPayload | unknown)[] | null {
  if (Array.isArray(body)) {
    let changed = false;
    const out = body.map((item) => {
      if (payloadHasStaleError(item)) {
        changed = true;
        return updateRequiredPayload(locale);
      }
      return item;
    });
    return changed ? out : null;
  }
  return payloadHasStaleError(body) ? updateRequiredPayload(locale) : null;
}

/* Response-level wrapper for the worker: pass everything through
 * byte-identical unless it is a JSON GraphQL payload carrying a
 * stale-document error. The cheap substring check keeps successful
 * responses (the overwhelming majority) off the JSON parse path. */
export async function rewriteStaleDocumentResponse(
  res: Response,
  locale: string,
): Promise<Response> {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) return res;
  let text: string;
  try {
    text = await res.clone().text();
  } catch {
    return res;
  }
  if (!text.includes('"errors"')) return res;
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return res;
  }
  const rewritten = rewriteStaleDocumentBody(body, locale);
  if (rewritten === null) return res;
  const headers = new Headers(res.headers);
  headers.delete('content-length');
  return new Response(JSON.stringify(rewritten), {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
}

/* Declared blocks vocabulary version, or null when the client does
 * not declare one (web, pre-header mobile, junk values). Junk is
 * treated as undeclared rather than gated: only a client that
 * positively identifies as below the floor is refused. */
export function declaredBlocksVersion(headers: Headers): number | null {
  const raw = headers.get(BLOCKS_VERSION_HEADER);
  if (raw === null) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 ? n : null;
}

export function isBelowSupportedFloor(headers: Headers): boolean {
  const declared = declaredBlocksVersion(headers);
  return declared !== null && declared < MIN_SUPPORTED_BLOCKS_VERSION;
}

/* UPDATE_REQUIRED response body for a gated request, batch-aware:
 * a batched array request gets one payload per operation so batch
 * clients keep their response-shape contract. */
export function updateRequiredBodyForRequest(
  requestBodyText: string | null,
  locale: string,
): string {
  if (requestBodyText) {
    try {
      const parsed: unknown = JSON.parse(requestBodyText);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return JSON.stringify(parsed.map(() => updateRequiredPayload(locale)));
      }
    } catch { /* fall through to the single payload */ }
  }
  return JSON.stringify(updateRequiredPayload(locale));
}
