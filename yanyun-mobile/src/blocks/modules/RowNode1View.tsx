import React from 'react';
import { useFragment } from 'react-relay';
import { RowNode1Fragment } from '../fragments';
import type { ActionHandlers, fragments_RowNode1$key } from '@yanyun/blocks-core';
import { BlockNode2View } from '../BlockRenderer';
import { RowView } from './ContainerView';

// RowBlock layer-1 @module renderer: shell + children via
// the Node2 match (three-layer cap, as Section).
export default function RowNode1View(props: {
  RowNode1: fragments_RowNode1$key;
  handlers: ActionHandlers;
}) {
  const data = useFragment(RowNode1Fragment, props.RowNode1);
  return (
    <RowView align={data.align} gap={data.gap}>
      {data.children.map((child, i) => (
        <BlockNode2View key={i} block={child} handlers={props.handlers} />
      ))}
    </RowView>
  );
}
