import React from 'react';
import { useFragment } from 'react-relay';
import { CardNode1Fragment } from '../fragments';
import type { ActionHandlers, fragments_CardNode1$key } from '@yanyun/blocks-core';
import { BlockNode2View } from '../BlockRenderer';
import { CardView } from './ContainerView';

// CardBlock layer-1 @module renderer: shell + children via
// the Node2 match (three-layer cap, as Section).
export default function CardNode1View(props: {
  CardNode1: fragments_CardNode1$key;
  handlers: ActionHandlers;
}) {
  const data = useFragment(CardNode1Fragment, props.CardNode1);
  return (
    <CardView title={data.title ?? null} variant={data.variant}>
      {data.children.map((child, i) => (
        <BlockNode2View key={i} block={child} handlers={props.handlers} />
      ))}
    </CardView>
  );
}
