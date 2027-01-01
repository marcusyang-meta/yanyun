import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { TextInput } from '@astryxdesign/core/TextInput';
import type { DateFilter } from '../../../packages/guildSearch';
import { effectiveLocaleTag } from '../lib/locale';
import type { Viewer } from '../lib/viewer';
import { SelectField, type Rec } from './guild/common';

export type GuildSearchState = {
  day?: DateFilter;
  free?: number;
  guild?: string;
  dungeon?: string;
  cursors?: string[];
};

export function GuildSearch({ page, guilds, filters, change }: {
  page: Rec;
  guilds: Viewer['guilds'];
  filters: GuildSearchState;
  change: (filters: GuildSearchState) => void;
}) {
  const [draft, setDraft] = useState(filters.dungeon ?? '');
  const apply = (patch: GuildSearchState) => change({ ...filters, ...patch, cursors: [] });
  return (
    <form onSubmit={event => { event.preventDefault(); apply({ dungeon: draft.trim() }); }}>
      <VStack gap={3}>
        <SegmentedControl label={page.allDays} value={filters.day ?? 'allDays'} size="md" layout="fill"
          onChange={day => apply({ day: day as DateFilter })}>
          {(['allDays', 'today', 'tomorrow', 'thisWeek'] as const).map(day =>
            <SegmentedControlItem key={day} value={day} label={page[day]} />)}
        </SegmentedControl>
        <HStack gap={3} vAlign="center" wrap="wrap">
          {guilds.length > 1 && <SelectField label={page.allGuilds} isLabelHidden value={filters.guild ?? ''}
            options={[{ value: '', label: page.allGuilds },
              ...guilds.map(g => ({ value: g.slug, label: g.name || g.slug }))]}
            onChange={guild => apply({ guild: guild || undefined })} />}
          <CheckboxInput label={page.twoSeats} value={filters.free === 2}
            onChange={checked => apply({ free: checked ? 2 : 1 })} />
        </HStack>
        <TextInput label={page.dungeonSearch} isLabelHidden placeholder={page.dungeonSearch}
          value={draft} onChange={setDraft} width="100%" />
        <HStack gap={2}>
          <Button label={effectiveLocaleTag().startsWith('zh') ? '搜索' : 'Search'} type="submit" size="md" variant="primary" />
          <Button label={page.clearFilters} type="button" size="md" variant="ghost"
            onClick={() => { setDraft(''); change({}); }} />
        </HStack>
      </VStack>
    </form>
  );
}
