import React from 'react';
import { Text, View } from 'react-native';
import { useFragment } from 'react-relay';
import { KeyValueBlockFragment } from '../fragments';
import type { fragments_KeyValueBlock$key } from '@yanyun/blocks-core';
import { blockStyles } from './styles';

// Vocabulary v5 leaf: label-value fact row, both strings server-sent.
export default function KeyValueBlockView(props: { KeyValueBlock: fragments_KeyValueBlock$key }) {
  const data = useFragment(KeyValueBlockFragment, props.KeyValueBlock);
  return (
    <View style={blockStyles.keyValueRow}>
      <Text style={blockStyles.keyValueLabel}>{data.label}</Text>
      <Text style={blockStyles.keyValueValue}>{data.value}</Text>
    </View>
  );
}
