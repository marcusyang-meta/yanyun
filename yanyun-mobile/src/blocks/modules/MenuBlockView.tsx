import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFragment } from 'react-relay';
import { MenuNode1Fragment, MenuNode2Fragment } from '../fragments';
import type {
  ActionHandlers, fragments_MenuNode1$key, fragments_MenuNode2$key,
} from '@yanyun/blocks-core';
import { BlockLeafView, BlockNode2View } from '../BlockRenderer';
import { useBlockStyles } from './styles';
import { useTheme } from '../../appearance';
import type { Palette } from '../../theme';

// Vocabulary v8 overflow menu: one compact trigger (server label)
// opens a bottom sheet listing the collapsed secondary actions as
// full-width rows. Tapping a row closes the sheet, then dispatches
// through the same handlers (wrapped so every landing closes first).
function useMenuSheet(label: string, handlers: ActionHandlers) {
  const bs = useBlockStyles();
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const wrapped: ActionHandlers = { ...handlers };
  for (const [key, value] of Object.entries(handlers)) {
    if (typeof value === 'function') {
      (wrapped as unknown as Record<string, unknown>)[key] = (...args: unknown[]) => {
        setOpen(false);
        (value as (...a: unknown[]) => void)(...args);
      };
    }
  }
  const trigger = (
    <Pressable
      style={bs.btnCompact}
      onPress={() => setOpen(true)}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Text style={bs.btnCompactText} numberOfLines={1}>{'\u22EF'}</Text>
    </Pressable>
  );
  const sheet = (children: React.ReactNode) => (
    <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
      <Pressable style={sheetStyles(theme).backdrop} onPress={() => setOpen(false)}>
        <Pressable style={sheetStyles(theme).sheet} onPress={() => {}}>
          <View style={sheetStyles(theme).grabber} />
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  );
  return { trigger, sheet, wrapped };
}

const sheetStyles = (theme: Palette) => StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: theme.card, borderTopLeftRadius: 18, borderTopRightRadius: 18,
    paddingHorizontal: 16, paddingTop: 10, paddingBottom: 28,
  },
  grabber: {
    alignSelf: 'center', width: 38, height: 4, borderRadius: 2,
    backgroundColor: theme.borderControl, marginBottom: 8,
  },
});

export function MenuNode2View(props: {
  MenuNode2: fragments_MenuNode2$key;
  handlers: ActionHandlers;
}) {
  const data = useFragment(MenuNode2Fragment, props.MenuNode2);
  const { trigger, sheet, wrapped } = useMenuSheet(data.label, props.handlers);
  return (
    <>
      {trigger}
      {sheet(data.children.map((child, i) => (
        <BlockLeafView key={i} block={child} handlers={wrapped} />
      )))}
    </>
  );
}

export function MenuNode1View(props: {
  MenuNode1: fragments_MenuNode1$key;
  handlers: ActionHandlers;
}) {
  const data = useFragment(MenuNode1Fragment, props.MenuNode1);
  const { trigger, sheet, wrapped } = useMenuSheet(data.label, props.handlers);
  return (
    <>
      {trigger}
      {sheet(data.children.map((child, i) => (
        <BlockNode2View key={i} block={child} handlers={wrapped} />
      )))}
    </>
  );
}
