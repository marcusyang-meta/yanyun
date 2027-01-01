import * as SecureStore from 'expo-secure-store';

// The system browser may outlive the app. Keep only a short-lived public
// list position, never a route, a roster, a nickname or a booking action.
const key = 'yy_lobby_return';
export type LobbyPosition = { ride?: string; after?: string };

export async function saveLobbyReturn(position: LobbyPosition | null) {
  try {
    if (position) await SecureStore.setItemAsync(key, JSON.stringify({ ...position, expires: Date.now() + 600000 }));
    else await SecureStore.deleteItemAsync(key);
  } catch { /* Normal sign-in keeps the position in memory. */ }
}

export async function takeLobbyReturn(): Promise<LobbyPosition | null> {
  try {
    const value = await SecureStore.getItemAsync(key);
    if (!value) return null;
    await SecureStore.deleteItemAsync(key);
    const { ride, after, expires } = JSON.parse(value);
    if (typeof expires !== 'number' || expires <= Date.now()) return null;
    return {
      ...(typeof ride === 'string' && { ride }),
      ...(typeof after === 'string' && { after }),
    };
  } catch { return null; }
}
