import { dexCoverage } from '../../../packages/dexCoverage';
import { useSession } from '../session';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { Suspense, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLazyLoadQuery } from 'react-relay';
import { type Palette } from '../theme';
import { GuildMark } from '../components/ui';
import { TAB_BAR_CLEARANCE } from '../components/GuildTabBar';
import { AsyncBoundary, LoadingView } from '../components/AsyncBoundary';
import { BossPageQuery, DexPageQuery } from '../documents';
import type { documentsDexPageQuery } from '../__generated__/documentsDexPageQuery.graphql';
import type { documentsBossPageQuery } from '../__generated__/documentsBossPageQuery.graphql';
import { useTheme, useStyles } from '../appearance';

// Dex + boss guides: mirrors Web BossDex -- the dex groups by game
// category (server categories); a dungeon row shows mark + name + Lv/
// size chips + content badges + boss count. Tapping a dungeon: no boss
// -> hint copy; one boss -> straight to the guide; multiple -> boss list.
// Boss page: mechanics/talents tabs + shout card (copyable); all copy and
// body text are server-supplied, and guide body text is served verbatim
// (original Chinese, never translated or rewritten -- same source as Web).
// The Web toast is a bottom floating pill here (copy also server fields).

// Boss mark text comes from the server (dexSealBossText); the mark
// tile is the modern GuildMark, not a seal stamp.
const MARK_MAP: Record<string, string> = {
  '玉魄染青苍': '玉魄', '定极分更': '定极', '点雪断恩仇': '点雪', '俣俣神浒': '俣俣',
};

function fill(template: string, params: Record<string, string | number>): string {
  let out = template;
  for (const [k, v] of Object.entries(params)) out = out.split('{' + k + '}').join(String(v));
  return out;
}

type DexData = documentsDexPageQuery['response']['dexPage'];
type DungeonRow = DexData['categories'][number]['dungeons'][number];
type BossRow = DungeonRow['bosses'][number];
type Notify = (msg?: string | null) => void;

export default function DexView() {
  const s = useStyles(createStyles);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { dungeon: dungeonId, boss: bossId } = useLocalSearchParams<{ dungeon?: string; boss?: string }>();
  const [epoch, setEpoch] = useState(0);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notify: Notify = (msg) => {
    if (!msg) return;
    setToastMsg(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(null), 2200);
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: TAB_BAR_CLEARANCE + insets.bottom }}
      >
        {bossId ? (
          <AsyncBoundary key={epoch} onRetry={() => setEpoch(e => e + 1)}>
            <Suspense fallback={<LoadingView />}>
              <BossDetail bossId={bossId} notify={notify} />
            </Suspense>
          </AsyncBoundary>
        ) : (
          // Suspense here, not at the root: an unwrapped lazy
          // query blanked the whole screen black on open.
          <AsyncBoundary key={epoch} onRetry={() => setEpoch(e => e + 1)}>
            <Suspense fallback={<LoadingView />}>
              <DexList
                dungeonId={dungeonId ?? null}
                setDungeonId={dungeon => router.push({ pathname: '/dex', params: { dungeon } })}
                onBoss={boss => router.push({ pathname: '/dex', params: dungeonId ? { dungeon: dungeonId, boss } : { boss } })}
                notify={notify}
              />
            </Suspense>
          </AsyncBoundary>
        )}
      </ScrollView>
      {toastMsg && (
        <View style={[s.toast, { bottom: 24 + insets.bottom }]}>
          <Text style={s.toastText}>{toastMsg}</Text>
        </View>
      )}
    </View>
  );
}

