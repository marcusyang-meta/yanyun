import { Alert, Share } from 'react-native';
import { router } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { dispatchAction as dispatchActionCore, useActionData } from '@yanyun/blocks-core';
import type { ActionHandlers, BlockActionData, ConfirmFn } from '@yanyun/blocks-core';
import { AsyncController } from '../infra/AsyncController';
import { closeDialog, openDialogById } from '../infra/dialog';

// RN binding: core dispatch logic is in core/actions (platform-neutral);
// this file injects RN's confirm presentation (Alert) and the host
// landings for vocabulary v5 generic actions. Types and the hook
// re-export the core definitions (single source of truth).
export type { ActionHandlers } from '@yanyun/blocks-core';
export type { BlockActionData } from '@yanyun/blocks-core';
export { useActionData };

const alertConfirm: ConfirmFn = ({ title, message, okLabel, cancelLabel, destructive, onConfirm }) => {
  Alert.alert(title, message, [
    { text: cancelLabel, style: 'cancel' },
    { text: okLabel, style: destructive ? 'destructive' : 'default', onPress: onConfirm },
  ]);
};

// Generic-action host landings. Screen-provided handlers win over
// these defaults; an unknown route name is ignored safely (the
// server composing a route this client does not know is version
// skew, not a crash).
const defaultGenericHandlers: Partial<ActionHandlers> = {
  navigateRoute: ({ route, slug, id }) => {
    if (route === 'guild' && slug) router.push(`/guild/${slug}`);
    else if (route === 'guildAdmin' && slug) router.push(`/guild/${slug}/admin`);
    else if (route === 'grouping' && slug && id) router.push(`/guild/${slug}/grouping/${id}`);
    else if (route === 'profile') router.push('/profile');
    else if (route === 'create') router.push('/create');
    else if (route === 'feedback') router.push('/feedback');
    else if (route === 'home') router.push('/');
  },
  openDialog: ({ dialogId, title }) => openDialogById(dialogId, title),
  closeDialog: () => closeDialog(),
  share: ({ text, url }) => {
    void Share.share(url ? { message: text, url } : { message: text }).catch(() => undefined);
  },
  copyText: ({ text }) => {
    void Clipboard.setStringAsync(text).catch(() => undefined);
  },
};

// Existing grouping actions ride the AsyncController framework via
// this adapter (Phase 0): behavior is the core dispatch, unchanged,
// including confirm presentation from the action object.
export function dispatchAction(action: BlockActionData | null | undefined, handlers: ActionHandlers): void {
  if (!action) return;
  const merged: ActionHandlers = { ...defaultGenericHandlers, ...handlers };
  const controller = new AsyncController<BlockActionData, void>({
    name: `block-action:${action.__typename}`,
    execute: (a) => dispatchActionCore(a, merged, alertConfirm),
  });
  void controller.setArgs(action).genAction().catch(() => undefined);
}
