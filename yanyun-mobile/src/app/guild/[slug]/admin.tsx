import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { LoginGate } from '../../../screens/LoginScreen';
import GuildAdminScreen from '../../../screens/GuildAdminScreen';

export default function GuildAdmin() {
  const p = useLocalSearchParams<{ slug: string }>();
  return <LoginGate page="admin"><GuildAdminScreen slug={p.slug} /></LoginGate>;
}
