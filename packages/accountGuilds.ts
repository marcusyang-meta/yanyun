// Only pass the signed-in viewer's own guilds. Show how the member is
// known in each guild without repeating the account name above the list.
export function accountGuilds(
  guilds: readonly { slug: string; name?: string | null; viewerNick?: string | null }[],
  accountName: string,
  empty: string,
): string[] {
  if (!guilds.length) return [empty];
  const lines = guilds.slice(0, 2).map(guild => {
    const name = guild.name?.trim() || guild.slug;
    const nick = guild.viewerNick?.trim();
    return nick && nick !== accountName ? `${name} · ${nick}` : name;
  });
  if (guilds.length > 2) lines[1] += `  +${guilds.length - 2}`;
  return lines;
}
