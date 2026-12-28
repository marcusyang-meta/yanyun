import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  composeDefaultTitle, normalizeType, parseAnswers, parseAtInput,
  resolveGuildSlug, resolveMember, weekWindowUtc,
} from '../src/domain.mjs';
import { CliError, UsageError } from '../src/errors.mjs';

const utc = (...args) => Date.UTC(...args) / 1000;

test('week window: Monday 05:00 Beijing boundaries', () => {
  // Mon 2026-12-28 22:46 UTC = Tue 06:46 Beijing; week began
  // Mon 05:00 Beijing = Sun 2026-12-27 21:00 UTC.
  const [start, end] = weekWindowUtc(0, utc(2026, 11, 28, 22, 46));
  assert.equal(start, utc(2026, 11, 27, 21, 0));
  assert.equal(end, utc(2027, 0, 3, 21, 0));

  // Exactly at the boundary belongs to the new week.
  assert.equal(weekWindowUtc(0, utc(2026, 11, 27, 21, 0))[0], utc(2026, 11, 27, 21, 0));
  // One second before (Mon 04:59:59 Beijing) is still last week.
  assert.equal(weekWindowUtc(0, utc(2026, 11, 27, 20, 59, 59))[0], utc(2026, 11, 20, 21, 0));
});

test('week window offsets shift by whole weeks', () => {
  const now = utc(2026, 11, 28, 22, 46);
  assert.equal(weekWindowUtc(1, now)[0], weekWindowUtc(0, now)[0] + 7 * 86400);
  assert.equal(weekWindowUtc(-1, now)[0], weekWindowUtc(0, now)[0] - 7 * 86400);
});

test('normalizeType accepts CLI key and GraphQL enum', () => {
  assert.equal(normalizeType('talent'), 'talent');
  assert.equal(normalizeType('TALENT'), 'talent');
  assert.equal(normalizeType('raid'), null);
});

test('parseAtInput: epoch s/ms, ISO with offset, naive local', () => {
  assert.equal(parseAtInput('1798761600'), 1798761600);
  assert.equal(parseAtInput('1798761600000'), 1798761600);
  assert.equal(parseAtInput('2026-12-30T20:00+08:00'), utc(2026, 11, 30, 12, 0));
  assert.equal(parseAtInput('2026-12-30T12:00:00Z'), utc(2026, 11, 30, 12, 0));
  const naive = parseAtInput('2026-12-30 20:00');
  assert.equal(naive, Math.floor(new Date(2026, 11, 30, 20, 0).getTime() / 1000));
  assert.throws(() => parseAtInput('明晚八点'), UsageError);
  assert.throws(() => parseAtInput(''), UsageError);
});

test('composeDefaultTitle mirrors the create form template', () => {
  assert.equal(composeDefaultTitle('阿明', 'talent', 0), '阿明的天赋车队');
  assert.equal(composeDefaultTitle('阿明', 'activity', 0), '阿明的双十车队');
  assert.match(composeDefaultTitle(null, 'race', utc(2026, 11, 30, 12, 0)), /^竞速车队 \d{2}-\d{2}$/);
});

const ROSTER = [
  { discordId: '1', displayName: '阿明', globalName: 'ming', lastWeapon: '破竹·樽' },
  { discordId: '2', displayName: '阿明同学', globalName: 'ming2', lastWeapon: null },
  { discordId: '3', displayName: '小红', globalName: 'Hong', lastWeapon: '牵丝·霖' },
];

test('resolveMember: exact beats substring, globalName works', () => {
  assert.equal(resolveMember(ROSTER, '阿明').discordId, '1');
  assert.equal(resolveMember(ROSTER, 'Hong').discordId, '3');
  assert.equal(resolveMember(ROSTER, 'hong').discordId, '3');
  assert.equal(resolveMember(ROSTER, '小').discordId, '3');
});

test('resolveMember: ambiguous and missing are clear errors', () => {
  // '明' is a substring of both 阿明 and 阿明同学.
  assert.throws(() => resolveMember(ROSTER, '明'), /匹配到多位成员/);
  // Exact globalName beats being a substring of another globalName.
  assert.equal(resolveMember(ROSTER, 'ming').discordId, '1');
  assert.throws(() => resolveMember(ROSTER, '不存在'), /找不到成员/);
});

test('parseAnswers splits on the first =', () => {
  assert.deepEqual(parseAnswers(['f1=奶', 'f2=a=b']), [
    { fieldId: 'f1', value: '奶' },
    { fieldId: 'f2', value: 'a=b' },
  ]);
  assert.throws(() => parseAnswers(['没有等号']), UsageError);
});

test('resolveGuildSlug: explicit, single default, ambiguous error', () => {
  assert.equal(resolveGuildSlug('x', []), 'x');
  assert.equal(resolveGuildSlug(null, [{ slug: 'only' }]), 'only');
  assert.throws(() => resolveGuildSlug(null, []), CliError);
  try {
    resolveGuildSlug(null, [{ slug: 'a' }, { slug: 'b' }]);
    assert.fail('should throw');
  } catch (err) {
    assert.match(err.message, /a、b/);
    assert.deepEqual(err.payload.guilds, ['a', 'b']);
  }
});
