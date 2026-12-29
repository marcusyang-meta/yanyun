import React from 'react';
import { Text, View } from 'react-native';
import { useFragment } from 'react-relay';
import { KeyValueBlockFragment } from '../fragments';
import type { fragments_KeyValueBlock$key } from '@yanyun/blocks-core';
import { useBlockStyles } from './styles';

// Vocabulary v5 leaf: label-value fact row, both strings server-sent.
export default function KeyValueBlockView(props: { KeyValueBlock: fragments_KeyValueBlock$key }) {
  const bs = useBlockStyles();
  const data = useFragment(KeyValueBlockFragment, props.KeyValueBlock);
  return (
    <View style={bs.keyValueRow}>
      <Text style={bs.keyValueLabel}>{data.label}</Text>
      <Text style={bs.keyValueValue}>{data.value}</Text>
    </View>
  );
}
