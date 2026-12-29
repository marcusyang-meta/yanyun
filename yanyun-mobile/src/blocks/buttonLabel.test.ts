import { describe, it, expect } from 'vitest';
import { stripLeadingPictograph } from './buttonLabel';

describe('stripLeadingPictograph', () => {
  it('drops a leading pictograph and its separator space', () => {
    expect(stripLeadingPictograph('\u{1F4CB} Save as template')).toBe('Save as template');
    expect(stripLeadingPictograph('\u{1F517} Share')).toBe('Share');
    expect(stripLeadingPictograph('\u270F\uFE0F Edit')).toBe('Edit');
  });

  it('leaves plain labels untouched', () => {
    expect(stripLeadingPictograph('New squad')).toBe('New squad');
    expect(stripLeadingPictograph('10-Man Raids')).toBe('10-Man Raids');
    expect(stripLeadingPictograph('')).toBe('');
  });
});
