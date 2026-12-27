import React from 'react';
import { useFragment } from 'react-relay';
import { CardNode2Fragment } from '../fragments';
import type { ActionHandlers, fragments_CardNode2$key } from '@yanyun/blocks-core';
import { BlockLeafView } from '../BlockRenderer';
import { CardView } from './ContainerView';

// CardBlock layer-2 @module renderer: shell + children via
// the Leaf match (three-layer cap, as Section).
export default function CardNode2View(props: {
  CardNode2: fragments_CardNode2$key;
  handlers: ActionHandlers;
}) {
  const data = useFragment(CardNode2Fragment, props.CardNode2);
  return (
    <CardView title={data.title ?? null} variant={data.variant}>
      {data.children.map((child, i) => (
        <BlockLeafView key={i} block={child} handlers={props.handlers} />
      ))}
    </CardView>
  );
}
