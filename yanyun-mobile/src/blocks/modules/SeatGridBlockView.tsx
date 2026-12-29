import React from 'react';
import { Text, View } from 'react-native';
import { useFragment } from 'react-relay';
import { SeatGridBlockFragment } from '../fragments';
import type { ActionHandlers, fragments_SeatGridBlock$data, fragments_SeatGridBlock$key } from '@yanyun/blocks-core';
import ActionPressable from './ActionPressable';
import { useBlockStyles } from './styles';

type SeatEntryData = fragments_SeatGridBlock$data['seats'][number];

interface SeatCopy {
  emptyJoinLabel?: string | null;
  emptyLabel?: string | null;
  leaderLabel?: string | null;
}

function SeatCell({ seat, handlers, copy }: {
  seat: SeatEntryData; handlers: ActionHandlers; copy: SeatCopy;
}) {
  const bs = useBlockStyles();
  // Mirrors Web SeatGrid cell anatomy: taken seat = nickname (15, gold) +
  // sect/role line (12, plain), no index or role chip; empty seat = dashed
  // cell with centered single-line copy (seatEmptyJoinLabel if joinable,
  // else seatEmptyLabel; both supplied by the detail page shell).
  const pt = handlers.pageText;
  const cellStyle = [
    bs.seatCell,
    seat.occupied ? bs.seatTaken : seat.action ? bs.seatFreeJoin : bs.seatFree,
  ];
  const body = seat.occupied ? (
    <>
      <View style={bs.seatNameRow}>
        <Text style={bs.seatName} numberOfLines={1}>{seat.nickname}</Text>
        {seat.isLeader && (copy.leaderLabel ?? pt?.seatLeaderLabel) ? (
          <View style={bs.seatLeaderTag}>
            <Text style={bs.seatLeaderText}>{copy.leaderLabel ?? pt?.seatLeaderLabel}</Text>
          </View>
        ) : null}
      </View>
      {(seat.weapon || seat.role) ? (
        <Text style={bs.seatSub} numberOfLines={1}>
          {seat.weapon ?? ''}{seat.role ? `${seat.weapon ? ' · ' : ''}${seat.role}` : ''}
        </Text>
      ) : null}
    </>
  ) : (
    <Text style={bs.seatEmptyText}>
      {seat.action
        ? (copy.emptyJoinLabel ?? pt?.seatEmptyJoinLabel ?? '')
        : (copy.emptyLabel ?? pt?.seatEmptyLabel ?? '')}
    </Text>
  );
  if (seat.action) {
    return (
      <ActionPressable actionRef={seat.action} handlers={handlers} style={cellStyle}>
        {body}
      </ActionPressable>
    );
  }
  return <View style={cellStyle}>{body}</View>;
}

export default function SeatGridBlockView(props: {
  SeatGridBlock: fragments_SeatGridBlock$key;
  handlers: ActionHandlers;
}) {
  const bs = useBlockStyles();
  const data = useFragment(SeatGridBlockFragment, props.SeatGridBlock);
  const seats = data.seats ?? [];
  // Occupied seats keep the two-column grid; empty seats collapse
  // into one invite row (web sync 2026-12-27) instead of N dashed
  // cells. The invite carries the first empty seat's join action;
  // with no join action (closed/completed/read-only) no invite
  // renders at all.
  const occupied = seats.filter((seat) => seat.occupied);
  const empty = seats.filter((seat) => !seat.occupied);
  const inviteSeat = empty.find((seat) => seat.action);
  const rows: SeatEntryData[][] = [];
  for (let i = 0; i < occupied.length; i += 2) rows.push(occupied.slice(i, i + 2));
  const tpl = data.emptyInviteTemplate ?? props.handlers.pageText?.seatEmptyInviteTemplate;
  const inviteText = tpl ? tpl.split('{n}').join(String(empty.length)) : '';
  return (
    <View style={bs.grid}>
      {rows.map((row, ri) => (
        <View key={ri} style={bs.seatRowWrap}>
          {row.map((seat) => (
            <SeatCell
              key={seat.index}
              seat={seat}
              handlers={props.handlers}
              copy={{
                emptyJoinLabel: data.emptyJoinLabel,
                emptyLabel: data.emptyLabel,
                leaderLabel: data.leaderLabel,
              }}
            />
          ))}
          {row.length === 1 && <View style={bs.seatCellSpacer} />}
        </View>
      ))}
      {inviteSeat && inviteText ? (
        <ActionPressable actionRef={inviteSeat.action!} handlers={props.handlers} style={bs.seatInvite}>
          <Text style={bs.seatInviteText}>{inviteText}</Text>
        </ActionPressable>
      ) : null}
    </View>
  );
}
