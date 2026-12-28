// Operation-compat gate: every GraphQL document a shipped client can
// still send must either validate against the current server schema
// or be force-updated by the server — never break with a raw
// validation error.
//
// Why: removing SeatEntry.ready/readyAction and SetReadyAction from
// the schema (PR #189) passed CI because the same stack updated the
// current mobile documents — but phones on the previous OTA kept
// sending the old documentsGroupingListBlocksQuery and failed to load
// with validation errors. Current-document checks cannot see that;
// only a pinned legacy set can.
//
// Policy (marcus, 2026-12-28): no compatibility shims for retired
// schema surface — 改成最新的. Breaking removals are allowed, and
// clients still sending the old documents get a single
// UPDATE_REQUIRED error from the force-update gate
// (src/domains/platform/force-update.ts, wired in src/worker.ts).
// This gate enforces the two halves of that bargain:
//
//   1. Current mobile/web documents must validate. No exceptions:
//      the clients we ship today must work against the schema we
//      ship today.
//   2. Pinned legacy documents (packages/schema/legacy-operations/,
//      append-only) may fail validation ONLY while the force-update
//      gate is present in the tree (asserted below by its code,
//      floor constant, rewrite entry point, worker wiring, and
//      catalog copy). Those documents are reported as force-updated,
//      not shimmed. Remove the gate and every legacy failure — and
//      every breaking SDL removal — turns this gate red again.
//   3. SDL removal diff against the PR base (--base-schema): removing
//      a type, field, input field, or enum value fails unless the
//      removed name is pinned in the legacy set (evidence of exactly
//      which shipped documents break and get force-updated) and the
//      force-update gate is present. An unpinned removal fails even
//      with the gate: nobody has shown which shipped client breaks.
//
// Usage:
//   node scripts/ci/check-operation-compat.mjs
//     [--schema <file>] [--base-schema <file>]
//     [--legacy-dir <dir>] [--skip-current]
//     [--force-update-file <file>] [--worker-file <file>]
//     [--strings-file <file>]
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

/* Validation errors for one document, as message strings (empty when
 * the document validates). */
