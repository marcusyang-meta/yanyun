// Operation-compat gate: every GraphQL document a shipped client can
// still send must validate against the current server schema.
//
// Why: removing SeatEntry.ready/readyAction and SetReadyAction from
// the schema (PR #189) passed CI because the same stack updated the
// current mobile documents — but phones on the previous OTA kept
// sending the old documentsGroupingListBlocksQuery and failed to load
// with validation errors. Current-document checks cannot see that;
// only a pinned legacy set can.
//
// What is validated, all against packages/schema/schema.graphql:
//   1. Pinned legacy operations (packages/schema/legacy-operations/):
//      documents from previous mobile OTA releases, append-only.
//   2. Current mobile operations: operation text from the Relay
//      artifacts in yanyun-mobile/src/__generated__/.
//   3. Current web operations: the catalog in yanyun-web/src/
//      operations.ts, assembled with its fragments (Relay-only
//      directives stripped at the AST level).
// Plus, when a base SDL is given (--base-schema <file>, wired in CI to
// the PR base), an SDL removal check: removing a type, field, input
// field, or enum value fails unless the removed name is pinned in the
// legacy set and still validates — i.e. the removal ships with a
// compatibility shim instead of breaking old clients.
//
// Usage:
//   node scripts/ci/check-operation-compat.mjs
//     [--schema <file>] [--base-schema <file>]
//     [--legacy-dir <dir>] [--skip-current]
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  parse, buildASTSchema, validate, specifiedRules, visit, Kind,
} from 'graphql';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const RELAY_ONLY_DIRECTIVES = new Set([
  'arguments', 'module', 'argumentDefinitions', 'match',
]);
// Relay documents legitimately carry fragments reached only through a
// @module type condition; same exclusion as the web document test.
const RULES = specifiedRules.filter((r) => r.name !== 'NoUnusedFragmentsRule');

function stripRelayDirectives(ast) {
  return visit(ast, {
    Directive(node) {
      return RELAY_ONLY_DIRECTIVES.has(node.name.value) ? null : undefined;
    },
  });
}

function validateDocument(schema, label, text, failures) {
  let ast;
  try {
    ast = stripRelayDirectives(parse(text));
  } catch (e) {
    failures.push(`${label}: does not parse: ${e.message}`);
    return;
  }
  for (const err of validate(schema, ast, RULES)) {
    failures.push(`${label}: ${err.message}`);
  }
}

/* Extract JSON string values assigned to "text" in Relay artifacts. */
function artifactOperationTexts(file) {
  const src = readFileSync(file, 'utf8');
  const texts = [];
  for (const m of src.matchAll(/"text":\s*("(?:[^"\\]|\\.)*")/g)) {
    const text = JSON.parse(m[1]);
    if (/^\s*(query|mutation|subscription)\b/.test(text)) texts.push(text);
  }
  return texts;
}

/* Extract the string catalog (operations + fragments) from the web
 * operations.ts without executing it: entries are "Name": "..."
 * JSON string pairs. */
function webCatalog(file) {
  const src = readFileSync(file, 'utf8');
  const operations = [];
  const fragments = [];
  for (const m of src.matchAll(/"([A-Za-z_][A-Za-z0-9_]*)":\s*("(?:[^"\\]|\\.)*")/g)) {
    const text = JSON.parse(m[2]);
    if (/^\s*(query|mutation|subscription)\b/.test(text)) {
      operations.push([m[1], text]);
    } else if (/^\s*fragment\b/.test(text)) {
      fragments.push(text);
    }
  }
  return { operations, fragments };
}

/* Type/field/input-field/enum-value inventory of an SDL, for the
 * removal diff. Extensions fold into their base type. */
function sdlInventory(sdl) {
  const types = new Map(); // name -> Set of member names
  for (const def of parse(sdl).definitions) {
    const isType = [
      Kind.OBJECT_TYPE_DEFINITION, Kind.OBJECT_TYPE_EXTENSION,
      Kind.INPUT_OBJECT_TYPE_DEFINITION, Kind.INPUT_OBJECT_TYPE_EXTENSION,
      Kind.INTERFACE_TYPE_DEFINITION, Kind.INTERFACE_TYPE_EXTENSION,
      Kind.ENUM_TYPE_DEFINITION, Kind.ENUM_TYPE_EXTENSION,
    ].includes(def.kind);
    if (!isType) continue;
    if (!types.has(def.name.value)) types.set(def.name.value, new Set());
    const members = types.get(def.name.value);
    for (const f of def.fields ?? []) members.add(f.name.value);
    for (const v of def.values ?? []) members.add(v.name.value);
  }
  return types;
}

