// ScreenQuery: one per route surface (app-infra framework, class 1
// of exactly three; AsyncQuery was rejected and folded into
// AsyncController).
//
// A screen query is the declarative root of a surface: chrome copy,
// tab sets, and the block tree all arrive as typed objects composed
// by the server per viewer. Permission conclusions live in the
// response type (member surface vs Locked vs null); the client
// never receives or branches on permission flags.
//
// Phase 0 lands the class, its registry, and the hook, and migrates
// the two already-SDUI surfaces' page-shell queries onto it. The
// flat groupingListPage/groupingDetailPage roots stay for now;
// re-rooting under viewer -> guild(slug) is Phase 1, and old and new
// surfaces coexist route by route until then.
import { fetchQuery, useLazyLoadQuery, useRelayEnvironment } from 'react-relay';
import type { GraphQLTaggedNode } from 'react-relay';
import type { Environment, FetchPolicy, OperationType } from 'relay-runtime';

export interface ScreenQueryOptions {
  fetchPolicy?: FetchPolicy;
}

const registry = new Map<string, ScreenQuery<OperationType>>();

export class ScreenQuery<TQuery extends OperationType> {
  readonly name: string;
  readonly query: GraphQLTaggedNode;
  readonly fetchPolicy: FetchPolicy;

  constructor(name: string, query: GraphQLTaggedNode, options: ScreenQueryOptions = {}) {
    this.name = name;
    this.query = query;
    this.fetchPolicy = options.fetchPolicy ?? 'store-or-network';
    // One definition per screen name: a duplicate registration is a
    // programming error, not a runtime condition to paper over.
    const existing = registry.get(name);
    if (existing && existing.query !== query) {
      throw new Error(`ScreenQuery "${name}" is already registered with a different document`);
    }
    registry.set(name, this as ScreenQuery<OperationType>);
  }

  // Imperative network refetch into the same store (locale switch
  // and pull-refresh paths); mounted screens re-render from the
  // store update without a Suspense flash.
  refetch(environment: Environment, variables: TQuery['variables']): Promise<TQuery['response']> {
    return fetchQuery<TQuery>(environment, this.query, variables, {
      fetchPolicy: 'network-only',
    }).toPromise() as Promise<TQuery['response']>;
  }
}

export function registeredScreenQueries(): readonly ScreenQuery<OperationType>[] {
  return [...registry.values()];
}

// Render-path hook: identical fetch semantics to the useLazyLoadQuery
// calls it replaces (same document, variables, and fetch policy), so
// migrating a surface onto ScreenQuery changes no behavior.
export function useScreenQuery<TQuery extends OperationType>(
  screen: ScreenQuery<TQuery>,
  variables: TQuery['variables'],
): TQuery['response'] {
  // The environment read keeps the hook honest about its Relay
  // context requirement even though useLazyLoadQuery resolves it too.
  useRelayEnvironment();
  return useLazyLoadQuery<TQuery>(screen.query, variables, {
    fetchPolicy: screen.fetchPolicy,
  });
}
