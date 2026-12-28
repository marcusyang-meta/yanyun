/* ===================================================
 * Auto-signup skip notifications for weekly recurring
 * groupings: when materializing the next instance leaves an
 * opted-in member unseated (the car filled before their turn,
 * the last seat needs a healer, or they already hold a seat
 * in another car that week), the skip is announced instead of
 * silent — the member asked to be seated every week, so not
 * being seated is exactly the outcome they need to hear
 * about while there is still time to grab a seat by hand.
 *
 * Channels are the existing ones, with the same shapes the
 * departure reminder and the targeted nudge already use:
 *  - the guild's Discord channel webhook (tenants
 *    .discord_webhook), one message per materialization,
 *    mentioning only the skipped members, grouped by reason;
 *  - Expo push to each skipped member who registered a token.
 * There is no per-user in-app inbox to write to, and guild
 * announcements are an admin broadcast surface, so neither
 * is used for a personal outcome. A guild with no webhook
 * configured and members with no push token simply receive
 * nothing — coverage is never faked.
 *
 * Copy is fixed zh-CN Discord/push copy composed in the
 * service layer, the same nature as the reminder card and
 * the departure push (no viewer locale exists at
 * materialization time: the trigger may be another member's
 * list read). Delivery is best-effort and failure-isolated:
 * a failed send lands in error_log and never fails the
 * materialization or the request that triggered it.
 * =================================================== */
import { getTenantRowById } from '../guilds/tenants.ts';
import { webhookIdentity } from '../guilds/guildavatar.ts';
import { logError } from '../platform/error-log.ts';
import { pushTokensForUsers, sendExpoPush } from '../platform/push.ts';
import { carDetailUrl, neutralizeMentions, postWebhook } from './reminder.ts';
import type { AutoSeatOutcome } from './auto-signup.ts';

/** The skip outcomes worth telling the member about: they
 * expected a seat and did not get one. alreadySeated needs
 * no notice (they hold the seat); conflict/error are system
 * faults, already logged where they happened. */
export const NOTIFIABLE_SKIP_OUTCOMES: ReadonlySet<AutoSeatOutcome> = new Set([
  'full', 'needsHealer', 'weekDuplicate',
]);

export interface AutoSignupSkip {
  discordId: string;
  outcome: AutoSeatOutcome;
}

const SKIP_REASON_LABEL: Partial<Record<AutoSeatOutcome, string>> = {
  full: '满员',
  needsHealer: '满员（末位需奶）',
  weekDuplicate: '本周已报名其他车队',
};

/** One Discord message for one materialization: the skipped
 * members mentioned once each, grouped by reason, with the
 * new instance's detail link. The title is member-authored
 * text, so its mentions are neutralized — only the explicit
 * <@id> tokens may ping, and allowed_mentions carries the
 * same ID set (postWebhook's contract). */
export function buildAutoSignupSkipMessage(input: {
  title: string;
  detailUrl: string;
  skips: AutoSignupSkip[];
}): { content: string; userIds: string[] } {
  const byReason = new Map<AutoSeatOutcome, string[]>();
  const userIds: string[] = [];
  for (const skip of input.skips) {
    const ids = byReason.get(skip.outcome) || [];
    if (!ids.includes(skip.discordId)) ids.push(skip.discordId);
    byReason.set(skip.outcome, ids);
    if (!userIds.includes(skip.discordId)) userIds.push(skip.discordId);
  }
  const lines = [
    `【${neutralizeMentions(input.title)}】下一期已生成，但以下同道的自动报名未能落座：`,
  ];
  for (const [outcome, ids] of byReason) {
    lines.push(`· ${SKIP_REASON_LABEL[outcome] || '未能落座'}：${ids.map((id) => `<@${id}>`).join(' ')}`);
  }
  lines.push('自动报名仍保留，下一期会继续为你留座；如需本期座位，请到车队页查看：');
  lines.push(input.detailUrl);
  return { content: lines.join('\n'), userIds };
}

/** Announce one materialization's skips over the existing
 * channels. Never throws: every failure is logged and the
 * other channel still runs. Returns what was attempted, for
 * tests and the caller's log line. */
export async function notifyAutoSignupSkips(
  d1: D1Database,
  input: {
    tenant: number;
    title: string;
    eventId: number;
    skips: AutoSignupSkip[];
    expoBase?: string;
  },
): Promise<{ webhookSent: boolean; pushAttempted: number }> {
  const skips = input.skips.filter(
    (s) => s.discordId && NOTIFIABLE_SKIP_OUTCOMES.has(s.outcome),
  );
  const result = { webhookSent: false, pushAttempted: 0 };
  if (!skips.length) return result;
  const tenant = await getTenantRowById(d1, input.tenant).catch(() => null);
  if (!tenant) return result;
  const slug = tenant.slug;
  const detailUrl = carDetailUrl(slug, input.eventId);

  const webhook = String(tenant.discord_webhook || '').trim();
  if (webhook) {
    try {
      const { content, userIds } = buildAutoSignupSkipMessage({
        title: input.title, detailUrl, skips,
      });
      const identity = await webhookIdentity(d1, slug).catch(() => null);
      const res = await postWebhook(webhook, content, userIds, undefined, identity);
      result.webhookSent = res.ok;
      if (!res.ok) {
        void logError(d1, {
          source: 'recurrence', name: 'WebhookError', tenant: slug,
          message: String(res.error || 'auto-signup skip webhook failed'),
          context: { eventId: input.eventId, skipped: skips.length },
        });
      }
    } catch (e) {
      void logError(d1, {
        source: 'recurrence', error: e, tenant: slug,
        message: 'auto-signup skip webhook failed',
        context: { eventId: input.eventId, skipped: skips.length },
      });
    }
  }

  try {
    const byUser = await pushTokensForUsers(d1, skips.map((s) => s.discordId));
    if (byUser.size) {
      const reasonByDiscord = new Map(skips.map((s) => [s.discordId, s.outcome]));
      const messages: {
        to: string; title: string; body: string; sound: string;
        channelId: string; data: Record<string, string>;
      }[] = [];
      for (const [discordId, tokens] of byUser) {
        const reason = SKIP_REASON_LABEL[reasonByDiscord.get(discordId) as AutoSeatOutcome]
          || '未能落座';
        for (const to of tokens) {
          messages.push({
            to,
            title: `${tenant.guild_name || slug} · 自动报名未落座`,
            body: `「${input.title}」下一期自动报名因${reason}未能落座，自动报名仍保留。`,
            sound: 'default',
            channelId: 'default',
            data: { slug, groupingId: String(input.eventId), kind: 'auto_signup_skip' },
          });
        }
      }
      result.pushAttempted = messages.length;
      if (messages.length) await sendExpoPush(d1, messages, input.expoBase);
    }
  } catch (e) {
    void logError(d1, {
      source: 'recurrence', error: e, tenant: slug,
      message: 'auto-signup skip push failed',
      context: { eventId: input.eventId, skipped: skips.length },
    });
  }
  return result;
}
