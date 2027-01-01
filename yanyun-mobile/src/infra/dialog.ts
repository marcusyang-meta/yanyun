// Dialog model (ruled): dialog is the container/host -- one dialog
// per session, owning presentation, scrim, and stacking. dialogPage
// is a page inside it with its own title/content/scroll; pages push
// and pop on a stack and can go back. No dialog-in-dialog, no two
// dialogs replacing each other.
//
// This file is the pure stack + bus; DialogHost.tsx is the RN shell.
// OpenDialogAction (vocabulary v5) carries a dialogId + title; the
// page content is resolved from the registry below, which surfaces
// register into as they migrate (Phase 1+). An unregistered id opens
// the host with its title and no body rather than crashing -- the
// server composing an entry the client cannot fill yet is a version
// skew to survive, not an error to throw.
import type { ReactNode } from 'react';

export interface DialogPage {
  id: string;
  title: string | null;
  content: ReactNode;
}

type Listener = (stack: readonly DialogPage[]) => void;
export type DialogParams = Record<string, string | number | boolean | null>;
type PageFactory = (title: string | null, params?: DialogParams) => ReactNode;

let stack: DialogPage[] = [];
const listeners = new Set<Listener>();
const pageFactories = new Map<string, PageFactory>();

function emit(): void {
  for (const listener of listeners) listener(stack);
}

export function dialogStack(): readonly DialogPage[] {
  return stack;
}

// Every push, pop or close replaces the stack. Even reopening the same
// form id is a new visit that an earlier request must not dismiss.
export function captureDialogVisit(): () => boolean {
  const visit = stack;
  return () => stack === visit;
}

export function subscribeDialog(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Register the content factory for a server-named dialogPage.
// Returns an unregister function for screen unmount.
export function registerDialogPage(id: string, factory: PageFactory): () => void {
  pageFactories.set(id, factory);
  return () => {
    if (pageFactories.get(id) === factory) pageFactories.delete(id);
  };
}

export function hasDialogPage(id: string): boolean {
  return pageFactories.has(id);
}

// Open the dialog at a page, or push a page onto the open dialog.
export function openDialogPage(page: DialogPage): void {
  stack = [...stack, page];
  emit();
}

// Open by server dialogId (OpenDialogAction landing). Params carry
// host-side context the tree cannot (e.g. the seat a JoinAction
// named); the factory decides what to render from them.
export function openDialogById(
  dialogId: string,
  title: string | null,
  params?: DialogParams,
): void {
  const factory = pageFactories.get(dialogId);
  openDialogPage({ id: dialogId, title, content: factory ? factory(title, params) : null });
}

// Pop one page; popping the last page closes the dialog.
export function popDialogPage(): void {
  if (stack.length === 0) return;
  stack = stack.slice(0, -1);
  emit();
}

// Close the whole dialog (CloseDialogAction landing).
export function closeDialog(): void {
  if (stack.length === 0) return;
  stack = [];
  emit();
}
