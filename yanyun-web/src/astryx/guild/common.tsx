// Shared helpers for the Astryx guild/car surfaces: mutation runner,
// notice banner (the toast replacement — backend copy only), confirm
// and form dialogs, clipboard/share flows, UTC availability slot
// conversion, and the guild live-push refetch hook. Every string
// rendered here arrives from backend copy fields via props.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Dialog } from '@astryxdesign/core/Dialog';
import { Selector } from '@astryxdesign/core/Selector';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Heading, Text } from '@astryxdesign/core/Text';
import { executeOperation, type OperationName } from '../../lib/graphql';
import { fill } from '../../lib/format';
import { browserShareImageDeps, runShareImage, shareImageFileName } from '../../lib/shareImage';
import { hostGuildSlug } from '../../lib/hostGuild';

/** Loose GraphQL payload record; copy fields are read by name. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Rec = Record<string, any>;

/** In-app base path for a guild: '' on its own subdomain, else /slug. */
export function guildBase(slug: string): string {
  return hostGuildSlug() === slug ? '' : `/${slug}`;
}

export interface MutationResult {
  ok: boolean;
  error: string | null;
  payload: Rec | null;
}

/**
 * Run a catalogued mutation and normalize its { ok, error } payload.
 * Transport failures resolve as ok=false with the error message, so
 * callers have one failure path (the Relay onCompleted/onError pair
 * this replaces).
 */
export async function runMutation(
  name: OperationName,
  variables: Record<string, unknown>,
  payloadKey: string,
): Promise<MutationResult> {
  try {
    const data = await executeOperation<Rec>(name, variables);
    const payload = (data?.[payloadKey] ?? null) as Rec | null;
    return {
      ok: payload?.ok === true,
      error: (payload?.error as string | null) ?? null,
      payload,
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e), payload: null };
  }
}

export interface Notice {
  status: 'success' | 'error' | 'info';
  title: string;
}

/** One notice slot per surface; show() replaces, auto-clears success. */
export function useNotice() {
  const [notice, setNotice] = useState<Notice | null>(null);
  const timer = useRef<number | null>(null);
  const show = useCallback((status: Notice['status'], title: string) => {
    if (!title) return;
    setNotice({ status, title });
    if (timer.current) window.clearTimeout(timer.current);
    if (status !== 'error') {
      timer.current = window.setTimeout(() => setNotice(null), 4000);
    }
  }, []);
  const clear = useCallback(() => setNotice(null), []);
  return { notice, show, clear };
}

export function NoticeBanner({ notice }: { notice: Notice | null }) {
  if (!notice) return null;
  return <Banner status={notice.status} title={notice.title} />;
}

/** Failure notice from a backend *FailedTemplate + error/unknown copy. */
export function failureText(template: string | undefined, error: string | null, unknown: string): string {
  if (template) return fill(template, { error: error || unknown });
  return error || unknown;
}

/** Backend text with line breaks preserved (announcements, recaps). */
export function MultilineText({ text, color }: { text: string; color?: 'secondary' }) {
  const lines = text.split('\n');
  return (
    <VStack gap={0}>
      {lines.map((line, i) => (
        <Text key={i} color={color}>{line || ' '}</Text>
      ))}
    </VStack>
  );
}

/** Locked/premium surface card: title + body are backend-composed. */
export function LockedCard({ title, body }: { title?: string; body?: string }) {
  if (!title && !body) return null;
  return (
    <Card padding={5} elevation="low">
      <VStack gap={2}>
        {title ? <Heading level={3}>{title}</Heading> : null}
        {body ? <Text color="secondary">{body}</Text> : null}
      </VStack>
    </Card>
  );
}

