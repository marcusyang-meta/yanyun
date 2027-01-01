import { LoginGate } from '../screens/LoginScreen';
import React from 'react';
import ProfileScreen from '../screens/ProfileScreen';

// Profile push page (mobile form of Web Profile: dialog on desktop, push page on mobile).
export default function Profile() {
  return <LoginGate page="profile"><ProfileScreen /></LoginGate>;
}
