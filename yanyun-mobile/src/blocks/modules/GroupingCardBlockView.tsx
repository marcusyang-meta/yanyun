import React from 'react';
import { Text, View } from 'react-native';
import { useFragment } from 'react-relay';
import { GroupingCardBlockFragment } from '../fragments';
import { CardFill, GoldFill, Seal } from '../../components/ui';
import type { ActionHandlers, fragments_GroupingCardBlock$key } from '@yanyun/blocks-core';
import ActionPressable from './ActionPressable';
import { blockStyles } from './styles';

export default function GroupingCardBlockView(props: {
  GroupingCardBlock: fragments_GroupingCardBlock$key;
  handlers: ActionHandlers;
}) {
  const { handlers } = props;
  const data = useFragment(GroupingCardBlockFragment, props.GroupingCardBlock);
  // Card row: [36px seal] [middle: type chip + title / meta row
  // dual-zone clocks · people · dungeon] [status pill only when
  // the car is not open — the server sends empty statusText for
  // open cars] [>]. The day header carries the date.
  const sealText = data.sealText ?? handlers.pageText?.sealText;
  const inner = (
    <>
      <CardFill />
      <View style={blockStyles.cardRow}>
        {sealText ? <Seal char={sealText} size={36} brush={false} /> : null}
        <View style={blockStyles.cardMain}>
          <View style={blockStyles.cardTitleRow}>
            {data.badgeText ? (
              <View style={blockStyles.typeChip}><Text style={blockStyles.typeChipText}>{data.badgeText}</Text></View>
            ) : null}
            <Text style={blockStyles.cardTitle}>{data.cardTitle}</Text>
          </View>
          <Text style={blockStyles.cardMeta}>
            {[data.timeText, data.peopleText, data.dungeonName].filter(Boolean).join(' · ')}
          </Text>
        </View>
        {data.statusText ? (
          <View style={[blockStyles.statusPill, blockStyles.statusClosed]}>
            <Text style={[blockStyles.statusText, blockStyles.statusClosedText]}>{data.statusText}</Text>
          </View>
        ) : data.leaveAction || data.joinAction || data.proxyAction ? (
          <View style={blockStyles.cardActions}>
            {data.leaveAction ? (
          // Seated: cancel is the action (secondary), same fixed
          // size as join. Presence of the action object is the
          // server verdict; leave confirm copy rides the object.
          <ActionPressable
            actionRef={data.leaveAction}
            handlers={handlers}
            style={[blockStyles.cardAction, blockStyles.cardActionSecondary]}
          >
            <Text style={blockStyles.cardActionSecondaryText}>{data.leaveLabel ?? handlers.pageText?.leaveLabel ?? ''}</Text>
          </ActionPressable>
        ) : data.joinAction ? (
          // One-click seat （报名， backend joinLabel): the only primary.
          <ActionPressable
            actionRef={data.joinAction}
            handlers={handlers}
            style={[blockStyles.cardAction, blockStyles.cardActionPrimary]}
          >
            <GoldFill />
            <Text style={blockStyles.cardActionPrimaryText}>{data.joinLabel ?? handlers.pageText?.joinLabel ?? ''}</Text>
          </ActionPressable>
            ) : null}
            {data.proxyAction ? (
              <ActionPressable
                actionRef={data.proxyAction}
                handlers={handlers}
                style={[blockStyles.cardAction, blockStyles.cardActionSecondary]}
              >
                <Text style={blockStyles.cardActionSecondaryText}>{data.proxyLabel ?? handlers.pageText?.proxyLabel ?? ''}</Text>
              </ActionPressable>
            ) : null}
          </View>
        ) : data.occupiedCount >= data.maxSlots && data.maxSlots > 0 ? (
          <View style={[blockStyles.cardAction, blockStyles.cardActionMuted]}>
            <Text style={blockStyles.cardActionMutedText}>{data.fullLabel ?? handlers.pageText?.fullLabel ?? ''}</Text>
          </View>
        ) : (
          <Text style={blockStyles.cardChev}>›</Text>
        )}
      </View>
    </>
  );
  if (data.action) {
    return (
      <ActionPressable actionRef={data.action} handlers={handlers} style={blockStyles.card}>
        {inner}
      </ActionPressable>
    );
  }
  return <View style={blockStyles.card}>{inner}</View>;
}
