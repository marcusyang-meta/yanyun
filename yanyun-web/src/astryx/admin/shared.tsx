// Shared atoms for the Astryx guild-admin tabs: the mutation runner
// (success refetches the admin route query, failure surfaces the
// backend-localized payload error in the page notice — the Relay
// useAdminMutation contract), section cards, two-step confirm and
// save buttons, and text downloads. Every string rendered here
// arrives from backend copy fields via props.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack';
import { Heading, Text } from '@astryxdesign/core/Text';
import type { OperationName } from '../../lib/graphql';
import { runMutation, type Notice, type Rec } from '../guild/common';

export type { Rec };

export interface AdminCtx {
  slug: string;
  /** The GuildAdmin fragment payload: data + copy fields together. */
  data: Rec;
  /** Same payload read as copy (admin* label fields). */
  text: Rec;
  confirmLabel: string;
  cancelLabel: string;
  unknownError: string;
  refresh: () => void;
  show: (status: Notice['status'], title: string) => void;
}

/**
 * Run an admin mutation: ok refetches the route query (and shows the
 * optional backend success copy); failure shows the payload error.
 * Returns the normalized result for callers that need the payload.
 */
export async function runAdmin(
  ctx: AdminCtx,
  name: OperationName,
  variables: Record<string, unknown>,
  payloadKey: string,
  successText?: string,
) {
  const res = await runMutation(name, variables, payloadKey);
  if (res.ok) {
    if (successText) ctx.show('success', successText);
    ctx.refresh();
  } else {
    ctx.show('error', res.error || ctx.unknownError);
  }
  return res;
}

export function AdminSection({ title, subtitle, action, children }: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card padding={5} elevation="low">
      <VStack gap={4}>
        <HStack gap={3} vAlign="center">
          <StackItem size="fill">
            <VStack gap={0}>
              <Heading level={2}>{title}</Heading>
              {subtitle ? <Text color="secondary">{subtitle}</Text> : null}
            </VStack>
          </StackItem>
          {action}
        </HStack>
        {children}
      </VStack>
    </Card>
  );
}

/** Label/value row for read-only admin facts. */
export function FactRow({ label, value }: { label: string; value?: ReactNode }) {
  if (value === null || value === undefined || value === '') return null;
  return (
    <HStack gap={3} vAlign="center">
      <StackItem size="fill">
        <Text color="secondary">{label}</Text>
      </StackItem>
      {typeof value === 'string' || typeof value === 'number'
        ? <Text weight="semibold">{value}</Text>
        : value}
    </HStack>
  );
}

/** Save button with the transient saved state (backend copy pair). */
export function SaveButton({ label, savedLabel, onSave, isDisabled }: {
  label: string;
  savedLabel: string;
  onSave: () => void;
  isDisabled?: boolean;
}) {
  const [saved, setSaved] = useState(false);
  const timer = useRef<number | null>(null);
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);
  return (
    <HStack gap={0} hAlign="start">
      <Button
        label={saved ? savedLabel : label}
        variant="primary"
        size="md"
        isDisabled={isDisabled}
        onClick={() => {
          onSave();
          setSaved(true);
          if (timer.current) window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => setSaved(false), 1600);
        }}
      />
    </HStack>
  );
}

// Two-step destructive button: first click arms, second confirms —
// the app never uses native confirm() (production disposition).
export function ConfirmButton({ label, confirmLabel, onConfirm, isDisabled }: {
  label: string;
  confirmLabel: string;
  onConfirm: () => void;
  isDisabled?: boolean;
}) {
  const [armed, setArmed] = useState(false);
  const timer = useRef<number | null>(null);
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);
  return (
    <Button
      label={armed ? confirmLabel : label}
      variant={armed ? 'primary' : 'ghost'}
      size="md"
      isDisabled={isDisabled}
      onClick={() => {
        if (armed) {
          setArmed(false);
          onConfirm();
        } else {
          setArmed(true);
          if (timer.current) window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => setArmed(false), 2600);
        }
      }}
    />
  );
}

/** Download a text payload (CSV / JSON export) as a file. */
export function downloadText(filename: string, text: string, type = 'text/plain; charset=utf-8') {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
