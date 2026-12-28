// Compatibility shim for pre-removal mobile clients: their pinned
// documentsGroupingListBlocksQuery still selects SeatEntry.ready /
// readyAction and carries an inline fragment on SetReadyAction.
// Removing those fields from the schema made old clients fail to load
// with validation errors (Unknown type SetReadyAction; Cannot query
// field ready/readyAction on SeatEntry). This suite pins the old
// document shape against the served SDL and the inert behavior behind
// it: ready is always false, readyAction is always null, and the
// setSeatReady mutation is a no-op. No current client renders any of
// this; the shim exists only so old documents validate and execute.
import { describe, it, expect } from 'vitest';
import { parse, buildASTSchema, validate } from 'graphql';
import { typeDefs } from '../src/graphql-schema.ts';
import { SeatEntryShell } from '../src/domains/platform/graphql.ts';
import { yoga } from '../src/graphql.ts';

// The seat-grid portion of the pre-removal mobile document, in the
// shape the old client sends it (fragment names included).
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
            nickname
            weapon
            role
            healer
            isLeader
            ready
            readyAction {
              __typename
              ... on SetReadyAction {
                groupingId
                ready
              }
            }
            action {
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

describe('ready compatibility shim', () => {
  it('validates the pre-removal mobile query shape against the served SDL', () => {
    const schema = buildASTSchema(parse(typeDefs));
    expect(validate(schema, parse(OLD_MOBILE_QUERY))).toEqual([]);
    expect(validate(schema, parse(OLD_MOBILE_MUTATION))).toEqual([]);
  });

  it('resolves SeatEntry.ready to false and readyAction to null', () => {
    const shell = new SeatEntryShell({} as never, {
      row: { nickname: 'seat-holder', discord_id: 'D1', ready_at: 1759999800 },
      index: 0,
      ev: { id: 1, status: 'open' },
      access: { canWrite: true },
      creatorDiscordId: 'D1',
    });
    expect(shell.genReady()).toBe(false);
    expect(shell.genReadyAction()).toBeNull();
  });

  it('executes setSeatReady as a harmless no-op', async () => {
    const ctx = {
      env: {},
      request: new Request('http://local/graphql'),
      user: null,
      locale: 'zh-CN',
      browserLocale: 'zh-CN',
      tz: 'Asia/Shanghai',
      executionCtx: undefined,
    };
    const res = await yoga.fetch(new Request('http://local/graphql', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        query: OLD_MOBILE_MUTATION,
        variables: { input: { groupingId: '1', ready: true } },
      }),
    }), ctx);
    const body = await res.json() as {
      data?: { setSeatReady?: { ok: boolean; seats: unknown; errorCode: unknown } };
      errors?: unknown;
    };
    expect(body.errors).toBeUndefined();
    expect(body.data?.setSeatReady?.ok).toBe(true);
    expect(body.data?.setSeatReady?.seats).toBeNull();
    expect(body.data?.setSeatReady?.errorCode).toBeNull();
  });
});
