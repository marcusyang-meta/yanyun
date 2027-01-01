// Document assembly: every catalogued operation must assemble into
// an executable document — transitive fragment closure complete,
// Relay-only directives stripped — and validate against the schema.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildSchema, parse, validate, specifiedRules, Kind } from 'graphql';
import { describe, expect, it } from 'vitest';
import { operations, type OperationName } from '../operations';
import { documentFor, normalizeDocument } from './graphql';
import { appearanceForThemePref, isAppearance } from './appearance';

const schema = buildSchema(
  readFileSync(fileURLToPath(new URL('../../schema.graphql', import.meta.url)), 'utf8'),
);
// Assembled documents may carry fragments the operation reaches only
// through a type condition the validator still counts as used; the
// unused-fragment rule is the one Relay documents legitimately trip
// (a @module fragment for the other union member), so it is excluded.
const rules = specifiedRules.filter((rule) => rule.name !== 'NoUnusedFragmentsRule');

describe('documentFor', () => {
  it('requests the guild access notice and exit label for direct links', () => {
    const viewer = documentFor('AppViewerQuery');
    expect(viewer).toContain('commonGuildSectionUnavailableText');
    expect(viewer).toContain('commonGuildAccessText');
    expect(viewer).toContain('commonBackToHubLabel');
  });

  it('assembles all 150 operations into valid executable documents', () => {
    const names = Object.keys(operations) as OperationName[];
    expect(names).toHaveLength(150);
    for (const name of names) {
      const document = documentFor(name);
      expect(document, name).not.toMatch(/@(arguments|module|argumentDefinitions|match)\b/);
      const ast = parse(document);
      const operation = ast.definitions.find((d) => d.kind === Kind.OPERATION_DEFINITION);
      expect(operation?.name?.value, name).toBe(name);
      const errors = validate(schema, ast, rules);
      expect(errors.map((e) => e.message), name).toEqual([]);
    }
  });

  it('pulls transitive fragments into the guild route queries', () => {
    const guild = documentFor('GuildRouteQuery');
    expect(guild).toContain('fragment GuildRouteRoot_viewer on Viewer');
    expect(guild).toContain('fragment MemberGuildHome_guild on Guild');
    expect(guild).toContain('guild(slug: $slug)');

    const admin = documentFor('GuildAdminRouteQuery');
    expect(admin).toContain('fragment GuildAdminRouteRoot_viewer on Viewer');
    expect(admin).toContain('fragment GuildAdminPage_guildAdmin on GuildAdmin');
    expect(admin).toContain('fragment GuildAdminLockedPage_guildAdmin on GuildAdminLocked');
    expect(admin).toContain('guildAdmin(slug: $slug)');
  });

  it('leaves fragment-free operations untouched', () => {
    expect(documentFor('LegalPageQuery')).toBe(normalizeDocument(operations.LegalPageQuery));
  });
});

describe('normalizeDocument', () => {
  it('strips Relay directives with nested arguments and strings', () => {
    const document = [
      'fragment F on Viewer @argumentDefinitions(slug: {type: "String!"}, note: {type: "String", defaultValue: "a)b"}) {',
      '  guild(slug: $slug) { ...G @module(name: "G.react") }',
      '  other { ... on Guild @match { ...G @arguments(slug: $slug) } }',
      '}',
    ].join('\n');
    const normalized = normalizeDocument(document);
    expect(normalized).not.toMatch(/@(arguments|module|argumentDefinitions|match)\b/);
    expect(() => parse(normalized + '\nfragment G on Guild { slug }')).not.toThrow();
  });

  it('does not strip directive-looking text inside strings', () => {
    const document = 'query Q { field(arg: "@module(name: x)") }';
    expect(normalizeDocument(document)).toBe(document);
  });
});

describe('appearance mapping', () => {
  it('maps glass to dark and classic/unknown to light', () => {
    expect(appearanceForThemePref('glass')).toBe('dark');
    expect(appearanceForThemePref('classic')).toBe('light');
    expect(appearanceForThemePref(null)).toBe('light');
    expect(appearanceForThemePref('bogus')).toBe('light');
  });

  it('recognizes only the three appearances', () => {
    expect(isAppearance('light')).toBe(true);
    expect(isAppearance('dark')).toBe(true);
    expect(isAppearance('system')).toBe(true);
    expect(isAppearance('glass')).toBe(false);
  });
});
