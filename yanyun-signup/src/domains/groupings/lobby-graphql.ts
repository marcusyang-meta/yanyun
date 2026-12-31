import { notifyLobby } from './seathub.ts';
import type { Context } from '../platform/context.ts';
import { rateLimitGql } from '../platform/graphql-base.ts';
import { lobbyPage, publishRide, lobbyDeparture, joinRide, exitRide } from './lobby.ts';
import { findWeekDuplicateCar } from './week-duplicate.ts';

type Request = {
  action: 'PUBLISH' | 'JOIN' | 'LEAVE' | 'CANCEL';
  code?: string;
  nickname?: string;
  title?: string;
  capacity?: number;
  departure?: number;
  confirmWeekDuplicate?: boolean;
};

const now = () => Math.floor(Date.now() / 1000);
const fail = (errorCode: string, conflict?: string) => ({ ok: false, errorCode, conflict });
const valid = (value: string, max: number) =>
  value.length > 0 && value.length <= max && !/[\p{Cc}\p{Cf}]/u.test(value);

export function publicRides(_: unknown, args: { mine?: boolean; after?: string }, ctx: Context) {
  return lobbyPage(ctx.env.DB, ctx.user?.userId ?? null, now(), !!args.mine, args.after);
}

export async function updateLobby(_: unknown, { input }: { input: Request }, ctx: Context) {
  const result = await applyChange(input, ctx);
  if (result.ok) {
    // A transient push failure must not turn a committed write into a retry.
    const push = notifyLobby(ctx.env).catch(() => {});
    if (ctx.executionCtx) ctx.executionCtx.waitUntil(push);
    else await push;
  }
  return result;
}

async function applyChange(input: Request, ctx: Context) {
  if (!ctx.user) return fail('loginRequired');
  const { userId, discordId } = ctx.user;
  const db = ctx.env.DB;
  if (!rateLimitGql('lobby:' + userId, 20)) return fail('rateLimited');
  const { action, code } = input;
  if (action !== 'PUBLISH' && !code) return fail('invalid');
  if (action === 'LEAVE' || action === 'CANCEL') {
    return await exitRide(db, userId, code!, action === 'CANCEL') ? { ok: true, code } : fail('unavailable');
  }
  const nickname = input.nickname?.trim() ?? '';
  if (!valid(nickname, 24)) return fail('invalid');
  const title = input.title?.trim() ?? '';
  const capacity = input.capacity ?? 0;
  const publishing = action === 'PUBLISH';
  const departure = publishing ? input.departure : await lobbyDeparture(db, code!);
  if (!departure || departure <= now()) return fail(publishing ? 'invalid' : 'unavailable');
  if (publishing && (!valid(title, 48) || capacity < 2 || capacity > 30 || departure > now() + 30 * 86400)) {
    return fail('invalid');
  }
  if (!input.confirmWeekDuplicate) {
    const conflict = await findWeekDuplicateCar(db, discordId, userId, 0, departure);
    if (conflict) return fail('alreadyBookedThisWeek', conflict.title);
  }
  if (publishing) {
    const created = await publishRide(db, userId, now(), title, nickname, departure, capacity);
    return created ? { ok: true, code: created } : fail('hostLimit');
  }
  return await joinRide(db, userId, code!, nickname, now()) ? { ok: true, code } : fail('unavailable');
}

function fields<K extends string>(keys: K[]) {
  return Object.fromEntries(keys.map(key => [key, (row: Record<K, unknown>) => row[key]]));
}

export const lobbyTypes = {
  LobbyRide: fields(['code', 'title', 'host', 'departure', 'capacity', 'occupied',
    'hosting', 'joined', 'guestNames', 'next']),
  LobbyResult: fields(['ok', 'code', 'errorCode', 'conflict']),
};
