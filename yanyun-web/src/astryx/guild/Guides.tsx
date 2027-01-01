import { hasRotation } from '../../../../packages/sectGuide';
// Guide sections: boss dex (BossDexQuery + BossDexBossQuery), sect
// detail (SectDetailQuery: bis / affix targets / rotation / rates),
// and the tiaolv calculator (TiaolvTabTextQuery + calc mutation)
// nested in the sect page like production, plus the graduation
// tab (GradCalc + gear bench) and per-sect recipes. All copy is
// backend-served; inputs are controlled.
import { rememberSect } from '../../lib/recentSect';
import { useEffect, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Avatar } from '@astryxdesign/core/Avatar';
import { dexCoverage } from '../../../../packages/dexCoverage';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { List, ListItem } from '@astryxdesign/core/List';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack';
import { Heading, Text } from '@astryxdesign/core/Text';
import { Token } from '@astryxdesign/core/Token';
import { TextInput } from '@astryxdesign/core/TextInput';
import { ChevronRightIcon } from '@heroicons/react/24/outline';
import { executeOperation, useOperationQuery } from '../../lib/graphql';
import { fill } from '../../lib/format';
import { avatarToneClass } from '../avatarTone';
import { ErrorBanner, LoadingRows, SectionTitle, Tags } from '../shared';
import {
  MultilineText, NoticeBanner, SelectField, copyText, useNotice, type Rec,
} from './common';
import { GradCalc } from '../gear/GradCalc';
import { GearSectRecipes } from '../gear/GearQuickRefs';

// Detail screens push a history entry. Subtabs only update that entry so
// Back returns to the list and Forward restores the selected section.
function useGuideRoute() {
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  function open(key: string, value: string) {
    const next = new URLSearchParams(params);
    next.set(key, value);
    next.delete('section');
    setParams(next, { state: { personalLink: true } });
  }
  function select(section: string) {
    const next = new URLSearchParams(params);
    next.set('section', section);
    setParams(next, { replace: true, state });
  }
  return { params, open, select };
}

/* ================= Boss dex ================= */

