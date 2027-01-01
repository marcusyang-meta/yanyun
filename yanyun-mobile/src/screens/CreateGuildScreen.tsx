import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert, BackHandler, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fetchQuery, useLazyLoadQuery } from 'react-relay';
import { relayEnvironment } from '../relay';
import { type Palette } from '../theme';
import { PageBackdrop, AccentFill } from '../components/ui';
import { LoadingView } from '../components/AsyncBoundary';
import { CreateGuildPageQuery, SlugAvailableQuery } from '../documents';
import { createGuild, fetchViewer } from '../api';
import { useSession } from '../session';
import type { documentsCreateGuildPageQuery } from '../__generated__/documentsCreateGuildPageQuery.graphql';
import type { documentsSlugAvailableQuery } from '../__generated__/documentsSlugAvailableQuery.graphql';
import { useTheme, useStyles } from '../appearance';

// Create guild (self-serve onboarding): mirrors Web CreateGuildPage and
// its contract -- name + slug + binding one Discord server I can manage.
// The server list is filtered by the backend (manageable only), slug
// availability is judged by a backend query, and creation re-validates
// server-side. All copy comes from the backend viewer's create* fields.
export default function CreateGuildScreen() {
  const router = useRouter();
  const back = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/', params: { tab: 'guilds' } });
    return true;
  }, [router]);
  useFocusEffect(useCallback(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', back);
    return () => listener.remove();
  }, [back]));
  return (
    <Suspense fallback={<LoadingView />}>
      <CreateGuildForm onBack={back} />
    </Suspense>
  );
}

