import { hasRotation } from '../../../packages/sectGuide';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSession } from '../session';
import { rememberSect } from '../recentSect';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLazyLoadQuery } from 'react-relay';
import { type Palette } from '../theme';
import { TAB_BAR_CLEARANCE } from '../components/GuildTabBar';
import { SectPageQuery } from '../documents';
import TiaolvTab from '../gear/TiaolvTab';
import GradCalc from '../gear/GradCalc';
import { GearSectRecipes } from '../gear/GearRefs';
import { GearToastHost } from '../gear/bits';
import { ConfettiHost } from '../gear/GearVerdict';
import type { documentsSectPageQuery } from '../__generated__/documentsSectPageQuery.graphql';
import { useStyles } from '../appearance';

// Sect guides mirror Web SectDetail, with server-provided family groups.
// A sect's detail has BiS (per-slot cards + affix chips, with the tier-100 recipe below)
// / graduation affixes (per-build affix composition tables) / rotation
// (dummy rotation/opener/loop/notes/mindset/video) / stat targets /
// tuning / graduation (incl. bench + library + builds, the gradPage
// surface) -- the same six tabs as Web. All copy comes from backend
// shell fields.

type SectData = documentsSectPageQuery['response']['sectPage'];
type SectRow = SectData['sects'][number];

export default function SectView() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { sect } = useLocalSearchParams<{ sect?: string }>();
  return (
    <>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: TAB_BAR_CLEARANCE + insets.bottom }}
      >
        <SectList sectSlug={sect ?? null}
          setSectSlug={slug => router.push({ pathname: '/sect', params: { sect: slug } })} />
      </ScrollView>
      <GearToastHost />
      <ConfettiHost />
    </>
  );
}

