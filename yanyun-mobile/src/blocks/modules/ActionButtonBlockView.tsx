import React from 'react';
import { Text, View } from 'react-native';
import { useFragment } from 'react-relay';
import { ActionButtonBlockFragment } from '../fragments';
import { AccentFill } from '../../components/ui';
import type { ActionHandlers, fragments_ActionButtonBlock$key } from '@yanyun/blocks-core';
import ActionPressable from './ActionPressable';
import { useBlockStyles } from './styles';
import { stripLeadingPictograph } from '../buttonLabel';

export default function ActionButtonBlockView(props: {
  ActionButtonBlock: fragments_ActionButtonBlock$key;
  handlers: ActionHandlers;
}) {
  const bs = useBlockStyles();
  const { handlers } = props;
  const data = useFragment(ActionButtonBlockFragment, props.ActionButtonBlock);
  const styles = {
    primary: [bs.btnPrimary, bs.btnPrimaryText],
    ghost: [bs.btnGhost, bs.btnGhostText],
    danger: [bs.btnDanger, bs.btnDangerText],
    chip: [bs.btnChip, bs.btnChipText],
    chipSelected: [bs.btnChipSelected, bs.btnChipSelectedText],
    compact: [bs.btnCompact, bs.btnCompactText],
    compactDanger: [bs.btnCompactDanger, bs.btnCompactDangerText],
    text: [bs.btnText, bs.btnTextText],
    menu: [bs.btnMenu, bs.btnMenuText],
    menuDanger: [bs.btnMenuDanger, bs.btnMenuDangerText],
  } as const;
  const [btnStyle, txtStyle] = styles[data.style as keyof typeof styles] ?? styles.ghost;
  const label = (
    <>
      {data.style === 'primary' ? <AccentFill /> : null}
      <Text style={txtStyle} numberOfLines={1}>{stripLeadingPictograph(data.label)}</Text>
    </>
  );
  if (data.action) {
    return (
      <ActionPressable
        actionRef={data.action} handlers={handlers} style={btnStyle}
        selected={data.style === 'chip' || data.style === 'chipSelected' ? data.style === 'chipSelected' : undefined}
      >
        {label}
      </ActionPressable>
    );
  }
  return <View style={btnStyle}>{label}</View>;
}
