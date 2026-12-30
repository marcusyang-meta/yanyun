// Apply the local event-retention patch to a staged LQ reference runtime.
// The upstream pipeline batches LEDGERS events for battle grouping; when an
// encounter has no boss-battle-state clock, those events never reach disk.
// Keep a session-wide root ledger so decoded events are always recorded.
import fs from 'node:fs';

const file = process.argv[2];
if (!file) throw new Error('Usage: node patch-packet-runtime.mjs <p1-live-pipeline.cjs>');
const marker = 'Always keep a session-wide canonical ledger';
let text = fs.readFileSync(file, 'utf8');
if (text.includes(marker)) {
  console.log('packet runtime already has the session-ledger patch');
  process.exit(0);
}
const eol = text.includes('\r\n') ? '\r\n' : '\n';
const needle = `  if (LEDGERS.includes(name)) { battleLedgers.append(name, data); return }${eol}`;
const replacement = [
  '  if (LEDGERS.includes(name)) {',
  '    battleLedgers.append(name, data)',
  '    // Always keep a session-wide canonical ledger in addition to battle-scoped',
  '    // views. Some encounters (for example counter-only fights without a',
  '    // boss-battle-state clock) never open a battle ledger; writing every',
  '    // decoded event here guarantees the raw session remains replayable and',
  '    // no action, damage, Buff or encounter event is lost to clock grouping.',
  "    ledger.append(path.join(out, name + '.jsonl'), JSON.stringify(data) + '\\n')",
  '    return',
  '  }',
  '',
].join(eol);
if (!text.includes(needle)) {
  throw new Error(`Unsupported runtime layout: expected append branch not found in ${file}`);
}
text = text.replace(needle, replacement);
fs.writeFileSync(file, text, 'utf8');
console.log('packet runtime patched: session-wide root ledgers enabled');
