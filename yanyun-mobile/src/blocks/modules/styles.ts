import { StyleSheet } from 'react-native';
import { useStyles } from '../../appearance';
import type { Palette } from '../../theme';

// Shared styles for block leaves, in the modern register shared
// with web (UI unify): warm-grey layered surfaces, indigo accent,
// system sans. One factory keyed by the showing palette;
// useBlockStyles memoizes per mode.
const createBlockStyles = (theme: Palette) => StyleSheet.create({
  sectionTitle: { color: theme.text, fontSize: 20, fontWeight: '700', marginTop: 20, marginBottom: 12 },
  sectionHeader: { color: theme.textSecondary, fontSize: 13, fontWeight: '700', letterSpacing: 1, marginTop: 20, marginBottom: 10 },
  // Detail header mirrors web: title heading, accent local time,
  // secondary meta, muted hint.
  bTitle: { color: theme.text, fontSize: 24, fontWeight: '700', lineHeight: 32, marginBottom: 8 },
  bTime: { color: theme.accentText, fontSize: 17, fontWeight: '600', marginBottom: 8 },
  bMeta: { color: theme.textSecondary, fontSize: 13, lineHeight: 20, marginBottom: 12 },
  bMuted: { color: theme.textSecondary, fontSize: 12.5, marginTop: 6, lineHeight: 19 },
  banner: { backgroundColor: theme.accentMuted, borderWidth: 1, borderColor: theme.border, borderRadius: 12, padding: 13, marginBottom: 12 },
  bannerText: { color: theme.text, fontSize: 14, lineHeight: 21 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2, marginBottom: 4 },
  chip: { backgroundColor: theme.mutedBg, borderRadius: 999, paddingVertical: 4, paddingHorizontal: 10 },
  chipText: { color: theme.textSecondary, fontSize: 12.5, fontWeight: '600' },
  empty: { color: theme.textSecondary, fontSize: 14, textAlign: 'center', paddingVertical: 36 },
  fallback: { borderWidth: 1, borderStyle: 'dashed', borderColor: theme.border, borderRadius: 12, padding: 12, marginVertical: 6 },
  fallbackText: { color: theme.textSecondary, fontSize: 13, textAlign: 'center' },
  // Grouping card: B-card structure (time block / title+chip /
  // meta / avatar stack + progress) mirrors web .car-* geometry.
  card: {
    position: 'relative', overflow: 'hidden', backgroundColor: theme.card,
    borderWidth: 1, borderColor: theme.border, borderRadius: 12,
    paddingVertical: 14, paddingHorizontal: 16, marginBottom: 10,
  },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  cardMain: { flex: 1, minWidth: 0 },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { color: theme.text, fontSize: 15.5, fontWeight: '600', lineHeight: 22, flexShrink: 1 },
  typeChip: { backgroundColor: theme.mutedBg, borderRadius: 999, paddingVertical: 2.5, paddingHorizontal: 9 },
  typeChipText: { color: theme.textSecondary, fontSize: 11.5, fontWeight: '600' },
  cardMeta: { color: theme.textSecondary, fontSize: 13, marginTop: 4 },
  timeBlock: {
    backgroundColor: theme.accentMuted, borderRadius: 10,
    paddingVertical: 8, paddingHorizontal: 10, alignItems: 'center', minWidth: 68,
  },
  timeWeekday: { color: theme.accentText, fontSize: 12, fontWeight: '600' },
  timeClock: { color: theme.accentText, fontSize: 19, fontWeight: '700', lineHeight: 24 },
  timeDate: { color: theme.accentText, fontSize: 11.5 },
  timeUndated: { color: theme.accentText, fontSize: 13, fontWeight: '600', paddingVertical: 10 },
  seatLine: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
  avatarStack: { flexDirection: 'row', alignItems: 'center' },
  stackAvatar: {
    width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: theme.card,
    alignItems: 'center', justifyContent: 'center', marginLeft: -7,
  },
  stackAvatarFirst: { marginLeft: 0 },
  stackAvatarText: { fontSize: 10, fontWeight: '700' },
  stackMore: {
    width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: theme.card,
    backgroundColor: theme.mutedBg, alignItems: 'center', justifyContent: 'center', marginLeft: -7,
  },
  stackMoreText: { color: theme.textSecondary, fontSize: 10, fontWeight: '700' },
  seatsNum: { color: theme.text, fontSize: 13.5, fontWeight: '700' },
  seatsCap: { color: theme.textSecondary, fontWeight: '600' },
  seatsLeft: { color: theme.textSecondary, fontSize: 12.5, flexShrink: 0 },
  progressTrack: { flex: 1, height: 6, borderRadius: 3, backgroundColor: theme.mutedBg, overflow: 'hidden', minWidth: 28 },
  progressFill: { height: '100%', borderRadius: 3, backgroundColor: theme.accent },
  progressFull: { backgroundColor: theme.success },
  progressClosed: { backgroundColor: theme.textDisabled },
  statusPill: { backgroundColor: theme.mutedBg, borderRadius: 999, paddingVertical: 2.5, paddingHorizontal: 9 },
  statusClosed: {},
  statusClosedText: { color: theme.textSecondary },
  statusText: { fontSize: 11.5, fontWeight: '600' },
  cardChev: { color: theme.textSecondary, fontSize: 18 },
  // Card inline action: one fixed size for every state — only
  // 报名 (backend joinLabel) is primary indigo, cancel/proxy are
  // secondary, full is a muted non-interactive label. Web button
  // geometry: 108x36 on desktop; mobile keeps the same height
  // with a touch-width column.
  cardActions: { flexDirection: 'column', gap: 8 },
  cardAction: {
    width: 84, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, overflow: 'hidden', position: 'relative',
  },
  cardActionPrimary: { backgroundColor: theme.accent, borderColor: theme.accent },
  cardActionPrimaryText: { color: theme.onAccent, fontSize: 14, fontWeight: '600' },
  cardActionSecondary: { backgroundColor: theme.card, borderColor: theme.borderControl },
  cardActionSecondaryText: { color: theme.text, fontSize: 14, fontWeight: '600' },
  cardActionMuted: { borderColor: 'transparent' },
  cardActionMutedText: { color: theme.textSecondary, fontSize: 14, fontWeight: '600' },
  // Collapsed empty seats: one invite row instead of N dashed cells.
  seatInvite: {
    borderWidth: 1, borderStyle: 'dashed', borderColor: theme.borderControl, borderRadius: 12,
    paddingVertical: 14, paddingHorizontal: 12, alignItems: 'center',
  },
  seatInviteText: { color: theme.accentText, fontSize: 14, fontWeight: '700' },
  // Seat grid mirrors web SeatGrid: two columns, gap 10; taken =
  // accent-muted fill, solid edge; empty = dashed edge.
  grid: { gap: 10 },
  seatRowWrap: { flexDirection: 'row', gap: 10 },
  seatCellSpacer: { flex: 1 },
  seatCell: { flex: 1, borderWidth: 1, borderRadius: 12, padding: 12, minHeight: 62, justifyContent: 'center' },
  seatTaken: { backgroundColor: theme.accentMuted, borderColor: theme.border, alignItems: 'flex-start' },
  seatFreeJoin: { backgroundColor: 'transparent', borderColor: theme.borderControl, borderStyle: 'dashed', alignItems: 'center' },
  seatFree: { backgroundColor: 'transparent', borderColor: theme.border, borderStyle: 'dashed', alignItems: 'center' },
  seatName: { color: theme.text, fontSize: 15, fontWeight: '600', lineHeight: 21 },
  seatNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  seatLeaderTag: { backgroundColor: theme.mutedBg, borderRadius: 999, paddingHorizontal: 6, paddingVertical: 1 },
  seatLeaderText: { color: theme.textSecondary, fontSize: 10.5, fontWeight: '600', lineHeight: 15 },
  seatSub: { color: theme.textSecondary, fontSize: 12, lineHeight: 16, marginTop: 4 },
  seatEmptyText: { color: theme.textSecondary, fontSize: 14, lineHeight: 19, textAlign: 'center' },
  // Action buttons mirror web md geometry (height 40, radius 10):
  // primary indigo, secondary bordered, danger outlined.
  btnPrimary: {
    position: 'relative', overflow: 'hidden', borderRadius: 10, alignSelf: 'flex-start',
    backgroundColor: theme.accent, borderWidth: 1, borderColor: theme.accent,
    minHeight: 40, paddingVertical: 9, paddingHorizontal: 16,
    alignItems: 'center', justifyContent: 'center',
  },
  btnPrimaryText: { color: theme.onAccent, fontSize: 14, fontWeight: '600' },
  btnGhost: {
    backgroundColor: theme.card, borderWidth: 1, borderColor: theme.borderControl,
    borderRadius: 10, alignSelf: 'flex-start', minHeight: 40,
    paddingVertical: 9, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center',
  },
  btnGhostText: { color: theme.text, fontSize: 14, fontWeight: '600' },
  btnDanger: {
    backgroundColor: theme.card, borderWidth: 1, borderColor: theme.danger,
    borderRadius: 10, alignSelf: 'flex-start', minHeight: 40,
    paddingVertical: 9, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center',
  },
  btnDangerText: { color: theme.danger, fontSize: 14, fontWeight: '600' },
  // Vocabulary v5 generic leaves in the same modern card language.
  genericCard: {
    backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border,
    borderRadius: 12, paddingVertical: 14, paddingHorizontal: 16, marginBottom: 10,
  },
  genericCardMuted: { backgroundColor: 'transparent' },
  genericCardAccent: { borderColor: theme.accent },
  genericCardTitle: { color: theme.text, fontSize: 15, fontWeight: '700', marginBottom: 10 },
  divider: { height: 1, backgroundColor: theme.border, marginVertical: 12 },
  keyValueRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 6 },
  keyValueLabel: { color: theme.textSecondary, fontSize: 13, width: 96 },
  keyValueValue: { color: theme.text, fontSize: 13.5, flex: 1, lineHeight: 19 },
  genericImage: { width: '100%', borderRadius: 12, marginBottom: 10, backgroundColor: theme.surface },
  avatar: {
    borderRadius: 999, borderWidth: 1, borderColor: theme.border,
    backgroundColor: theme.accentMuted, alignItems: 'center', justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarText: { color: theme.accentText, fontWeight: '700' },
  listRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 12, paddingHorizontal: 4,
    borderBottomWidth: 1, borderBottomColor: theme.border,
  },
  listRowMain: { flex: 1 },
  listRowTitle: { color: theme.text, fontSize: 14.5, fontWeight: '600', lineHeight: 20 },
  listRowSubtitle: { color: theme.textSecondary, fontSize: 12.5, marginTop: 2, lineHeight: 17 },
  listRowValue: { color: theme.textSecondary, fontSize: 13 },
});

export function useBlockStyles() {
  return useStyles(createBlockStyles);
}
