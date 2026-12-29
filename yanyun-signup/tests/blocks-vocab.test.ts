// Block vocabulary version safety (mobile rewrite Phase 0):
//  1) Registry completeness: every Block/Action implementer in the
//     canonical SDL has a since entry, and no entry names a type the
//     schema does not declare. A missing entry is the exact failure
//     that used to leak unknown actions to old clients.
//  2) Substitution: blocks above the declared version become
//     FallbackBlock in place (children included), actions above it
//     are nulled, and unregistered types are treated as above every
//     version instead of passing through.
//  3) Clamp: declared versions are bounded to [1, BLOCK_VOCAB_MAX].
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import {
  BLOCK_VOCAB_MAX, BLOCK_TYPE_SINCE, ACTION_TYPE_SINCE,
  clampBlocksVersion, substituteForVersion,
} from '../src/domains/platform/blocks.ts';

function schemaImplementers(iface: string): string[] {
  const sdl = readFileSync(new URL('../../packages/schema/schema.graphql', import.meta.url), 'utf8');
  const names: string[] = [];
  const re = new RegExp(`^type (\\w+) implements ${iface} \\{`, 'gm');
  for (const m of sdl.matchAll(re)) names.push(m[1]);
  return names.sort();
}

describe('block vocab registry', () => {
  it('registers every Block implementer in the canonical SDL', () => {
    expect(Object.keys(BLOCK_TYPE_SINCE).sort()).toEqual(schemaImplementers('Block'));
  });

  it('registers every Action implementer in the canonical SDL', () => {
    expect(Object.keys(ACTION_TYPE_SINCE).sort()).toEqual(schemaImplementers('Action'));
  });

  it('keeps every since version within the vocab range', () => {
    for (const since of [...Object.values(BLOCK_TYPE_SINCE), ...Object.values(ACTION_TYPE_SINCE)]) {
      expect(since).toBeGreaterThanOrEqual(0);
      expect(since).toBeLessThanOrEqual(BLOCK_VOCAB_MAX);
    }
    expect(BLOCK_TYPE_SINCE.FallbackBlock).toBe(0);
  });

  it('clamps declared versions', () => {
    expect(clampBlocksVersion(undefined)).toBe(1);
    expect(clampBlocksVersion(0)).toBe(1);
    expect(clampBlocksVersion(4)).toBe(4);
    expect(clampBlocksVersion(999)).toBe(BLOCK_VOCAB_MAX);
  });
});

describe('substituteForVersion', () => {
  const fallback = () => ({ __typename: 'FallbackBlock', _children: [], _action: null });
  const block = (typename: string, extra: Record<string, unknown> = {}) => ({
    __typename: typename, _children: [], _action: null, ...extra,
  });

  it('passes a v4 tree through unchanged for a v4 client', () => {
    const tree = [
      block('SectionBlock', {
        _children: [block('TextBlock'), block('ActionButtonBlock', {
          _action: { __typename: 'CompleteAction' },
        })],
      }),
    ];
    const out = substituteForVersion(tree, 4, fallback);
    expect(out[0].__typename).toBe('SectionBlock');
    expect(out[0]._children[1]._action.__typename).toBe('CompleteAction');
  });

  it('replaces v5 blocks with FallbackBlock for a v4 client, in place', () => {
    const tree = [block('TextBlock'), block('CardBlock', { _children: [block('TextBlock')] }), block('DividerBlock')];
    const out = substituteForVersion(tree, 4, fallback);
    expect(out.map((b: { __typename: string }) => b.__typename))
      .toEqual(['TextBlock', 'FallbackBlock', 'FallbackBlock']);
  });

  it('keeps v5 blocks for a v5 client and substitutes nested v5 children for v4', () => {
    const tree = [block('SectionBlock', { _children: [block('KeyValueBlock')] })];
    expect(substituteForVersion(tree, 5, fallback)[0]._children[0].__typename).toBe('KeyValueBlock');
    const tree2 = [block('SectionBlock', { _children: [block('KeyValueBlock')] })];
    expect(substituteForVersion(tree2, 4, fallback)[0]._children[0].__typename).toBe('FallbackBlock');
  });

  it('nulls actions above the declared version but keeps the block', () => {
    const tree = [block('ActionButtonBlock', { _action: { __typename: 'ShareAction' } })];
    const out = substituteForVersion(tree, 4, fallback);
    expect(out[0].__typename).toBe('ActionButtonBlock');
    expect(out[0]._action).toBeNull();
    const tree5 = [block('ActionButtonBlock', { _action: { __typename: 'ShareAction' } })];
    expect(substituteForVersion(tree5, 5, fallback)[0]._action.__typename).toBe('ShareAction');
  });

  it('substitutes v6 form blocks and nulls v6 actions for a v5 client', () => {
    const tree = [
      block('FormBlock', { _children: [block('TextInputBlock'), block('WheelPickerBlock')] }),
      block('ActionButtonBlock', { _action: { __typename: 'LocalStateAction' } }),
      block('ListRowBlock', { _action: { __typename: 'ApplyTemplateAction' } }),
    ];
    const out5 = substituteForVersion(structuredClone(tree), 5, fallback);
    expect(out5[0].__typename).toBe('FallbackBlock');
    expect(out5[1]._action).toBeNull();
    expect(out5[2]._action).toBeNull();
    const out6 = substituteForVersion(structuredClone(tree), 6, fallback);
    expect(out6[0].__typename).toBe('FormBlock');
    expect(out6[0]._children.map((b: { __typename: string }) => b.__typename))
      .toEqual(['TextInputBlock', 'WheelPickerBlock']);
    expect(out6[1]._action.__typename).toBe('LocalStateAction');
    expect(BLOCK_VOCAB_MAX).toBe(8);
    const menu = [block('MenuBlock', { _children: [block('ActionButtonBlock')] })];
    expect(substituteForVersion(structuredClone(menu), 7, fallback)[0].__typename).toBe('FallbackBlock');
    expect(substituteForVersion(structuredClone(menu), 8, fallback)[0].__typename).toBe('MenuBlock');
  });

  it('treats unregistered types as above every version', () => {
    const tree = [
      block('FutureBlock'),
      block('ActionButtonBlock', { _action: { __typename: 'FutureAction' } }),
    ];
    const out = substituteForVersion(tree, BLOCK_VOCAB_MAX, fallback);
    expect(out[0].__typename).toBe('FallbackBlock');
    expect(out[1]._action).toBeNull();
  });
});
