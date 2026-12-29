import React from 'react';
import { Text, View } from 'react-native';
import { useFragment } from 'react-relay';
import { avatarToneIndex, modernAvatarTones } from '@yanyun/theme';
import { GroupingCardBlockFragment } from '../fragments';
import { useAppearance } from '../../appearance';
import type { ActionHandlers, fragments_GroupingCardBlock$key } from '@yanyun/blocks-core';
import ActionPressable from './ActionPressable';
import { useBlockStyles } from './styles';

// B card (UI unify): the same structure as the web car card —
// indigo time block (weekday + big local clock + date, no zone
// label), title + type chip (+ closed chip), dungeon · leader
// meta, avatar stack + seat count + seats-left + progress, and
// the action column where only join is primary. Every value is
// server-composed on GroupingCardBlock; presence of an action
// object is the verdict, exactly as on web.
export default function GroupingCardBlockView(props: {
  GroupingCardBlock: fragments_GroupingCardBlock$key;
  handlers: ActionHandlers;
}) {
  const bs = useBlockStyles();
  const { mode } = useAppearance();
  const { handlers } = props;
  const data = useFragment(GroupingCardBlockFragment, props.GroupingCardBlock);
  const occupied = data.occupiedCount;
  const max = data.maxSlots;
  const full = max > 0 && occupied >= max;
  const closed = !!data.statusText;
  const members = data.seatedNicknames ?? [];
  const overflow = occupied - members.length;
  const meta = [data.dungeonName, data.leaderText].filter(Boolean).join(' · ');
  const tones = modernAvatarTones[mode];

  const inner = (
    <View style={bs.cardRow}>
      <View style={bs.timeBlock}>
        {data.clockText ? (
          <>
            <Text style={bs.timeWeekday}>{data.weekdayText}</Text>
            <Text style={bs.timeClock}>{data.clockText}</Text>
            {data.dateText ? <Text style={bs.timeDate}>{data.dateText}</Text> : null}
          </>
        ) : (
          <Text style={bs.timeUndated}>{data.undatedText}</Text>
        )}
      </View>
      <View style={bs.cardMain}>
        <View style={bs.cardTitleRow}>
          <Text style={bs.cardTitle} numberOfLines={1}>{data.cardTitle}</Text>
          {data.badgeText ? (
            <View style={bs.typeChip}><Text style={bs.typeChipText}>{data.badgeText}</Text></View>
          ) : null}
          {closed ? (
            <View style={bs.statusPill}>
              <Text style={[bs.statusText, bs.statusClosedText]}>{data.statusText}</Text>
            </View>
          ) : null}
        </View>
        {meta ? <Text style={bs.cardMeta} numberOfLines={1}>{meta}</Text> : null}
        <View style={bs.seatLine}>
          <View style={bs.avatarStack}>
            {members.map((nickname, i) => {
              const tone = tones[avatarToneIndex(nickname)];
              return (
                <View
                  key={i}
                  style={[
                    bs.stackAvatar,
                    i === 0 && bs.stackAvatarFirst,
                    { backgroundColor: tone.bg },
                  ]}
                >
                  <Text style={[bs.stackAvatarText, { color: tone.fg }]}>
                    {nickname.slice(0, 1)}
                  </Text>
                </View>
              );
            })}
            {overflow > 0 ? (
              <View style={bs.stackMore}>
                <Text style={bs.stackMoreText}>+{overflow}</Text>
              </View>
            ) : null}
          </View>
          <Text style={bs.seatsNum}>
            {occupied}
            <Text style={bs.seatsCap}>/{max}</Text>
          </Text>
          {data.seatsLeftText ? (
            <Text style={bs.seatsLeft}>{data.seatsLeftText}</Text>
          ) : null}
          <View style={bs.progressTrack}>
            <View
              style={[
                bs.progressFill,
                full && !closed && bs.progressFull,
                closed && bs.progressClosed,
                { width: `${max > 0 ? Math.min(100, (occupied / max) * 100) : 0}%` },
              ]}
            />
          </View>
        </View>
      </View>
      {data.leaveAction || data.joinAction || data.proxyAction ? (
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
            // One-click seat (backend joinLabel): the only primary.
            <ActionPressable
              actionRef={data.joinAction}
              handlers={handlers}
              style={[bs.cardAction, bs.cardActionPrimary]}
            >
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
      ) : full ? (
        <View style={[bs.cardAction, bs.cardActionMuted]}>
          <Text style={bs.cardActionMutedText}>{data.fullLabel ?? handlers.pageText?.fullLabel ?? ''}</Text>
        </View>
      ) : null}
    </View>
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
