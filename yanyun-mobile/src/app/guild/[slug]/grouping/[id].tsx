import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { LoginGate } from '../../../../screens/LoginScreen';
import GroupingDetailScreen from '../../../../screens/GroupingDetailScreen';

export default function GroupingDetail() {
  const p = useLocalSearchParams<{ slug: string; id: string; nick?: string; joinSeat?: string; proxySeat?: string }>();
  return (
    <LoginGate page="grouping">
      <GroupingDetailScreen
        slug={p.slug}
        id={p.id}
        nick={p.nick || ''}
        joinSeat={p.joinSeat != null ? Number(p.joinSeat) : undefined}
        proxySeat={p.proxySeat != null ? Number(p.proxySeat) : undefined}
      />
    </LoginGate>
  );
}
