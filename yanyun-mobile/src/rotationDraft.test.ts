import { expect, it } from 'vitest';
import { rotationDraft } from '../../packages/rotationDraft';

it('edits all six fields in a blank draft using the public object keys', () => {
  let json = '';
  const names = ['greydust', 'opener', 'loop', 'keyPoints', 'innerSkills', 'videoUrl'];
  names.forEach((name, i) => { json = rotationDraft(json)![i].update(name); });
  expect(JSON.parse(json)).toEqual(Object.fromEntries(names.map(name => [name, name])));
});

it('edits only the effective pair, preserving aliases, metadata and unknown rows', () => {
  const rows = [['循环', 'A'], ['loop', 'B'], ['循环', 'C', 12], ['备注', 'test']];
  const fields = rotationDraft(JSON.stringify(rows))!;
  expect(fields[2].value).toBe('C');
  expect(JSON.parse(fields[2].update('D'))).toEqual([rows[0], rows[1], ['循环', 'D', 12], rows[3]]);
  expect(JSON.parse(fields[1].update('E'))).toEqual([...rows, ['起手', 'E']]);
});

it('keeps unknown nested fields and original key spelling when updating an object', () => {
  const source = { 要点: 'A', keyPoints: 'B', extra: { a: 1 } };
  const field = rotationDraft(JSON.stringify(source))![3];
  expect(field.value).toBe('A');
  expect(JSON.parse(field.update('C'))).toEqual({ ...source, 要点: 'C' });
});

it('rejects invalid JSON and primitive roots', () => {
  for (const raw of ['{', 'null', '"string"', '123']) expect(rotationDraft(raw)).toBeNull();
});
