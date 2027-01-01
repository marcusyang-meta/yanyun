import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useSession } from '../session';
import { useTheme } from '../appearance';

import LoginScreen, { LoginGate } from '../screens/LoginScreen';
import PersonalHomeScreen from '../screens/PersonalHomeScreen';

// Keep a guest directory link distinct from a generic landing visit.
export default function Home() {
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const theme = useTheme();
  const { ready, user } = useSession();
  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={theme.accent} />
      </View>
    );
  }
  // Discard trips, cursors and sheets when the signed-in account changes.
  if (user) return <PersonalHomeScreen key={user.discordId} />;
  if (tab === 'guilds' || tab === 'find') return <LoginGate page="guilds">{null}</LoginGate>;
  return <LoginScreen />;
}
