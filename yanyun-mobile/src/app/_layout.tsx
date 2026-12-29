import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { RelayEnvironmentProvider } from 'react-relay';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SessionProvider } from '../session';
import { relayEnvironment } from '../relay';
import { AppearanceProvider, useAppearance, useTheme } from '../appearance';
import { useNotificationObserver } from '../push';
import DialogHost from '../infra/DialogHost';

// Root layout: system sans throughout (no bundled fonts — the
// serif/calligraphy faces retired with the UI unify), appearance
// (light/dark/system) resolved by AppearanceProvider inside the
// session so the account theme preference can seed it.
function Shell() {
  const theme = useTheme();
  const { mode } = useAppearance();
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