export function DexSection({ unknownErrorText, gearLabel, openGear }: { unknownErrorText: string; gearLabel: string; openGear: () => void }) {
  const { data, error, loading } = useOperationQuery<Rec>('BossDexQuery');
  const { notice, show } = useNotice();
  const { params, open } = useGuideRoute();
  const dungeonId = params.get('dungeon');
  const bossId = params.get('boss');
  const dex: Rec | null = data?.dexPage ?? null;

  if (loading && !data) return <LoadingRows />;
  if (error || !dex) return <ErrorBanner title={unknownErrorText} />;

  if (bossId) {
    return (
      <BossDetail
        bossId={bossId}
        unknownErrorText={unknownErrorText}
      />
    );
  }

  const categories: Rec[] = dex.categories ?? [];
  const allDungeons: Rec[] = categories.flatMap((c) => c.dungeons ?? []);

  const openDungeon = (d: Rec) => {
    if ((d.bosses ?? []).length === 0) { show('info', dex.dexNoBossDataText); return; }
    if (d.bosses.length === 1) open('boss', d.bosses[0].id);
    else open('dungeon', d.id);
  };

  if (dungeonId) {
    const d = allDungeons.find((x) => x.id === dungeonId);
    if (d) {
      return (
        <VStack id="personal-dex" gap={4}>
          <NoticeBanner notice={notice} />
          <SectionTitle
            title={d.name}
            subtitle={`${d.level ? `Lv.${d.level} · ` : ''}${d.category ?? ''} · ${fill(dex.dexBossesLineTemplate ?? '', { count: (d.bosses ?? []).length })}`}
          />
          <List density="balanced" hasDividers edge="outset">
            {(d.bosses as Rec[]).map((b) => (
              <ListItem
                key={b.id}
                align="center"
                onClick={() => open('boss', b.id)}
                startContent={(
                  <Avatar
                    name={dex.dexSealBossText}
                    shape="rounded"
                    size="sm"
                    tooltip={false}
                    className={avatarToneClass(String(b.id))}
                  />
                )}
                label={<Text weight="semibold">{b.name}</Text>}
                endContent={<Icon icon={ChevronRightIcon} size="sm" color="secondary" />}
              />
            ))}
          </List>
        </VStack>
      );
    }
  }

  const dungeonRow = (d: Rec) => {
    const bossCount = (d.bosses ?? []).length;
    const sizeTag = d.playerCount === 10 ? dex.dexSize10Label
      : d.playerCount === 5 ? dex.dexSize5Label
        : fill(dex.dexSizeNTemplate ?? '', { n: d.playerCount });
    const partDefs: Array<[string, (b: Rec) => number]> = [
      [dex.dexPartMechanicsLabel, (b) => (b.mechanics ?? []).length],
      [dex.dexPartShoutsLabel, (b) => (b.shouts ?? []).length],
      [dex.dexPartTalentsLabel, (b) => (b.talents ?? []).length],
    ];
    const presentParts = partDefs
      .filter(([, count]) => bossCount > 0 && (d.bosses as Rec[]).every((b) => count(b) > 0))
      .map(([label]) => label);
    const dexLabel = bossCount === 0
      ? dex.dexLabelNoBossesText
      : presentParts.length === 3
        ? fill(dex.dexLabelAllTemplate ?? '', { count: bossCount, parts: presentParts.join(' / ') })
        : presentParts.length > 0
          ? fill(dex.dexLabelPartsTemplate ?? '', { count: bossCount, parts: presentParts.join(' / ') })
          : fill(dex.dexLabelPendingTemplate ?? '', { count: bossCount });
    return (
      <ListItem
        key={d.id}
        align="center"
        onClick={() => openDungeon(d)}
        startContent={(
          <Avatar
            name={d.sealText}
            shape="rounded"
            size="md"
            tooltip={false}
            className={avatarToneClass(String(d.id))}
          />
        )}
        label={(
          <VStack gap={0}>
            <Text weight="semibold" maxLines={1}>{d.name}</Text>
            <Text type="supporting" color="secondary" maxLines={1}>
              {d.level ? `Lv.${d.level} · ` : ''}{sizeTag} · {dexLabel}
            </Text>
          </VStack>
        )}
        endContent={(
          <HStack gap={2} vAlign="center">
            <Text weight="semibold" hasTabularNumbers>{bossCount}</Text>
            <Text type="supporting" color="secondary">{dex.dexBossUnit}</Text>
            <Icon icon={ChevronRightIcon} size="sm" color="secondary" />
          </HStack>
        )}
      />
    );
  };

  const coverage = dexCoverage(dex.current ?? [], categories.flatMap(c => c.dungeons ?? []));
  return (
    <VStack id="personal-dex" gap={5}>
      <VStack gap={2}>
        <HStack vAlign="center" gap={2} wrap="wrap">
          <Text weight="semibold">{dex.currentVersion}</Text>
          <Button label={gearLabel} variant="secondary" size="md" onClick={openGear} />
        </HStack>
        {coverage.total ? (
          <HStack gap={3} wrap="wrap">
            <Text color="secondary">{dex.dexPartMechanicsLabel} {coverage.mechanics}/{coverage.total}</Text>
            <Text color="secondary">{dex.dexPartShoutsLabel} {coverage.shouts}/{coverage.total}</Text>
            <Text color="secondary">{dex.dexPartTalentsLabel} {coverage.talents}/{coverage.total}</Text>
          </HStack>
        ) : categories.length ? <Text color="secondary">{dex.dexEmptyText}</Text> : null}
      </VStack>
      <NoticeBanner notice={notice} />
      {categories.length === 0 ? <EmptyState title={dex.dexEmptyText} /> : null}
      {categories.map((cat) => (
        <VStack key={cat.category} gap={3}>
          <SectionTitle
            title={cat.isCurrent
              ? fill(dex.dexCurrentGuidesTemplate ?? '', { category: cat.category })
              : cat.category}
            subtitle={fill(
              (cat.isCurrent ? dex.dexCatSubCurrentTemplate : dex.dexCatSubTemplate) ?? '',
              { season: cat.season, seasonName: cat.seasonName, version: dex.currentVersion ?? '' },
            )}
          />
          <List density="balanced" hasDividers edge="outset">
            {(cat.dungeons ?? []).map(dungeonRow)}
          </List>
        </VStack>
      ))}
    </VStack>
  );
}

