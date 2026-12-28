// Force-update gate (domains/platform/force-update.ts): retired
// schema surface gets no compatibility shim. A pre-removal mobile
// document (SeatEntry.ready/readyAction, SetReadyAction, setSeatReady)
// now fails validation, and the worker rewrites that validation
// failure into a single UPDATE_REQUIRED error with catalog copy, so
// the old client shows "update" instead of a raw GraphQL error.
// Clients declaring a blocks version below the floor are refused
// before execution with the same payload. Business errors and
// variable-coercion errors must pass through untouched.
import { describe, it, expect } from 'vitest';
import { yoga } from '../src/graphql.ts';
import {
  MIN_SUPPORTED_BLOCKS_VERSION,
  declaredBlocksVersion,
  isBelowSupportedFloor,
  isStaleDocumentError,
  rewriteStaleDocumentBody,
  rewriteStaleDocumentResponse,
  updateRequiredBodyForRequest,
  updateRequiredPayload,
} from '../src/domains/platform/force-update.ts';

// The seat-grid portion of the pre-removal mobile document, in the
// shape the old client still sends it (pinned in
// packages/schema/legacy-operations/).
const OLD_MOBILE_QUERY = `
  query documentsGroupingListBlocksQuery(
    $slug: String!
    $tab: GroupingTab!
    $weekOffset: Int
    $blocksVersion: Int
  ) {
    groupingListPage(slug: $slug, tab: $tab) {
      blocks(blocksVersion: $blocksVersion, weekOffset: $weekOffset) {
        __typename
        ... on SeatGridBlock {
          seats {
            index
            occupied
            ready
            readyAction {
              __typename
              ... on SetReadyAction {
                groupingId
                ready
              }
            }
          }
        }
      }
    }
  }
`;

const OLD_MOBILE_MUTATION = `
  mutation ($input: SetSeatReadyInput!) {
    setSeatReady(input: $input) {
      ok
      seats { index occupied }
      error
      errorCode
    }
  }
`;

function ctx(locale = 'zh-CN') {
  return {
    env: {},
    request: new Request('http://local/graphql'),
    user: null,
    locale,
    browserLocale: locale,
    tz: 'Asia/Shanghai',
    executionCtx: undefined,
  };
}

async function post(query: string, variables?: unknown, locale = 'zh-CN') {
  return yoga.fetch(new Request('http://local/graphql', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  }), ctx(locale));
}

interface GqlBody {
  data?: unknown;
  errors?: { message: string; extensions?: { code?: string } }[];
}

