// Guild section navigation model shared by the shell (sidebar on
// desktop, tab bar on mobile) and the guild page itself. Primary
// sections are the everyday destinations and live in the shell
// nav; secondary sections ride along in the desktop sidebar and
// keep an in-page tab row on mobile, where the tab bar only has
// room for the primary four plus the profile entry. Labels are
// backend-served per guild (Guild.homeTab*Label, verdict-gated
// where the surface is gated); a null label means the section
// does not exist for this guild and no entry renders.

export const PRIMARY_SECTIONS = ['team', 'dex', 'sect', 'announcements'] as const;
export const SECONDARY_SECTIONS = ['schedule', 'market', 'allies', 'insights'] as const;
export const ALL_SECTIONS = [...PRIMARY_SECTIONS, ...SECONDARY_SECTIONS] as const;
export type SectionKey = typeof ALL_SECTIONS[number];

export interface GuildNavLabels {
  homeTabTeamLabel?: string | null;
  homeTabDexLabel?: string | null;
  homeTabSectLabel?: string | null;
  homeTabAnnouncementsLabel?: string | null;
  homeTabScheduleLabel?: string | null;
  homeTabMarketLabel?: string | null;
  homeTabAlliesLabel?: string | null;
  homeTabInsightsLabel?: string | null;
}

const LABEL_FIELD: Record<SectionKey, keyof GuildNavLabels> = {
  team: 'homeTabTeamLabel',
  dex: 'homeTabDexLabel',
  sect: 'homeTabSectLabel',
  announcements: 'homeTabAnnouncementsLabel',
  schedule: 'homeTabScheduleLabel',
  market: 'homeTabMarketLabel',
  allies: 'homeTabAlliesLabel',
  insights: 'homeTabInsightsLabel',
};

export function sectionLabel(
  guild: GuildNavLabels | null | undefined,
  key: SectionKey,
): string | null {
  return guild?.[LABEL_FIELD[key]] ?? null;
}

export function isSectionKey(value: string | null | undefined): value is SectionKey {
  return !!value && (ALL_SECTIONS as readonly string[]).includes(value);
}

/** Route for a guild section; the guild subdomain keeps clean paths. */
export function guildSectionPath(
  slug: string,
  key: SectionKey,
  hostSlug: string | null,
): string {
  const base = hostSlug === slug ? '/' : `/${slug}`;
  return key === 'team' ? base : `${base}?tab=${key}`;
}
