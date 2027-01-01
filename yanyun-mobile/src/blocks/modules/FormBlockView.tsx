import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ReactNode } from 'react';
import { useFragment } from 'react-relay';
import {
  FormNode1Fragment, FormNode2Fragment,
} from '../fragments';
import type {
  ActionHandlers, fragments_FormNode1$key, fragments_FormNode2$key,
} from '@yanyun/blocks-core';
import { BlockLeafView, BlockNode2View } from '../BlockRenderer';
import { AsyncController } from '../../infra/AsyncController';
import { FormEngine, type FormField, type FormValue } from '../../infra/form';
import { captureDialogVisit, closeDialog } from '../../infra/dialog';
import {
  FormProvider, registerFormRuntime, registerFormSubmit, submitRegisteredForm,
  type FormRuntime,
} from '../formContext';
import { AccentFill } from '../../components/ui';
import type { Palette } from '../../theme';
import { useStyles } from '../../appearance';

// FormBlock renderer (vocabulary v6): builds the form engine from
// the tree's field descriptors, renders field children through the
// next match layer, and submits through an AsyncController whose
// landing is the host's submitForm handler (formId -> known
// mutation). Validation copy and submit/cancel labels are the
// tree's; a failed submit shows the host-returned error verbatim.

interface FieldDescriptor {
  fieldKey?: string | null;
  initialValue?: string | null;
  initialOn?: boolean | null;
  kind?: string | null;
  required?: boolean | null;
  requiredMessage?: string | null;
}

// startTime wheel seed when the tree sends none: today 20:00 local
// (the create form's historical default; mechanism, not copy).
function defaultStartEpoch(): string {
  const d = new Date();
  d.setHours(20, 0, 0, 0);
  return String(Math.floor(d.getTime() / 1000));
}

function fieldsFrom(children: readonly FieldDescriptor[]): FormField[] {
  const fields: FormField[] = [];
  for (const child of children) {
    if (!child.fieldKey) continue;
    const initial: FormValue = child.initialOn != null
      ? child.initialOn
      : child.initialValue ?? (child.kind === 'startTime' ? defaultStartEpoch() : '');
    fields.push({
      key: child.fieldKey,
      initialValue: initial,
      rule: child.required
        ? { required: true, messages: { required: child.requiredMessage ?? '' } }
        : undefined,
    });
  }
  return fields;
}

function FormView({ formId, submitLabel, cancelLabel, handlers, descriptors, children }: {
  formId: string;
  submitLabel: string;
  cancelLabel: string;
  handlers: ActionHandlers;
  descriptors: readonly FieldDescriptor[];
  children: ReactNode;
}) {
  const s = useStyles(createStyles);
  const [, setTick] = useState(0);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!handlers.submitForm) return undefined;
    const submitForm = handlers.submitForm;
    return registerFormSubmit(formId, (values) => submitForm(formId, values));
  }, [handlers, formId]);

  const [engine] = useState(() => new FormEngine<Record<string, FormValue>, { ok: boolean; error?: string }>({
    fields: fieldsFrom(descriptors),
    submit: new AsyncController<Record<string, FormValue>, { ok: boolean; error?: string }>({
      name: `form:${formId}`,
      execute: (values) => submitRegisteredForm(formId, values),
    }),
    collectArgs: (values) => values,
  }));

  const runtime: FormRuntime = {
    engine,
    values: engine.allValues(),
    setValue: (key, value) => {
      engine.setValue(key, value);
      setTick((t) => t + 1);
    },
    error: (key) => engine.error(key),
  };
  const runtimeRef = useRef(runtime);
  useEffect(() => { runtimeRef.current = runtime; });

  useEffect(
    () => registerFormRuntime(formId, {
      setValue: (key, value) => runtimeRef.current.setValue(key, value),
    }),
    [formId],
  );

  const onSubmit = async () => {
    if (busy) return;
    setNotice('');
    setBusy(true);
    try {
      const isCurrent = captureDialogVisit();
      const result = await engine.submit();
      if (!isCurrent()) return;
      if (result === undefined) {
        // Validation blocked: surface the first field error.
        const firstError = descriptors
          .map((d) => (d.fieldKey ? engine.error(d.fieldKey) : null))
          .find((e) => e);
        if (firstError) setNotice(firstError);
        setTick((t) => t + 1);
        return;
      }
      if (!result.ok) {
        setNotice(result.error ?? '');
        return;
      }
      closeDialog();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : '');
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormProvider runtime={runtime}>
      <View>
        {children}
        {!!notice && <Text style={s.notice}>{notice}</Text>}
        <View style={s.btns}>
          <Pressable style={s.cancelBtn} onPress={closeDialog}>
            <Text style={s.cancelText}>{cancelLabel}</Text>
          </Pressable>
          <Pressable
            style={[s.submitBtn, busy && { opacity: 0.6 }]}
            onPress={() => { void onSubmit(); }}
            disabled={busy}
          >
            <AccentFill />
            <Text style={s.submitText}>{submitLabel}</Text>
          </Pressable>
        </View>
      </View>
    </FormProvider>
  );
}

export function FormNode1View(props: {
  FormNode1: fragments_FormNode1$key;
  handlers: ActionHandlers;
}) {
  const data = useFragment(FormNode1Fragment, props.FormNode1);
  return (
    <FormView
      formId={data.formId}
      submitLabel={data.submitLabel}
      cancelLabel={data.cancelLabel}
      handlers={props.handlers}
      descriptors={data.children}
    >
      {data.children.map((child, i) => (
        <BlockNode2View key={i} block={child} handlers={props.handlers} />
      ))}
    </FormView>
  );
}

export function FormNode2View(props: {
  FormNode2: fragments_FormNode2$key;
  handlers: ActionHandlers;
}) {
  const data = useFragment(FormNode2Fragment, props.FormNode2);
  return (
    <FormView
      formId={data.formId}
      submitLabel={data.submitLabel}
      cancelLabel={data.cancelLabel}
      handlers={props.handlers}
      descriptors={data.children}
    >
      {data.children.map((child, i) => (
        <BlockLeafView key={i} block={child} handlers={props.handlers} />
      ))}
    </FormView>
  );
}

const createStyles = (theme: Palette) => StyleSheet.create({
  notice: { color: theme.danger, fontSize: 13, marginTop: 12 },
  btns: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 18 },
  cancelBtn: {
    minHeight: 44, justifyContent: 'center',
    paddingVertical: 10, paddingHorizontal: 20, borderRadius: 10,
    borderWidth: 1, borderColor: theme.borderControl, backgroundColor: theme.card,
  },
  cancelText: { color: theme.text, fontSize: 14, fontWeight: '600' },
  submitBtn: {
    position: 'relative', overflow: 'hidden', minHeight: 44, justifyContent: 'center',
    paddingVertical: 10, paddingHorizontal: 22,
    borderRadius: 10, borderWidth: 1, borderColor: theme.accent,
  },
  submitText: { color: theme.onAccent, fontSize: 14, fontWeight: '600' },
});