describe('stale-document rewrite', () => {
  it('rewrites the pre-removal mobile query to UPDATE_REQUIRED', async () => {
    const raw = await post(OLD_MOBILE_QUERY, { slug: 'demo', tab: 'ACTIVITY' });
    const rawBody = await raw.clone().json() as GqlBody;
    // The shim is gone: validation itself now rejects the document.
    expect(rawBody.errors?.some((e) => e.message.includes('Unknown type "SetReadyAction"'))).toBe(true);

    const res = await rewriteStaleDocumentResponse(raw, 'zh-CN');
    const body = await res.json() as GqlBody;
    expect(body.data).toBeUndefined();
    expect(body.errors).toHaveLength(1);
    expect(body.errors?.[0].extensions?.code).toBe('UPDATE_REQUIRED');
    expect(body.errors?.[0].message).toContain('版本太旧');
    expect(body.errors?.[0].message).not.toContain('Unknown type');
  });

  it('rewrites the retired setSeatReady mutation to UPDATE_REQUIRED', async () => {
    const raw = await post(OLD_MOBILE_MUTATION, { input: { groupingId: '1', ready: true } });
    const res = await rewriteStaleDocumentResponse(raw, 'zh-CN');
    const body = await res.json() as GqlBody;
    expect(body.errors).toHaveLength(1);
    expect(body.errors?.[0].extensions?.code).toBe('UPDATE_REQUIRED');
  });

  it('serves the update copy in the negotiated locale', async () => {
    const raw = await post(OLD_MOBILE_QUERY, { slug: 'demo', tab: 'ACTIVITY' }, 'en');
    const res = await rewriteStaleDocumentResponse(raw, 'en');
    const body = await res.json() as GqlBody;
    expect(body.errors?.[0].message).toContain('too old');
    expect(updateRequiredPayload('zh-TW').errors[0].message).toContain('版本太舊');
  });

  it('leaves business errors untouched', async () => {
    const raw = await post('{ __schema { queryType { name } } }');
    const before = await raw.clone().text();
    const res = await rewriteStaleDocumentResponse(raw, 'zh-CN');
    expect(await res.text()).toBe(before);
    expect(before).not.toContain('UPDATE_REQUIRED');
  });

  it('leaves variable-coercion errors untouched', async () => {
    const raw = await post(
      'query ($slug: String!) { groupingListPage(slug: $slug, tab: ACTIVITY) { currentVersion } }',
      {},
    );
    const body = await raw.clone().json() as GqlBody;
    expect(body.errors?.length).toBeGreaterThan(0);
    const res = await rewriteStaleDocumentResponse(raw, 'zh-CN');
    expect(await res.text()).toBe(JSON.stringify(body));
  });

  it('rewrites only the stale operation inside a batch', () => {
    const business = { errors: [{ message: '百业不存在' }] };
    const stale = { errors: [{ message: 'Cannot query field "ready" on type "SeatEntry".' }] };
    const ok = { data: { viewer: { __typename: 'Viewer' } } };
    const out = rewriteStaleDocumentBody([business, stale, ok], 'zh-CN') as GqlBody[];
    expect(out[0]).toBe(business);
    expect(out[1].errors?.[0].extensions?.code).toBe('UPDATE_REQUIRED');
    expect(out[2]).toBe(ok);
    expect(rewriteStaleDocumentBody([business, ok], 'zh-CN')).toBeNull();
    expect(rewriteStaleDocumentBody(ok, 'zh-CN')).toBeNull();
  });

  it('classifies only document/schema mismatch errors as stale', () => {
    expect(isStaleDocumentError('Unknown type "SetReadyAction".')).toBe(true);
    expect(isStaleDocumentError('Cannot query field "ready" on type "SeatEntry".')).toBe(true);
    expect(isStaleDocumentError('Unknown argument "foo" on field "Query.viewer".')).toBe(true);
    expect(isStaleDocumentError('Unknown fragment "Foo".')).toBe(true);
    expect(isStaleDocumentError('Unknown directive "@foo".')).toBe(true);
    expect(isStaleDocumentError('百业不存在')).toBe(false);
    expect(isStaleDocumentError('Variable $slug of type String! was not provided.')).toBe(false);
    expect(isStaleDocumentError('Syntax Error: Unexpected Name "x".')).toBe(false);
    expect(isStaleDocumentError(undefined)).toBe(false);
  });
});

describe('blocks-version floor', () => {
  const headers = (v?: string) => new Headers(v === undefined ? {} : { 'x-blocks-version': v });

  it('gates only positively declared below-floor versions', () => {
    expect(MIN_SUPPORTED_BLOCKS_VERSION).toBe(5);
    expect(isBelowSupportedFloor(headers('4'))).toBe(true);
    expect(isBelowSupportedFloor(headers('5'))).toBe(false);
    expect(isBelowSupportedFloor(headers('6'))).toBe(false);
    // No header (web, pre-header mobile) and junk values never gate.
    expect(isBelowSupportedFloor(headers())).toBe(false);
    expect(isBelowSupportedFloor(headers('junk'))).toBe(false);
    expect(declaredBlocksVersion(headers('6'))).toBe(6);
    expect(declaredBlocksVersion(headers())).toBeNull();
  });

  it('answers batched gated requests with one payload per operation', () => {
    const single = JSON.parse(updateRequiredBodyForRequest('{"query":"{viewer{__typename}}"}', 'zh-CN')) as GqlBody;
    expect(single.errors?.[0].extensions?.code).toBe('UPDATE_REQUIRED');
    const batch = JSON.parse(updateRequiredBodyForRequest('[{},{},{}]', 'zh-CN')) as GqlBody[];
    expect(batch).toHaveLength(3);
    expect(batch.every((b) => b.errors?.[0].extensions?.code === 'UPDATE_REQUIRED')).toBe(true);
    const noBody = JSON.parse(updateRequiredBodyForRequest(null, 'zh-CN')) as GqlBody;
    expect(noBody.errors?.[0].message).toContain('版本太旧');
  });
});

describe('update-required boundary copy on viewer', () => {
  it('resolves the action label and unavailable hint per locale', async () => {
    const res = await post(
      '{ viewer { commonUpdateRequiredActionLabel commonUpdateRequiredUnavailableHint } }',
    );
    const body = await res.json() as {
      data?: { viewer?: Record<string, string> };
      errors?: unknown;
    };
    expect(body.errors).toBeUndefined();
    expect(body.data?.viewer?.commonUpdateRequiredActionLabel).toBe('立即更新');
    expect(body.data?.viewer?.commonUpdateRequiredUnavailableHint).toContain('重新打开');
  });
});
