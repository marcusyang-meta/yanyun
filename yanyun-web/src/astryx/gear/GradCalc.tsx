// Graduation-rate calculator for a sect: slot affix editor,
// server calc (GradCalcMutation, debounced), reference tables,
// three-rate section, local saved schemes, and the gear bench.
// Affix max values / per-slot affixes come from the backend
// (GradCalcAffixQuery / GradCalcSlotAffixQuery); all copy is
// backend-served via GradCalcTextQuery.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Dialog } from '@astryxdesign/core/Dialog';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { List, ListItem } from '@astryxdesign/core/List';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { executeOperation, useOperationQuery } from '../../lib/graphql';
import { fill } from '../../lib/format';
import { mergeSlotAffixRows } from './legacy/gradSlotAffix';
import {
  gradGearItemsForSlot, gradRowsFromGearItem, type GradGearItemLike,
} from './legacy/gradGearFill';
import { ErrorBanner, LoadingRows, StatTiles } from '../shared';
import { NoticeBanner, SelectField, useNotice, type Rec } from '../guild/common';
import { GearBench, type Whites } from './GearBench';
import { GearQuick, GearRefs } from './GearQuickRefs';

type Build = 'big' | 'small';
type AffixRow = { key: string; value: string; res: boolean };
type Rates = { precision: string; crit: string; affinity: string };
type SavedScheme = {
  name: string; total: number; date: string;
  build?: Build; slots?: AffixRow[][]; rates?: Rates;
};

const TIER_MIN = [90, 75, 60, 40, 20, 0];
const emptyRows = (): AffixRow[] => Array.from(
  { length: 6 }, () => ({ key: '', value: '', res: false }),
);
const emptySlots = (count: number): AffixRow[][] => Array.from(
  { length: count }, () => emptyRows(),
);

function assembleSlotAffixMap(
  rows: Rec[], slots: Rec[],
): Record<string, string[]> {
  const idOfLabel = new Map(slots.map((s) => [s.label, s.id]));
  const m: Record<string, string[]> = {};
  rows.forEach((sa) => {
    const id = idOfLabel.get(sa.slot) ?? sa.slot;
    (m[id] = m[id] || []).push(sa.affixKey);
  });
  return m;
}

export function GradCalc(props: {
  unknownErrorText: string;
  sectSlug: string;
  sectName?: string;
}) {
  const textQ = useOperationQuery<Rec>('GradCalcTextQuery');
  const affixQ = useOperationQuery<Rec>('GradCalcAffixQuery');
  const bigQ = useOperationQuery<Rec>('GradCalcSlotAffixQuery', { build: 'big' });
  const smallQ = useOperationQuery<Rec>('GradCalcSlotAffixQuery', { build: 'small' });
  const t: Rec | null = textQ.data?.gradPage ?? null;
  if ((textQ.loading && !textQ.data) || (affixQ.loading && !affixQ.data)) {
    return <LoadingRows />;
  }
  if (textQ.error || affixQ.error || !t) {
    return <ErrorBanner title={props.unknownErrorText} />;
  }
  return (
    <GradCalcInner
      {...props}
      t={t}
      affixes={affixQ.data?.affixMaxList ?? []}
      bigRows={bigQ.data?.slotAffixList ?? []}
      smallRows={smallQ.data?.slotAffixList ?? []}
    />
  );
}

