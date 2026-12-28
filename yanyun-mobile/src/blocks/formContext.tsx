// FormBlock runtime (mobile rewrite Phase 1): the FormBlockView
// owns one FormEngine (infra/form.ts) built from the server tree's
// field descriptors; field leaves read/write values through this
// context. The registry lets host handlers (ApplyTemplateAction)
// prefill the open form by formId without prop drilling through the
// block tree. Values are mechanism; every label/option/rule arrived
// in the tree.
import React, { createContext, useContext } from 'react';
import type { FormEngine, FormValue } from '../infra/form';

export interface FormRuntime {
  engine: FormEngine<Record<string, FormValue>, { ok: boolean; error?: string }>;
  values: Record<string, FormValue>;
  setValue: (key: string, value: FormValue) => void;
  error: (key: string) => string | null;
}

const FormContext = createContext<FormRuntime | null>(null);

export function FormProvider({ runtime, children }: {
  runtime: FormRuntime;
  children: React.ReactNode;
}) {
  return <FormContext.Provider value={runtime}>{children}</FormContext.Provider>;
}

export function useFormRuntime(): FormRuntime | null {
  return useContext(FormContext);
}

// A field renders only while its declared visibility rule holds
// (no rule = always). Evaluated against live values, so switching
// the type segmented swaps dungeon/size fields in place.
export function fieldVisible(
  runtime: FormRuntime | null,
  visibleWhenField: string | null | undefined,
  visibleWhenValues: readonly string[] | null | undefined,
): boolean {
  if (!visibleWhenField || !visibleWhenValues?.length) return true;
  const current = runtime?.values[visibleWhenField];
  return current != null && visibleWhenValues.includes(String(current));
}

interface RegisteredForm {
  setValue: (key: string, value: FormValue) => void;
}

const registry = new Map<string, RegisteredForm>();

export function registerFormRuntime(formId: string, form: RegisteredForm): () => void {
  registry.set(formId, form);
  return () => {
    if (registry.get(formId) === form) registry.delete(formId);
  };
}

// Prefill the open form (template application). Unknown formId is a
// no-op: the tree composed an entry for a form that is not open.
export function prefillForm(formId: string, values: Record<string, FormValue>): void {
  const form = registry.get(formId);
  if (!form) return;
  for (const [key, value] of Object.entries(values)) form.setValue(key, value);
}

// Submit landings by formId, registered by the host screen through
// the FormBlockView effect; the engine's AsyncController resolves
// the current landing at submit time.
type FormSubmit = (
  values: Record<string, FormValue>,
) => Promise<{ ok: boolean; error?: string }>;
const submitRegistry = new Map<string, FormSubmit>();

export function registerFormSubmit(formId: string, submit: FormSubmit): () => void {
  submitRegistry.set(formId, submit);
  return () => {
    if (submitRegistry.get(formId) === submit) submitRegistry.delete(formId);
  };
}

export async function submitRegisteredForm(
  formId: string,
  values: Record<string, FormValue>,
): Promise<{ ok: boolean; error?: string }> {
  const submit = submitRegistry.get(formId);
  if (!submit) return { ok: false };
  return submit(values);
}
