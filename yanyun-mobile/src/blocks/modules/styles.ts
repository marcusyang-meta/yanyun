import { StyleSheet } from 'react-native';
import { useStyles } from '../../appearance';
import type { Palette } from '../../theme';

// Shared styles for block leaves, in the modern register shared
// with web (UI unify): warm-grey layered surfaces, indigo accent,
// system sans. One factory keyed by the showing palette;
// useBlockStyles memoizes per mode.
const createBlockStyles = (theme: Palette) => StyleSheet.create({
  sectionTitle: { color: theme.text, fontSize: 18, fontWeight: '700', marginTop: 16, marginBottom: 10 },
  sectionHeader: { color: theme.textSecondary, fontSize: 13, fontWeight: '700', letterSpacing: 0.4, marginTop: 12, marginBottom: 8 },
  // Detail header mirrors web: title heading, accent local time,
  // secondary meta, muted hint.
  bTitle: { color: theme.text, fontSize: 22, fontWeight: '700', lineHeight: 29, marginTop: 10, marginBottom: 6 },
  bTime: { color: theme.accentText, fontSize: 16, fontWeight: '700', marginTop: 8, marginBottom: 4 },
  bMeta: { color: theme.textSecondary, fontSize: 13, lineHeight: 19, marginBottom: 6 },
  bMuted: { color: theme.textSecondary, fontSize: 12.5, marginTop: 2, marginBottom: 10, lineHeight: 18 },
  banner: { backgroundColor: theme.accentMuted, borderWidth: 1, borderColor: theme.border, borderRadius: 12, padding: 13, marginBottom: 12 },
  bannerText: { color: theme.text, fontSize: 14, lineHeight: 21 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2, marginBottom: 2 },
  chip: { backgroundColor: theme.mutedBg, borderRadius: 999, paddingVertical: 4, paddingHorizontal: 10 },
  chipText: { color: theme.textSecondary, fontSize: 12.5, fontWeight: '600' },
  empty: { color: theme.textSecondary, fontSize: 14, textAlign: 'center', paddingVertical: 40, paddingHorizontal: 24, lineHeight: 20 },
  fallback: { borderWidth: 1, borderStyle: 'dashed', borderColor: theme.border, borderRadius: 12, padding: 12, marginVertical: 6 },
  fallbackText: { color: theme.textSecondary, fontSize: 13, textAlign: 'center' },
  // Grouping card: B-card structure (time block / title+chip /
  // meta / avatar stack + progress) mirrors web .car-* geometry.
  card: {
    position: 'relative', overflow: 'hidden', backgroundColor: theme.card,
    borderWidth: 1, borderColor: theme.border, borderRadius: 16,
    paddingVertical: 12, paddingHorizontal: 14, marginBottom: 10,
    shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardMain: { flex: 1, minWidth: 0 },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { color: theme.text, fontSize: 15.5, fontWeight: '600', lineHeight: 21, flexShrink: 1 },
  cardMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 5 },
  typeChip: { backgroundColor: theme.mutedBg, borderRadius: 999, paddingVertical: 2, paddingHorizontal: 8, flexShrink: 0 },
  typeChipText: { color: theme.textSecondary, fontSize: 11, fontWeight: '600' },
  cardMeta: { color: theme.textSecondary, fontSize: 12.5, flexShrink: 1 },
  timeBlock: {
    backgroundColor: theme.accentMuted, borderRadius: 12,
    paddingVertical: 7, paddingHorizontal: 6, alignItems: 'center',
    // Fixed, never shrinking: 58 clipped the clock to an ellipsis.
    width: 68, flexShrink: 0,
  },
  timeWeekday: { color: theme.accentText, fontSize: 11.5, fontWeight: '600' },
  timeClock: { color: theme.accentText, fontSize: 17, fontWeight: '700', lineHeight: 22, flexShrink: 0 },
  timeDate: { color: theme.accentText, fontSize: 11 },
  timeUndated: { color: theme.accentText, fontSize: 12.5, fontWeight: '600', paddingVertical: 8, textAlign: 'center' },
  seatLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 6 },
  avatarStack: { flexDirection: 'row', alignItems: 'center' },
  stackAvatar: {
    width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: theme.card,
    alignItems: 'center', justifyContent: 'center', marginLeft: -6,
  },
  stackAvatarFirst: { marginLeft: 0 },
  stackAvatarText: { fontSize: 10, fontWeight: '700' },
  stackMore: {
    width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: theme.card,
    backgroundColor: theme.mutedBg, alignItems: 'center', justifyContent: 'center', marginLeft: -6,
  },
  stackMoreText: { color: theme.textSecondary, fontSize: 10, fontWeight: '700' },
  seatsNum: { color: theme.text, fontSize: 13.5, fontWeight: '700', flexShrink: 0 },
  seatsCap: { color: theme.textSecondary, fontWeight: '600' },
  seatsLeft: { color: theme.text, fontSize: 13.5, fontWeight: '600', flexShrink: 1 },
  progressTrack: { height: 4, borderRadius: 2, backgroundColor: theme.mutedBg, overflow: 'hidden', marginTop: 10 },
  progressFill: { height: '100%', borderRadius: 2, backgroundColor: theme.accent },
  progressFull: { backgroundColor: theme.success },
  progressClosed: { backgroundColor: theme.textDisabled },
  statusPill: { backgroundColor: theme.mutedBg, borderRadius: 999, paddingVertical: 2.5, paddingHorizontal: 9 },
  statusClosed: {},
  statusClosedText: { color: theme.textSecondary },
  statusText: { fontSize: 11.5, fontWeight: '600' },
  cardChev: { color: theme.textSecondary, fontSize: 18 },
  // Card inline actions: a bottom row of equal-height, equal-share
  // buttons with centered single-line labels. Only the backend
  // join action is primary indigo; cancel is outlined, proxy is quiet,
  // full is a muted non-interactive label of the same size, so no
  // state changes the card's action geometry.
  cardActions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  cardAction: {
    flex: 1, minHeight: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, overflow: 'hidden', position: 'relative', paddingHorizontal: 8,
  },
  cardActionPrimary: { backgroundColor: theme.accent, borderColor: theme.accent },
  cardActionPrimaryText: { color: theme.onAccent, fontSize: 14, fontWeight: '600', textAlign: 'center' },
  cardActionSecondary: { backgroundColor: theme.card, borderColor: theme.borderControl },
  cardActionSecondaryText: { color: theme.text, fontSize: 14, fontWeight: '600', textAlign: 'center' },
  cardActionProxy: { borderColor: 'transparent' },
  cardActionProxyText: { color: theme.textSecondary, fontSize: 14, fontWeight: '600', textAlign: 'center' },
  cardActionMuted: { borderColor: 'transparent', backgroundColor: theme.neutral },
  cardActionMutedText: { color: theme.textSecondary, fontSize: 13.5, fontWeight: '600', textAlign: 'center' },
  // Collapsed empty seats: one invite row instead of N dashed cells.
  seatInvite: {
    borderWidth: 1, borderStyle: 'dashed', borderColor: theme.borderControl, borderRadius: 12,
    paddingVertical: 11, paddingHorizontal: 12, alignItems: 'center', marginTop: 10,
  },
  seatInviteText: { color: theme.accentText, fontSize: 13.5, fontWeight: '700' },
  // Roster mirrors the web flat list: one row per seat (avatar,
  // name, sect/role), hairline dividers, no filled cells. Only the
  // viewer's own seat carries an accent wash.
  grid: {},
  seatRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingVertical: 9, paddingHorizontal: 8,
    borderBottomWidth: 1, borderBottomColor: theme.border,
  },
  seatRowMine: { backgroundColor: theme.accentMuted, borderBottomColor: 'transparent', borderRadius: 10 },
  seatRowLast: { borderBottomColor: 'transparent' },
  seatAvatar: {
    width: 28, height: 28, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  seatAvatarText: { fontSize: 12, fontWeight: '700' },
  seatMain: { flex: 1, minWidth: 0 },
  seatName: { color: theme.text, fontSize: 14.5, fontWeight: '600', lineHeight: 20, flexShrink: 1 },
  seatNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  seatLeaderTag: { backgroundColor: theme.mutedBg, borderRadius: 999, paddingHorizontal: 6, paddingVertical: 1, flexShrink: 0 },
  seatLeaderText: { color: theme.textSecondary, fontSize: 10.5, fontWeight: '600', lineHeight: 15 },
  seatSub: { color: theme.textSecondary, fontSize: 12, lineHeight: 16, marginTop: 1 },
  seatEmptyText: { color: theme.textSecondary, fontSize: 14, lineHeight: 19, textAlign: 'center' },
  // Action buttons mirror web md geometry (height 40, radius 10):
  // primary indigo, secondary bordered, danger outlined.
  btnPrimary: {
    position: 'relative', overflow: 'hidden', borderRadius: 10, alignSelf: 'flex-start',
    backgroundColor: theme.accent, borderWidth: 1, borderColor: theme.accent,
    minHeight: 40, paddingVertical: 9, paddingHorizontal: 16,
    alignItems: 'center', justifyContent: 'center',
  },
  btnPrimaryText: { color: theme.onAccent, fontSize: 14, fontWeight: '600', textAlign: 'center' },
  btnGhost: {
    backgroundColor: theme.card, borderWidth: 1, borderColor: theme.borderControl,
    borderRadius: 10, alignSelf: 'flex-start', minHeight: 40,
    paddingVertical: 9, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center',
  },
  btnGhostText: { color: theme.text, fontSize: 14, fontWeight: '600', textAlign: 'center' },
  btnDanger: {
    backgroundColor: theme.card, borderWidth: 1, borderColor: theme.danger,
    borderRadius: 10, alignSelf: 'flex-start', minHeight: 40,
    paddingVertical: 9, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center',
  },
  btnDangerText: { color: theme.danger, fontSize: 14, fontWeight: '600', textAlign: 'center' },
  // Vocabulary v7 compact tiers: filter chips (selected is an
  // accent-muted wash, never solid primary) and small secondary
  // chrome buttons for entry/week/manage/share rows.
  btnChip: {
    backgroundColor: theme.card, borderWidth: 1, borderColor: theme.borderControl,
    borderRadius: 999, alignSelf: 'flex-start', minHeight: 44, paddingVertical: 8,
    paddingHorizontal: 11, alignItems: 'center', justifyContent: 'center',
  },
  btnChipText: { color: theme.textSecondary, fontSize: 14, fontWeight: '600', textAlign: 'center' },
  btnChipSelected: {
    backgroundColor: theme.accentMuted, borderWidth: 1, borderColor: theme.accent,
    borderRadius: 999, alignSelf: 'flex-start', minHeight: 44, paddingVertical: 8,
    paddingHorizontal: 11, alignItems: 'center', justifyContent: 'center',
  },
  btnChipSelectedText: { color: theme.accentText, fontSize: 14, fontWeight: '700', textAlign: 'center' },
  btnCompact: {
    backgroundColor: theme.card, borderWidth: 1, borderColor: theme.borderControl,
    borderRadius: 10, alignSelf: 'flex-start', height: 34,
    paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center',
  },
  btnCompactText: { color: theme.text, fontSize: 13, fontWeight: '600', textAlign: 'center' },
  btnCompactDanger: {
    backgroundColor: theme.card, borderWidth: 1, borderColor: theme.danger,
    borderRadius: 10, alignSelf: 'flex-start', height: 34,
    paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center',
  },
  // v8 tiers: borderless text button (week nav / manage entry) and
  // full-width menu rows inside the overflow sheet.
  btnText: {
    alignSelf: 'flex-start', height: 34, paddingHorizontal: 8,
    alignItems: 'center', justifyContent: 'center',
  },
  btnTextText: { color: theme.textSecondary, fontSize: 13, fontWeight: '600', textAlign: 'center' },
  btnMenu: {
    alignSelf: 'stretch', minHeight: 48, paddingHorizontal: 6,
    justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: theme.border,
  },
  btnMenuText: { color: theme.text, fontSize: 15, fontWeight: '500' },
  btnMenuDanger: {
    alignSelf: 'stretch', minHeight: 48, paddingHorizontal: 6,
    justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: theme.border,
  },
  btnMenuDangerText: { color: theme.danger, fontSize: 15, fontWeight: '500' },
  btnCompactDangerText: { color: theme.danger, fontSize: 13, fontWeight: '600', textAlign: 'center' },
  // Vocabulary v5 generic leaves in the same modern card language.
  genericCard: {
    backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border,
    borderRadius: 16, paddingVertical: 12, paddingHorizontal: 14, marginBottom: 10,
    shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
    elevation: 1,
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
