import { expect, it } from 'vitest';
import { guideRates, hasRotation } from '../../packages/sectGuide';

it('distinguishes missing rotations from guides with only a video or notes', () => {
  expect(hasRotation(null)).toBe(false);
  expect(hasRotation({ opener: '  ', videoUrl: '' })).toBe(false);
  expect(hasRotation({ innerSkills: 'Skill' })).toBe(true);
  expect(hasRotation({ videoUrl: 'https://example.test/video' })).toBe(true);
});

it('names the recorded stats and keeps notes separate from numeric targets', () => {
  const text = {
    sectRateAccuracyLabel: 'Accuracy', sectRateCritLabel: 'Crit', sectRateCritDamageLabel: 'Damage',
    sectTabRatesLabel: 'All targets', sectStatsLabel: 'Reference',
  };
  const partial = guideRates({ crit: '0%', accuracy: ' ', critDamage: '20%' }, text);
  expect(partial.title).toBe('Crit · Damage');
  expect(partial.rows.map(row => row.value)).toEqual(['', '0%', '20%']);
  const reference = guideRates({ note: 'Up to 40%' }, text);
  expect(reference.title).toBe('Reference');
  expect(reference.note).toBe('Up to 40%');
  expect(reference.rows.every(row => !row.value)).toBe(true);
  expect(guideRates(null, text).rows).toHaveLength(3);
  expect(guideRates({ accuracy: '1', crit: '2', critDamage: '3' }, text).title).toBe('All targets');
});
