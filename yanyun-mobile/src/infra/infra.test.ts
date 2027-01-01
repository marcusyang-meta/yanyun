// App-infra framework behavior (mobile rewrite Phase 0): the three
// classes' contracts, dialog stack, form engine, and telemetry
// counter. Pure logic only -- Relay documents are covered by the
// existing relay.test.ts and the compiler drift gate.
import { describe, it, expect, vi } from 'vitest';
import { AsyncController } from './AsyncController';
import {
  componentQueryKey, registerComponentRefetch, refetchComponentQueries,
  setComponentQueryFrozen, isComponentQueryFrozen,
} from './ComponentQuery';
import {
  openDialogPage, openDialogById, popDialogPage, closeDialog,
  captureDialogVisit, registerDialogPage, dialogStack,
} from './dialog';
import { FormEngine } from './form';
import {
  countFallbackHit, countUnknownHit, blocksTelemetrySnapshot, resetBlocksTelemetry,
} from './blocksTelemetry';

describe('AsyncController', () => {
  it('runs setArgs().onSuccess().genAction() and returns the result', async () => {
    const seen: number[] = [];
    const controller = new AsyncController<{ n: number }, number>({
      name: 'double',
      execute: ({ n }) => n * 2,
    });
    const result = await controller
      .setArgs({ n: 21 })
      .onSuccess((r) => seen.push(r))
      .genAction();
    expect(result).toBe(42);
    expect(seen).toEqual([42]);
    expect(controller.isPending()).toBe(false);
  });

  it('fires onFailure and rethrows on execution failure', async () => {
    const failures: unknown[] = [];
    const controller = new AsyncController<null, never>({
      name: 'boom',
      execute: () => { throw new Error('nope'); },
    });
    await expect(controller.setArgs(null).onFailure((e) => failures.push(e)).genAction())
      .rejects.toThrow('nope');
    expect(failures).toHaveLength(1);
  });

  it('gates on confirm: cancel resolves undefined, fires neither callback', async () => {
    const execute = vi.fn(() => 'done');
    const onSuccess = vi.fn();
    const onFailure = vi.fn();
    const controller = new AsyncController<null, string>({
      name: 'guarded',
      execute,
      confirm: () => ({
        title: 't', message: 'm', okLabel: 'ok', cancelLabel: 'cancel', destructive: false,
      }),
    }, { confirm: (req) => req.onCancel() });
    const result = await controller.setArgs(null).onSuccess(onSuccess).onFailure(onFailure).genAction();
    expect(result).toBeUndefined();
    expect(execute).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
    expect(onFailure).not.toHaveBeenCalled();
  });

  it('runs after confirm and refetches declared invalidations', async () => {
    const refetch = vi.fn(async () => undefined);
    const unregister = registerComponentRefetch('test-component|[]', refetch);
    try {
      const controller = new AsyncController<null, string>({
        name: 'guarded-ok',
        execute: () => 'done',
        confirm: () => ({
          title: 't', message: 'm', okLabel: 'ok', cancelLabel: 'cancel', destructive: true,
        }),
        invalidates: ['test-component|[]'],
      }, { confirm: (req) => req.onConfirm() });
      await expect(controller.setArgs(null).genAction()).resolves.toBe('done');
      expect(refetch).toHaveBeenCalledTimes(1);
    } finally {
      unregister();
    }
  });

  it('rejects genAction before setArgs', async () => {
    const controller = new AsyncController<null, void>({ name: 'unset', execute: () => undefined });
    await expect(controller.genAction()).rejects.toThrow('before setArgs');
  });
});

describe('ComponentQuery registry', () => {
  it('builds stable keys regardless of variable order', () => {
    expect(componentQueryKey('c', { a: 1, b: 2 })).toBe(componentQueryKey('c', { b: 2, a: 1 }));
    expect(componentQueryKey('c', { a: 1 })).not.toBe(componentQueryKey('c', { a: 2 }));
  });

  it('refetches mounted, skips frozen, reports unmounted', async () => {
    const refetch = vi.fn(async () => undefined);
    const unregister = registerComponentRefetch('mounted|[]', refetch);
    const unregisterFrozen = registerComponentRefetch('frozen|[]', refetch);
    setComponentQueryFrozen('frozen|[]', true);
    try {
      const report = await refetchComponentQueries(['mounted|[]', 'frozen|[]', 'ghost|[]']);
      expect(report.refetched).toEqual(['mounted|[]']);
      expect(report.skippedFrozen).toEqual(['frozen|[]']);
      expect(report.notMounted).toEqual(['ghost|[]']);
      expect(refetch).toHaveBeenCalledTimes(1);
    } finally {
      setComponentQueryFrozen('frozen|[]', false);
      unregister();
      unregisterFrozen();
    }
  });
});

