import React from 'react';
import { Text, View } from 'react-native';
import { useFragment } from 'react-relay';
import { ChipRowBlockFragment } from '../fragments';
import type { fragments_ChipRowBlock$key } from '@yanyun/blocks-core';
import { useBlockStyles } from './styles';

export default function ChipRowBlockView(props: { ChipRowBlock: fragments_ChipRowBlock$key }) {
  const bs = useBlockStyles();
  const data = useFragment(ChipRowBlockFragment, props.ChipRowBlock);
  return (
    <View style={bs.chipRow}>
      {(data.chips ?? []).map((c, i) => (
        <View key={i} style={bs.chip}>
          <Text style={bs.chipText}>{c}</Text>
        </View>
      ))}
    </View>
  );
}
