// AsyncController: every async action (app-infra framework, class
// 3 of exactly three; AsyncQuery was rejected and folded in here).
//
// Call shape is the ruled one:
//   controller.setArgs({ ... }).onSuccess(fn).onFailure(fn).genAction()
// genAction() is the execution entry; the server half is
// AsyncControllerShell (backend graphql-base.ts), which composes the
// typed action object per viewer -- no permission, no object, and
// the mutation resolver re-verifies everything at execution time.
//
// Confirm copy, loading copy, and failure copy come from the
// server-composed object (definition.confirm / definition copy
// fields); the client only presents. Cache invalidation is declared
// by the controller definition (ComponentQuery keys), never guessed
// by the caller. A cancelled confirm resolves undefined and fires
// neither callback: cancelling is not a failure.
import type { ConfirmRequest } from '@yanyun/blocks-core';
import { refetchComponentQueries } from './ComponentQuery';

export interface AsyncControllerDefinition<Args, Result> {
  name: string;
  execute: (args: Args) => Promise<Result> | Result;
  // Return a confirm request to gate execution, or null to run
  // immediately. Copy is server-composed; presentation is injected.
  confirm?: (args: Args) => Omit<ConfirmRequest, 'onConfirm'> | null;
  // ComponentQuery keys to refetch after success.
  invalidates?: readonly string[] | ((args: Args, result: Result) => readonly string[]);
}

// Confirm presenter: blocks-core ConfirmFn plus a cancel report, so
// genAction() always settles. A plain ConfirmFn also satisfies this
// shape structurally except cancel then never settles -- hosts must
// wire onCancel (the RN Alert presenter in blocks/actions does).
export type AsyncConfirmFn = (req: ConfirmRequest & { onCancel: () => void }) => void;

export interface AsyncControllerOptions {
  confirm?: AsyncConfirmFn;
}

type Listener = () => void;

export class AsyncController<Args, Result> {
  readonly name: string;
  private readonly definition: AsyncControllerDefinition<Args, Result>;
  private readonly confirmFn?: AsyncConfirmFn;
  private args: Args | undefined;
  private hasArgs = false;
  private successHandlers: ((result: Result) => void)[] = [];
  private failureHandlers: ((error: unknown) => void)[] = [];
  private pending = false;
  private listeners = new Set<Listener>();

  constructor(
    definition: AsyncControllerDefinition<Args, Result>,
    options: AsyncControllerOptions = {},
  ) {
    this.definition = definition;
    this.name = definition.name;
    this.confirmFn = options.confirm;
  }

  setArgs(args: Args): this {
    this.args = args;
    this.hasArgs = true;
    return this;
  }

  onSuccess(handler: (result: Result) => void): this {
    this.successHandlers.push(handler);
    return this;
  }

  onFailure(handler: (error: unknown) => void): this {
    this.failureHandlers.push(handler);
    return this;
  }

  isPending(): boolean {
    return this.pending;
  }

  // Pending-state subscription for form/button hosts.
  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private setPending(pending: boolean): void {
    this.pending = pending;
    for (const listener of this.listeners) listener();
  }

  // Execution entry. Resolves the result, or undefined when the
  // confirm was cancelled; rejects on execution failure (after
  // onFailure handlers run).
  async genAction(): Promise<Result | undefined> {
    if (!this.hasArgs) {
      throw new Error(`AsyncController "${this.name}" genAction() called before setArgs()`);
    }
    const args = this.args as Args;
    const confirmRequest = this.definition.confirm?.(args) ?? null;
    if (confirmRequest) {
      if (!this.confirmFn) {
        throw new Error(`AsyncController "${this.name}" needs a confirm presenter`);
      }
      const confirmed = await new Promise<boolean>((resolve) => {
        this.confirmFn?.({
          ...confirmRequest,
          onConfirm: () => resolve(true),
          onCancel: () => resolve(false),
        });
      });
      if (!confirmed) return undefined;
    }
    this.setPending(true);
    try {
      const result = await this.definition.execute(args);
      const keys = typeof this.definition.invalidates === 'function'
        ? this.definition.invalidates(args, result)
        : this.definition.invalidates ?? [];
      if (keys.length > 0) await refetchComponentQueries(keys);
      for (const handler of this.successHandlers) handler(result);
      return result;
    } catch (error) {
      for (const handler of this.failureHandlers) handler(error);
      throw error;
    } finally {
      this.setPending(false);
    }
  }
}
