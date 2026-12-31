// Entry mapping for the guild home's floating bottom capsule bar.
// Pure data in / out — no React Native imports — so the mapping is
// unit-testable; GuildTabBar renders whatever this returns.
//
// Same names, same order as the web sidebar (UI unify): 组队 /
// 攻略 / 流派攻略 / 盟友 / 洞察, then 我的 last. Labels are the
// shell's homeTab*Label fields composed per guild by the backend
// (allies/insights labels are null when the surface does not exist
// for this guild — paygate verdict — and no entry renders then);
// the client never fabricates them.
export type GuildTabIcon = 'team' | 'dex' | 'sect' | 'allies' | 'insights' | 'profile'
  | 'home' | 'my' | 'find' | 'reserved' | 'logs' | 'guilds';

export type GuildTabEntry = {
  // Section key the entry activates ('profile' routes instead).
  key: string;
  label: string;
  icon: GuildTabIcon;
  active: boolean;
};

export type GuildSectionLabels = readonly (readonly [string, string])[];

const SECTION_ORDER: readonly GuildTabIcon[] = ['team', 'dex', 'sect', 'allies', 'insights'];

export function buildGuildTabEntries(args: {
  sectionLabels: GuildSectionLabels | null;
  section: string;
  profileLabel?: string | null;
}): GuildTabEntry[] | null {
  const { sectionLabels, section, profileLabel } = args;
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
  entries.push({ key: 'profile', label: profileLabel ?? '', icon: 'profile', active: false });
  return entries;
}

// Personal mode uses the SAME bottom-capsule section method as
// guild mode (marcus 2026-12-31: navigation method unified,
// content differentiated). Labels are server-served personal nav
// labels; a missing label drops that entry, never fabricated.
export type PersonalTabKey = 'my' | 'find' | 'reserved' | 'logs' | 'sect' | 'dex';
export function buildPersonalTabEntries(args: {
  tab: string;
  labels: Partial<Record<PersonalTabKey, string | null | undefined>>;
}): GuildTabEntry[] {
  const order: PersonalTabKey[] = ['my', 'find', 'reserved', 'logs', 'sect', 'dex'];
  return order
    .filter((key) => !!args.labels[key])
    .map((key) => ({
      key, label: args.labels[key] as string, icon: key, active: args.tab === key,
    }));
}