function documentErrors(schema, text) {
  let ast;
  try {
    ast = stripRelayDirectives(parse(text));
  } catch (e) {
    return [`does not parse: ${e.message}`];
  }
  return validate(schema, ast, RULES).map((err) => err.message);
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

/* The force-update gate's load-bearing markers. A breaking removal
 * is allowed only while all of these exist: the UPDATE_REQUIRED
 * code, the supported-version floor constant, the stale-document
 * rewrite entry point, its worker wiring (rewrite + floor check),
 * and the catalog copy old clients render. Returns the list of
 * missing markers (empty when the gate is intact). */
function missingGateMarkers({ forceUpdateFile, workerFile, stringsFile }) {
  const read = (file) => (existsSync(file) ? readFileSync(file, 'utf8') : '');
  const gate = read(forceUpdateFile);
  const worker = read(workerFile);
  const strings = read(stringsFile);
  const checks = [
    ["UPDATE_REQUIRED code in force-update.ts", /UPDATE_REQUIRED_CODE\s*=\s*'UPDATE_REQUIRED'/.test(gate)],
    ['MIN_SUPPORTED_BLOCKS_VERSION floor constant in force-update.ts',
      /MIN_SUPPORTED_BLOCKS_VERSION\s*=\s*\d+/.test(gate)],
    ['rewriteStaleDocumentResponse in force-update.ts',
      /export (async )?function rewriteStaleDocumentResponse/.test(gate)],
    ['isBelowSupportedFloor in force-update.ts',
      /export function isBelowSupportedFloor/.test(gate)],
    ['worker wiring: rewriteStaleDocumentResponse( in worker.ts',
      /rewriteStaleDocumentResponse\(/.test(worker)],
    ['worker wiring: isBelowSupportedFloor( in worker.ts',
      /isBelowSupportedFloor\(/.test(worker)],
    ['errors_updateRequired catalog copy declaration',
      /static updateRequired\(/.test(strings)],
  ];
  return checks.filter(([, ok]) => !ok).map(([label]) => label);
}

function main(argv) {
  const args = { skipCurrent: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--schema') args.schema = argv[++i];
    else if (argv[i] === '--base-schema') args.baseSchema = argv[++i];
    else if (argv[i] === '--legacy-dir') args.legacyDir = argv[++i];
    else if (argv[i] === '--force-update-file') args.forceUpdateFile = argv[++i];
    else if (argv[i] === '--worker-file') args.workerFile = argv[++i];
    else if (argv[i] === '--strings-file') args.stringsFile = argv[++i];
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
  const forceUpdated = []; // legacy documents the gate will refuse
  let legacyFailed = 0;
  let checked = 0;
  let legacyChecked = 0;

  const missingMarkers = missingGateMarkers({
    forceUpdateFile: args.forceUpdateFile
      ?? path.join(ROOT, 'yanyun-signup/src/domains/platform/force-update.ts'),
    workerFile: args.workerFile
      ?? path.join(ROOT, 'yanyun-signup/src/worker.ts'),
    stringsFile: args.stringsFile
      ?? path.join(ROOT, 'yanyun-signup/src/domains/platform/i18n/strings.source.ts'),
  });
  const gatePresent = missingMarkers.length === 0;

  // 1. Pinned legacy operations: validation failure means those
  // clients get force-updated — allowed only with the gate intact.
  const legacyTexts = [];
  if (existsSync(legacyDir)) {
    for (const file of readdirSync(legacyDir).filter((f) => f.endsWith('.graphql')).sort()) {
      const text = readFileSync(path.join(legacyDir, file), 'utf8');
      legacyTexts.push(text);
      legacyChecked++;
      checked++;
      const errors = documentErrors(schema, text);
      if (!errors.length) continue;
      legacyFailed++;
      if (gatePresent) {
        forceUpdated.push(file);
      } else {
        for (const message of errors) {
          failures.push(
            `legacy ${file}: ${message} `
            + '(no force-update gate: restore it or shim the schema)',
          );
        }
      }
    }
  }
  if (legacyChecked === 0) {
    failures.push('legacy operation set is empty: pin shipped documents in packages/schema/legacy-operations/');
  }

  // 2+3. Current mobile and web operations: always hard failures.
  if (!args.skipCurrent) {
    const mobileDir = path.join(ROOT, 'yanyun-mobile/src/__generated__');
    for (const file of readdirSync(mobileDir).filter((f) => f.endsWith('.graphql.ts')).sort()) {
      for (const text of artifactOperationTexts(path.join(mobileDir, file))) {
        for (const message of documentErrors(schema, text)) {
          failures.push(`mobile ${file}: ${message}`);
        }
        checked++;
      }
    }
    const { operations, fragments } = webCatalog(
      path.join(ROOT, 'yanyun-web/src/operations.ts'),
    );
    const fragmentText = fragments.join('\n');
    for (const [name, text] of operations) {
      for (const message of documentErrors(schema, `${text}\n${fragmentText}`)) {
        failures.push(`web ${name}: ${message}`);
      }
      checked++;
    }
  }

  // SDL removal check against the PR base.
  const forceUpdatedRemovals = [];
  if (args.baseSchema) {
    const baseSdl = readFileSync(args.baseSchema, 'utf8');
    const legacyCorpus = legacyTexts.join('\n');
    for (const { type, member } of removedSurface(baseSdl, sdl)) {
      const name = member ?? type;
      const label = member ? `${type}.${member}` : type;
      const pinned = new RegExp(`\\b${name}\\b`).test(legacyCorpus);
      if (!pinned) {
        failures.push(
          `schema removal without a pinned legacy document: ${label} `
          + 'was removed but no document in packages/schema/legacy-operations/ selects it. '
          + 'Pin the shipped operation that uses it (its clients will be force-updated), '
          + 'or prove no shipped client can send it.',
        );
      } else if (!gatePresent) {
        failures.push(
          `breaking schema removal without the force-update gate: ${label} `
          + 'is selected by a pinned legacy document, but the gate that would '
          + 'answer those clients with UPDATE_REQUIRED is missing.',
        );
      } else {
        forceUpdatedRemovals.push(label);
      }
    }
  }

  if (!gatePresent && (legacyFailed > 0 || args.baseSchema)) {
    // Already failed above per document/removal; name the missing
    // markers once so the fix is obvious.
    failures.push(`force-update gate incomplete, missing: ${missingMarkers.join('; ')}`);
  }

  if (failures.length) {
    console.error(`operation-compat: FAIL (${failures.length} problem(s) across ${checked} documents)`);
    for (const f of failures) console.error(`  - ${f}`);
    process.exit(1);
  }
  const notes = [];
  if (forceUpdated.length) {
    notes.push(`${forceUpdated.length} legacy document(s) force-updated via UPDATE_REQUIRED: ${forceUpdated.join(', ')}`);
  }
  if (forceUpdatedRemovals.length) {
    notes.push(`removal(s) force-updated: ${forceUpdatedRemovals.join(', ')}`);
  }
  console.log(
    `operation-compat: GREEN (${checked} documents checked`
    + `${notes.length ? `; ${notes.join('; ')}` : ''})`,
  );
}

main(process.argv.slice(2));
