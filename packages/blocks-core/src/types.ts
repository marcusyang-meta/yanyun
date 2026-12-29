// Platform-neutral core -- the reusable boundary of the block system
// (other surfaces such as a desktop overlay reuse this and only write
// their own leaf renderers; no platform APIs like react-native / DOM
// may be imported in this directory).
//
// In the core: the GraphQL fragment contract (fragments.ts, incl. server
// 3D's three-layer match fragments), the tree walker (renderer.tsx,
// MatchContainer), the split-operation registry (operations.ts) and
// action dispatch (actions.ts).
// Not in the core: what concrete leaves look like (each platform's own
// @module renderers, resolved by the loader from server-returned
// reference names), confirm-dialog presentation (injected via
// ConfirmFn), and navigation/mutation landing (injected via ActionHandlers).

// Page-level copy fallback (pre-Phase-1 side channel): leaf copy now
// rides the tree (GroupingCardBlock/SeatGridBlock fields); this
// remains only so older servers' trees still render their labels.
export interface LeafPageText {
  sealText?: string;
  statusOpenLabel?: string;
  seatEmptyJoinLabel?: string;
  seatEmptyLabel?: string;
  seatLeaderLabel?: string;
  // Card inline signup/cancel + collapsed empty-seat invite
  // (mobile sync of the web card/detail, 2026-12-27).
  joinLabel?: string;
  proxyLabel?: string;
  leaveLabel?: string;
  fullLabel?: string;
  seatEmptyInviteTemplate?: string;
}

// Action handlers: implemented by the host (navigation targets and mutation landing are per-platform).
export interface ActionHandlers {
  pageText?: LeafPageText;
  navigate: (a: { slug: string; groupingId: string; name: string; nick: string }) => void;
  join: (a: { groupingId: string; seatIndex: number; defaultWeapon?: string | null }) => void;
  proxyJoin: (a: { groupingId: string; seatIndex: number }) => void;
  leave: (a: { groupingId: string; uid: string }) => void;
  disband: (a: { groupingId: string }) => void;
  edit: (a: { groupingId: string }) => void;
  complete: (a: { groupingId: string }) => void;
  uncomplete: (a: { groupingId: string }) => void;
  // Vocabulary v5 generic actions. Optional: a host that has not
  // wired one ignores that action safely (dispatch never throws on
  // a missing handler), so old hosts keep rendering newer trees.
  navigateRoute?: (a: { route: string; slug: string | null; id: string | null }) => void;
  openDialog?: (a: { dialogId: string; title: string | null }) => void;
  closeDialog?: () => void;
  share?: (a: { text: string; url: string | null }) => void;
  copyText?: (a: { text: string }) => void;
  // Vocabulary v6 chrome/form actions (Phase 1). Optional like the
  // v5 generic actions: an unwired host ignores them safely.
  localState?: (a: { key: string; value: string }) => void;
  shareImage?: (a: { imageUrl: string; linkUrl: string | null; title: string | null }) => void;
  applyTemplate?: (a: { templateId: string }) => void;
  // FormBlock submit landing: the host maps formId to its known
  // mutation and resolves ok/error for the form's notice line.
  submitForm?: (
    formId: string,
    values: Record<string, string | number | boolean | null>,
  ) => Promise<{ ok: boolean; error?: string }>;
}

// Block vocabulary version this core knows. Hosts declare it to the
// server as blocksVersion; bump together with the backend registry
// (BLOCK_VOCAB_MAX) when a vocabulary ships. v7 adds no types: it
// gates the compact chrome tiers (ActionButton chip/chipSelected/
// compact styles, Row scroll/between layout tiers) so older clients
// keep the v6 composition byte-identically.
export const BLOCKS_VOCAB_VERSION = 7;

// Confirm presentation injection point: all copy comes from the Action object (server i18n);
// each platform implements this function with its own dialog mechanism (RN: Alert; DOM: own modal, etc.).
export interface ConfirmRequest {
  title: string;
  message: string;
  okLabel: string;
  cancelLabel: string;
  destructive: boolean;
  onConfirm: () => void;
}
export type ConfirmFn = (req: ConfirmRequest) => void;

// Uniform props shape for host renderers (loaded by the loader after an
// @module match): the data reference keyed by fragment suffix (e.g.
// TextBlock / SectionNode1) is injected by MatchContainer, and handlers
// are passed through via MatchContainer props. Display-only leaves may
// declare just their own slice; interactive leaves (cards/seats/buttons)
// also receive handlers. Each platform's module components define their
// own props types in this shape.
