import React from 'react';
import { useAccountHardwareBack } from '../useAccountHardwareBack';
import ProfileScreen from '../screens/ProfileScreen';

// Profile push page (mobile form of Web Profile: dialog on desktop, push page on mobile).
export default function Profile() {
  useAccountHardwareBack('profile');
  return <ProfileScreen />;
}
