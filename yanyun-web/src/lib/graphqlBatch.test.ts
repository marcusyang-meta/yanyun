import { describe, expect, it } from 'vitest';
import {
  createBatchedFetchGraphQL,
  createGraphQLBatcher,
  type GraphQLBatchItem,
} from './graphqlBatch';

/* Manual flush scheduler: captures the scheduled flush so tests decide
 * exactly when a tick ends. */
function manualScheduler() {
  const pending: Array<() => void> = [];
  return {
    schedule: (flush: () => void) => { pending.push(flush); },
    tick: () => { for (const flush of pending.splice(0)) flush(); },
    get scheduledCount() { return pending.length; },
  };
}

function recordingTransport(
  respond: (items: GraphQLBatchItem[]) => Promise<unknown[]> =
    async (items) => items.map((item) => ({ data: { echo: item.query } })),
) {
  const calls: GraphQLBatchItem[][] = [];
  const transport = (items: GraphQLBatchItem[]) => {
    calls.push(items);
    return respond(items);
  };
  return { calls, transport };
}

const item = (query: string): GraphQLBatchItem => ({ query, variables: {} });

describe('createGraphQLBatcher', () => {
  it('coalesces same-tick items into one transport call, results by index', async () => {
    const { calls, transport } = recordingTransport();
    const scheduler = manualScheduler();
    const enqueue = createGraphQLBatcher(transport, { schedule: scheduler.schedule });

    const a = enqueue(item('A'));
    const b = enqueue(item('B'));
    const c = enqueue(item('C'));
    expect(calls).toHaveLength(0);
    expect(scheduler.scheduledCount).toBe(1);

    scheduler.tick();
    await expect(a).resolves.toEqual({ data: { echo: 'A' } });
    await expect(b).resolves.toEqual({ data: { echo: 'B' } });
    await expect(c).resolves.toEqual({ data: { echo: 'C' } });
    expect(calls).toHaveLength(1);
    expect(calls[0].map((entry) => entry.query)).toEqual(['A', 'B', 'C']);
  });

  it('items from separate ticks travel separately', async () => {
    const { calls, transport } = recordingTransport();
    const scheduler = manualScheduler();
    const enqueue = createGraphQLBatcher(transport, { schedule: scheduler.schedule });

    const a = enqueue(item('A'));
    scheduler.tick();
    const b = enqueue(item('B'));
    scheduler.tick();

    await expect(a).resolves.toEqual({ data: { echo: 'A' } });
    await expect(b).resolves.toEqual({ data: { echo: 'B' } });
    expect(calls.map((call) => call.map((entry) => entry.query))).toEqual([['A'], ['B']]);
  });

  it('chunks at the batch limit', async () => {
    const { calls, transport } = recordingTransport();
    const scheduler = manualScheduler();
    const enqueue = createGraphQLBatcher(transport, { limit: 3, schedule: scheduler.schedule });

    const pending = ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((query) => enqueue(item(query)));
    scheduler.tick();
    const results = await Promise.all(pending);

    expect(calls.map((call) => call.length)).toEqual([3, 3, 1]);
    expect(results.map((result) => (result as { data: { echo: string } }).data.echo))
      .toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G']);
  });

  it('transport failure rejects every queued item', async () => {
    const failure = new Error('network down');
    const { transport } = recordingTransport(async () => { throw failure; });
    const scheduler = manualScheduler();
    const enqueue = createGraphQLBatcher(transport, { schedule: scheduler.schedule });

    const a = enqueue(item('A'));
    const b = enqueue(item('B'));
    scheduler.tick();
    await expect(a).rejects.toBe(failure);
    await expect(b).rejects.toBe(failure);
  });

  it('response shape mismatch rejects every queued item', async () => {
    const { transport } = recordingTransport(async () => [{ data: {} }]);
    const scheduler = manualScheduler();
    const enqueue = createGraphQLBatcher(transport, { schedule: scheduler.schedule });

    const a = enqueue(item('A'));
    const b = enqueue(item('B'));
    scheduler.tick();
    await expect(a).rejects.toThrow('shape mismatch');
    await expect(b).rejects.toThrow('shape mismatch');
  });
});

describe('createBatchedFetchGraphQL', () => {
  it('queries coalesce, mutations go solo immediately', async () => {
    const { calls, transport } = recordingTransport();
    const scheduler = manualScheduler();
    const fetchGraphQL = createBatchedFetchGraphQL(transport, { schedule: scheduler.schedule });

    const q1 = fetchGraphQL({ text: 'Q1', operationKind: 'query' }, {});
    const mutation = fetchGraphQL({ text: 'M1', operationKind: 'mutation' }, {});
    const q2 = fetchGraphQL({ text: 'Q2', operationKind: 'query' }, {});

    // The mutation is already on the wire, alone; queries still queued.
    expect(calls.map((call) => call.map((entry) => entry.query))).toEqual([['M1']]);
    scheduler.tick();

    await expect(mutation).resolves.toEqual({ data: { echo: 'M1' } });
    await expect(q1).resolves.toEqual({ data: { echo: 'Q1' } });
    await expect(q2).resolves.toEqual({ data: { echo: 'Q2' } });
    expect(calls.map((call) => call.map((entry) => entry.query))).toEqual([['M1'], ['Q1', 'Q2']]);
  });

  it('per-operation errors throw for that operation only', async () => {
    const { transport } = recordingTransport(async (items) => items.map((entry) => (
      entry.query === 'BAD'
        ? { errors: [{ message: 'boom' }] }
        : { data: { echo: entry.query } }
    )));
    const scheduler = manualScheduler();
    const fetchGraphQL = createBatchedFetchGraphQL(transport, { schedule: scheduler.schedule });

    const good = fetchGraphQL({ text: 'GOOD', operationKind: 'query' }, {});
    const bad = fetchGraphQL({ text: 'BAD', operationKind: 'query' }, {});
    scheduler.tick();

    await expect(good).resolves.toEqual({ data: { echo: 'GOOD' } });
    await expect(bad).rejects.toThrow('boom');
  });

  it('variables ride along per item', async () => {
    const { calls, transport } = recordingTransport();
    const scheduler = manualScheduler();
    const fetchGraphQL = createBatchedFetchGraphQL(transport, { schedule: scheduler.schedule });

    const pending = fetchGraphQL(
      { text: 'Q', operationKind: 'query' },
      { slug: 'demo' },
    );
    scheduler.tick();
    await pending;
    expect(calls[0][0]).toEqual({ query: 'Q', variables: { slug: 'demo' } });
  });
});
