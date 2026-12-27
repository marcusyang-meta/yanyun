// Deterministic per-entity avatar tone; tint classes live in app.css.
export function avatarToneClass(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0x5bd1e995) >>> 0;
  hash ^= hash >>> 15;
  // The xor folds can leave hash negative (signed 32-bit); without
  // the unsigned shift, hash % 6 goes negative and the class
  // (avatar-tone--2) matches no tone rule.
  return `avatar-tone-${(hash >>> 0) % 6}`;
}
