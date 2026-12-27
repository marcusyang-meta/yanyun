// ComponentQuery: a component-scoped, independently refetchable
// unit (app-infra framework, class 2 of exactly three).
//
// WS signals, pull-refresh, and AsyncController success invalidation
// refetch only the named components, never the whole screen. A
// mounted component registers its refetch under a stable key
// (definition name + variables); refetchComponentQueries(keys) runs
// exactly those. A component can be frozen while a form inside it is
// being edited, so a tree refetch cannot clobber in-progress input;
// frozen keys are skipped and reported, not queued.
import { useEffect } from 'react';
import { fetchQuery, useLazyLoadQuery, useRelayEnvironment } from 'react-relay';
import type { GraphQLTaggedNode } from 'react-relay';
import type { Environment, FetchPolicy, OperationType } from 'relay-runtime';

export interface ComponentQueryOptions {
  fetchPolicy?: FetchPolicy;
}

const definitions = new Map<string, ComponentQuery<OperationType>>();
const mountedRefetchers = new Map<string, () => Promise<void>>();
const frozenKeys = new Set<string>();

export function componentQueryKey(name: string, variables: Record<string, unknown>): string {
  // Stable key: sorted variable entries, so key order at call sites
  // never splits one component instance into two registrations.
  const entries = Object.keys(variables).sort().map((k) => [k, variables[k]]);
  return `${name}|${JSON.stringify(entries)}`;
}

export class ComponentQuery<TQuery extends OperationType> {
  readonly name: string;
  readonly query: GraphQLTaggedNode;
  readonly fetchPolicy: FetchPolicy;

  constructor(name: string, query: GraphQLTaggedNode, options: ComponentQueryOptions = {}) {
    this.name = name;
    this.query = query;
    this.fetchPolicy = options.fetchPolicy ?? 'store-or-network';
    const existing = definitions.get(name);
    if (existing && existing.query !== query) {
      throw new Error(`ComponentQuery "${name}" is already registered with a different document`);
    }
    definitions.set(name, this as ComponentQuery<OperationType>);
  }

  key(variables: TQuery['variables']): string {
    return componentQueryKey(this.name, variables as Record<string, unknown>);
  }

  refetch(environment: Environment, variables: TQuery['variables']): Promise<TQuery['response']> {
    return fetchQuery<TQuery>(environment, this.query, variables, {
      fetchPolicy: 'network-only',
    }).toPromise() as Promise<TQuery['response']>;
  }
}

export function registeredComponentQueries(): readonly ComponentQuery<OperationType>[] {
  return [...definitions.values()];
}

// Freeze/unfreeze one mounted component instance (form editing).
export function setComponentQueryFrozen(key: string, frozen: boolean): void {
  if (frozen) frozenKeys.add(key);
  else frozenKeys.delete(key);
}

export function isComponentQueryFrozen(key: string): boolean {
  return frozenKeys.has(key);
}

// Registration seam used by the hook; exported for tests and for
// non-hook hosts. Returns the unregister function.
export function registerComponentRefetch(key: string, refetch: () => Promise<void>): () => void {
  mountedRefetchers.set(key, refetch);
  return () => {
    if (mountedRefetchers.get(key) === refetch) mountedRefetchers.delete(key);
  };
}

export interface RefetchReport {
  refetched: string[];
  skippedFrozen: string[];
  notMounted: string[];
}

// Refetch the named mounted components. Failures are swallowed per
// component (stale content beats a crash on a background refresh);
// the report says exactly what ran.
export async function refetchComponentQueries(keys: readonly string[]): Promise<RefetchReport> {
  const report: RefetchReport = { refetched: [], skippedFrozen: [], notMounted: [] };
  const jobs: Promise<void>[] = [];
  for (const key of keys) {
    if (frozenKeys.has(key)) {
      report.skippedFrozen.push(key);
      continue;
    }
    const refetch = mountedRefetchers.get(key);
    if (!refetch) {
      report.notMounted.push(key);
      continue;
    }
    report.refetched.push(key);
    jobs.push(refetch().catch(() => undefined));
  }
  await Promise.all(jobs);
  return report;
}

// Render-path hook: same document/variables/fetch policy as the
// useLazyLoadQuery it replaces, plus refetch registration for the
// component's lifetime under its current variables.
export function useComponentQuery<TQuery extends OperationType>(
  component: ComponentQuery<TQuery>,
  variables: TQuery['variables'],
): { data: TQuery['response']; key: string; refetch: () => Promise<void> } {
  const environment = useRelayEnvironment();
  const data = useLazyLoadQuery<TQuery>(component.query, variables, {
    fetchPolicy: component.fetchPolicy,
  });
  const key = component.key(variables);
  const variablesJson = JSON.stringify(variables);
  useEffect(() => {
    const vars = JSON.parse(variablesJson) as TQuery['variables'];
    return registerComponentRefetch(key, async () => {
      await component.refetch(environment, vars);
    });
  }, [component, environment, key, variablesJson]);
  return {
    data,
    key,
    refetch: async () => {
      await refetchComponentQueries([key]);
    },
  };
}
