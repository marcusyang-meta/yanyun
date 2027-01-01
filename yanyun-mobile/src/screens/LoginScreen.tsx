import { returnFromAccountPage } from '../accountReturn';
import { returnFromGuildChild } from '../guildReturn';
import { saveLoginReturn, type LoginPage, type LobbyPosition } from '../loginReturn';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { copy } from '../copy';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, BackHandler, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type Palette } from '../theme';
import { LoadingView } from '../components/AsyncBoundary';
import { AccentFill } from '../components/ui';
import { loginWithDiscord } from '../auth';
import { usePublicSchedule } from '../usePublicSchedule';
import { useSession } from '../session';
import { useTheme, useStyles } from '../appearance';

// Stay on the requested URL through sign-in. Do not mount member queries
// or subscriptions while the session is unresolved or signed out.
export function LoginGate({ page, children }: { page: LoginPage; children: React.ReactNode }) {
  const { ready, user } = useSession();
  const router = useRouter();
  const { slug } = useLocalSearchParams<{ slug?: string }>();
  useFocusEffect(useCallback(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (router.canGoBack()) return false;
      if (!user) router.replace('/');
      else if (page === 'feedback' || page === 'profile') returnFromAccountPage(router, page);
      else if (page === 'guild') router.replace({ pathname: '/', params: { tab: 'guilds' } });
      else if ((page === 'admin' || page === 'grouping') && slug) returnFromGuildChild(router, slug);
      else return false;
      return true;
    });
    return () => listener.remove();
  }, [page, router, slug, user]));
  if (!ready) return <LoadingView />;
  return user ? <>{children}</> : <LoginScreen page={page} />;
}

