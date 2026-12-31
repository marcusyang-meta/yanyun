import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import GroupingDetailScreen from '../../../../screens/GroupingDetailScreen';

export default function GroupingDetail() {
  const p = useLocalSearchParams<{ slug: string; id: string; nick?: string; proxySeat?: string }>();
  return (
    <GroupingDetailScreen
      slug={p.slug}
      id={p.id}
      nick={p.nick || ''}
      proxySeat={p.proxySeat != null ? Number(p.proxySeat) : undefined}
    />
  );
}
