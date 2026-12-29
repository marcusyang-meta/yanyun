import React from 'react';
import { Text, View } from 'react-native';
import { useFragment } from 'react-relay';
import { ActionButtonBlockFragment } from '../fragments';
import { AccentFill } from '../../components/ui';
import type { ActionHandlers, fragments_ActionButtonBlock$key } from '@yanyun/blocks-core';
import ActionPressable from './ActionPressable';
import { useBlockStyles } from './styles';

export default function ActionButtonBlockView(props: {
  ActionButtonBlock: fragments_ActionButtonBlock$key;
  handlers: ActionHandlers;
}) {
  const bs = useBlockStyles();
  const { handlers } = props;
  const data = useFragment(ActionButtonBlockFragment, props.ActionButtonBlock);
  const btnStyle = data.style === 'danger' ? bs.btnDanger : data.style === 'ghost' ? bs.btnGhost : bs.btnPrimary;
  const txtStyle = data.style === 'danger' ? bs.btnDangerText : data.style === 'ghost' ? bs.btnGhostText : bs.btnPrimaryText;
  const label = (
    <>
      {data.style !== 'danger' && data.style !== 'ghost' ? <AccentFill /> : null}
      <Text style={txtStyle}>{data.label}</Text>
    </>
  );
  if (data.action) {
    return (
      <ActionPressable actionRef={data.action} handlers={handlers} style={btnStyle}>
        {label}
      </ActionPressable>
    );
  }
  return <View style={btnStyle}>{label}</View>;
}
