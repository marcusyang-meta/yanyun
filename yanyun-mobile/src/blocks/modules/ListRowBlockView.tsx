import React from 'react';
import { Text, View } from 'react-native';
import { useFragment } from 'react-relay';
import { ListRowBlockFragment } from '../fragments';
import type { ActionHandlers, fragments_ListRowBlock$key } from '@yanyun/blocks-core';
import ActionPressable from './ActionPressable';
import { blockStyles } from './styles';

// Vocabulary v5 leaf: whole-row entry. The chevron appears only when
// the server composed an action; no action renders a plain row.
export default function ListRowBlockView(props: {
  ListRowBlock: fragments_ListRowBlock$key;
  handlers: ActionHandlers;
}) {
  const data = useFragment(ListRowBlockFragment, props.ListRowBlock);
  const body = (
    <>
      <View style={blockStyles.listRowMain}>
        <Text style={blockStyles.listRowTitle}>{data.rowTitle}</Text>
        {data.subtitle ? <Text style={blockStyles.listRowSubtitle}>{data.subtitle}</Text> : null}
      </View>
      {data.rowValue ? <Text style={blockStyles.listRowValue}>{data.rowValue}</Text> : null}
      {data.action ? <Text style={blockStyles.cardChev}>{'›'}</Text> : null}
    </>
  );
  if (data.action) {
    return (
      <ActionPressable actionRef={data.action} handlers={props.handlers} style={blockStyles.listRow}>
        {body}
      </ActionPressable>
    );
  }
  return <View style={blockStyles.listRow}>{body}</View>;
}
