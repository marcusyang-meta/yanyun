import React from 'react';
import { Text, View } from 'react-native';
import { useFragment } from 'react-relay';
import { ListRowBlockFragment } from '../fragments';
import type { ActionHandlers, fragments_ListRowBlock$key } from '@yanyun/blocks-core';
import ActionPressable from './ActionPressable';
import { useBlockStyles } from './styles';

// Vocabulary v5 leaf: whole-row entry. The chevron appears only when
// the server composed an action; no action renders a plain row.
export default function ListRowBlockView(props: {
  ListRowBlock: fragments_ListRowBlock$key;
  handlers: ActionHandlers;
}) {
  const bs = useBlockStyles();
  const data = useFragment(ListRowBlockFragment, props.ListRowBlock);
  const body = (
    <>
      <View style={bs.listRowMain}>
        <Text style={bs.listRowTitle}>{data.rowTitle}</Text>
        {data.subtitle ? <Text style={bs.listRowSubtitle}>{data.subtitle}</Text> : null}
      </View>
      {data.rowValue ? <Text style={bs.listRowValue}>{data.rowValue}</Text> : null}
      {data.action ? <Text style={bs.cardChev}>{'›'}</Text> : null}
    </>
  );
  if (data.action) {
    return (
      <ActionPressable actionRef={data.action} handlers={props.handlers} style={bs.listRow}>
        {body}
      </ActionPressable>
    );
  }
  return <View style={bs.listRow}>{body}</View>;
}
