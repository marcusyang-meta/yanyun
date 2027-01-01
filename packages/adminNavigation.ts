// Keep the public route names stable on each client. The server supplies
// the captions and capabilities. Missing surfaces never become destinations.
export type AdminPanel = {
  key: string;
  label: string;
  cap?: string;
  surface?: boolean;
};

const sections = [
  ['adminGroupMembersLabel', ['roster', 'recruit', 'governance', 'audit']],
  ['adminGroupActivitiesLabel', ['events', 'tools', 'season', 'ops']],
  ['adminGroupDataLabel', ['stats', 'insights', 'guides', 'recaps', 'combat']],
  ['adminGroupSettingsLabel', ['profile', 'overview', 'discord', 'settings', 'reminders', 'premium']],
] as const;

type Labels = Partial<Record<typeof sections[number][0], string>>;

export function adminNavigation(labels: Labels, capabilities: readonly string[], panels: AdminPanel[], requested?: string) {
  const available = panels.filter(panel => panel.label && panel.surface !== false
    && (!panel.cap || capabilities.includes(panel.cap)));
  const groups = sections.flatMap(([key, items]) => {
    const tabs = items.flatMap(id => available.filter(panel => panel.key === id));
    return tabs.length ? [{ key, label: labels[key] ?? tabs[0].label, tabs }] : [];
  });
  const active = available.find(panel => panel.key === requested) ?? available[0];
  const group = groups.find(entry => entry.tabs.includes(active));
  return { groups, group, active: active?.key };
}
