import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { saveLoginReturn, takeLoginReturn } from '../loginReturn';
import { setToken } from '../storage';
import { useSession } from '../session';
import { useTheme } from '../appearance';


// Fallback landing for OAuth deep links: normally openAuthSessionAsync
// intercepts yanyun://auth-callback inside the browser session and hands
// the URL back to loginWithDiscord; if a deep link cold-starts the app,
// this route resumes an allowlisted pending visit or returns home.
export default function AuthCallback() {
  const theme = useTheme();
  const params = useLocalSearchParams<{ token?: string }>();
  const router = useRouter();
  const { ready, user, refresh } = useSession();
  const started = useRef(false);

  useEffect(() => {
    if (!ready || started.current) return;
    started.current = true;
    // A profile recheck can also reach the router through Android Linking.
    // Only the initiating screen may verify it. Never sign in over that user.
    if (user) {
      if (router.canGoBack()) router.back();
      else router.replace('/');
      return;
    }
    (async () => {
      if (typeof params.token === 'string' && params.token) {
        await setToken(params.token);
        await refresh();
        const destination = await takeLoginReturn();
        if (destination) return router.replace(destination);
      } else await saveLoginReturn(null);
      router.replace('/');
    })();
  }, [params.token, ready, user, refresh, router]);

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator color={theme.accent} />
    </View>
  );
}