/** Astryx Dialog shell with a backend-copy title and footer actions. */
export function FormDialog({ isOpen, onClose, title, children, footer, width = 560 }: {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
}) {
  return (
    <Dialog
      isOpen={isOpen}
      onOpenChange={(open) => { if (!open) onClose(); }}
      width={width}
      padding={5}
      aria-label={title}
    >
      <div className="dialog-shell">
        <Heading level={2}>{title}</Heading>
        <div className="dialog-scroll">{children}</div>
        {footer}
      </div>
    </Dialog>
  );
}

/** Confirmation dialog; all copy is backend-served. */
export function ConfirmDialog({ isOpen, title, message, okLabel, cancelLabel, busy, onOk, onCancel }: {
  isOpen: boolean;
  title: string;
  message: string;
  okLabel: string;
  cancelLabel: string;
  busy?: boolean;
  onOk: () => void;
  onCancel: () => void;
}) {
  return (
    <FormDialog
      isOpen={isOpen}
      onClose={onCancel}
      title={title}
      width={440}
      footer={(
        <HStack gap={2} hAlign="end">
          <Button label={cancelLabel} variant="ghost" size="md" isDisabled={busy} onClick={onCancel} />
          <Button
            label={okLabel}
            variant="primary"
            size="md"
            isDisabled={busy}
            isLoading={busy}
            onClick={onOk}
          />
        </HStack>
      )}
    >
      <Text color="secondary">{message}</Text>
    </FormDialog>
  );
}

/** Controlled single-select field over backend-labelled options. */
export function SelectField({ label, value, options, onChange, isDisabled, isLabelHidden }: {
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
  isDisabled?: boolean;
  isLabelHidden?: boolean;
}) {
  return (
    <Selector
      label={label}
      isLabelHidden={isLabelHidden}
      value={value}
      options={options}
      size="md"
      isDisabled={isDisabled}
      onChange={(next) => { if (next != null) onChange(next); }}
    />
  );
}

/** Copy text to the clipboard; resolves false when unavailable. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    throw new Error('no clipboard');
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

/**
 * Share a server-composed card image (native share / clipboard image /
 * download+link fallback, lib/shareImage) and report through the
 * surface's backend copy.
 */
export async function shareCardImage(args: {
  imageUrl: string;
  shareText: string;
  linkUrl: string;
  copiedText: string;
  savedText: string;
  failedText: string;
  manualText: string;
  show: (status: Notice['status'], title: string) => void;
}): Promise<void> {
  const result = await runShareImage(browserShareImageDeps(), {
    imageUrl: args.imageUrl,
    fileName: shareImageFileName(args.imageUrl),
    shareText: args.shareText,
    linkUrl: args.linkUrl,
  });
  if (result.kind === 'clipboard') args.show('success', args.copiedText);
  else if (result.kind === 'fallback') {
    args.show(result.copied ? 'success' : 'error', result.copied ? args.savedText : args.manualText);
  } else if (result.kind === 'failed') args.show('error', args.failedText);
}

/* ---------- Availability slots (UTC wire shape, local editing) ----------
 * Slots travel as UTC weekday/minutes and are edited in the viewer's
 * local timezone: conversion anchors on the current week's Sunday and
 * maps a local (weekday, minutes) window to its UTC twin (and back).
 * A window crossing a UTC day boundary clamps to that day's 24:00.
 * Same conversion as the production AvailabilityEditor. */

export interface UtcSlot { weekday: number; startMinute: number; endMinute: number }
export interface LocalSlot { weekday: number; start: string; end: string }

function refSunday(): Date {
  const n = new Date();
  const d = new Date(n.getFullYear(), n.getMonth(), n.getDate());
  d.setDate(d.getDate() - d.getDay());
  return d;
}