function BossDetail({ bossId, unknownErrorText }: {
  bossId: string;
  unknownErrorText: string;
}) {
  const { data, error, loading } = useOperationQuery<Rec>('BossDexBossQuery', { bossId });
  const { notice, show } = useNotice();
  const { params, select: setTab } = useGuideRoute();
  const tab = params.get('section') === 'talent' ? 'talent' : 'mech';
  const page: Rec | null = data?.bossPage ?? null;

  if (loading && !data) return <LoadingRows />;
  if (error || !page) return <ErrorBanner title={unknownErrorText} />;
  const boss: Rec | null = page.boss ?? null;
  if (!boss) {
    return (
      <VStack gap={4}>
        <EmptyState title={page.bossNotFoundText} />
      </VStack>
    );
  }

  const copyShout = async (text: string) => {
    const ok = await copyText(text);
    show(ok ? 'success' : 'error', ok ? page.bossShoutCopiedText : page.bossCopyFailedText);
  };
  const talents: Rec[] = boss.talents ?? [];
  const t1 = talents.filter((t) => String(t.code).startsWith('1-'));
  const t2 = talents.filter((t) => String(t.code).startsWith('2-'));
  const talentCard = (t: Rec) => (
    <Card key={t.code} padding={4} elevation="low">
      <VStack gap={1}>
        <Text weight="semibold">
          {fill(page.bossTalentTitleTemplate ?? '', { code: t.code })}
          {t.verified ? '' : page.bossTalentPendingSuffix}
        </Text>
        <MultilineText text={t.description ?? ''} color="secondary" />
      </VStack>
    </Card>
  );

  return (
    <VStack gap={4}>
      <NoticeBanner notice={notice} />
      <SectionTitle
        title={boss.name}
        subtitle={`${boss.dungeon?.name ?? ''}${boss.dungeon?.level ? ` · Lv.${boss.dungeon.level}` : ''}${boss.dungeon?.category ? ` · ${boss.dungeon.category}` : ''}`}
      />
      <SegmentedControl
        label={page.bossTabMechanicsLabel}
        value={tab}
        onChange={(v) => setTab(v as 'mech' | 'talent')}
        size="md"
        layout="hug"
      >
        <SegmentedControlItem value="mech" label={page.bossTabMechanicsLabel} />
        <SegmentedControlItem value="talent" label={page.bossTabTalentsLabel} />
      </SegmentedControl>

      {tab === 'mech' ? (
        <VStack gap={3}>
          <MechanicCheatSheet page={page} table={boss.mechanicTable ?? null} />
          {(boss.shouts ?? []).length > 0 ? (
            <VStack gap={2}>
              <Heading level={3}>{page.bossShoutsTitle}</Heading>
              <List density="compact" hasDividers edge="outset">
                {(boss.shouts as Rec[]).map((s, i) => (
                  <ListItem
                    key={i}
                    align="center"
                    label={<Text>{s.text}</Text>}
                    endContent={s.copyable ? (
                      <Button
                        label={page.bossCopyLabel}
                        variant="secondary"
                        size="sm"
                        onClick={() => { void copyShout(s.text); }}
                      />
                    ) : undefined}
                  />
                ))}
              </List>
            </VStack>
          ) : null}
        </VStack>
      ) : (
        <VStack gap={3}>
          {t1.length === 0 && t2.length === 0 ? (
            <EmptyState title={page.bossNoTalentsText} />
          ) : (
            <Grid columns={{ minWidth: 260, max: 2 }} gap={3}>
              <VStack gap={3}>{t1.map(talentCard)}</VStack>
              <VStack gap={3}>{t2.map(talentCard)}</VStack>
            </Grid>
          )}
        </VStack>
      )}
    </VStack>
  );
}

/* Mechanic cheat sheet (variant B): core-loop banner, then a dense
 * 机制 / 看到什么 / 怎么做 / 危险度 table scannable pre-pull, with
 * the guide source note demoted to a footer. All structure and copy
 * are server-derived (Boss.mechanicTable + BossPage labels); the
 * danger pill color is the only client-side mapping, keyed by the
 * server level. Layout lives in app.css (.mech-*) because Astryx
 * has no dense cheat-sheet table; narrow widths stack each row
 * with the column labels inline. */
