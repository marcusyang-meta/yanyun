import { expect, it } from 'vitest';
import { hasRotation } from '../../packages/sectGuide';

it('distinguishes missing rotations from guides with only a video or notes', () => {
  expect(hasRotation(null)).toBe(false);
  expect(hasRotation({ opener: '  ', videoUrl: '' })).toBe(false);
  expect(hasRotation({ innerSkills: 'Skill' })).toBe(true);
  expect(hasRotation({ videoUrl: 'https://example.test/video' })).toBe(true);
});
