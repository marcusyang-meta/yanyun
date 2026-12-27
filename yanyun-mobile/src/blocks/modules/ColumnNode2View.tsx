import React from 'react';
import { useFragment } from 'react-relay';
import { ColumnNode2Fragment } from '../fragments';
import type { ActionHandlers, fragments_ColumnNode2$key } from '@yanyun/blocks-core';
import { BlockLeafView } from '../BlockRenderer';
import { ColumnView } from './ContainerView';

// ColumnBlock layer-2 @module renderer: shell + children via
// the Leaf match (three-layer cap, as Section).
export default function ColumnNode2View(props: {
  ColumnNode2: fragments_ColumnNode2$key;
  handlers: ActionHandlers;
}) {
  const data = useFragment(ColumnNode2Fragment, props.ColumnNode2);
  return (
    <ColumnView gap={data.gap}>
      {data.children.map((child, i) => (
        <BlockLeafView key={i} block={child} handlers={props.handlers} />
      ))}
    </ColumnView>
  );
}
