import React from 'react';
import { useFragment } from 'react-relay';
import { RowNode2Fragment } from '../fragments';
import type { ActionHandlers, fragments_RowNode2$key } from '@yanyun/blocks-core';
import { BlockLeafView } from '../BlockRenderer';
import { RowView } from './ContainerView';

// RowBlock layer-2 @module renderer: shell + children via
// the Leaf match (three-layer cap, as Section).
export default function RowNode2View(props: {
  RowNode2: fragments_RowNode2$key;
  handlers: ActionHandlers;
}) {
  const data = useFragment(RowNode2Fragment, props.RowNode2);
  return (
    <RowView align={data.align} gap={data.gap}>
      {data.children.map((child, i) => (
        <BlockLeafView key={i} block={child} handlers={props.handlers} />
      ))}
    </RowView>
  );
}