const DANGER_TOKEN_COLOR: Record<string, 'red' | 'orange' | 'yellow' | 'default'> = {
  CRITICAL: 'red',
  HIGH: 'orange',
  KEY: 'yellow',
  NORMAL: 'default',
};

function MechanicCheatSheet({ page, table }: { page: Rec; table: Rec | null }) {
  const rows: Rec[] = table?.rows ?? [];
  const dangerLabel = (level: string) => ({
    CRITICAL: page.bossDangerCriticalLabel,
    HIGH: page.bossDangerHighLabel,
    KEY: page.bossDangerKeyLabel,
    NORMAL: page.bossDangerNormalLabel,
  } as Record<string, string>)[level] ?? page.bossDangerNormalLabel;

  if (!table?.coreLine && rows.length === 0 && !table?.sourceNote) {
    return <EmptyState title={page.bossNoMechanicsText} />;
  }
  return (
    <VStack gap={3}>
      {table?.coreLine ? (
        <div className="mech-core">
          <Text>
            <Text weight="semibold">{page.bossCoreLabel}：</Text>
            {table.coreLine}
          </Text>
        </div>
      ) : null}
      {rows.length > 0 ? (
        <div className="mech-table">
          <div className="mech-row mech-head" aria-hidden="true">
            <Text type="supporting" color="secondary">{page.bossTabMechanicsLabel}</Text>
            <Text type="supporting" color="secondary">{page.bossColSeeLabel}</Text>
            <Text type="supporting" color="secondary">{page.bossColDoLabel}</Text>
            <Text type="supporting" color="secondary">{page.bossColDangerLabel}</Text>
          </div>
          {rows.map((m, i) => (
            <div className="mech-row" key={i}>
              <div className="mech-cell mech-title">
                <Text weight="semibold">{m.phase ? `${m.phase} · ` : ''}{m.title}</Text>
              </div>
              <div className="mech-cell">
                {m.seeText ? (
                  <>
                    <span className="mech-cell-label">
                      <Text type="supporting" color="secondary">{page.bossColSeeLabel}：</Text>
                    </span>
                    <MultilineText text={m.seeText} color="secondary" />
                  </>
                ) : null}
              </div>
              <div className="mech-cell">
                {m.doText ? (
                  <>
                    <span className="mech-cell-label">
                      <Text type="supporting" color="secondary">{page.bossColDoLabel}：</Text>
                    </span>
                    <MultilineText text={m.doText} />
                  </>
                ) : null}
                {m.noteText ? (
                  <div className="mech-note">
                    <Text type="supporting" color="secondary">
                      {page.bossNoteLabel}：{m.noteText}
                    </Text>
                  </div>
                ) : null}
              </div>
              <div className="mech-cell mech-danger">
                <Token
                  label={dangerLabel(m.dangerLevel)}
                  size="sm"
                  color={DANGER_TOKEN_COLOR[m.dangerLevel] ?? 'default'}
                />
              </div>
            </div>
          ))}
        </div>
      ) : null}
      {table?.sourceNote ? (
        <Text type="supporting" color="secondary">
          {page.bossSourceNoteLabel}：{table.sourceNote}
        </Text>
      ) : null}
    </VStack>
  );
}

/* ================= Sect ================= */