// Login page in the modern register: flat page ground, heading +
// subtitle, and a raised popover card with the primary login
// button — same composition as the web modern login.
export default function LoginScreen({ page }: { page?: LoginPage }) {
  const guild = page === 'guilds' || page === 'guild' || page === 'admin' || page === 'grouping';
  const { slug, id, section, tab, ride: targetRide, after } = useLocalSearchParams<LobbyPosition & {
    slug?: string; id?: string; section?: string; tab?: string;
  }>();
  const theme = useTheme(); const s = useStyles(createStyles);
  const router = useRouter();
  const { refresh, text } = useSession();
  const { rides, failed } = usePublicSchedule(page === 'mine' || page === 'guilds' ? {} : 'public');
  const ride = rides?.[0];
  const time = ride && new Date(ride.departure * 1000).toLocaleString([], {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
  const detail = failed ? copy('Unable to load')
    : ride ? `${ride.title} · ${time} · ${ride.occupied}/${ride.capacity}`
    : rides ? copy('No upcoming public squads') : null;
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const onLogin = async () => {
    setBusy(true); setError('');
    try {
      await saveLoginReturn(page ? { page, slug, id, section, tab, ride: targetRide, after } : null);
      await loginWithDiscord();
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : '登录失败，请重试');
    } finally { await saveLoginReturn(null); setBusy(false); }
  };

  return (
    <ScrollView style={s.root} contentContainerStyle={{ flexGrow: 1 }}>
      <View style={[s.content, { paddingTop: 56 + insets.top, paddingBottom: 26 + insets.bottom }]}>
        <Text style={s.title}>{page === 'guilds' ? copy('Guilds') : text.siteTitle ?? '百业集结'}</Text>
        <Text style={s.sub}>{(page === 'mine' ? copy('My public squads') : guild ? text.commonGuildAccessText : text.siteSubtitle) ?? '燕云十六声 · 国际服百业车队与攻略集散地 —— 择一业而入，共赴双十。'}</Text>

        <View style={s.cardWrap}>
          <View style={s.card}>
            <Text style={s.cardTitle}>{text.loginCardTitle ?? '先登录，再入江湖'}</Text>
            <Text style={s.cardBody}>
              {`${text.loginCardBody1 ?? '使用 Discord 账号登录。'}\n${text.loginCardBody2 ?? '登录后可查看所在服务器百业的车队并报名。'}`}
            </Text>
            <Pressable
              style={[s.btn, busy && s.btnBusy]}
              onPress={onLogin}
              disabled={busy}
            >
              <AccentFill />
              {busy
                ? <ActivityIndicator color={theme.onAccent} />
                : <Text style={s.btnText}>{text.loginButtonLabel ?? '使用 Discord 登录'}</Text>}
            </Pressable>
            {page && <Pressable accessibilityRole="button" onPress={() => router.replace('/')}
              style={{ minHeight: 44, marginTop: 12, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: theme.border, justifyContent: 'center' }}>
              <Text style={{ color: theme.accentText, textAlign: 'center' }}>{text.commonBackToHubLabel}</Text>
            </Pressable>}
            {!!error && <Text style={s.error}>{error}</Text>}
            <Text accessibilityRole="link" onPress={() => { void Linking.openURL('https://yanyun.app/privacy').catch(() => setError('https://yanyun.app/privacy')); }} style={[s.foot, { textDecorationLine: 'underline' }]}>{text.loginPrivacyText ?? '我们会读取并保存你的 Discord 昵称、头像、服务器列表与登录授权，用于成员校验与提醒功能，详见隐私政策'}</Text>
            {!!text.footerDisclaimerText && <Text style={s.disclaimer}>{text.footerDisclaimerText}</Text>}
          </View>
        </View>
        {page !== 'guilds' && <Pressable accessibilityRole="button" onPress={() => router.push('/lobby')} style={[s.cardWrap, s.preview]}>
          <View style={{ flex: 1 }}>
            <Text style={s.previewTitle}>{copy('Public squads')}</Text>
            {detail && <Text style={s.previewDetail}>{detail}</Text>}
          </View>
          <Text accessible={false} style={s.chevron}>›</Text>
        </Pressable>}
      </View>
    </ScrollView>
  );
}

const createStyles = (theme: Palette) => StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  content: {
    flexGrow: 1, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 20,
  },
  title: {
    color: theme.text, fontSize: 40, fontWeight: '700',
    textAlign: 'center',
  },
  sub: {
    color: theme.textSecondary, fontSize: 15, lineHeight: 22,
    marginTop: 14, textAlign: 'center',
  },
  cardWrap: {
    width: '100%', maxWidth: 520, marginTop: 24, borderRadius: 16,
    borderWidth: 1, borderColor: theme.border, backgroundColor: theme.popover,
    overflow: 'hidden',
  },
  preview: { marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 18 },
  previewTitle: { color: theme.text, fontWeight: '600', fontSize: 16 },
  previewDetail: { marginTop: 4, color: theme.textSecondary, fontSize: 14, lineHeight: 20 },
  chevron: { color: theme.textSecondary, fontSize: 22 },
  card: { paddingVertical: 24, paddingHorizontal: 24, alignItems: 'center' },
  cardTitle: {
    fontWeight: '700', color: theme.text,
    fontSize: 18, marginBottom: 10,
  },
  cardBody: {
    color: theme.textSecondary, fontSize: 14,
    lineHeight: 25, textAlign: 'center', marginBottom: 24,
  },
  btn: {
    position: 'relative', overflow: 'hidden', borderRadius: 10,
    borderWidth: 1, borderColor: theme.accent,
    paddingVertical: 13, paddingHorizontal: 16, width: '100%', alignItems: 'center',
  },
  btnBusy: { opacity: 0.7 },
  btnText: {
    fontWeight: '700', color: theme.onAccent,
    fontSize: 16,
  },
  error: { color: theme.danger, marginTop: 16, fontSize: 14 },
  foot: {
    color: theme.textSecondary, fontSize: 12,
    lineHeight: 18, textAlign: 'center', marginTop: 18, maxWidth: 320,
  },
  disclaimer: {
    color: theme.textSecondary, fontSize: 11, opacity: 0.75,
    lineHeight: 16, textAlign: 'center', marginTop: 10, maxWidth: 320,
  },
});
