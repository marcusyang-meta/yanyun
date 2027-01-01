import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { GuildLoginGate } from '../../../screens/LoginScreen';
import GuildAdminScreen from '../../../screens/GuildAdminScreen';

export default function GuildAdmin() {
  const p = useLocalSearchParams<{ slug: string }>();
  return <GuildLoginGate><GuildAdminScreen slug={p.slug} /></GuildLoginGate>;
}