export function SectSection({ unknownErrorText, userId }: { unknownErrorText: string; userId?: string }) {
  const { data, error, loading } = useOperationQuery<Rec>('SectDetailQuery');
  const { params, open } = useGuideRoute();
  const sectSlug = params.get('sect');
  const page: Rec | null = data?.sectPage ?? null;
  const sect = sectSlug ? page?.sects?.find((s: Rec) => s.slug === sectSlug) : null;
  const selected = sect?.slug;
  useEffect(() => {
    if (userId && selected) rememberSect(userId, selected);
  }, [userId, selected]);

  if (loading && !data) return <LoadingRows />;
  if (error || !page) return <ErrorBanner title={unknownErrorText} />;

  const sects: Rec[] = page.sects ?? [];
  if (sect) {
    return (
      <SectPage
        sect={sect}
        text={page}
        unknownErrorText={unknownErrorText}
      />
    );
  }

  const groups = ((page.sectGroups ?? []) as Rec[])
    .map((g) => ({ label: g.label, list: sects.filter((s) => s.groupKey === g.key) }))
    .filter((g) => g.list.length > 0);

  return (
    <VStack gap={5}>
      {groups.length === 0 ? <EmptyState title={page.sectEmptyText} /> : (
        <Text color="secondary">{page.sectGuideHint}</Text>
      )}
      {groups.map((g) => (
        <VStack key={g.label} gap={3}>
          <SectionTitle title={g.label} />
          <List density="balanced" hasDividers edge="outset">
            {g.list.map((s) => (
              <ListItem
                key={s.slug}
                align="center"
                onClick={() => open('sect', s.slug)}
                startContent={(
                  <Avatar
                    name={s.name}
                    shape="rounded"
                    size="md"
                    tooltip={false}
                    className={avatarToneClass(s.slug)}
                  />
                )}
                label={(
                  <VStack gap={0}>
                    <Text weight="semibold" maxLines={1}>{s.name}</Text>
                    <Text type="supporting" color="secondary" maxLines={1}>
                      {s.buildType} · {s.weapons}
                    </Text>
                  </VStack>
                )}
                endContent={<Icon icon={ChevronRightIcon} size="sm" color="secondary" />}
              />
            ))}
          </List>
        </VStack>
      ))}
    </VStack>
  );
}

const fmtVal = (v: number) => String(Math.round(v * 10) / 10);