describe('dialog stack', () => {
  it('keeps a new visit open when an earlier submit finishes', async () => {
    closeDialog();
    openDialogById('grouping-create', null);
    const isCurrent = captureDialogVisit();
    const pending = Promise.resolve().then(() => { if (isCurrent()) closeDialog(); });
    closeDialog();
    openDialogById('grouping-create', null);
    const reopened = captureDialogVisit();
    await pending;
    expect(isCurrent()).toBe(false);
    expect(reopened()).toBe(true);
    expect(dialogStack()).toHaveLength(1);
    closeDialog();
  });

  it('pushes, pops, and closes as one dialog with pages', () => {
    closeDialog();
    openDialogPage({ id: 'a', title: 'A', content: null });
    openDialogPage({ id: 'b', title: 'B', content: null });
    expect(dialogStack().map((p) => p.id)).toEqual(['a', 'b']);
    popDialogPage();
    expect(dialogStack().map((p) => p.id)).toEqual(['a']);
    closeDialog();
    expect(dialogStack()).toEqual([]);
    popDialogPage();
    expect(dialogStack()).toEqual([]);
  });

  it('opens by server id through the registry, unknown id still opens', () => {
    closeDialog();
    registerDialogPage('known', (title) => `content:${title}`);
    openDialogById('known', 'T');
    expect(dialogStack()[0].content).toBe('content:T');
    openDialogById('unknown-id', null);
    expect(dialogStack()[1].content).toBeNull();
    closeDialog();
  });
});

describe('FormEngine', () => {
  function makeForm() {
    const submit = new AsyncController<{ name: string }, string>({
      name: 'submit-form',
      execute: ({ name }) => `saved:${name}`,
    });
    return new FormEngine({
      fields: [
        {
          key: 'name', initialValue: '',
          rule: { required: true, maxLength: 4, messages: { required: 'req', maxLength: 'long' } },
        },
        { key: 'count', initialValue: 1, rule: { min: 1, max: 5, messages: { max: 'big' } } },
      ],
      submit,
      collectArgs: (values) => ({ name: String(values.name) }),
      freezeComponentKey: 'form-component|[]',
    });
  }

  it('validates server-declared rules with server copy', async () => {
    const form = makeForm();
    expect(isComponentQueryFrozen('form-component|[]')).toBe(true);
    expect(await form.submit()).toBeUndefined();
    expect(form.error('name')).toBe('req');
    form.setValue('name', 'toolong');
    expect(form.error('name')).toBe('long');
    form.setValue('name', 'ok');
    form.setValue('count', 9);
    expect(form.error('count')).toBe('big');
    form.setValue('count', 3);
    await expect(form.submit()).resolves.toBe('saved:ok');
    form.dispose();
    expect(isComponentQueryFrozen('form-component|[]')).toBe(false);
  });

  it('keeps touched values across a server field refresh', () => {
    const form = makeForm();
    form.setValue('name', 'mine');
    form.applyServerFields([
      { key: 'name', initialValue: 'server' },
      { key: 'count', initialValue: 4 },
    ]);
    expect(form.value('name')).toBe('mine');
    expect(form.value('count')).toBe(4);
    form.dispose();
  });
});

describe('blocks telemetry', () => {
  it('counts fallback and unknown hits locally', () => {
    resetBlocksTelemetry();
    countFallbackHit();
    countFallbackHit();
    countUnknownHit();
    const snap = blocksTelemetrySnapshot();
    expect(snap.fallbackHits).toBe(2);
    expect(snap.unknownHits).toBe(1);
    expect(snap.blocksVersion).toBe(8);
    resetBlocksTelemetry();
  });
});
