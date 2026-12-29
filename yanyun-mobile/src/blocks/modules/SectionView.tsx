import React from 'react';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { useBlockStyles } from './styles';

// Section container shell (shared by both Section @module layers): title + children layout.
export default function SectionView({ title, children }: { title: string | null; children: ReactNode }) {
  const bs = useBlockStyles();
  return (
    <View>
      {title ? <Text style={bs.sectionTitle}>{title}</Text> : null}
      {children}
    </View>
  );
}
