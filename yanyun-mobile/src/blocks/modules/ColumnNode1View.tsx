import React from 'react';
import { useFragment } from 'react-relay';
import { ColumnNode1Fragment } from '../fragments';
import type { ActionHandlers, fragments_ColumnNode1$key } from '@yanyun/blocks-core';
import { BlockNode2View } from '../BlockRenderer';
import { ColumnView } from './ContainerView';

// ColumnBlock layer-1 @module renderer: shell + children via
// the Node2 match (three-layer cap, as Section).
export default function ColumnNode1View(props: {
  ColumnNode1: fragments_ColumnNode1$key;
  handlers: ActionHandlers;
}) {
  const data = useFragment(ColumnNode1Fragment, props.ColumnNode1);
  return (
    <ColumnView gap={data.gap}>
      {data.children.map((child, i) => (
        <BlockNode2View key={i} block={child} handlers={props.handlers} />
      ))}
    </ColumnView>
  );
}
