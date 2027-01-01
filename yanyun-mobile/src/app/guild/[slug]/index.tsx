import React from 'react';
import { useSession } from '../../../session';
import { useLocalSearchParams } from 'expo-router';
import { GuildLoginGate } from '../../../screens/LoginScreen';
import GroupingListScreen from '../../../screens/GroupingListScreen';

export default function GuildGroupings() {
  const { user } = useSession();
  const p = useLocalSearchParams<{ slug: string; name?: string; nick?: string; version?: string; avatar?: string; section?: string; sectionNotice?: string }>();
  return (
    <GuildLoginGate>
      <GroupingListScreen
        key={JSON.stringify([p.slug, user?.discordId])}
        slug={p.slug}
        name={p.name || p.slug}
        nick={p.nick || ''}
        gameVersion={p.version || undefined}
        avatarUrl={p.avatar || undefined}
        routeSection={p.section}
        unavailable={p.sectionNotice}
      />
    </GuildLoginGate>
  );
}