function SectPage({ sect, text, unknownErrorText }: {
  sect: Rec;
  text: Rec;
  unknownErrorText: string;
}) {
  const { params, select: setTab } = useGuideRoute();
  const section = params.get('section');
  const tab = section && ['affix', 'rot', 'rate', 'tiaolv', 'grad'].includes(section) ? section : 'bis';
  const bisSlots: Array<[string, string[]]> = sect.bis ? [
    [text.sectBisMainWeaponLabel, sect.bis.mainWeapon ?? []],
    [text.sectBisOffWeaponLabel, sect.bis.offWeapon ?? []],
    [text.sectBisAccessoriesLabel, sect.bis.accessories ?? []],
    [text.sectBisHeadBodyLabel, sect.bis.headBody ?? []],
    [text.sectBisLegsWristsLabel, sect.bis.legsWrists ?? []],
  ] : [];
  const rotationAvailable = hasRotation(sect.rotation);
  const rotItems: Array<[string, string | null]> = sect.rotation ? [
    [text.sectRotGreydustLabel, sect.rotation.greydust ?? null],
    [text.sectRotOpenerLabel, sect.rotation.opener ?? null],
    [text.sectRotLoopLabel, sect.rotation.loop ?? null],
    [text.sectRotKeyPointsLabel, sect.rotation.keyPoints ?? null],
    [text.sectRotInnerSkillsLabel, sect.rotation.innerSkills ?? null],
  ] : [];

  return (
    <VStack gap={4}>
      <SectionTitle title={sect.name} subtitle={`${sect.buildType} · ${sect.weapons}`} />
      <SegmentedControl
        className="sect-guide-tabs"
        label={text.sectTabBisLabel}
        value={tab}
        onChange={(v) => setTab(v as typeof tab)}
        size="md"
        layout="hug"
      >
        <SegmentedControlItem value="bis" label={text.sectTabBisLabel} />
        <SegmentedControlItem value="affix" label={text.sectTabAffixLabel} />
        <SegmentedControlItem value="rot" label={rotationAvailable
          ? text.sectTabRotationLabel : `${text.sectTabRotationLabel}\n${text.sectNotRecordedText}`} />
        <SegmentedControlItem value="rate" label={text.sectTabRatesLabel} />
        {/* 调律/武库 temporarily hidden (marcus 2026-12-31);
            panels stay, entries return by uncommenting. */}
      </SegmentedControl>

      {tab === 'bis' ? (
        bisSlots.length === 0 || bisSlots.every(([, affixes]) => affixes.length === 0) ? (
          <EmptyState title={text.sectNoBisText} />
        ) : (
          <VStack gap={3}>
            {bisSlots.filter(([, affixes]) => affixes.length > 0).map(([slot, affixes]) => (
              <Card key={slot} padding={4} elevation="low">
                <VStack gap={2}>
                  <Text weight="semibold">{slot}</Text>
                  <Tags items={affixes} />
                </VStack>
              </Card>
            ))}
          </VStack>
        )
      ) : null}

      {tab === 'affix' ? (
        <VStack gap={3}>
          {(sect.gradBuilds ?? []).length === 0 ? (
            <EmptyState title={text.sectAffixEmptyText} />
          ) : (sect.gradBuilds as Rec[]).map((b) => (
            <Card key={`${b.name}|${b.setName}`} padding={4} elevation="low">
              <VStack gap={2}>
                <HStack gap={2} vAlign="center" wrap="wrap">
                  <Text weight="semibold">{text.sectAffixSetLabel} · {b.setName}</Text>
                  <Tags items={[b.cat].filter(Boolean)} />
                </HStack>
                {b.recipe ? <MultilineText text={b.recipe} /> : null}
                <Text type="supporting" color="secondary">
                  {b.name}
                  {b.bowLabel ? ` · ${text.sectAffixBowLabel} ${b.bowLabel}` : ''}
                  {b.dingyinName ? ` · ${text.sectAffixDingyinLabel} ${b.dingyinName}` : ''}
                </Text>
                {b.targets?.length > 0 && (
                  <details className="sect-affix">
                    <summary>{text.sectAffixColAffixLabel} · {b.totalBars}</summary>
                    <table aria-label={b.setName}>
                      <thead><tr>
                        <th scope="col">{text.sectAffixColAffixLabel}</th>
                        <th scope="col">{text.sectAffixColCountLabel}</th>
                        <th scope="col">{text.sectAffixColMaxLabel}</th>
                        <th scope="col">{text.sectAffixColCyLabel}</th>
                      </tr></thead>
                      <tbody>{b.targets.map((t: Rec) => (
                        <tr key={t.label}>
                          <th scope="row">
                            {t.label}
                            {t.flexLabels?.length > 0 && ` (${t.flexLabels.join(' / ')})`}
                          </th>
                          <td>{t.count}</td>
                          <td>{t.maxValue != null ? fmtVal(t.maxValue) + t.unit : '—'}</td>
                          <td>{t.cyValue != null ? fmtVal(t.cyValue) + t.unit : '—'}</td>
                        </tr>
                      ))}</tbody>
                    </table>
                  </details>
                )}
                {b.note ? <Text type="supporting" color="secondary">{b.note}</Text> : null}
              </VStack>
            </Card>
          ))}
          {(sect.gradBuilds ?? []).length > 0 && text.sectAffixSourceText ? (
            <Text type="supporting" color="secondary">{text.sectAffixSourceText}</Text>
          ) : null}
          <GearSectRecipes
            unknownErrorText={unknownErrorText}
            sectName={sect.name}
            onPicked={() => setTab('grad')}
          />
        </VStack>
      ) : null}

      {tab === 'rot' ? (
        <VStack gap={3}>
          {!rotationAvailable ? (
            <EmptyState title={text.sectNoRotationText} />
          ) : null}
          {rotItems.filter(([, c]) => c?.trim()).map(([title, content]) => (
            <Card key={title} padding={4} elevation="low">
              <VStack gap={1}>
                <Text weight="semibold">{title}</Text>
                <MultilineText text={content ?? ''} color="secondary" />
              </VStack>
            </Card>
          ))}
          {sect.rotation?.videoUrl?.trim() ? (
            <Card padding={4} elevation="low">
              <VStack gap={1}>
                <Text weight="semibold">{text.sectRotVideoLabel}</Text>
                <Button
                  label={sect.rotation.videoUrl}
                  variant="ghost"
                  size="md"
                  href={sect.rotation.videoUrl}
                />
              </VStack>
            </Card>
          ) : null}
        </VStack>
      ) : null}

      {tab === 'rate' ? (
        !sect.rateTargets ? (
          <EmptyState title={text.sectNoRatesText} />
        ) : (
          <Card padding={4} elevation="low">
            <VStack gap={2}>
              {sect.rateTargets.accuracy ? (
                <HStack gap={3}>
                  <StackItem size="fill"><Text color="secondary">{text.sectRateAccuracyLabel}</Text></StackItem>
                  <Text weight="semibold" hasTabularNumbers>{sect.rateTargets.accuracy}</Text>
                </HStack>
              ) : null}
              {sect.rateTargets.crit ? (
                <HStack gap={3}>
                  <StackItem size="fill"><Text color="secondary">{text.sectRateCritLabel}</Text></StackItem>
                  <Text weight="semibold" hasTabularNumbers>{sect.rateTargets.crit}</Text>
                </HStack>
              ) : null}
              {sect.rateTargets.critDamage ? (
                <HStack gap={3}>
                  <StackItem size="fill"><Text color="secondary">{text.sectRateCritDamageLabel}</Text></StackItem>
                  <Text weight="semibold" hasTabularNumbers>{sect.rateTargets.critDamage}</Text>
                </HStack>
              ) : null}
              {sect.rateTargets.note ? (
                <MultilineText text={sect.rateTargets.note} color="secondary" />
              ) : null}
            </VStack>
          </Card>
        )
      ) : null}

      {tab === 'tiaolv' ? (
        <TiaolvTab sectSlug={sect.slug} unknownErrorText={unknownErrorText} />
      ) : null}

      {tab === 'grad' ? (
        <GradCalc
          unknownErrorText={unknownErrorText}
          sectSlug={sect.slug}
          sectName={sect.name}
        />
      ) : null}
    </VStack>
  );
}

