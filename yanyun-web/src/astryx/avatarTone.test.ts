import { describe, expect, it } from 'vitest';
import { avatarToneClass } from './avatarTone';

describe('avatarToneClass', () => {
  it('always returns one of the six tone classes', () => {
    const seeds = [
      '', 'a', '阿澈', '老白', '青衫', '小满', '归鸿', '听雪', '南枝', '半夏',
      '42', 'member-1', '叽哩呱啦', 'x'.repeat(64),
    ];
    for (const seed of seeds) {
      expect(avatarToneClass(seed)).toMatch(/^avatar-tone-[0-5]$/);
    }
  });

  it('is deterministic per seed', () => {
    expect(avatarToneClass('阿澈')).toBe(avatarToneClass('阿澈'));
  });
});
