// RN dialog host: the single dialog container for the app. Renders
// nothing while the stack is empty, so mounting it in the root
// layout changes no existing surface. The top dialogPage owns the
// title and scroll area; back pops one page, close dismisses all.
// Copy (title) arrives from the server-composed action/page; the
// host invents no strings -- back/close affordances are glyphs.
import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type Palette } from '../theme';
import { useStyles } from '../appearance';
import {
  closeDialog, dialogStack, popDialogPage, subscribeDialog,
  type DialogPage,
} from './dialog';

export default function DialogHost() {
  const styles = useStyles(createStyles);
  const insets = useSafeAreaInsets();
  const [stack, setStack] = useState<readonly DialogPage[]>(dialogStack());
  useEffect(() => subscribeDialog(setStack), []);

  const page = stack[stack.length - 1];
  if (!page) return null;
  const canGoBack = stack.length > 1;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={popDialogPage}>
      {/* Android Modal already resizes its window for the keyboard. */}
      <KeyboardAvoidingView style={styles.scrim} behavior="padding" enabled={Platform.OS === 'ios'}>
        <Pressable style={styles.scrimTap} onPress={closeDialog} />
        <View style={[styles.sheet, { paddingBottom: 20 + insets.bottom }]}>
          <View style={styles.header}>
            {canGoBack ? (
              <Pressable onPress={popDialogPage} hitSlop={12} style={styles.headerBtn}>
                <Text style={styles.headerGlyph}>{'‹'}</Text>
              </Pressable>
            ) : (
              <View style={styles.headerBtn} />
            )}
            {page.title ? (
              <Text style={styles.title} numberOfLines={1}>{page.title}</Text>
            ) : (
              <View style={styles.titleSpacer} />
            )}
            <Pressable onPress={closeDialog} hitSlop={12} style={styles.headerBtn}>
              <Text style={styles.headerGlyph}>{'×'}</Text>
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
            {page.content}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const createStyles = (theme: Palette) => StyleSheet.create({
  scrim: { flex: 1, backgroundColor: theme.scrim, justifyContent: 'flex-end' },
  scrimTap: { flex: 1 },
  sheet: {
    backgroundColor: theme.bg, borderTopWidth: 1, borderTopColor: theme.border,
    borderTopLeftRadius: 18, borderTopRightRadius: 18, maxHeight: '88%',
    paddingHorizontal: 20, paddingTop: 10,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
  headerBtn: { width: 32, alignItems: 'center' },
  headerGlyph: { color: theme.accent, fontSize: 24, lineHeight: 28 },
  title: {
    flex: 1, textAlign: 'center', color: theme.accentText,
    fontSize: 16, fontWeight: '700', letterSpacing: 1,
  },
  titleSpacer: { flex: 1 },
  body: { paddingTop: 8, paddingBottom: 8 },
});