/* ================= Tiaolv calculator ================= */

const TUNE_COLS = ['K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R'];

function TiaolvTab({ sectSlug, unknownErrorText }: {
  sectSlug: string;
  unknownErrorText: string;
}) {
  const { data, error, loading } = useOperationQuery<Rec>('TiaolvTabTextQuery');
  const tl: Rec | null = data?.tiaolvPage ?? null;
  if (loading && !data) return <LoadingRows />;
  if (error || !tl) return <ErrorBanner title={unknownErrorText} />;
  // Keyed by sect so defaults (wuxue/suit/bow) reseed per sect.
  return <TiaolvForm key={sectSlug} sectSlug={sectSlug} tl={tl} />;
}

function TiaolvForm({ sectSlug, tl }: { sectSlug: string; tl: Rec }) {
  const { notice, show } = useNotice();
  const suitOptions: Rec[] = tl.tlSuitOptions ?? [];
  const bowOptions: Rec[] = tl.tlBowOptions ?? [];
  const wukuOptions: Rec[] = tl.tlWukuOptions ?? [];
  const tuneRows: Rec[] = tl.tlTuneRows ?? [];
  const defaultOf = (opts: Rec[]) => opts.find((o) => o.isDefault)?.id ?? opts[0]?.id ?? '';

  const [xinfa, setXinfa] = useState<string[]>(['', '', '', '']);
  const [wuxue, setWuxue] = useState(
    () => (tl.tlSectWuxue ?? []).find((s: Rec) => s.sectSlug === sectSlug)?.wuxue || '',
  );
  const [wuku, setWuku] = useState(() => defaultOf(wukuOptions));
  const [suit, setSuit] = useState(() => (sectSlug === 'mingjin-ting' ? 'hanmang' : defaultOf(suitOptions)));
  const [bow, setBow] = useState(() => (sectSlug === 'mingjin-ting' ? 'huiyi' : defaultOf(bowOptions)));
  const [tunes, setTunes] = useState<Record<string, string>>({});
  const [result, setResult] = useState<Rec[] | null>(null);
  const [calculating, setCalculating] = useState(false);

  const calc = async () => {
    const tuneList = Object.entries(tunes)
      .filter(([, v]) => v !== '' && !Number.isNaN(parseFloat(v)))
      .map(([cell, v]) => ({ cell, value: parseFloat(v) }));
    setCalculating(true);
    try {
      const data = await executeOperation<Rec>('TiaolvTabCalcMutation', {
        input: {
          innerSkills: xinfa.map((x) => x.trim() || 'N/A'),
          wuxue: wuxue.trim() || null,
          wuku: wuku || null,
          attrRequire: 492,
          suit,
          bowSkill: bow === 'none' ? null : bow,
          tunes: tuneList,
        },
      });
      const rows = data?.calcTiaolv?.rows;
      if (rows) setResult(rows);
      else show('error', tl.tlToastFailedText);
    } catch (e) {
      show('error', fill(tl.tlToastFailedWithTemplate ?? '', {
        error: e instanceof Error ? e.message : String(e),
      }));
    } finally {
      setCalculating(false);
    }
  };

  const fmt = (v: number | null | undefined) => (v == null ? '—' : String(Math.round(v * 10) / 10));

  return (
    <VStack gap={4}>
      <NoticeBanner notice={notice} />
      <Text color="secondary">{tl.tlIntroText}</Text>

      <Grid columns={{ minWidth: 220, max: 2 }} gap={3}>
        {[0, 1, 2, 3].map((i) => (
          <TextInput
            key={i}
            label={fill(tl.tlInnerSkillTemplate ?? '', { n: i + 1 })}
            placeholder={tl.tlInnerSkillPlaceholder}
            value={xinfa[i]}
            onChange={(v) => {
              const next = [...xinfa];
              next[i] = v;
              setXinfa(next);
            }}
            width="100%"
          />
        ))}
      </Grid>

      <Grid columns={{ minWidth: 220, max: 2 }} gap={3}>
        <TextInput
          label={tl.tlWuxueLabel}
          value={wuxue}
          onChange={setWuxue}
          width="100%"
        />
        <SegmentedControl
          label={tl.tlWukuLabel}
          value={wuku}
          onChange={setWuku}
          size="md"
          layout="fill"
        >
          {wukuOptions.map((w) => (
            <SegmentedControlItem key={w.id} value={w.id} label={w.label} />
          ))}
        </SegmentedControl>
        <SelectField
          label={tl.tlSuitLabel}
          value={suit}
          options={suitOptions.map((s) => ({ value: s.id, label: s.label }))}
          onChange={setSuit}
        />
        <SelectField
          label={tl.tlBowLabel}
          value={bow}
          options={bowOptions.map((b) => ({ value: b.id, label: b.label }))}
          onChange={setBow}
        />
      </Grid>

      <VStack gap={2}>
        <Text weight="semibold">{tl.tlTuneAreaLabel}</Text>
        <HStack gap={1}>
          <StackItem size="fill"><Text type="supporting" color="secondary">{tl.tlColAttrLabel}</Text></StackItem>
          {TUNE_COLS.map((c) => (
            <StackItem key={c} size="fill">
              <Text type="supporting" color="secondary" justify="center">{c}</Text>
            </StackItem>
          ))}
        </HStack>
        {tuneRows.map(({ row, label }: Rec) => (
          <HStack key={row} gap={1} vAlign="center">
            <StackItem size="fill">
              <Text type="supporting" color="secondary" maxLines={1}>{label}</Text>
            </StackItem>
            {TUNE_COLS.map((c) => {
              const cell = `${c}${row}`;
              return (
                <StackItem key={cell} size="fill">
                  <TextInput
                    label={cell}
                    isLabelHidden
                    placeholder="0"
                    value={tunes[cell] || ''}
                    onChange={(v) => setTunes((p) => ({ ...p, [cell]: v }))}
                    width="100%"
                  />
                </StackItem>
              );
            })}
          </HStack>
        ))}
      </VStack>

      <Button
        label={calculating ? tl.tlCalculatingLabel : tl.tlCalcLabel}
        variant="primary"
        size="md"
        width="100%"
        isDisabled={calculating}
        isLoading={calculating}
        onClick={() => { void calc(); }}
      />

      {result ? (
        <List density="compact" hasDividers edge="outset">
          {result.map((r) => (
            <ListItem
              key={r.key}
              align="center"
              label={<Text weight="semibold">{r.label}</Text>}
              endContent={(
                <HStack gap={3} vAlign="center">
                  <Text color="secondary" hasTabularNumbers>{tl.tlColBaseLabel} {fmt(r.base)}</Text>
                  <Text color="secondary" hasTabularNumbers>{tl.tlColPanelLabel} {fmt(r.panel)}</Text>
                  <Text weight="semibold" hasTabularNumbers>{tl.tlColFinalLabel} {fmt(r.final)}</Text>
                </HStack>
              )}
            />
          ))}
        </List>
      ) : null}
    </VStack>
  );
}
