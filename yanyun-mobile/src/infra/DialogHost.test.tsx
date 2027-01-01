import React, { type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { closeDialog, openDialogPage } from './dialog';
import DialogHost from './DialogHost';

const platform = vi.hoisted(() => ({ OS: 'ios' }));
vi.mock('../appearance', () => ({ useStyles: () => ({}) }));
vi.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ bottom: 34 }) }));
vi.mock('react-native', () => {
  const box = ({ children }: { children: ReactNode }) => children;
  return {
    Platform: platform, Modal: box, Text: box, Pressable: box, View: box,
    KeyboardAvoidingView: ({ enabled, behavior, children }: {
      enabled: boolean; behavior: string; children: ReactNode;
    }) => <div data-avoid={enabled ? behavior : 'native'}>{children}</div>,
    ScrollView: ({ keyboardShouldPersistTaps, children }: {
      keyboardShouldPersistTaps: string; children: ReactNode;
    }) => <div data-taps={keyboardShouldPersistTaps}>{children}</div>,
  };
});

afterEach(closeDialog);

it.each([['ios', 'padding'], ['android', 'native']])(
  'keeps dialog actions tappable with a single keyboard adjustment on %s', (os, adjustment) => {
    platform.OS = os;
    openDialogPage({ id: 'grouping-join', title: null, content: <button>Join</button> });
    const html = renderToStaticMarkup(<DialogHost />);
    expect(html).toContain(`data-avoid="${adjustment}"`);
    expect(html).toContain('data-taps="handled"><button>Join</button>');
  },
);
