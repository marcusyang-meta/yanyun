import React from 'react';
import { Image } from 'react-native';
import { useFragment } from 'react-relay';
import { ImageBlockFragment } from '../fragments';
import type { fragments_ImageBlock$key } from '@yanyun/blocks-core';
import { useBlockStyles } from './styles';

// Vocabulary v5 leaf: aspect is a semantic tier, mapped here.
const ASPECTS: Record<string, number> = { wide: 16 / 9, square: 1, tall: 3 / 4 };

export default function ImageBlockView(props: { ImageBlock: fragments_ImageBlock$key }) {
  const bs = useBlockStyles();
  const data = useFragment(ImageBlockFragment, props.ImageBlock);
  return (
    <Image
      source={{ uri: data.url }}
      accessibilityLabel={data.alt ?? undefined}
      style={[bs.genericImage, { aspectRatio: ASPECTS[data.aspect] ?? ASPECTS.wide }]}
      resizeMode="cover"
    />
  );
}
