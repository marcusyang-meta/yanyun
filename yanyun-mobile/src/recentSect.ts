import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

// Store only the public slug. Resolve its current name from the catalogue.
export async function recentSect(userId: string) {
  const key = 'yy_recent_sect.' + userId;
  try {
    return Platform.OS === 'web' ? localStorage.getItem(key) : await SecureStore.getItemAsync(key);
  } catch { return null; }
}

export async function rememberSect(userId: string, slug: string) {
  const key = 'yy_recent_sect.' + userId;
  try {
    if (Platform.OS === 'web') localStorage.setItem(key, slug);
    else await SecureStore.setItemAsync(key, slug);
  } catch { /* Optional on devices with storage disabled. */ }
}
