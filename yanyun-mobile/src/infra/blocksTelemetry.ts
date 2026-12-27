// Blocks version telemetry, Phase 0 default: count locally, send
// nothing. Whether blocksVersion distribution / FallbackBlock hit
// rate reporting may leave the device, and where it would land, is
// an open product question; until it is answered this module only
// keeps in-memory counters (no identifiers, no persistence, no
// network) so the hit sites are wired and a later reporter has one
// place to read from.
import { BLOCKS_VERSION } from '../config';

export interface BlocksTelemetrySnapshot {
  blocksVersion: number;
  fallbackHits: number;
  unknownHits: number;
}

let fallbackHits = 0;
let unknownHits = 0;

export function countFallbackHit(): void {
  fallbackHits += 1;
}

export function countUnknownHit(): void {
  unknownHits += 1;
}

export function blocksTelemetrySnapshot(): BlocksTelemetrySnapshot {
  return { blocksVersion: BLOCKS_VERSION, fallbackHits, unknownHits };
}

// Test seam only.
export function resetBlocksTelemetry(): void {
  fallbackHits = 0;
  unknownHits = 0;
}
