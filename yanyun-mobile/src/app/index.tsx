import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useSession } from '../session';
import { useTheme } from '../appearance';

import LoginScreen from '../screens/LoginScreen';
import PersonalHomeScreen from '../screens/PersonalHomeScreen';

// Entry gate: with a session -> personal home (personal mode);
// without -> Discord login. Guild mode is reached through the
// top-left mode switcher.
// (SessionProvider re-validates the session against the backend viewer; an invalid session is cleared automatically.)
export default function Home() {
  const theme = useTheme();
  const { ready, user } = useSession();
  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={theme.accent} />
      </View>
    );
  }
  return user ? <PersonalHomeScreen /> : <LoginScreen />;
}
