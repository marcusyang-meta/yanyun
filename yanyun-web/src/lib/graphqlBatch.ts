/* Same-tick GraphQL query coalescing for the Relay network layer.
 *
 * A page load issues several queries in one burst (entrypoint root +
 * component queries; a locale change refetches every executed query in
 * a synchronous loop). Sent individually, each pays the full HTTP +
 * session/locale entry cost on the server. Queries enqueued in the
 * same tick are therefore coalesced into one array POST (the server's
 * GraphQL-over-HTTP batching), and the array response is distributed
 * back to each operation by index.
 *
 * Boundaries, deliberately conservative:
 * - Mutations never batch: they go solo immediately, preserving
 *   ordering and optimistic-update semantics exactly as before.
 * - A lone query in its tick is sent as a single-object POST,
 *   byte-identical to the pre-batching wire format; only bursts of
 *   2+ become arrays (the transport decides by item count).
 * - The flush window is one microtask: zero added latency beyond the
 *   current tick, catching synchronous issuance bursts. Queries issued
 *   after an await (e.g. split-operation loads) form their own batch,
 *   same as they were separate requests before.
 * - Batches chunk at the server cap (GRAPHQL_BATCH_LIMIT in
 *   yanyun-signup/src/graphql.ts); keep the two numbers in sync.
 */

export const GRAPHQL_BATCH_LIMIT = 10;

export interface GraphQLBatchItem {
  query: string;
  variables: unknown;
}

/** Sends 1..limit items in one HTTP request; resolves one parsed JSON
 * result per item, in order. A single item must go on the wire as a
 * single-object POST, 2+ as an array POST. */
export type GraphQLBatchTransport<TResult> = (
  items: GraphQLBatchItem[],
) => Promise<TResult[]>;

export interface GraphQLBatcherOptions {
  limit?: number;
  schedule?: (flush: () => void) => void;
}

interface PendingItem<TResult> {
  item: GraphQLBatchItem;
  resolve: (result: TResult) => void;
  reject: (error: unknown) => void;
}

export function createGraphQLBatcher<TResult>(
  transport: GraphQLBatchTransport<TResult>,
  options: GraphQLBatcherOptions = {},
): (item: GraphQLBatchItem) => Promise<TResult> {
  const limit = options.limit ?? GRAPHQL_BATCH_LIMIT;
  const schedule = options.schedule ?? ((flush) => { queueMicrotask(flush); });
  let queue: PendingItem<TResult>[] = [];
  let scheduled = false;

  function flush(): void {
    scheduled = false;
    const pending = queue;
    queue = [];
    for (let start = 0; start < pending.length; start += limit) {
      const chunk = pending.slice(start, start + limit);
      transport(chunk.map((entry) => entry.item)).then(
        (results) => {
          if (!Array.isArray(results) || results.length !== chunk.length) {
            const error = new Error('GraphQL batch response shape mismatch');
            for (const entry of chunk) entry.reject(error);
            return;
          }
          chunk.forEach((entry, index) => entry.resolve(results[index]));
        },
        (error: unknown) => {
          for (const entry of chunk) entry.reject(error);
        },
      );
    }
  }

  return function enqueue(item: GraphQLBatchItem): Promise<TResult> {
    return new Promise<TResult>((resolve, reject) => {
      queue.push({ item, resolve, reject });
      if (!scheduled) {
        scheduled = true;
        schedule(flush);
      }
    });
  };
}

export interface GraphQLOperationLike {
  text?: string | null;
  operationKind?: string;
}

function assertNoGraphQLErrors<TResult>(json: TResult): TResult {
  const errors = (json as { errors?: Array<{ message?: string }> } | null)?.errors;
  if (errors && errors.length > 0) {
    throw new Error(errors[0].message);
  }
  return json;
}

/** Relay FetchFunction shape: queries coalesce per tick, everything
 * else (mutations) goes solo immediately. Per-operation error
 * semantics match the pre-batching layer: any errors array throws
 * with the first message, for that operation only. */
export function createBatchedFetchGraphQL<TResult>(
  transport: GraphQLBatchTransport<TResult>,
  options: GraphQLBatcherOptions = {},
): (operation: GraphQLOperationLike, variables: unknown) => Promise<TResult> {
  const enqueue = createGraphQLBatcher(transport, options);
  return async function fetchGraphQL(
    operation: GraphQLOperationLike,
    variables: unknown,
  ): Promise<TResult> {
    const item: GraphQLBatchItem = { query: operation.text ?? '', variables };
    const json = operation.operationKind === 'query'
      ? await enqueue(item)
      : (await transport([item]))[0];
    return assertNoGraphQLErrors(json);
  };
}