function GradCalcInner(props: {
  unknownErrorText: string;
  sectSlug: string;
  sectName?: string;
  t: Rec;
  affixes: Rec[];
  bigRows: Rec[];
  smallRows: Rec[];
}) {
  const { t, sectSlug } = props;
  const { notice, show } = useNotice();
  const isMingjin = sectSlug.startsWith('mingjin');
  const [build, setBuild] = useState<Build>('big');
  const [benchWhites, setBenchWhites] = useState<Whites>(null);

  const affixes = props.affixes;
  const affixMaxMap = useMemo(() => {
    const m: Record<string, number> = {};
    affixes.forEach((a) => { m[a.key] = a.maxValue; });
    return m;
  }, [affixes]);
  const affixNameMap = useMemo(() => {
    const m: Record<string, string> = {};
    affixes.forEach((a) => { m[a.key] = a.name; });
    return m;
  }, [affixes]);
  const slots: Rec[] = useMemo(() => t.gradSlots ?? [], [t]);
  const rateRows: Rec[] = t.gradRates ?? [];
  const slotAffixMap = useMemo(
    () => assembleSlotAffixMap(build === 'big' ? props.bigRows : props.smallRows, slots),
    [build, props.bigRows, props.smallRows, slots],
  );
  const unionSlotAffixMap = useMemo(
    () => assembleSlotAffixMap(
      mergeSlotAffixRows(props.bigRows as never, props.smallRows as never) as Rec[],
      slots,
    ),
    [props.bigRows, props.smallRows, slots],
  );

  const [slotData, setSlotData] = useState<AffixRow[][]>(() => emptySlots(slots.length));
  const [rates, setRates] = useState<Rates>({ precision: '', crit: '', affinity: '' });
  const [result, setResult] = useState<Rec | null>(null);
  const [openSlot, setOpenSlot] = useState<number | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  useEffect(() => { setPickerOpen(false); }, [openSlot]);
  const [openSec, setOpenSec] = useState({ ref: false, rate: false, cmp: false });

  // Switching big/small clears engraved affixes (different layouts);
  // loading a scheme skips the clear once.
  const skipClearRef = useRef(false);
  const firstBuildRef = useRef(true);
  useEffect(() => {
    if (firstBuildRef.current) { firstBuildRef.current = false; return; }
    if (skipClearRef.current) { skipClearRef.current = false; return; }
    setSlotData(emptySlots(slots.length));
    setOpenSlot(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [build]);

  const runCalcRef = useRef<() => void>(() => {});
  runCalcRef.current = () => {
    const items = slots.map((s, si) => ({
      slot: s.id,
      affixes: (slotData[si] ?? [])
        .filter((d) => d.key && d.value !== '')
        .map((d) => ({
          key: d.key,
          value: Math.round((parseFloat(d.value) || 0) * 10) / 10,
          resonance: d.res,
        })),
    }));
    executeOperation<Rec>('GradCalcMutation', {
      input: {
        sectSlug,
        items,
        precision: parseFloat(rates.precision) || 0,
        crit: parseFloat(rates.crit) || 0,
        affinity: parseFloat(rates.affinity) || 0,
      },
    }).then((resp) => {
      if (resp?.calcGraduation) setResult(resp.calcGraduation);
    }).catch(() => { /* silent, matching production */ });
  };
  useEffect(() => {
    const timer = setTimeout(() => runCalcRef.current(), 450);
    return () => clearTimeout(timer);
  }, [slotData, rates, build]);

  const scoreOf = (slotId: string) => (
    (result?.items as Rec[] | undefined)?.find((i) => i.slot === slotId)?.score ?? 0
  );
  const total: number = result?.total ?? 0;
  const tierNames = [t.gradTier1, t.gradTier2, t.gradTier3, t.gradTier4, t.gradTier5, t.gradTier6];
  const tierIdx = TIER_MIN.findIndex((min) => total >= min);
  const tier = tierNames[tierIdx === -1 ? 5 : tierIdx];

  const setRow = (si: number, ri: number, patch: Partial<AffixRow>) => {
    setSlotData((prev) => prev.map((rows, i) => (
      i === si ? rows.map((r, j) => (j === ri ? { ...r, ...patch } : r)) : rows
    )));
  };

  const gearItems: GradGearItemLike[] = t.gradGearItems ?? [];
  const lineSummary = (l: { key: string; val: number }) => (
    `${affixNameMap[l.key] || l.key} ${Math.round(l.val * 10) / 10}`
  );
  const itemSummary = (g: GradGearItemLike) => [
    ...g.lines.map(lineSummary),
    ...(g.dingyin ? [lineSummary(g.dingyin)] : []),
  ].join(' · ');
  const pickGearItem = (g: GradGearItemLike) => {
    if (openSlot === null) return;
    const rows = gradRowsFromGearItem(g);
    setSlotData((prev) => prev.map((r, i) => (i === openSlot ? rows : r)));
    setPickerOpen(false);
    if (g.skipped > 0) {
      show('info', fill(t.gradLibrarySkippedTemplate ?? '', { n: g.skipped }));
    }
  };
  const openSlotGearItems = openSlot !== null
    ? gradGearItemsForSlot(gearItems, slots[openSlot]?.id ?? '')
    : [];

  const storeKey = `grad-builds-${sectSlug}`;
  const [schemes, setSchemes] = useState<SavedScheme[]>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(storeKey) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch { return []; }
  });
  const [naming, setNaming] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const persistSchemes = (bs: SavedScheme[]) => {
    setSchemes(bs);
    try { localStorage.setItem(storeKey, JSON.stringify(bs)); } catch { /* ignore */ }
  };
  const saveScheme = () => {
    const name = nameInput.trim()
      || fill(t.gradSchemeNameTemplate ?? '', { n: schemes.length + 1 });
    persistSchemes([
      ...schemes,
      { name, total, date: new Date().toLocaleDateString(), build, slots: slotData, rates },
    ]);
    setNaming(false);
    setNameInput('');
    show('success', fill(t.gradToastSavedTemplate ?? '', { name }));
  };
  const loadScheme = (b: SavedScheme) => {
    if (!b.slots || !b.rates) {
      show('error', t.gradToastOldSchemeText);
      return;
    }
    skipClearRef.current = true;
    setBuild(isMingjin ? 'big' : (b.build ?? 'big'));
    setSlotData(b.slots);
    setRates(b.rates);
    setOpenSlot(null);
    show('success', fill(t.gradToastLoadedTemplate ?? '', { name: b.name }));
  };
  const maxSchemeTotal = schemes.length ? Math.max(...schemes.map((b) => b.total)) : -1;

  const section = (
    key: keyof typeof openSec, title: string, children: ReactNode,
  ) => (
    <VStack gap={3}>
      <Button
        label={`${title} ${openSec[key] ? '▼' : '▶'}`}
        variant="secondary"
        size="md"
        onClick={() => setOpenSec((p) => ({ ...p, [key]: !p[key] }))}
      />
      {openSec[key] ? children : null}
    </VStack>
  );

  return (
    <VStack gap={5}>
      <NoticeBanner notice={notice} />
      <VStack gap={2}>
        <Heading level={2}>{t.gradTitle}</Heading>
        <Text color="secondary">{t.gradSubtitle}</Text>
        {isMingjin ? <Text color="secondary">{t.gradMingjinNote}</Text> : (
          <SegmentedControl
            label={t.gradTitle}
            value={build}
            onChange={(v) => { setOpenSlot(null); setBuild(v as Build); }}
            size="md"
            layout="hug"
          >
            <SegmentedControlItem value="big" label={t.gradBuildBigLabel} />
            <SegmentedControlItem value="small" label={t.gradBuildSmallLabel} />
          </SegmentedControl>
        )}
      </VStack>

      <VStack gap={3}>
        <HStack gap={3} wrap="wrap" vAlign="center">
          <Heading level={1} type="display-3">{total}%</Heading>
          <VStack gap={0}>
            <Text color="secondary">{t.gradRingLabel}</Text>
            <Text weight="semibold">{tier}</Text>
          </VStack>
        </HStack>
        <StatTiles items={[
          { label: t.gradScoreCountLabel, value: `${result?.countScore ?? 0}%` },
          { label: t.gradScoreValueLabel, value: `${result?.valueScore ?? 0}%` },
          { label: t.gradScoreRateLabel, value: `${result?.rateScore ?? 0}%` },
        ]} />
        <ProgressBar label={t.gradRingLabel} value={total} max={100} />
      </VStack>

      <VStack gap={2}>
        <Grid columns={{ minWidth: 130, max: 4 }} gap={3}>
          {slots.map((s, si) => {
            const sc = scoreOf(s.id);
            return (
              <Card key={s.id} padding={4} elevation="low">
                <VStack gap={2}>
                  <Text>{s.icon}</Text>
                  <Text weight="semibold">{s.label}</Text>
                  {sc > 0 ? <Text color="secondary">{sc}%</Text> : null}
                  <ProgressBar label={s.label} value={sc} max={100} />
                  <Button
                    label={s.label}
                    variant="secondary"
                    size="md"
                    onClick={() => setOpenSlot(si)}
                  />
                </VStack>
              </Card>
            );
          })}
        </Grid>
        <Text color="secondary">{t.gradTapHint}</Text>
      </VStack>

      <GearBench
        unknownErrorText={props.unknownErrorText}
        onWhites={setBenchWhites}
        defaultTargetSect={props.sectName}
      />

      {section('ref', t.gradRefTitle, (
        <VStack gap={4}>
          <VStack gap={2}>
            <Heading level={3}>{t.gradMaxTableTitle}</Heading>
            <List density="compact" hasDividers edge="outset">
              {affixes.map((a) => (
                <ListItem
                  key={a.key}
                  label={<Text weight="semibold">{a.name}</Text>}
                  endContent={(
                    <Text color="secondary">
                      {t.gradColMaxLabel} {a.maxValue}{a.unit}
                      {` · ${t.gradColResonanceLabel} ${(a.maxValue * 0.95).toFixed(1)}${a.unit}`}
                    </Text>
                  )}
                />
              ))}
            </List>
          </VStack>
          <VStack gap={2}>
            <Heading level={3}>
              {fill(t.gradSlotTableTitleTemplate ?? '', {
                build: build === 'big' ? t.gradBuildBigLabel : t.gradBuildSmallLabel,
              })}
            </Heading>
            <List density="compact" hasDividers edge="outset">
              {slots.map((s) => (
                <ListItem
                  key={s.id}
                  label={<Text weight="semibold">{s.label}</Text>}
                  endContent={(
                    <Text color="secondary">
                      {(slotAffixMap[s.id] || []).map((k) => affixNameMap[k] || k).join(', ')}
                    </Text>
                  )}
                />
              ))}
            </List>
          </VStack>
          <GearRefs unknownErrorText={props.unknownErrorText} />
        </VStack>
      ))}

      {section('rate', t.gradRateTitle, (
        <VStack gap={3}>
          <Grid columns={{ minWidth: 140, max: 3 }} gap={3}>
            {rateRows.map(({ key, label, cap }) => (
              <TextInput
                key={key}
                label={`${label} /${cap}`}
                value={rates[key as keyof Rates]}
                width="100%"
                onChange={(v) => setRates((p) => ({ ...p, [key]: v }))}
              />
            ))}
          </Grid>
          {rateRows.map(({ key, label, cap }) => {
            const v = parseFloat(rates[key as keyof Rates]) || 0;
            const ok = v >= cap;
            return (
              <HStack key={key} gap={2}>
                <StackItem size="fill"><Text>{label}</Text></StackItem>
                <Text weight="semibold">
                  {ok
                    ? fill(t.gradRateOkTemplate ?? '', { v })
                    : fill(t.gradRateGapTemplate ?? '', { v, gap: (cap - v).toFixed(1) })}
                </Text>
              </HStack>
            );
          })}
          {(parseFloat(rates.crit) || 0) + (parseFloat(rates.affinity) || 0) > 100 ? (
            <Text>
              {fill(t.gradRateOverflowTemplate ?? '', {
                sum: ((parseFloat(rates.crit) || 0) + (parseFloat(rates.affinity) || 0)).toFixed(1),
              })}
            </Text>
          ) : null}
          <GearQuick unknownErrorText={props.unknownErrorText} whites={benchWhites} />
        </VStack>
      ))}

      {section('cmp', t.gradCompareTitle, (
        <VStack gap={3}>
          {naming ? (
            <HStack gap={2} wrap="wrap" vAlign="end">
              <StackItem size="fill">
                <TextInput
                  label={t.gradSaveSchemeLabel}
                  placeholder={fill(t.gradSchemeNameTemplate ?? '', { n: schemes.length + 1 })}
                  value={nameInput}
                  width="100%"
                  onChange={setNameInput}
                />
              </StackItem>
              <Button label={t.gradConfirmLabel} variant="primary" size="md" onClick={saveScheme} />
              <Button
                label={t.gradCancelLabel}
                variant="ghost"
                size="md"
                onClick={() => setNaming(false)}
              />
            </HStack>
          ) : (
            <Button
              label={t.gradSaveSchemeLabel}
              variant="primary"
              size="md"
              onClick={() => {
                setNameInput(fill(t.gradSchemeNameTemplate ?? '', { n: schemes.length + 1 }));
                setNaming(true);
              }}
            />
          )}
          {schemes.length === 0 ? <EmptyState title={t.gradNoSchemesText} /> : (
            <List density="balanced" hasDividers edge="outset">
              {schemes.map((b, i) => (
                <ListItem
                  key={i}
                  align="center"
                  label={(
                    <VStack gap={0}>
                      <Text weight="semibold">
                        {b.total === maxSchemeTotal ? '👑 ' : ''}{b.name}
                      </Text>
                      <Text type="supporting" color="secondary">{b.date}</Text>
                    </VStack>
                  )}
                  endContent={(
                    <HStack gap={1} vAlign="center">
                      <Text weight="semibold">{b.total}%</Text>
                      <Button
                        label={t.gradLoadLabel}
                        variant="secondary"
                        size="md"
                        onClick={() => loadScheme(b)}
                      />
                      <Button
                        label={t.gradDeleteSchemeLabel}
                        variant="ghost"
                        size="md"
                        onClick={() => persistSchemes(schemes.filter((_, j) => j !== i))}
                      />
                    </HStack>
                  )}
                />
              ))}
            </List>
          )}
        </VStack>
      ))}

      <Dialog
        isOpen={openSlot !== null}
        onOpenChange={(open) => { if (!open) setOpenSlot(null); }}
        width={640}
        padding={6}
        aria-label={openSlot !== null ? slots[openSlot]?.label : t.gradTitle}
      >
        {openSlot !== null ? (
          <div className="dialog-scroll">
          <VStack gap={4}>
            <HStack gap={2} vAlign="center">
              <StackItem size="fill">
                <Heading level={2}>{slots[openSlot]?.label}</Heading>
              </StackItem>
              {scoreOf(slots[openSlot]?.id ?? '') > 0 ? (
                <Text color="secondary">
                  {fill(t.gradItemScoreTemplate ?? '', {
                    score: scoreOf(slots[openSlot]?.id ?? ''),
                  })}
                </Text>
              ) : null}
              <Button
                label={t.gradCloseLabel}
                variant="ghost"
                size="md"
                onClick={() => setOpenSlot(null)}
              />
            </HStack>
            <VStack gap={2}>
              <Button
                label={t.gradPickFromLibraryLabel}
                variant="secondary"
                size="md"
                onClick={() => setPickerOpen((p) => !p)}
              />
              {pickerOpen ? (
                openSlotGearItems.length === 0
                  ? <Text color="secondary">{t.gradLibraryEmptyText}</Text>
                  : (
                    <List density="balanced" hasDividers edge="outset">
                      {openSlotGearItems.map((g) => (
                        <ListItem
                          key={g.id}
                          label={(
                            <VStack gap={0}>
                              <Text weight="semibold">{g.name || itemSummary(g)}</Text>
                              {g.name !== '' ? (
                                <Text type="supporting" color="secondary">{itemSummary(g)}</Text>
                              ) : null}
                            </VStack>
                          )}
                          endContent={(
                            <Button
                              label={t.gradPickFromLibraryLabel}
                              variant="secondary"
                              size="md"
                              onClick={() => pickGearItem(g)}
                            />
                          )}
                        />
                      ))}
                    </List>
                  )
              ) : null}
            </VStack>
            {(slotData[openSlot] ?? []).map((d, ri) => {
              const allowed = unionSlotAffixMap[slots[openSlot]?.id ?? ''] || [];
              const max = d.key ? affixMaxMap[d.key] : undefined;
              const v = parseFloat(d.value);
              const over = max !== undefined && !Number.isNaN(v) && v > max;
              const extraKey = d.key && affixNameMap[d.key] && !allowed.includes(d.key)
                ? d.key : null;
              const options = [
                ...(extraKey ? [{ value: extraKey, label: affixNameMap[extraKey] }] : []),
                ...affixes
                  .filter((a) => allowed.includes(a.key))
                  .map((a) => ({ value: a.key as string, label: a.name as string })),
              ];
              return (
                <VStack key={ri} gap={1}>
                  <HStack gap={2} wrap="wrap" vAlign="end">
                    <Text color="secondary">
                      {ri === 0 ? t.gradRowMainLabel
                        : ri < 5 ? fill(t.gradRowSubTemplate ?? '', { n: ri })
                          : t.gradRowResonanceLabel}
                    </Text>
                    <StackItem size="fill">
                      <SelectField
                        label={t.gradAffixPlaceholder}
                        value={d.key}
                        options={options}
                        onChange={(value) => setRow(openSlot, ri, { key: value })}
                      />
                    </StackItem>
                    <TextInput
                      label={max !== undefined
                        ? fill(t.gradValuePlaceholderMaxTemplate ?? '', { max })
                        : t.gradValuePlaceholder}
                      value={d.value}
                      width={110}
                      onChange={(value) => setRow(openSlot, ri, { value })}
                    />
                    <CheckboxInput
                      label={t.gradResonanceLabel}
                      value={d.res}
                      onChange={(res) => setRow(openSlot, ri, { res })}
                    />
                  </HStack>
                  {allowed.length === 0 ? (
                    <Text color="secondary">{t.gradAffixLoadingText}</Text>
                  ) : null}
                  {over ? (
                    <Text>{fill(t.gradOverMaxTemplate ?? '', { max })}</Text>
                  ) : null}
                </VStack>
              );
            })}
          </VStack>
          </div>
        ) : null}
      </Dialog>
    </VStack>
  );
}