const hhmm = (mins: number) => `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
const parseHhmm = (v: string) => {
  const [h, m] = v.split(':').map((x) => parseInt(x, 10) || 0);
  return h * 60 + m;
};

export function utcToLocal(slot: UtcSlot): LocalSlot {
  const base = refSunday();
  const y = base.getFullYear();
  const m = base.getMonth();
  const d = base.getDate();
  const start = new Date(Date.UTC(y, m, d + slot.weekday, 0, slot.startMinute));
  const end = new Date(Date.UTC(y, m, d + slot.weekday, 0, slot.endMinute));
  return {
    weekday: start.getDay(),
    start: hhmm(start.getHours() * 60 + start.getMinutes()),
    end: hhmm(end.getHours() * 60 + end.getMinutes()),
  };
}

export function localToUtc(slot: LocalSlot): UtcSlot {
  const base = refSunday();
  const start = new Date(base);
  start.setDate(base.getDate() + slot.weekday);
  start.setMinutes(parseHhmm(slot.start), 0, 0);
  const end = new Date(base);
  end.setDate(base.getDate() + slot.weekday);
  end.setMinutes(parseHhmm(slot.end), 0, 0);
  if (end <= start) end.setDate(end.getDate() + 1);
  const startUtcMin = start.getUTCHours() * 60 + start.getUTCMinutes();
  const endUtcMinRaw = end.getUTCHours() * 60 + end.getUTCMinutes();
  const endMinute = end.getUTCDay() === start.getUTCDay() && endUtcMinRaw > startUtcMin
    ? endUtcMinRaw
    : 1440;
  return { weekday: start.getUTCDay(), startMinute: startUtcMin, endMinute };
}

/* ---------- Guild live push ----------
 * Same-origin WS /ws/guild/:slug; events carry only
 * {slug, groupingId, kind} — on an event the surface refetches its
 * query (resolvers stay the source of truth). Reconnects with
 * backoff; a reconnect after the first connect refetches once to
 * resync. If the channel is unavailable the page keeps working off
 * own-mutation refetches. (Replaces lib/guildLive, which is bound to
 * the Relay environment.) */

export function useGuildLiveRefetch(slug: string, refetch: () => void): void {
  const refetchRef = useRef(refetch);
  useEffect(() => {
    refetchRef.current = refetch;
  }, [refetch]);
  useEffect(() => {
    if (!slug || typeof WebSocket === 'undefined') return undefined;
    let closed = false;
    let ws: WebSocket | null = null;
    let attempts = 0;
    let everOpened = false;
    let reconnectTimer: number | null = null;
    let pingTimer: number | null = null;

    const connect = () => {
      if (closed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      try {
        ws = new WebSocket(`${proto}//${window.location.host}/ws/guild/${encodeURIComponent(slug)}`);
      } catch {
        schedule();
        return;
      }
      ws.addEventListener('open', () => {
        attempts = 0;
        if (pingTimer) window.clearInterval(pingTimer);
        pingTimer = window.setInterval(() => {
          try {
            if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'ping' }));
          } catch { /* ignore */ }
        }, 30000);
        if (everOpened) refetchRef.current();
        everOpened = true;
      });
      ws.addEventListener('message', (msg) => {
        try {
          const d = JSON.parse(String(msg.data)) as Rec;
          if (d.type === 'grouping-changed' && d.slug === slug) refetchRef.current();
        } catch { /* ignore malformed messages */ }
      });
      const onDead = () => {
        if (pingTimer) window.clearInterval(pingTimer);
        pingTimer = null;
        schedule();
      };
      ws.addEventListener('close', onDead);
      ws.addEventListener('error', () => { try { ws?.close(); } catch { /* ignore */ } });
    };
    const schedule = () => {
      if (closed || reconnectTimer != null) return;
      const base = Math.min(1000 * 2 ** attempts, 30000);
      const delay = base * (0.75 + Math.random() * 0.5);
      attempts += 1;
      reconnectTimer = window.setTimeout(() => {
        reconnectTimer = null;
        connect();
      }, delay);
    };
    connect();
    return () => {
      closed = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (pingTimer) window.clearInterval(pingTimer);
      try { ws?.close(); } catch { /* ignore */ }
    };
  }, [slug]);
}
