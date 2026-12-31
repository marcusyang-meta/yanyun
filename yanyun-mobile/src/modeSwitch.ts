// Personal vs guild mode model (marcus rulings 2026-12-31, web
// first then mobile): the top-left switcher names the current
// mode and switches between the personal home and one guild. A
// person may be called differently in every Discord server, so
// guild contexts name the viewer by that guild's server nickname
// (viewerNick, global-name fallback) and personal contexts by the
// global name.
import type { GuildItem } from './api';

export type ShellMode = 'personal' | 'guild';

/** My display name inside one guild: server nick, else global. */
export function myNameInGuild(
  guild: Pick<GuildItem, 'viewerNick'> | null | undefined,
  globalName: string,
): string {
  return guild?.viewerNick?.trim() || globalName;
}

/** Switcher trigger lines for the current mode. */
export function modeTriggerLines(args: {
  mode: ShellMode;
  personalModeLabel: string;
  guildModeLabel: string;
  globalName: string;
  guild?: GuildItem | null;
}): { primary: string; secondary: string } {
  if (args.mode === 'personal') {
    return { primary: args.personalModeLabel, secondary: args.globalName };
  }
  const mine = myNameInGuild(args.guild, args.globalName);
  return {
    primary: args.guild?.name || args.guild?.slug || args.guildModeLabel,
    secondary: mine ? `${args.guildModeLabel} · ${mine}` : args.guildModeLabel,
  };
}

/** Dropdown row description: my name in that guild, only when it
 *  differs from the global name (otherwise it repeats the
 *  personal row and reads as clutter). */
export function guildRowDescription(
  guild: Pick<GuildItem, 'viewerNick'>,
  globalName: string,
): string | null {
  const nick = guild.viewerNick?.trim();
  return nick && nick !== globalName ? nick : null;
}
