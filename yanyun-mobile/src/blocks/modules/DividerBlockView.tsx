import React from 'react';
import { View } from 'react-native';
import { useBlockStyles } from './styles';

// Vocabulary v5 leaf: hairline separator, no copy.
export default function DividerBlockView() {
  const bs = useBlockStyles();
  return <View style={bs.divider} />;
}