function removedSurface(baseSdl, sdl) {
  const base = sdlInventory(baseSdl);
  const current = sdlInventory(sdl);
  const removed = [];
  for (const [type, members] of base) {
    if (!current.has(type)) {
      removed.push({ type, member: null });
      continue;
    }
    for (const member of members) {
      if (!current.get(type).has(member)) removed.push({ type, member });
    }
  }
  return removed;
}

function main(argv) {
  const args = { skipCurrent: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--schema') args.schema = argv[++i];
    else if (argv[i] === '--base-schema') args.baseSchema = argv[++i];
    else if (argv[i] === '--legacy-dir') args.legacyDir = argv[++i];
    else if (argv[i] === '--skip-current') args.skipCurrent = true;
    else throw new Error(`unknown argument: ${argv[i]}`);
  }
  const schemaPath = args.schema
    ?? path.join(ROOT, 'packages/schema/schema.graphql');
  const legacyDir = args.legacyDir
    ?? path.join(ROOT, 'packages/schema/legacy-operations');
  const sdl = readFileSync(schemaPath, 'utf8');
  const schema = buildASTSchema(parse(sdl));
  const failures = [];
  let checked = 0;

  // 1. Pinned legacy operations.
  const legacyTexts = [];
  if (existsSync(legacyDir)) {
    for (const file of readdirSync(legacyDir).filter((f) => f.endsWith('.graphql')).sort()) {
      const text = readFileSync(path.join(legacyDir, file), 'utf8');
      legacyTexts.push(text);
      validateDocument(schema, `legacy ${file}`, text, failures);
      checked++;
    }
  }
  if (checked === 0) {
    failures.push('legacy operation set is empty: pin shipped documents in packages/schema/legacy-operations/');
  }

  // 2+3. Current mobile and web operations.
  if (!args.skipCurrent) {
    const mobileDir = path.join(ROOT, 'yanyun-mobile/src/__generated__');
    for (const file of readdirSync(mobileDir).filter((f) => f.endsWith('.graphql.ts')).sort()) {
      for (const text of artifactOperationTexts(path.join(mobileDir, file))) {
        validateDocument(schema, `mobile ${file}`, text, failures);
        checked++;
      }
    }
    const { operations, fragments } = webCatalog(
      path.join(ROOT, 'yanyun-web/src/operations.ts'),
    );
    const fragmentText = fragments.join('\n');
    for (const [name, text] of operations) {
      validateDocument(schema, `web ${name}`, `${text}\n${fragmentText}`, failures);
      checked++;
    }
  }

  // SDL removal check against the PR base.
  if (args.baseSchema) {
    const baseSdl = readFileSync(args.baseSchema, 'utf8');
    const legacyCorpus = legacyTexts.join('\n');
    for (const { type, member } of removedSurface(baseSdl, sdl)) {
      const name = member ?? type;
      const pinned = new RegExp(`\\b${name}\\b`).test(legacyCorpus);
      if (!pinned) {
        failures.push(
          `schema removal without a pinned legacy document: ${member ? `${type}.${member}` : type} `
          + 'was removed but no document in packages/schema/legacy-operations/ selects it. '
          + 'Pin the shipped operation that uses it and keep a compatibility shim, '
          + 'or prove no shipped client can send it.',
        );
      }
      // Pinned and still validating (checked above) means a shim is
      // present; pinned but broken already failed validation.
    }
  }

  if (failures.length) {
    console.error(`operation-compat: FAIL (${failures.length} problem(s) across ${checked} documents)`);
    for (const f of failures) console.error(`  - ${f}`);
    process.exit(1);
  }
  console.log(`operation-compat: GREEN (${checked} documents validate against the current schema)`);
}

main(process.argv.slice(2));
