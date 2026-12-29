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
//      a type, field, input field, or enum value fails unless a
//      pinned legacy document actually reaches it (evidence of
//      exactly which shipped documents break and get force-updated)
//      and the force-update gate is present. Reachability is computed
//      by traversing the pinned documents against the base SDL type
//      graph — a removed type counts as pinned when a pinned document
//      selects a field returning it, spreads a fragment on it, or
//      declares a variable of it (clients rarely name return types
//      in their documents, so name search cannot see this). A removed
//      input field counts as pinned when a pinned document declares
//      a variable of that input type, because the old client may send
//      the field inside its variables JSON. The one escape hatch is
//      no-shipped-client.json in the legacy dir: removals listed
//      there with proof that no shipped client can send them. An
//      unpinned, unlisted removal fails even with the gate: nobody
//      has shown which shipped client breaks.
//
// Usage:
//   node scripts/ci/check-operation-compat.mjs
//     [--schema <file>] [--base-schema <file>]
//     [--legacy-dir <dir>] [--no-shipped-client <file>]
//     [--skip-current]
//     [--force-update-file <file>] [--worker-file <file>]
//     [--strings-file <file>]
import { existsSync, readFileSync, readdirSync, writeSync } from 'node:fs';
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
 * removal diff and for legacy-document reachability. Extensions fold
 * into their base type. Field entries carry the named return/input
 * type so documents can be traversed through the base type graph. */
function namedTypeOf(typeNode) {
  let node = typeNode;
  while (node.kind === Kind.NON_NULL_TYPE || node.kind === Kind.LIST_TYPE) {
    node = node.type;
  }
  return node.name.value;
}

function sdlInventory(sdl) {
  const types = new Map(); // name -> { kind, members: Map<name, namedType|null> }
  const roots = { query: 'Query', mutation: 'Mutation', subscription: 'Subscription' };
  for (const def of parse(sdl).definitions) {
    if (def.kind === Kind.SCHEMA_DEFINITION || def.kind === Kind.SCHEMA_EXTENSION) {
      for (const op of def.operationTypes ?? []) {
        roots[op.operation] = op.type.name.value;
      }
      continue;
    }
    const isType = [
      Kind.OBJECT_TYPE_DEFINITION, Kind.OBJECT_TYPE_EXTENSION,
      Kind.INPUT_OBJECT_TYPE_DEFINITION, Kind.INPUT_OBJECT_TYPE_EXTENSION,
      Kind.INTERFACE_TYPE_DEFINITION, Kind.INTERFACE_TYPE_EXTENSION,
      Kind.ENUM_TYPE_DEFINITION, Kind.ENUM_TYPE_EXTENSION,
      Kind.UNION_TYPE_DEFINITION, Kind.UNION_TYPE_EXTENSION,
      Kind.SCALAR_TYPE_DEFINITION, Kind.SCALAR_TYPE_EXTENSION,
    ].includes(def.kind);
    if (!isType) continue;
    if (!types.has(def.name.value)) {
      types.set(def.name.value, { kind: def.kind, members: new Map() });
    }
    const entry = types.get(def.name.value);
    for (const f of def.fields ?? []) entry.members.set(f.name.value, namedTypeOf(f.type));
    for (const v of def.values ?? []) entry.members.set(v.name.value, null);
  }
  return { types, roots };
}

function removedSurface(baseSdl, sdl) {
  const base = sdlInventory(baseSdl).types;
  const current = sdlInventory(sdl).types;
  const removed = [];
  for (const [type, entry] of base) {
    if (!current.has(type)) {
      removed.push({ type, member: null, kind: entry.kind });
      continue;
    }
    for (const member of entry.members.keys()) {
      if (!current.get(type).members.has(member)) {
        removed.push({ type, member, kind: entry.kind });
      }
    }
  }
  return removed;
}

const INPUT_KINDS = new Set([
  Kind.INPUT_OBJECT_TYPE_DEFINITION, Kind.INPUT_OBJECT_TYPE_EXTENSION,
]);
const ENUM_KINDS = new Set([
  Kind.ENUM_TYPE_DEFINITION, Kind.ENUM_TYPE_EXTENSION,
]);

/* What the pinned legacy documents reach in the base schema:
 * selected fields as "Type.field", every type a selection, fragment
 * condition, or variable declaration lands on, and the input types
 * used as variables (transitively through nested input fields,
 * because variables JSON may carry any of their fields). */
