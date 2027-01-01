// Personal sect/dex (marcus ruling 2026-12-31): platform game
// data in personal mode — clicking sect must never land in a
// guild (previously the shortcut borrowed the first guild's tab,
// so its name showed). Same guild-agnostic views the guild page
// embeds, with a direct route back to Tools.
import React, { Suspense, useCallback, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type Palette } from '../theme';
import { PageBackdrop } from '../components/ui';
import { copy } from '../copy';
import { AsyncBoundary, LoadingView } from '../components/AsyncBoundary';
import { useSession } from '../session';
import { useStyles } from '../appearance';
import DexView from './DexView';
import SectView from './SectView';

export default function PersonalGuideScreen({ kind }: { kind: 'sect' | 'dex' }) {
  const s = useStyles(createStyles);
  const router = useRouter();
  const { dungeon, boss, sect } = useLocalSearchParams<{ dungeon?: string; boss?: string; sect?: string }>();
  const goBack = useCallback(() => {
    if (router.canGoBack()) return router.back();
    if (kind === 'sect' && sect) return router.replace('/sect');
    if (kind === 'dex' && boss && dungeon) return router.replace({ pathname: '/dex', params: { dungeon } });
    if (kind === 'dex' && (boss || dungeon)) return router.replace('/dex');
    router.replace({ pathname: '/', params: { tab: 'tools' } });
  }, [router, kind, boss, dungeon, sect]);
  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      goBack();
      return true;
    });
    return () => subscription.remove();
  }, [goBack]));
  const insets = useSafeAreaInsets();
  const { text } = useSession();
  const [epoch, setEpoch] = useState(0);
  const title = kind === 'sect'
    ? text.personalNavGearLabel ?? ''
    : text.personalNavDexLabel ?? '';
  return (
    <View style={s.root}>
      <PageBackdrop />
      <View style={[s.head, { paddingTop: 12 + insets.top }]}>
        <View style={s.titleRow}>
          <Pressable accessibilityRole="button" accessibilityLabel={copy('Back')} hitSlop={10}
            onPress={goBack}>
            <Text style={s.back}>‹</Text>
          </Pressable>
          <Text style={s.title}>{title}</Text>
          <View style={{ width: 22 }} />
        </View>
      </View>
      <AsyncBoundary key={`${kind}:${epoch}`} onRetry={() => setEpoch((e) => e + 1)}>
        <Suspense fallback={<LoadingView />}>
          {kind === 'sect' ? <SectView /> : <DexView />}
        </Suspense>
      </AsyncBoundary>
    </View>
  );
}

const createStyles = (theme: Palette) => StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  head: { paddingHorizontal: 20 },
  titleRow: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', marginTop: 8, marginBottom: 8,
  },
  back: { color: theme.accent, fontSize: 26, lineHeight: 30, width: 22 },
  title: { color: theme.text, fontSize: 20, fontWeight: '700' },
});
