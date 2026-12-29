import React from 'react';
import { Text, View } from 'react-native';
import { useFragment } from 'react-relay';
import { GroupingCardBlockFragment } from '../fragments';
import { AccentFill, GuildMark } from '../../components/ui';
import type { ActionHandlers, fragments_GroupingCardBlock$key } from '@yanyun/blocks-core';
import ActionPressable from './ActionPressable';
import { useBlockStyles } from './styles';

export default function GroupingCardBlockView(props: {
  GroupingCardBlock: fragments_GroupingCardBlock$key;
  handlers: ActionHandlers;
}) {
  const bs = useBlockStyles();
  const { handlers } = props;
  const data = useFragment(GroupingCardBlockFragment, props.GroupingCardBlock);
  // Card row: [36px seal] [middle: type chip + title / meta row
  // dual-zone clocks · people · dungeon] [status pill only when
  // the car is not open — the server sends empty statusText for
  // open cars] [>]. The day header carries the date.
  const sealText = data.sealText ?? handlers.pageText?.sealText;
  const inner = (
    <>
      <View style={bs.cardRow}>
        {sealText ? <GuildMark char={sealText} size={36} /> : null}
        <View style={bs.cardMain}>
          <View style={bs.cardTitleRow}>
            {data.badgeText ? (
              <View style={bs.typeChip}><Text style={bs.typeChipText}>{data.badgeText}</Text></View>
            ) : null}
            <Text style={bs.cardTitle}>{data.cardTitle}</Text>
          </View>
          <Text style={bs.cardMeta}>
            {[data.timeText, data.peopleText, data.dungeonName].filter(Boolean).join(' · ')}
          </Text>
        </View>
        {data.statusText ? (
          <View style={[bs.statusPill, bs.statusClosed]}>
            <Text style={[bs.statusText, bs.statusClosedText]}>{data.statusText}</Text>
          </View>
        ) : data.leaveAction || data.joinAction || data.proxyAction ? (
          <View style={bs.cardActions}>
            {data.leaveAction ? (
          // Seated: cancel is the action (secondary), same fixed
          // size as join. Presence of the action object is the
          // server verdict; leave confirm copy rides the object.
          <ActionPressable
            actionRef={data.leaveAction}
            handlers={handlers}
            style={[bs.cardAction, bs.cardActionSecondary]}
          >
            <Text style={bs.cardActionSecondaryText}>{data.leaveLabel ?? handlers.pageText?.leaveLabel ?? ''}</Text>
          </ActionPressable>
        ) : data.joinAction ? (
          // One-click seat （报名， backend joinLabel): the only primary.
          <ActionPressable
            actionRef={data.joinAction}
            handlers={handlers}
            style={[bs.cardAction, bs.cardActionPrimary]}
          >
            <AccentFill />
            <Text style={bs.cardActionPrimaryText}>{data.joinLabel ?? handlers.pageText?.joinLabel ?? ''}</Text>
          </ActionPressable>
            ) : null}
            {data.proxyAction ? (
              <ActionPressable
                actionRef={data.proxyAction}
                handlers={handlers}
                style={[bs.cardAction, bs.cardActionSecondary]}
              >
                <Text style={bs.cardActionSecondaryText}>{data.proxyLabel ?? handlers.pageText?.proxyLabel ?? ''}</Text>
              </ActionPressable>
            ) : null}
          </View>
        ) : data.occupiedCount >= data.maxSlots && data.maxSlots > 0 ? (
          <View style={[bs.cardAction, bs.cardActionMuted]}>
            <Text style={bs.cardActionMutedText}>{data.fullLabel ?? handlers.pageText?.fullLabel ?? ''}</Text>
          </View>
        ) : (
          <Text style={bs.cardChev}>›</Text>
        )}
      </View>
    </>
  );
  if (data.action) {
    return (
      <ActionPressable actionRef={data.action} handlers={handlers} style={bs.card}>
        {inner}
      </ActionPressable>
    );
  }
  return <View style={bs.card}>{inner}</View>;
}