function DexList({ dungeonId, setDungeonId, onBoss, notify }: {
  dungeonId: string | null;
  setDungeonId: (id: string) => void;
  onBoss: (id: string) => void;
  notify: Notify;
}) {
  const theme = useTheme(); const s = useStyles(createStyles);
  const data = useLazyLoadQuery<documentsDexPageQuery>(DexPageQuery, {}, { fetchPolicy: 'store-or-network' });
  const router = useRouter();
  const { text } = useSession();
  const dex = data.dexPage;
  const categories = dex?.categories ?? [];
  const allDungeons: DungeonRow[] = categories.flatMap((c) => c.dungeons);

  const openDungeon = (d: DungeonRow) => {
    if (d.bosses.length === 0) { notify(dex?.dexNoBossDataText); return; }
    if (d.bosses.length === 1) { onBoss(d.bosses[0].id); return; }
    setDungeonId(d.id);
  };

  if (dungeonId) {
    const d = allDungeons.find((x) => x.id === dungeonId);
    if (d) {
      return (
        <View>
          <Text style={s.h2}>{d.name}</Text>
          <Text style={s.meta}>
            {d.level ? `Lv.${d.level} · ` : ''}{d.category ?? ''} · {fill(dex?.dexBossesLineTemplate ?? '', { count: d.bosses.length })}
          </Text>
          <View style={{ gap: 10 }}>
            {d.bosses.map((b) => (
              <Pressable key={b.id} style={s.row} onPress={() => onBoss(b.id)}>
                <GuildMark char={dex?.dexSealBossText ?? ''} size={32} />
                <Text style={s.rowName}>{b.name}</Text>
                <Text style={s.chev}>›</Text>
              </Pressable>
            ))}
          </View>
        </View>
      );
    }
  }

  const renderRow = (d: DungeonRow, inCurrent: boolean) => {
    const bossCount = d.bosses.length;
    const sizeTag = d.playerCount === 10 ? dex?.dexSize10Label : d.playerCount === 5 ? dex?.dexSize5Label : fill(dex?.dexSizeNTemplate ?? '', { n: d.playerCount });
    const levelTag = d.level ? `Lv.${d.level} · ` : '';
    // Content badges follow Web's derivation: a category is listed only if every boss in the dungeon has it; all three present = complete
    const partDefs: [string | null | undefined, (b: BossRow) => number][] = [
      [dex?.dexPartMechanicsLabel, (b) => b.mechanics.length],
      [dex?.dexPartShoutsLabel, (b) => b.shouts.length],
      [dex?.dexPartTalentsLabel, (b) => b.talents.length],
    ];
    const presentParts = partDefs
      .filter(([, count]) => d.bosses.length > 0 && d.bosses.every((b) => count(b) > 0))
      .map(([label]) => label);
    const dexLabel = bossCount === 0
      ? dex?.dexLabelNoBossesText
      : presentParts.length === 3
        ? fill(dex?.dexLabelAllTemplate ?? '', { count: bossCount, parts: presentParts.join(' / ') })
        : presentParts.length > 0
          ? fill(dex?.dexLabelPartsTemplate ?? '', { count: bossCount, parts: presentParts.join(' / ') })
          : fill(dex?.dexLabelPendingTemplate ?? '', { count: bossCount });
    return (
      <Pressable key={d.id} style={s.row} onPress={() => openDungeon(d)}>
        <GuildMark char={MARK_MAP[d.name] ?? d.name.slice(0, 2)} size={44} />
        <View style={{ flex: 1 }}>
          <Text style={s.rowNameLeft}>{d.name}</Text>
          <View style={[s.tag, { borderColor: inCurrent ? theme.accent : theme.textSecondary }]}>
            <Text style={[s.tagText, { color: inCurrent ? theme.accentText : theme.textSecondary }]}>{levelTag}{sizeTag}</Text>
          </View>
          <Text style={s.dexLabel}>{dexLabel}</Text>
        </View>
        <Text style={s.bossCount}>
          {bossCount}
          <Text style={s.bossUnit}> {dex?.dexBossUnit}</Text>
        </Text>
        <Text style={s.chev}>›</Text>
      </Pressable>
    );
  };

  const coverage = dexCoverage(dex?.current ?? [], allDungeons);
  return (
    <View>
      <View style={s.summary}>
        <Text style={s.h2}>{dex?.currentVersion}</Text>
        <Pressable style={s.gearLink} accessibilityRole="button" onPress={() => router.push('/sect')}>
          <Text style={s.secTitle}>{text.personalNavGearLabel} ›</Text>
        </Pressable>
      </View>
      {coverage.total ? (
        <View style={s.summary}>
          <Text style={s.meta}>{dex?.dexPartMechanicsLabel} {coverage.mechanics}/{coverage.total}</Text>
          <Text style={s.meta}>{dex?.dexPartShoutsLabel} {coverage.shouts}/{coverage.total}</Text>
          <Text style={s.meta}>{dex?.dexPartTalentsLabel} {coverage.talents}/{coverage.total}</Text>
        </View>
      ) : categories.length ? <Text style={s.meta}>{dex?.dexEmptyText}</Text> : null}
      {categories.map((cat) => (
        <View key={cat.category} style={{ marginBottom: 8 }}>
          <View style={s.secHead}>
            <Text style={s.secTitle}>
              {cat.isCurrent ? fill(dex?.dexCurrentGuidesTemplate ?? '', { category: cat.category }) : cat.category}
            </Text>
            <Text style={s.secSub}>
              {fill((cat.isCurrent ? dex?.dexCatSubCurrentTemplate : dex?.dexCatSubTemplate) ?? '', {
                season: cat.season, seasonName: cat.seasonName, version: dex?.currentVersion ?? '',
              })}
            </Text>
            <View style={s.secRule} />
          </View>
          <View style={{ gap: 10 }}>
            {cat.dungeons.map((d) => renderRow(d, cat.isCurrent))}
          </View>
        </View>
      ))}
      {!categories.length && <Text style={s.empty}>{dex?.dexEmptyText}</Text>}
    </View>
  );
}

