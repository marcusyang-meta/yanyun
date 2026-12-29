import React from 'react';
import { Image, Text, View } from 'react-native';
import { useFragment } from 'react-relay';
import { AvatarBlockFragment } from '../fragments';
import type { fragments_AvatarBlock$key } from '@yanyun/blocks-core';
import { useBlockStyles } from './styles';

// Vocabulary v5 leaf: size is a semantic tier; without a URL the
// server-sent display name's first glyph stands in.
const SIZES: Record<string, number> = { sm: 28, md: 40, lg: 56 };

export default function AvatarBlockView(props: { AvatarBlock: fragments_AvatarBlock$key }) {
  const bs = useBlockStyles();
  const data = useFragment(AvatarBlockFragment, props.AvatarBlock);
  const size = SIZES[data.avatarSize] ?? SIZES.md;
  const box = [bs.avatar, { width: size, height: size }];
  if (data.avatarUrl) {
    return <Image source={{ uri: data.avatarUrl }} accessibilityLabel={data.name} style={box} />;
  }
  return (
    <View style={box}>
      <Text style={[bs.avatarText, { fontSize: size * 0.42 }]}>{data.name.slice(0, 1)}</Text>
    </View>
  );
}