function legacyReachability(baseSdl, legacyTexts) {
  const { types, roots } = sdlInventory(baseSdl);
  const selectedFields = new Set();
  const reachedTypes = new Set();
  const variableInputTypes = new Set();

  const reachInput = (name) => {
    if (variableInputTypes.has(name)) return;
    variableInputTypes.add(name);
    reachedTypes.add(name);
    const entry = types.get(name);
    if (!entry) return;
    for (const memberType of entry.members.values()) {
      if (memberType && INPUT_KINDS.has(types.get(memberType)?.kind)) {
        reachInput(memberType);
      } else if (memberType) {
        reachedTypes.add(memberType);
      }
    }
  };

  for (const text of legacyTexts) {
    let ast;
    try {
      ast = stripRelayDirectives(parse(text));
    } catch {
      continue; // unparsable pins already fail validation above
    }
    const fragments = new Map();
    for (const def of ast.definitions) {
      if (def.kind === Kind.FRAGMENT_DEFINITION) fragments.set(def.name.value, def);
    }
    const visitSelectionSet = (selectionSet, parentType, seenFragments) => {
      if (!selectionSet || !parentType) return;
      reachedTypes.add(parentType);
      const parent = types.get(parentType);
      for (const sel of selectionSet.selections) {
        if (sel.kind === Kind.FIELD) {
          const fieldName = sel.name.value;
          selectedFields.add(`${parentType}.${fieldName}`);
          const returnType = parent?.members.get(fieldName);
          if (returnType) {
            reachedTypes.add(returnType);
            visitSelectionSet(sel.selectionSet, returnType, seenFragments);
          }
        } else if (sel.kind === Kind.INLINE_FRAGMENT) {
          visitSelectionSet(
            sel.selectionSet,
            sel.typeCondition?.name.value ?? parentType,
            seenFragments,
          );
        } else if (sel.kind === Kind.FRAGMENT_SPREAD) {
          const frag = fragments.get(sel.name.value);
          if (frag && !seenFragments.has(sel.name.value)) {
            visitSelectionSet(
              frag.selectionSet,
              frag.typeCondition.name.value,
              new Set([...seenFragments, sel.name.value]),
            );
          }
        }
      }
    };
    for (const def of ast.definitions) {
      if (def.kind !== Kind.OPERATION_DEFINITION) continue;
      for (const varDef of def.variableDefinitions ?? []) {
        const varType = namedTypeOf(varDef.type);
        reachedTypes.add(varType);
        if (INPUT_KINDS.has(types.get(varType)?.kind)) reachInput(varType);
      }
      visitSelectionSet(def.selectionSet, roots[def.operation], new Set());
    }
  }
  return { selectedFields, reachedTypes, variableInputTypes };
}

/* A removal is covered when a pinned document reaches it, or when
 * the no-shipped-client manifest lists it with proof. */
function removalCovered({ type, member, kind }, reach, manifest) {
  const label = member ? `${type}.${member}` : type;
  if (manifest.has(label)) return true;
  if (!member) return reach.reachedTypes.has(type);
  if (INPUT_KINDS.has(kind)) return reach.variableInputTypes.has(type);
  if (ENUM_KINDS.has(kind)) return reach.reachedTypes.has(type);
  return reach.selectedFields.has(label);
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
    else if (argv[i] === '--no-shipped-client') args.noShippedClient = argv[++i];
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
    const reach = legacyReachability(baseSdl, legacyTexts);
    const manifestPath = args.noShippedClient
      ?? path.join(legacyDir, 'no-shipped-client.json');
    const manifest = new Set();
    if (existsSync(manifestPath)) {
      const entries = JSON.parse(readFileSync(manifestPath, 'utf8'));
      for (const entry of entries.removals ?? []) {
        if (!entry.surface || !entry.proof) {
          failures.push(
            `no-shipped-client manifest entry without surface/proof: ${JSON.stringify(entry)}`,
          );
        } else {
          manifest.add(entry.surface);
        }
      }
    }
    for (const removal of removedSurface(baseSdl, sdl)) {
      const label = removal.member ? `${removal.type}.${removal.member}` : removal.type;
      if (!removalCovered(removal, reach, manifest)) {
        failures.push(
          `schema removal without a pinned legacy document: ${label} `
          + 'was removed but no document in packages/schema/legacy-operations/ reaches it. '
          + 'Pin the shipped operation that uses it (its clients will be force-updated), '
          + 'or list it in no-shipped-client.json with proof no shipped client can send it.',
        );
      } else if (!gatePresent && !manifest.has(label)) {
        failures.push(
          `breaking schema removal without the force-update gate: ${label} `
          + 'is reached by a pinned legacy document, but the gate that would '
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
    // One synchronous write: per-line console.error to a pipe is
    // asynchronous, and process.exit truncates whatever is still
    // buffered (the mentor/announcement deletions grew this list
    // past the pipe buffer and CI lost the tail lines).
    writeSync(2,
      `operation-compat: FAIL (${failures.length} problem(s) across ${checked} documents)\n`
      + failures.map((f) => `  - ${f}\n`).join(''));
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