/* Boss guide detail (mirrors Web BossDetail) */

function BossDetail({ bossId, notify }: { bossId: string; notify: Notify }) {
  const s = useStyles(createStyles);
  const [btab, setBtab] = useState<'mech' | 'talent'>('mech');
  const data = useLazyLoadQuery<documentsBossPageQuery>(BossPageQuery, { bossId }, { fetchPolicy: 'store-or-network' });
  const page = data.bossPage;
  const b = page?.boss;

  if (!b) return <Text style={s.empty}>{page?.bossNotFoundText}</Text>;

  const copyShout = (text: string) => {
    const clip = (globalThis as { navigator?: { clipboard?: { writeText: (t: string) => Promise<void> } } }).navigator?.clipboard;
    if (clip?.writeText) {
      clip.writeText(text)
        .then(() => notify(page?.bossShoutCopiedText))
        .catch(() => notify(page?.bossCopyFailedText));
    } else {
      // Native has no clipboard API (expo-clipboard not imported): use the
      // server's manual-copy copy instead; the shout text itself is selectable
      // for long-press copying (same fallback meaning as Web without clipboard).
      notify(page?.bossCopyManualText);
    }
  };

  const t1 = b.talents.filter((t) => t.code.startsWith('1-'));
  const t2 = b.talents.filter((t) => t.code.startsWith('2-'));

  const talentCard = (t: (typeof b.talents)[number]) => (
    <View key={t.code} style={s.card}>
      <Text style={s.cardTitle}>
        {fill(page?.bossTalentTitleTemplate ?? '', { code: t.code })}{t.verified ? '' : page?.bossTalentPendingSuffix}
      </Text>
      <Text style={s.talentDesc}>{t.description}</Text>
    </View>
  );

  return (
    <View>
      <Text style={s.h2}>{b.name}</Text>
      <Text style={s.meta}>
        {b.dungeon.name}{b.dungeon.level ? ` · Lv.${b.dungeon.level}` : ''}{b.dungeon.category ? ` · ${b.dungeon.category}` : ''}
      </Text>

      <View style={s.tabRow}>
        {(['mech', 'talent'] as const).map((t) => (
          <Pressable
            key={t}
            onPress={() => setBtab(t)}
            style={[s.tabBtn, btab === t && s.tabBtnOn]}
          >
            <Text style={[s.tabBtnText, btab === t && s.tabBtnTextOn]}>
              {t === 'mech' ? page?.bossTabMechanicsLabel : page?.bossTabTalentsLabel}
            </Text>
          </Pressable>
        ))}
      </View>

      {btab === 'mech' && (
        <View style={{ gap: 12 }}>
          <MechanicCheatSheet page={page} table={b.mechanicTable} />
          {b.shouts.length > 0 && (
            <View style={s.card}>
              <Text style={s.cardTitle}>{page?.bossShoutsTitle}</Text>
              {b.shouts.map((sh, i) => (
                <View key={i} style={s.shoutRow}>
                  <Text selectable style={s.shoutText}>{sh.text}</Text>
                  {sh.copyable && (
                    <Pressable style={s.copyBtn} onPress={() => copyShout(sh.text)}>
                      <Text style={s.copyBtnText}>{page?.bossCopyLabel}</Text>
                    </Pressable>
                  )}
                </View>
              ))}
            </View>
          )}
        </View>
      )}

      {btab === 'talent' && (
        <View style={s.talentGrid}>
          <View style={s.talentCol}>{t1.map(talentCard)}</View>
          <View style={s.talentCol}>{t2.map(talentCard)}</View>
          {!t1.length && !t2.length && <Text style={[s.emptySmall, { flex: 1 }]}>{page?.bossNoTalentsText}</Text>}
        </View>
      )}
    </View>
  );
}