function SectList({ sectSlug, setSectSlug }: { sectSlug: string | null; setSectSlug: (s: string) => void }) {
  const s = useStyles(createStyles);
  const data = useLazyLoadQuery<documentsSectPageQuery>(SectPageQuery, {}, { fetchPolicy: 'store-or-network' });
  const page = data.sectPage;
  const sects: readonly SectRow[] = page?.sects ?? [];
  const text = page;

  if (sectSlug) {
    const sect = sects.find((x) => x.slug === sectSlug);
    if (sect) return <SectDetail sect={sect} text={text} />;
  }

  const groups = (page?.sectGroups ?? []).filter(g => sects.some(sect => sect.groupKey === g.key));

  return (
    <View>
      {groups.length
        ? <Text style={s.guideHint}>{text?.sectGuideHint}</Text>
        : <Text style={s.empty}>{text?.sectEmptyText}</Text>}
      {groups.map((g) => (
        <View key={g.key} style={{ marginTop: 8 }}>
          <View style={s.secHead}>
            <Text style={s.secTitle}>{g.label}</Text>
            <View style={s.secRule} />
          </View>
          <View style={s.cardWrap}>
            {sects.filter((sect) => sect.groupKey === g.key).map((sect) => (
              <Pressable key={sect.slug} style={s.sectCard} onPress={() => setSectSlug(sect.slug)}>
                <Text style={s.sectName}>{sect.name}</Text>
                <Text style={s.sectType}>{sect.buildType}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

function SectDetail({ sect, text }: { sect: SectRow; text: SectData }) {
  const s = useStyles(createStyles);
  const userId = useSession().user?.discordId;
  useEffect(() => {
    if (userId) void rememberSect(userId, sect.slug);
  }, [userId, sect.slug]);
  const [stab, setStab] = useState<'bis' | 'affix' | 'rot' | 'rate' | 'tiaolv' | 'grad'>('bis');

  const [expanded, setExpanded] = useState<string[]>([]);
  const bisSlots: [string | null | undefined, readonly string[]][] = sect.bis ? [
    [text?.sectBisMainWeaponLabel, sect.bis.mainWeapon],
    [text?.sectBisOffWeaponLabel, sect.bis.offWeapon],
    [text?.sectBisAccessoriesLabel, sect.bis.accessories],
    [text?.sectBisHeadBodyLabel, sect.bis.headBody],
    [text?.sectBisLegsWristsLabel, sect.bis.legsWrists],
  ] : [];

  const rotationAvailable = hasRotation(sect.rotation);
  const rotItems: [string | null | undefined, string | null | undefined][] = sect.rotation ? [
    [text?.sectRotGreydustLabel, sect.rotation.greydust],
    [text?.sectRotOpenerLabel, sect.rotation.opener],
    [text?.sectRotLoopLabel, sect.rotation.loop],
    [text?.sectRotKeyPointsLabel, sect.rotation.keyPoints],
    [text?.sectRotInnerSkillsLabel, sect.rotation.innerSkills],
  ] : [];

  const tabs: ['bis' | 'affix' | 'rot' | 'rate' | 'tiaolv' | 'grad', string | null | undefined][] = [
    ['bis', text?.sectTabBisLabel],
    ['affix', text?.sectTabAffixLabel],
    ['rot', rotationAvailable ? text.sectTabRotationLabel : `${text.sectTabRotationLabel} · ${text.sectNotRecordedText}`],
    ['rate', text?.sectTabRatesLabel],
    // Tuning/arsenal tabs temporarily hidden (marcus 2026-12-31).
  ];

  return (
    <View>
      <Text style={s.h2}>{sect.name}</Text>
      <Text style={s.meta}>{[sect.buildType, sect.weapons].filter(Boolean).join(' · ')}</Text>

      <View style={s.tabRow}>
        {tabs.map(([key, label]) => (
          <Pressable key={key} onPress={() => setStab(key)} style={[s.tabBtn, stab === key && s.tabBtnOn]}>
            <Text style={[s.tabBtnText, stab === key && s.tabBtnTextOn]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {stab === 'bis' && (
        <View style={{ gap: 12 }}>
          {!bisSlots.length && <Text style={s.emptySmall}>{text?.sectNoBisText}</Text>}
          {bisSlots.map(([slot, affixes]) => (
            <View key={slot ?? ''} style={s.card}>
              <Text style={s.cardTitle}>{slot}</Text>
              <View style={s.chipWrap}>
                {affixes.map((a, i) => (
                  <View key={i} style={s.affixChip}>
                    <Text style={s.affixText}>{a}</Text>
                  </View>
                ))}
              </View>
            </View>
          ))}
          <React.Suspense fallback={null}>
            <GearSectRecipes sectName={sect.name} onPicked={() => setStab('grad')} />
          </React.Suspense>
        </View>
      )}

      {stab === 'affix' && (
        <View style={{ gap: 12 }}>
          {!sect.gradBuilds.length && <Text style={s.emptySmall}>{text?.sectAffixEmptyText}</Text>}
          {sect.gradBuilds.map((b) => {
            const key = b.name + '|' + b.setName;
            const open = expanded.includes(key);
            return (
              <View key={key} style={s.card}>
                <View style={s.affixHead}>
                  <Text style={s.affixBuildName}>{text.sectAffixSetLabel} · {b.setName}</Text>
                  {!!b.cat && <View style={s.catChip}>
                    <Text style={s.catChipText}>{b.cat}</Text>
                  </View>}
                </View>
                <Text style={s.affixRecipe}>{b.recipe}</Text>
                <Text style={s.affixMeta}>
                  {b.name}
                  {b.bowLabel ? ` · ${text.sectAffixBowLabel} ${b.bowLabel}` : ''}
                  {b.dingyinName ? ` · ${text.sectAffixDingyinLabel} ${b.dingyinName}` : ''}
                </Text>
                {b.targets.length > 0 && (
                  <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }}
                    style={s.affixToggle} onPress={() => setExpanded(prev => prev.includes(key)
                      ? prev.filter(id => id !== key) : [...prev, key])}>
                    <Text style={s.affixName}>{text.sectAffixColAffixLabel} · {b.totalBars}</Text>
                    <Text style={s.affixName}>{open ? '⌃' : '⌄'}</Text>
                  </Pressable>
                )}
                {open && <>
                  <View style={[s.affixRow, s.affixRowHead]}>
                    <Text style={[s.affixCellLabel, s.affixHeadText]}>{text?.sectAffixColAffixLabel}</Text>
                    <Text style={[s.affixCellNum, s.affixHeadText]}>{text?.sectAffixColCountLabel}</Text>
                    <Text style={[s.affixCellNum, s.affixHeadText]}>{text?.sectAffixColMaxLabel}</Text>
                    <Text style={[s.affixCellNum, s.affixHeadText]}>{text?.sectAffixColCyLabel}</Text>
                  </View>
                  {b.targets.map((t) => (
                    <View key={t.label} style={s.affixRow}>
                      <Text style={s.affixCellLabel}>
                        <Text style={s.affixName}>{t.label}</Text>
                        {t.flexLabels.length > 0 && <Text style={s.affixFlex}>（{t.flexLabels.join(' / ')}）</Text>}
                      </Text>
                      <Text style={s.affixCellNum}>{t.count}</Text>
                      <Text style={s.affixCellNum}>{t.maxValue != null ? fmtVal(t.maxValue) + t.unit : '—'}</Text>
                      <Text style={s.affixCellNum}>{t.cyValue != null ? fmtVal(t.cyValue) + t.unit : '—'}</Text>
                    </View>
                  ))}
                </>}
                {!!b.note && <Text style={s.affixNote}>{b.note}</Text>}
              </View>
            );
          })}
          {sect.gradBuilds.length > 0 && <Text style={s.affixSource}>{text?.sectAffixSourceText}</Text>}
        </View>
      )}

      {stab === 'rot' && (
        <View style={{ gap: 12 }}>
          {!rotationAvailable && (
            <Text style={s.emptySmall}>{text?.sectNoRotationText}</Text>
          )}
          {rotItems.filter(([, c]) => c?.trim()).map(([title, content]) => (
            <View key={title ?? ''} style={s.card}>
              <Text style={s.cardTitle}>{title}</Text>
              <Text style={s.rotText}>{content}</Text>
            </View>
          ))}
          {!!sect.rotation?.videoUrl?.trim() && (
            <View style={s.card}>
              <Text style={s.cardTitle}>{text?.sectRotVideoLabel}</Text>
              <Text selectable style={s.videoText}>{sect.rotation.videoUrl}</Text>
            </View>
          )}
        </View>
      )}

      {stab === 'rate' && (
        <View style={s.card}>
          {!sect.rateTargets ? (
            <Text style={s.emptySmall}>{text?.sectNoRatesText}</Text>
          ) : (
            <View style={{ gap: 10 }}>
              {sect.rateTargets.accuracy && (
                <View style={s.rateRow}>
                  <Text style={s.rateLabel}>{text?.sectRateAccuracyLabel}</Text>
                  <Text style={s.rateValue}>{sect.rateTargets.accuracy}</Text>
                </View>
              )}
              {sect.rateTargets.crit && (
                <View style={s.rateRow}>
                  <Text style={s.rateLabel}>{text?.sectRateCritLabel}</Text>
                  <Text style={s.rateValue}>{sect.rateTargets.crit}</Text>
                </View>
              )}
              {sect.rateTargets.critDamage && (
                <View style={s.rateRow}>
                  <Text style={s.rateLabel}>{text?.sectRateCritDamageLabel}</Text>
                  <Text style={s.rateValue}>{sect.rateTargets.critDamage}</Text>
                </View>
              )}
              {sect.rateTargets.note && <Text style={s.rateNote}>{sect.rateTargets.note}</Text>}
            </View>
          )}
        </View>
      )}

      {stab === 'tiaolv' && (
        <React.Suspense fallback={null}>
          <TiaolvTab sectSlug={sect.slug} sectName={sect.name} />
        </React.Suspense>
      )}

      {stab === 'grad' && (
        <React.Suspense fallback={null}>
          <GradCalc sectSlug={sect.slug} sectName={sect.name} />
        </React.Suspense>
      )}
    </View>
  );
}

const createStyles = (theme: Palette) => StyleSheet.create({
  empty: { color: theme.textSecondary, fontSize: 14, textAlign: 'center', padding: 32 },
  emptySmall: { color: theme.textSecondary, fontSize: 14, textAlign: 'center', padding: 24 },
  // Family section header mirrors Web: 16px bright gold, tracking 4, + gold rule
  secHead: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 20, marginBottom: 12 },
  secTitle: { color: theme.accentText, fontSize: 16, letterSpacing: 4 },
  secRule: { flex: 1, height: 1, backgroundColor: theme.border },
  // Sect card mirrors Web: hug-width card, padding 12/20, name in bright gold + build type at 11 plain
  cardWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  sectCard: {
    position: 'relative', overflow: 'hidden',
    borderWidth: 1, borderColor: theme.border, borderRadius: 10,
    backgroundColor: theme.surface, paddingVertical: 12, paddingHorizontal: 20,
  },
  sectName: { color: theme.accentText, fontSize: 15 },
  sectType: { color: theme.textSecondary, fontSize: 11, marginTop: 4 },
  h2: { color: theme.accentText, fontSize: 24, letterSpacing: 2, marginBottom: 4 },
  guideHint: { color: theme.textSecondary, fontSize: 14, lineHeight: 22, marginVertical: 8 },
  meta: { color: theme.textSecondary, fontSize: 13, marginBottom: 16 },
  tabRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  tabBtn: { borderWidth: 1, borderColor: theme.accent, borderRadius: 8, paddingVertical: 8, paddingHorizontal: 20 },
  tabBtnOn: { backgroundColor: theme.accent },
  tabBtnText: { color: theme.text, fontSize: 14 },
  tabBtnTextOn: { color: theme.onAccent, fontWeight: '600' },
  card: {
    position: 'relative', overflow: 'hidden',
    borderWidth: 1, borderColor: theme.border, borderRadius: 10,
    backgroundColor: theme.surface, padding: 16,
  },
  cardTitle: { color: theme.accent, fontSize: 15, fontWeight: '600', marginBottom: 10 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  affixChip: {
    backgroundColor: theme.accentMuted, borderWidth: 1, borderColor: theme.border,
    borderRadius: 6, paddingVertical: 4, paddingHorizontal: 10,
  },
  affixText: { color: theme.text, fontSize: 12 },
  rotText: { color: theme.text, fontSize: 14, lineHeight: 25 },
  videoText: { color: theme.text, fontSize: 13 },
  rateRow: { flexDirection: 'row', gap: 12 },
  rateLabel: { color: theme.accent, fontSize: 14, fontWeight: '600', minWidth: 40 },
  rateValue: { color: theme.text, fontSize: 14 },
  rateNote: { color: theme.textSecondary, fontSize: 13, lineHeight: 22, marginTop: 4 },
  // Graduation-affix tab mirrors Web: build card + composition table
  affixHead: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 },
  affixBuildName: { color: theme.text, fontSize: 15, fontWeight: '600' },
  catChip: { borderWidth: 1, borderColor: theme.border, borderRadius: 999, paddingVertical: 2, paddingHorizontal: 9 },
  catChipText: { color: theme.accentText, fontSize: 11 },
  affixMeta: { color: theme.textSecondary, fontSize: 12.5, lineHeight: 24 },
  affixToggle: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  affixRecipe: { color: theme.text, fontSize: 14, lineHeight: 22, marginTop: 2, marginBottom: 8 },
  affixRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: theme.border },
  affixRowHead: { borderBottomColor: theme.border },
  affixHeadText: { color: theme.textSecondary, fontSize: 11.5 },
  affixCellLabel: { flex: 1, color: theme.text, fontSize: 12.5 },
  affixCellNum: { width: '20%', fontVariant: ['tabular-nums'], textAlign: 'right', color: theme.text, fontSize: 12.5 },
  affixName: { color: theme.accentText },
  affixFlex: { color: theme.textSecondary, fontSize: 11.5 },
  affixNote: { color: theme.textSecondary, fontSize: 12, lineHeight: 20, marginTop: 8 },
  affixSource: { color: theme.textSecondary, fontSize: 12, lineHeight: 20 },
});

function fmtVal(v: number): string {
  return String(Math.round(v * 10) / 10);
}
