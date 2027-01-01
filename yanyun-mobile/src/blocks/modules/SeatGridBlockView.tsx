import React from 'react';
import { Text, View } from 'react-native';
import { useFragment } from 'react-relay';
import { avatarToneIndex, modernAvatarTones } from '@yanyun/theme';
import { SeatGridBlockFragment } from '../fragments';
import { useAppearance } from '../../appearance';
import type { ActionHandlers, fragments_SeatGridBlock$data, fragments_SeatGridBlock$key } from '@yanyun/blocks-core';
import ActionPressable from './ActionPressable';
import { useBlockStyles } from './styles';

type SeatEntryData = fragments_SeatGridBlock$data['seats'][number];

interface SeatCopy {
  leaderLabel?: string | null;
}

// One flat roster row, mirroring the web list: tone avatar, name
// (+ leader tag), sect/role line, hairline divider. The viewer's
// own seat is the one the server gave a LeaveAction; it alone
// carries the accent wash, and tapping it still leaves.
function SeatRow({ seat, handlers, copy, last }: {
  seat: SeatEntryData; handlers: ActionHandlers; copy: SeatCopy; last: boolean;
}) {
  const bs = useBlockStyles();
  const { mode } = useAppearance();
  const mine = seat.action?.__typename === 'LeaveAction';
  const nickname = seat.nickname ?? '';
  const tone = modernAvatarTones[mode][avatarToneIndex(nickname)];
  const sub = [seat.weapon, seat.role].filter(Boolean).join(' \u00b7 ');
  const body = (
    <>
      <View style={[bs.seatAvatar, { backgroundColor: tone.bg }]}>
        <Text style={[bs.seatAvatarText, { color: tone.fg }]}>{nickname.slice(0, 1)}</Text>
      </View>
      <View style={bs.seatMain}>
        <View style={bs.seatNameRow}>
          <Text style={bs.seatName} numberOfLines={1}>{nickname}</Text>
          {seat.isLeader && copy.leaderLabel ? (
            <View style={bs.seatLeaderTag}>
              <Text style={bs.seatLeaderText}>{copy.leaderLabel}</Text>
            </View>
          ) : null}
        </View>
        {sub ? <Text style={bs.seatSub} numberOfLines={1}>{sub}</Text> : null}
      </View>
    </>
  );
  const rowStyle = [bs.seatRow, mine && bs.seatRowMine, last && !mine && bs.seatRowLast];
  if (seat.action) {
    return (
      <ActionPressable actionRef={seat.action} handlers={handlers} style={rowStyle}>
        {body}
      </ActionPressable>
    );
  }
  return <View style={rowStyle}>{body}</View>;
}

export default function SeatGridBlockView(props: {
  SeatGridBlock: fragments_SeatGridBlock$key;
  handlers: ActionHandlers;
}) {
  const bs = useBlockStyles();
  const data = useFragment(SeatGridBlockFragment, props.SeatGridBlock);
  const seats = data.seats ?? [];
  // Occupied seats are flat rows; empty seats collapse into one
  // invite row (web sync) instead of N dashed cells. The invite
  // carries the first empty seat's join action; with no join
  // action (closed/completed/read-only) no invite renders at all.
  // Keep the server's seat indices and actions. Only the presentation order changes.
  const occupied = seats.filter(seat => seat.occupied).sort((a, b) =>
    Number(b.action?.__typename === 'LeaveAction') - Number(a.action?.__typename === 'LeaveAction'));
  const empty = seats.filter((seat) => !seat.occupied);
  const inviteSeat = empty.find((seat) => seat.action);
  const tpl = data.emptyInviteTemplate ?? props.handlers.pageText?.seatEmptyInviteTemplate;
  const inviteText = tpl ? tpl.split('{n}').join(String(empty.length)) : '';
  const leaderLabel = data.leaderLabel ?? props.handlers.pageText?.seatLeaderLabel;
  return (
    <View style={bs.grid}>
      {occupied.map((seat, i) => (
        <SeatRow
          key={seat.index}
          seat={seat}
          handlers={props.handlers}
          copy={{ leaderLabel }}
          last={i === occupied.length - 1 && !(inviteSeat && inviteText)}
        />
      ))}
      {inviteSeat && inviteText ? (
        <ActionPressable actionRef={inviteSeat.action!} handlers={props.handlers} style={bs.seatInvite}>
          <Text style={bs.seatInviteText} numberOfLines={1}>{inviteText}</Text>
        </ActionPressable>
      ) : null}
    </View>
  );
}
