import React from 'react';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import type { ViewStyle } from 'react-native';
import { blockStyles } from './styles';

// Vocabulary v5 container shells (shared by both @module layers of
// each container). Gap/align/variant arrive as semantic tiers and
// map to theme values here; the server never sends numbers.
export const GAP_TIERS: Record<string, number> = { none: 0, sm: 6, md: 10, lg: 16 };
const ALIGN_TIERS: Record<string, ViewStyle['alignItems']> = {
  start: 'flex-start', center: 'center', end: 'flex-end', stretch: 'stretch',
};

export function CardView({ title, variant, children }: {
  title: string | null; variant: string; children: ReactNode;
}) {
  const extra = variant === 'muted' ? blockStyles.genericCardMuted
    : variant === 'accent' ? blockStyles.genericCardAccent : null;
  return (
    <View style={[blockStyles.genericCard, extra]}>
      {title ? <Text style={blockStyles.genericCardTitle}>{title}</Text> : null}
      {children}
    </View>
  );
}

export function RowView({ align, gap, children }: {
  align: string; gap: string; children: ReactNode;
}) {
  return (
    <View style={{
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: ALIGN_TIERS[align] ?? 'center',
      gap: GAP_TIERS[gap] ?? GAP_TIERS.md,
    }}>
      {children}
    </View>
  );
}

export function ColumnView({ gap, children }: { gap: string; children: ReactNode }) {
  return <View style={{ gap: GAP_TIERS[gap] ?? GAP_TIERS.md }}>{children}</View>;
}
