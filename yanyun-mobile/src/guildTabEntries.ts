// Entry mapping for the guild home's floating bottom capsule bar.
// Pure data in / out — no React Native imports — so the mapping is
// unit-testable; GuildTabBar renders whatever this returns.
//
// Same names, same order as the web sidebar (UI unify): 组队 /
// 盟友 / 洞察. Guides and profile are personal-only. Labels are the
// shell's homeTab*Label fields composed per guild by the backend
// (allies/insights labels are null when the surface does not exist
// for this guild — paygate verdict — and no entry renders then);
// the client never fabricates them.
export type GuildTabIcon = 'team' | 'dex' | 'sect' | 'allies' | 'insights' | 'profile'
  | 'home' | 'lobby' | 'my' | 'find' | 'reserved' | 'logs' | 'guilds';

export type GuildTabEntry = {
  // Section key the entry activates ('profile' routes instead).
  key: string;
  label: string;
  icon: GuildTabIcon;
  active: boolean;
};

export type GuildSectionLabels = readonly (readonly [string, string])[];

const SECTION_ORDER: readonly GuildTabIcon[] = ['team', 'reserved', 'allies', 'insights'];

export function visibleGuildSection<T extends string>(
  requested: T, labels: GuildSectionLabels | null,
): T | 'team' {
  return labels?.some(([key, label]) => key === requested && label) ? requested : 'team';
}

export function buildGuildTabEntries(args: {
  sectionLabels: GuildSectionLabels | null;
  section: string;
}): GuildTabEntry[] | null {
  const { sectionLabels, section } = args;
  // The shell labels are the gate: without them there is no
  // composed section set to mirror, and the screen keeps its
  // single-surface form (no capsule).
  if (!sectionLabels) return null;
  const byKey = new Map(sectionLabels);
  const entries: GuildTabEntry[] = [];
  for (const key of SECTION_ORDER) {
    const label = byKey.get(key);
    if (label) entries.push({ key, label, icon: key, active: section === key });
  }
  return entries;
}

const personalTabs = ['home', 'tools', 'lobby', 'guilds', 'account'] as const;
type PersonalTabKey = typeof personalTabs[number];

export function personalRoot(tab: string, recruitOrigin: 'home' | 'guilds' = 'home', tripOrigin: 'home' | 'account' = 'account'): PersonalTabKey {
  switch (tab) {
    case 'lobby': return 'lobby';
    case 'recruit': return recruitOrigin;
    case 'tools': case 'dex': case 'quick': return 'tools';
    case 'guilds': case 'find': return 'guilds';
    case 'my': return tripOrigin;
    case 'account': case 'logs': case 'profile': return 'account';
    default: return 'home';
  }
}

export function buildPersonalTabEntries(args: {
  tab: string;
  recruitOrigin?: 'home' | 'guilds';
  tripOrigin?: 'home' | 'account';
  labels: Record<PersonalTabKey, string>;
}): GuildTabEntry[] {
  const icons: Record<PersonalTabKey, GuildTabIcon> = {
    home: 'home', tools: 'dex', lobby: 'lobby', guilds: 'guilds', account: 'profile',
  };
  return personalTabs.map(key => ({
    key, label: args.labels[key], icon: icons[key], active: personalRoot(args.tab, args.recruitOrigin, args.tripOrigin) === key,
  }));
}

// A single line sits below a 24pt icon in a fixed-height capsule. Reserve
// the entry padding and use the short lobby name only when the full one
// won't fit. The original label stays on the button for screen readers.
export function tabCaption(entry: GuildTabEntry, width: number, fontScale: number, shortLobby: string) {
  const available = width - 4;
  const latin = /^[\x20-\x7e]+$/.test(entry.label);
  // At 11pt, the longest compact Latin labels (Guides, Guilds) need ~40pt.
  const maxScale = latin ? Math.max(1, Math.min(1.5, available / 40)) : 1.5;
  const compact = entry.key === 'lobby' && width > 0 &&
    available < (latin ? 80 : 44) * Math.min(maxScale, fontScale);
  return { text: compact ? shortLobby : entry.label, maxScale };
}
