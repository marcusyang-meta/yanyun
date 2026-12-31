import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { RelayEnvironmentProvider } from 'react-relay';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Pressable, Text, View } from 'react-native';
import { UpdateRequiredView } from '../components/AsyncBoundary';
import { copy } from '../copy';
import { SessionProvider, useSession } from '../session';
import { relayEnvironment } from '../relay';
import { AppearanceProvider, useAppearance, useTheme } from '../appearance';
import { useNotificationObserver } from '../push';
import DialogHost from '../infra/DialogHost';

// Root layout: system sans throughout (no bundled fonts — the
// serif/calligraphy faces retired with the UI unify), appearance
// (light/dark/system) resolved by AppearanceProvider inside the
// session so the account theme preference can seed it.
function Shell() {
  const { mode } = useAppearance();
  const theme = useTheme();
  const { failure, user, refresh } = useSession();
  const [retrying, setRetrying] = React.useState(false);
  if (failure === 'update') return <UpdateRequiredView message={copy('Update Yanyun to continue')} />;
  if (failure === 'offline' && !user) return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.bg, padding: 24 }}>
      <Text accessibilityRole="alert" style={{ color: theme.text }}>{copy('Could not connect. Check your connection.')}</Text>
      <Pressable accessibilityRole="button" disabled={retrying} style={{ padding: 18 }} onPress={async () => {
        setRetrying(true);
        try { await refresh(); } finally { setRetrying(false); }
      }}>
        <Text style={{ color: theme.accent }}>{retrying ? '…' : copy('Reconnect')}</Text>
      </Pressable>
    </View>
  );
  return (
    <>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.bg },
        }}
      />
      {/* Single dialog host (app-infra): renders nothing until a
          dialogPage is pushed. */}
      <DialogHost />
    </>
  );
}

export default function RootLayout() {
  // Push notification taps (incl. cold-start opens) deep-link to the grouping detail page
  useNotificationObserver();
  return (
    <SafeAreaProvider>
      <RelayEnvironmentProvider environment={relayEnvironment}>
        <SessionProvider>
          <AppearanceProvider>
            <Shell />
          </AppearanceProvider>
        </SessionProvider>
      </RelayEnvironmentProvider>
    </SafeAreaProvider>
  );
}
