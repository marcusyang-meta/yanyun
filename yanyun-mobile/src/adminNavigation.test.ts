import { describe, expect, it } from 'vitest';
import { adminNavigation } from '../../packages/adminNavigation';

const labels = {
  adminGroupMembersLabel: 'Members', adminGroupActivitiesLabel: 'Activities',
  adminGroupDataLabel: 'Data', adminGroupSettingsLabel: 'Settings',
};
const panels = [
  { key: 'profile', cap: 'profile', label: 'About' },
  { key: 'recruit', cap: 'recruit', label: 'Applications' },
  { key: 'events', cap: 'events', label: 'Schedule' },
  { key: 'stats', cap: 'stats', label: 'Reports' },
  { key: 'discord', cap: 'discord', label: 'Discord' },
];

describe('guild admin groups', () => {
  it('preserves the requested panel while grouping destinations consistently', () => {
    const nav = adminNavigation(labels, panels.map(panel => panel.cap), panels, 'discord');
    expect(nav.groups.map(g => g.label)).toEqual(['Members', 'Activities', 'Data', 'Settings']);
    expect(nav.group?.tabs.map(t => t.key)).toEqual(['profile', 'discord']);
    expect(nav.active).toBe('discord');
  });

  it('omits ungranted panels and groups without a visible destination', () => {
    const nav = adminNavigation(labels, ['events'], panels, 'recruit');
    expect(nav.groups.map(g => g.label)).toEqual(['Activities']);
    expect(nav.active).toBe('events');
    expect(adminNavigation(labels, [], panels).group).toBeUndefined();
  });

  it.each([true, false])('uses the server verdict for an optional surface, present=%s', (surface) => {
    const items = [...panels, { key: 'insights', label: 'Insights', surface }];
    const nav = adminNavigation(labels, ['profile'], items, 'insights');
    expect(nav.active).toBe(surface ? 'insights' : 'profile');
    expect(nav.group?.label).toBe(surface ? 'Data' : 'Settings');
  });
});
