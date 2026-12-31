import { expect, it } from 'vitest';
import { departureCopy } from '../src/domains/platform/push.ts';

it('localizes each participant independently and never adds a blank dungeon', () => {
  expect(departureCopy('en', 'Guild', 'Run', '', 1).body).toBe('Run departs in 1 minute');
  expect(departureCopy('en', 'Guild', 'Run', 'Boss', 5).body).toBe('Run departs in 5 minutes · Boss');
  expect(departureCopy('es', 'Guild', 'Run', null, 5).title).toContain('Aviso');
  expect(departureCopy('fr', 'Guild', 'Run', null, 5).title).toContain('Rappel');
  expect(departureCopy('zh-TW', 'Guild', 'Run', null, 5).title).toContain('發車');
  expect(departureCopy(undefined, 'Guild', 'Run', 'Boss', 5).body).toBe('「Run」还有 5 分钟发车 · 副本：Boss');
});