/* Mechanic cheat sheet (variant B, mirrors Web): core-loop banner,
 * then dense rows — title + danger pill, see/do columns with
 * server labels, the caution note muted under the action — and the guide
 * source note as a footer. Structure and copy are server-derived
 * (Boss.mechanicTable + BossPage labels); only the pill color maps
 * client-side from the server danger level. */
type BossPageData = documentsBossPageQuery['response']['bossPage'];
type MechanicTableData = BossPageData['boss']['mechanicTable'];

function dangerColors(theme: Palette): Record<string, { border: string; text: string }> {
  return {
    CRITICAL: { border: theme.danger, text: theme.danger },
    HIGH: { border: '#d99a4e', text: '#e8b06a' },
    KEY: { border: theme.accent, text: theme.accentText },
    NORMAL: { border: theme.textSecondary, text: theme.textSecondary },
  };
}

function MechanicCheatSheet({ page, table }: { page: BossPageData; table: MechanicTableData }) {
  const theme = useTheme(); const s = useStyles(createStyles);
  const DANGER_COLORS = dangerColors(theme);
  const dangerLabel = (level: string) => ({
    CRITICAL: page?.bossDangerCriticalLabel,
    HIGH: page?.bossDangerHighLabel,
    KEY: page?.bossDangerKeyLabel,
    NORMAL: page?.bossDangerNormalLabel,
  } as Record<string, string | undefined>)[level] ?? page?.bossDangerNormalLabel;

  if (!table.coreLine && !table.rows.length && !table.sourceNote) {
    return <Text style={s.emptySmall}>{page?.bossNoMechanicsText}</Text>;
  }
  return (
    <View style={{ gap: 12 }}>
      {table.coreLine ? (
        <View style={s.mechCore}>
          <Text style={s.mechCoreText}>
            <Text style={s.mechCoreLabel}>{page?.bossCoreLabel}：</Text>
            {table.coreLine}
          </Text>
        </View>
      ) : null}
      {table.rows.length > 0 && (
        <View style={s.card}>
          {table.rows.map((m, i) => {
            const danger = DANGER_COLORS[m.dangerLevel] ?? DANGER_COLORS.NORMAL;
            return (
              <View key={i} style={[s.mechRow, i > 0 && s.mechRowDivider]}>
                <View style={s.mechRowHead}>
                  <Text style={s.mechTitle}>{m.phase ? `${m.phase} · ` : ''}{m.title}</Text>
                  <View style={[s.dangerPill, { borderColor: danger.border }]}>
                    <Text style={[s.dangerPillText, { color: danger.text }]}>
                      {dangerLabel(m.dangerLevel)}
                    </Text>
                  </View>
                </View>
                {m.seeText ? (
                  <Text style={s.mechSee}>
                    <Text style={s.mechColLabel}>{page?.bossColSeeLabel}：</Text>
                    {m.seeText}
                  </Text>
                ) : null}
                {m.doText ? (
                  <Text style={s.mechDo}>
                    <Text style={s.mechColLabel}>{page?.bossColDoLabel}：</Text>
                    {m.doText}
                  </Text>
                ) : null}
                {m.noteText ? (
                  <Text style={s.mechNote}>{page?.bossNoteLabel}：{m.noteText}</Text>
                ) : null}
              </View>
            );
          })}
        </View>
      )}
      {table.sourceNote ? (
        <Text style={s.mechSource}>{page?.bossSourceNoteLabel}：{table.sourceNote}</Text>
      ) : null}
    </View>
  );
}

