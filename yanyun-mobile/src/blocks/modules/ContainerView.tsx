import React from 'react';
import type { ReactNode } from 'react';
import { ScrollView, Text, View } from 'react-native';
import type { ViewStyle } from 'react-native';
import { useBlockStyles } from './styles';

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
  const bs = useBlockStyles();
  const extra = variant === 'muted' ? bs.genericCardMuted
    : variant === 'accent' ? bs.genericCardAccent : null;
  return (
    <View style={[bs.genericCard, extra]}>
      {title ? <Text style={bs.genericCardTitle}>{title}</Text> : null}
      {children}
    </View>
  );
}

export function RowView({ align, gap, children }: {
  align: string; gap: string; children: ReactNode;
}) {
  // Vocabulary v7 layout tiers: gap 'scroll' is a single
  // horizontally scrolling row (filter chips never wrap into a
  // wall); align 'between'/'start'/'end' distribute along the row
  // instead of only aligning across it.
  if (gap === 'scroll') {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 4 }}
      >
        {children}
      </ScrollView>
    );
  }
  const justify = align === 'between' ? 'space-between'
    : align === 'start' ? 'flex-start'
    : align === 'end' ? 'flex-end'
    : undefined;
  return (
    <View style={{
      flexDirection: 'row',
      flexWrap: justify === 'space-between' ? 'nowrap' : 'wrap',
      alignItems: justify ? 'center' : (ALIGN_TIERS[align] ?? 'center'),
      justifyContent: justify,
      gap: GAP_TIERS[gap] ?? GAP_TIERS.md,
    }}>
      {children}
    </View>
  );
}

export function ColumnView({ gap, children }: { gap: string; children: ReactNode }) {
  return <View style={{ gap: GAP_TIERS[gap] ?? GAP_TIERS.md }}>{children}</View>;
}