function CreateGuildForm({ onBack }: { onBack: () => void }) {
  const router = useRouter();
  const theme = useTheme(); const s = useStyles(createStyles);
  const data = useLazyLoadQuery<documentsCreateGuildPageQuery>(
    CreateGuildPageQuery,
    {},
    { fetchPolicy: 'store-or-network' },
  );
  const viewer = data.viewer;
  const servers = viewer?.discordServers ?? [];
  const insets = useSafeAreaInsets();
  const session = useSession();

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [serverId, setServerId] = useState('');
  const selected = servers.some((server) => server.id === serverId);
  const [slugState, setSlugState] = useState<'idle' | 'checking' | 'ok' | 'bad'>('idle');
  const [slugOkMessage, setSlugOkMessage] = useState('');
  const [committing, setCommitting] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Slug input: after normalization, debounce-ask the backend for
  // availability (judgment and copy are backend-side); the checking state
  // is set in the input handler, the effect only debounces and fills results.
  const onSlugChange = (t: string) => {
    const v = t.toLowerCase().replace(/[^a-z0-9-]/g, '');
    setSlug(v);
    setSlugState(v ? 'checking' : 'idle');
  };
  useEffect(() => {
    const v = slug.trim().toLowerCase();
    if (!selected || !v) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      fetchQuery<documentsSlugAvailableQuery>(relayEnvironment, SlugAvailableQuery, { slug: v })
        .toPromise()
        .then((res) => {
          if (res?.slugAvailable) {
            setSlugOkMessage(res?.viewer?.slugAvailableMessage ?? '');
            setSlugState('ok');
          } else {
            setSlugState('bad');
          }
        })
        .catch(() => setSlugState('idle'));
    }, 400);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [slug, selected]);

  const submit = async () => {
    const n = name.trim();
    const sl = slug.trim().toLowerCase();
    if (n.length < 2) { Alert.alert(viewer?.createToastNameShort ?? ''); return; }
    if (!sl) { Alert.alert(viewer?.createToastSlugRequired ?? ''); return; }
    if (slugState === 'bad') { Alert.alert(viewer?.createToastSlugBad ?? ''); return; }
    if (!selected) { Alert.alert(viewer?.createToastServerRequired ?? ''); return; }
    setCommitting(true);
    try {
      const res = await createGuild({ name: n, slug: sl, discordGuildId: serverId });
      if (res.ok && res.guild?.slug) {
        const fresh = await fetchViewer().catch(() => null);
        await session.refresh().catch(() => {});
        const g = fresh?.guilds.find((x) => x.slug === res.guild?.slug);
        Alert.alert(viewer?.createToastCreated ?? '');
        router.replace({
          pathname: '/guild/[slug]',
          params: {
            slug: res.guild.slug,
            name: res.guild.name || g?.name || '',
            nick: g?.viewerNick || '',
            version: g?.gameVersion || '',
            avatar: g?.avatarUrl || '',
          },
        });
      } else {
        Alert.alert(res.error || viewer?.createToastFailed || '');
      }
    } catch {
      Alert.alert(viewer?.createToastFailed ?? '');
    } finally {
      setCommitting(false);
    }
  };

  return (
    <View style={s.root}>
      <PageBackdrop />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: 16 + insets.top, paddingBottom: 40 + insets.bottom, paddingHorizontal: 20, maxWidth: 680, width: '100%', alignSelf: 'center' }}
      >
        <Pressable accessibilityRole="button" onPress={onBack} hitSlop={10}>
          <Text style={s.back}>{viewer?.createBackLinkLabel}</Text>
        </Pressable>
        <Text style={s.title}>{viewer?.createTitle}</Text>
        <Text style={s.subtitle}>{viewer?.createSubtitle}</Text>

        <View style={s.card}>
          {servers.length === 0 ? (
            <View style={s.noServers}>
              <Text style={s.noServersTitle}>{viewer?.createNoServers1}</Text>
              <Text style={s.noServersText}>{viewer?.createNoServers2}</Text>
            </View>
          ) : (
            <View style={s.serverList} accessibilityRole="radiogroup">
              <Text style={s.label}>{viewer?.createServerLabel}</Text>
              {servers.map((sv) => {
                const active = serverId === sv.id;
                return (
                  <Pressable
                    key={sv.id}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: active, disabled: committing }}
                    accessibilityLabel={sv.name}
                    disabled={committing}
                    onPress={() => setServerId(sv.id)}
                    style={[s.serverRow, active ? s.serverRowOn : s.serverRowOff]}
                  >
                    {sv.icon ? (
                      <Image
                        source={{ uri: `https://cdn.discordapp.com/icons/${sv.id}/${sv.icon}.png` }}
                        style={s.serverIcon}
                      />
                    ) : (
                      <View style={s.serverLetter}>
                        <Text style={s.serverLetterText}>{(sv.name || '?').slice(0, 1)}</Text>
                      </View>
                    )}
                    <Text style={s.serverName}>{sv.name}</Text>
                    {active && <Text style={s.serverCheck}>✓</Text>}
                  </Pressable>
                );
              })}
            </View>
          )}

          {selected && (
            <>
              <Text style={s.label}>{viewer?.createNameLabel}</Text>
              <TextInput
                style={s.input}
                accessibilityLabel={viewer.createNameLabel}
                value={name}
                maxLength={20}
                onChangeText={setName}
                placeholder={viewer?.createNamePlaceholder ?? undefined}
                placeholderTextColor={theme.textSecondary}
              />

              <Text style={s.label}>{viewer?.createSlugLabel}</Text>
              <TextInput
                style={s.input}
                accessibilityLabel={viewer.createSlugLabel}
                value={slug}
                maxLength={40}
                autoCapitalize="none"
                autoCorrect={false}
                onChangeText={onSlugChange}
                placeholder={viewer?.createSlugPlaceholder ?? undefined}
                placeholderTextColor={theme.textSecondary}
              />
              <Text style={[
                s.slugStatus,
                slugState === 'ok' ? s.slugOk : slugState === 'bad' ? s.slugBad : null,
              ]}>
                {slugState === 'checking' && viewer?.createSlugCheckingText}
                {slugState === 'ok' && slugOkMessage}
                {slugState === 'bad' && viewer?.createSlugTakenText}
                {slugState === 'idle' && viewer?.createSlugNote}
              </Text>

              <Pressable
                style={[s.submit, committing && s.submitDisabled]}
                onPress={submit}
                accessibilityRole="button"
                disabled={committing}
              >
                <AccentFill />
                <Text style={s.submitText}>{committing ? viewer?.createSubmittingLabel : viewer?.createSubmitLabel}</Text>
              </Pressable>
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: Palette) => StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  back: { color: theme.textSecondary, fontSize: 14 },
  title: {
    color: theme.accentText, fontSize: 32,
    letterSpacing: 3, marginTop: 22,
  },
  subtitle: { color: theme.textSecondary, fontSize: 13.5, marginTop: 6, marginBottom: 24 },
  card: {
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border,
    borderRadius: 12, paddingHorizontal: 22, paddingTop: 8, paddingBottom: 26,
  },
  label: {
    color: theme.accent, fontSize: 13.5,
    letterSpacing: 1, marginTop: 20, marginBottom: 8,
  },
  input: {
    backgroundColor: theme.neutral, borderWidth: 1, borderColor: theme.border,
    borderRadius: 10, color: theme.text, fontSize: 16,
    paddingHorizontal: 16, paddingVertical: 13,
  },
  slugStatus: { color: theme.textSecondary, fontSize: 12.5, marginTop: 6 },
  slugOk: { color: theme.success },
  slugBad: { color: theme.danger },
  noServers: {
    gap: 6, paddingTop: 16,
  },
  noServersTitle: { color: theme.text, fontWeight: '600', fontSize: 16 },
  noServersText: { color: theme.textSecondary, fontSize: 13.5, lineHeight: 24 },
  serverList: { gap: 8 },
  serverRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 12, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1,
  },
  serverRowOn: { backgroundColor: theme.accentMuted, borderColor: theme.accent },
  serverRowOff: { backgroundColor: theme.surface, borderColor: theme.border },
  serverIcon: { width: 34, height: 34, borderRadius: 17 },
  serverLetter: {
    width: 34, height: 34, borderRadius: 17, backgroundColor: theme.accentMuted,
    alignItems: 'center', justifyContent: 'center',
  },
  serverLetterText: { color: theme.accentText, fontSize: 15 },
  serverName: { flex: 1, color: theme.text, fontSize: 15 },
  serverCheck: { color: theme.accentText, fontSize: 15 },
  submit: {
    position: 'relative', overflow: 'hidden', borderRadius: 10,
    marginTop: 28, paddingVertical: 13, alignItems: 'center',
  },
  submitDisabled: { opacity: 0.5 },
  submitText: { color: theme.onAccent, fontSize: 16, fontWeight: '700' },
});
