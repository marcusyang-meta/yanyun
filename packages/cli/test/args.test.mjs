import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseArgs, intFlag } from '../src/args.mjs';
import { UsageError } from '../src/errors.mjs';

const SPEC = {
  flags: {
    guild: { type: 'string' },
    json: { type: 'boolean' },
    confirm: { type: 'boolean' },
    answer: { type: 'string', repeat: true },
    help: { type: 'boolean' },
  },
  aliases: { h: 'help' },
};

test('parses flags, =values, booleans, repeatables, positionals', () => {
  const { flags, positionals } = parseArgs(
    ['42', '--guild=abc', '--json', '--answer', 'f1=x', '--answer=f2=y=z'],
    SPEC,
  );
  assert.deepEqual(positionals, ['42']);
  assert.equal(flags.guild, 'abc');
  assert.equal(flags.json, true);
  assert.deepEqual(flags.answer, ['f1=x', 'f2=y=z']);
});

test('short alias and -- terminator', () => {
  assert.equal(parseArgs(['-h'], SPEC).flags.help, true);
  const { positionals } = parseArgs(['--', '--json'], SPEC);
  assert.deepEqual(positionals, ['--json']);
});

test('boolean flag accepts explicit true/false only', () => {
  assert.equal(parseArgs(['--confirm=false'], SPEC).flags.confirm, false);
  assert.throws(() => parseArgs(['--confirm=maybe'], SPEC), UsageError);
});

test('unknown flag and missing value are usage errors', () => {
  assert.throws(() => parseArgs(['--nope'], SPEC), UsageError);
  assert.throws(() => parseArgs(['--guild'], SPEC), UsageError);
  assert.throws(() => parseArgs(['--guild', '--json'], SPEC), UsageError);
  try {
    parseArgs(['--nope'], SPEC);
  } catch (err) {
    assert.equal(err.exitCode, 2);
  }
});

test('intFlag parses integers and rejects junk', () => {
  assert.equal(intFlag('-1', 'week'), -1);
  assert.equal(intFlag(undefined, 'week'), undefined);
  assert.throws(() => intFlag('1.5', 'week'), UsageError);
  assert.throws(() => intFlag('next', 'week'), UsageError);
});
