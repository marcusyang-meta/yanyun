import React from 'react';
import { Text, View } from 'react-native';
import { useFragment } from 'react-relay';
import { BannerBlockFragment } from '../fragments';
import type { fragments_BannerBlock$key } from '@yanyun/blocks-core';
import { useBlockStyles } from './styles';

export default function BannerBlockView(props: { BannerBlock: fragments_BannerBlock$key }) {
  const bs = useBlockStyles();
  const data = useFragment(BannerBlockFragment, props.BannerBlock);
  return (
    <View style={bs.banner}>
      <Text style={bs.bannerText}>📣 {data.text}</Text>
    </View>
  );
}