const createStyles = (theme: Palette) => StyleSheet.create({
  h2: { color: theme.accentText, fontSize: 24, letterSpacing: 2, marginBottom: 4 },
  meta: { color: theme.textSecondary, fontSize: 13, marginBottom: 16 },
  // Section header mirrors Web SecHead: 16px bright gold + 11px sub + 1px gold rule
  summary: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'center' },
  gearLink: { minHeight: 44, justifyContent: 'center', marginLeft: 'auto' },
  secHead: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 20, marginBottom: 12 },
  secTitle: { color: theme.accentText, fontSize: 16, letterSpacing: 2 },
  secSub: { color: theme.textSecondary, fontSize: 11 },
  secRule: { flex: 1, height: 1, backgroundColor: theme.border },
  // Dungeon/boss row mirrors Web rowBtn: row gap 12, padding 14/16, radius 10, card gradient
  row: {
    position: 'relative', overflow: 'hidden',
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderWidth: 1, borderColor: theme.border, borderRadius: 10,
    backgroundColor: theme.surface, paddingVertical: 14, paddingHorizontal: 16,
  },
  rowName: { flex: 1, color: theme.text, fontSize: 15 },
  rowNameLeft: { color: theme.text, fontSize: 15 },
  tag: { alignSelf: 'flex-start', borderWidth: 1, borderRadius: 4, paddingVertical: 1, paddingHorizontal: 6, marginTop: 4 },
  tagText: { fontSize: 11 },
  dexLabel: { color: theme.textSecondary, fontSize: 12, marginTop: 4 },
  bossCount: { color: theme.accentText, fontSize: 14 },
  bossUnit: { color: theme.textSecondary, fontSize: 11 },
  chev: { color: theme.accent, fontSize: 18 },
  empty: { color: theme.textSecondary, fontSize: 14, textAlign: 'center', padding: 32 },
  emptySmall: { color: theme.textSecondary, fontSize: 14, textAlign: 'center', padding: 24 },
  // Tabs mirror Web BossDetail: gold-outline buttons; active = solid gold fill + ink text 600
  tabRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  tabBtn: { borderWidth: 1, borderColor: theme.accent, borderRadius: 8, paddingVertical: 8, paddingHorizontal: 24 },
  tabBtnOn: { backgroundColor: theme.accent },
  tabBtnText: { color: theme.text, fontSize: 14 },
  tabBtnTextOn: { color: theme.onAccent, fontWeight: '600' },
  // Content card mirrors Web card: padding 16, radius 10, border + card gradient
  card: {
    position: 'relative', overflow: 'hidden',
    borderWidth: 1, borderColor: theme.border, borderRadius: 10,
    backgroundColor: theme.surface, padding: 16,
  },
  cardTitle: { color: theme.accent, fontSize: 15, fontWeight: '600', marginBottom: 8 },
  // Cheat sheet: core banner (gold rule + card fill), dense rows
  // split by hairlines inside one card, danger pill at the title's
  // right edge, source note as a muted footer.
  mechCore: {
    position: 'relative', overflow: 'hidden',
    borderWidth: 1, borderColor: theme.border, borderLeftWidth: 3, borderLeftColor: theme.accent,
    borderRadius: 10, backgroundColor: theme.surface, padding: 14,
  },
  mechCoreText: { color: theme.text, fontSize: 14, lineHeight: 22 },
  mechCoreLabel: { color: theme.accentText, fontWeight: '600' },
  mechRow: { paddingVertical: 10 },
  mechRowDivider: { borderTopWidth: 1, borderTopColor: theme.border },
  mechRowHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 4 },
  mechTitle: { flex: 1, color: theme.accentText, fontSize: 15, fontWeight: '600' },
  dangerPill: { borderWidth: 1, borderRadius: 999, paddingVertical: 1, paddingHorizontal: 8 },
  dangerPillText: { fontSize: 11 },
  mechColLabel: { color: theme.textSecondary },
  mechSee: { color: theme.textSecondary, fontSize: 13, lineHeight: 20 },
  mechDo: { color: theme.text, fontSize: 14, lineHeight: 22, marginTop: 2 },
  mechNote: { color: theme.textSecondary, fontSize: 12, lineHeight: 19, marginTop: 3 },
  mechSource: { color: theme.textSecondary, fontSize: 12, lineHeight: 19 },
  talentDesc: { color: theme.text, fontSize: 13, lineHeight: 22 },
  shoutRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8,
    backgroundColor: theme.accentMuted, borderRadius: 8, paddingVertical: 8, paddingHorizontal: 12,
  },
  shoutText: { flex: 1, color: theme.text, fontSize: 13 },
  copyBtn: { backgroundColor: theme.accent, borderRadius: 6, paddingVertical: 4, paddingHorizontal: 12 },
  copyBtnText: { color: theme.onAccent, fontSize: 12 },
  // Talent grid stays two columns (Web grid 1fr 1fr), even on narrow screens
  talentGrid: { flexDirection: 'row', gap: 12 },
  talentCol: { flex: 1, gap: 12 },
  // Toast overlay (the app counterpart of Web .yy-toast)
  toast: {
    position: 'absolute', alignSelf: 'center', maxWidth: '86%',
    backgroundColor: theme.popover, borderWidth: 1, borderColor: theme.border,
    borderRadius: 999, paddingVertical: 9, paddingHorizontal: 18,
  },
  toastText: { color: theme.accentText, fontSize: 13, textAlign: 'center' },
});
