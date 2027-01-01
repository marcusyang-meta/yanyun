import { useCallback } from 'react';
import { BackHandler } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { returnFromAccountPage, type AccountPage } from './accountReturn';

// Register on the route, outside Suspense. The embedded profile keeps
// the account tab's own Back behavior.
export function useAccountHardwareBack(page: AccountPage) {
  const router = useRouter();
  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      returnFromAccountPage(router, page);
      return true;
    });
    return () => subscription.remove();
  }, [router, page]));
}
