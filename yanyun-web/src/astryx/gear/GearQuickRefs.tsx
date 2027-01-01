// Three-rate quick calculator + reference tables (recipes, affix
// max values, slot layouts, formulas) + per-sect recipe cards.
// All copy and data are backend-served (GearQuickQuery /
// GearRefsQuery / GearSectRecipesQuery); quick calc runs through
// GearQuickCalcMutation.
import { useMemo, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { List, ListItem } from '@astryxdesign/core/List';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { executeOperation, useOperationQuery } from '../../lib/graphql';
import { fill } from '../../lib/format';
import { fmt1, requestGearTarget } from './legacy/gearStore';
import { ErrorBanner, LoadingRows, Tags } from '../shared';
import { NoticeBanner, useNotice, type Rec } from '../guild/common';
import type { Whites } from './GearBench';

export function GearQuick(props: { unknownErrorText: string; whites: Whites; standalone?: boolean }) {
  const { data, error, loading } = useOperationQuery<Rec>('GearQuickQuery');
  const { notice, show } = useNotice();
  const t: Rec | null = data?.gradPage ?? null;
  const [acc, setAcc] = useState('65');
  const [crit, setCrit] = useState('0');
  const [intR, setIntR] = useState('0');
  const [res, setRes] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Rec | null>(null);

  if (loading && !data) return <LoadingRows />;
  if (error || !t) return <ErrorBanner title={props.unknownErrorText} />;
  const resValue = res === '' ? String(t.gearResDefault || 1.85) : res;
  const num = (s: string) => {
    const n = parseFloat(s);
    return Number.isFinite(n) ? n : 0;
  };
  const run = async () => {
    setBusy(true);
    try {
      const resp = await executeOperation<Rec>('GearQuickCalcMutation', {
        input: {
          whiteAcc: num(acc), whiteCrit: num(crit),
          whiteInt: num(intR), res: num(resValue) || 1.85,
        },
      });
      if (!resp?.gearQuickCalc) throw new Error('no result');
      setResult(resp.gearQuickCalc);
    } catch {
      show('error', t.gearCalcFailedText);
    } finally {
      setBusy(false);
    }
  };
  const sync = () => {
    if (!props.whites) return;
    setAcc(String(props.whites.acc));
    setCrit(String(props.whites.crit));
    setIntR(String(props.whites.int));
    setRes(String(props.whites.res));
    show('success', t.gearQuickSyncedToast);
  };
  const line = (label: string, s: Rec, barName: string) => (
    <HStack gap={2} wrap="wrap" vAlign="center">
      <StackItem size="fill">
        <Text>{label} <Text weight="semibold">{fmt1(s.yellow)}%</Text></Text>
      </StackItem>
      <Text color="secondary">
        {s.capped
          ? t.gearQuickOkText + (s.over > 0.05 ? fill(t.gearQuickOverTemplate ?? '', { v: fmt1(s.over) }) : '')
          : fill(t.gearQuickGapTemplate ?? '', {
            lack: fmt1(s.lack), need: fmt1(s.needWhite), bars: s.bars, barName,
          })}
      </Text>
    </HStack>
  );

  return (
    <VStack gap={3}>
      <NoticeBanner notice={notice} />
      <HStack gap={2} vAlign="center">
        <StackItem size="fill"><Heading level={3}>{t.gearQuickTitle}</Heading></StackItem>
        {!props.standalone && <Button
          label={t.gearQuickSyncLabel}
          variant="secondary"
          size="md"
          isDisabled={!props.whites}
          onClick={sync}
        />}
      </HStack>
      <Grid columns={{ minWidth: 130, max: 4 }} gap={3}>
        <TextInput
          label={`${t.gearWhiteLabel} · ${t.gearYAccLabel}`}
          value={acc} width="100%" onChange={setAcc}
        />
        <TextInput
          label={`${t.gearWhiteLabel} · ${t.gearYCritLabel}`}
          value={crit} width="100%" onChange={setCrit}
        />
        <TextInput
          label={`${t.gearWhiteLabel} · ${t.gearYIntLabel}`}
          value={intR} width="100%" onChange={setIntR}
        />
        <TextInput
          label={t.gearQuickResLabel}
          value={resValue} width="100%" onChange={setRes}
        />
      </Grid>
      <HStack gap={0} hAlign="start">
        <Button
          label={t.gearCalcLabel}
          variant="primary"
          size="md"
          isDisabled={busy}
          isLoading={busy}
          onClick={() => { void run(); }}
        />
      </HStack>
      {result ? (
        <VStack gap={2}>
          {line(t.gearYAccLabel, result.acc, t.gearQuickBarNames[0] || '')}
          {line(t.gearYCritLabel, result.crit, t.gearQuickBarNames[1] || '')}
          {line(t.gearYIntLabel, result.int, t.gearQuickBarNames[2] || '')}
        </VStack>
      ) : null}
    </VStack>
  );
}

export function GearRefs(props: { unknownErrorText: string }) {
  const { data, error, loading } = useOperationQuery<Rec>('GearRefsQuery');
  const { notice, show } = useNotice();
  const t: Rec | null = data?.gradPage ?? null;
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const cats = useMemo(
    () => (t ? [...new Set((t.gearBuilds as Rec[]).map((b) => b.cat as string))] : []),
    [t],
  );
  const rows = useMemo(() => {
    if (!t) return [];
    const kw = q.trim();
    return (t.gearBuilds as Rec[]).filter((b) => {
      if (cat && b.cat !== cat) return false;
      if (!kw) return true;
      return b.school.includes(kw) || b.set.includes(kw)
        || (b.targets as Rec[]).some((x) => x.label.includes(kw));
    });
  }, [t, q, cat]);

  if (loading && !data) return <LoadingRows />;
  if (error || !t) return <ErrorBanner title={props.unknownErrorText} />;

  const slotTable = (title: string, list: Rec[]) => (
    <VStack gap={2}>
      <Text weight="semibold">{title}</Text>
      <List density="compact" hasDividers edge="outset">
        {list.map((r) => (
          <ListItem
            key={r.slot}
            label={<Text weight="semibold">{r.slot}</Text>}
            endContent={<Text color="secondary">{(r.lines as string[]).join(', ')}</Text>}
          />
        ))}
      </List>
    </VStack>
  );

  return (
    <VStack gap={5}>
      <NoticeBanner notice={notice} />
      <VStack gap={3}>
        <Heading level={3}>{t.gearRecipesTitle}</Heading>
        <HStack gap={2} wrap="wrap" vAlign="end">
          <StackItem size="fill">
            <TextInput
              label={t.gearRecipesTitle}
              isLabelHidden
              placeholder={t.gearRecipeSearchPlaceholder}
              value={q}
              width="100%"
              onChange={setQ}
            />
          </StackItem>
          <SegmentedControl
            label={t.gearRecipeColCat}
            value={cat}
            onChange={setCat}
            size="md"
            layout="hug"
          >
            <SegmentedControlItem value="" label={t.gearRecipeAllLabel} />
            {cats.map((c) => <SegmentedControlItem key={c} value={c} label={c} />)}
          </SegmentedControl>
        </HStack>
        {rows.length === 0 ? <EmptyState title={t.gearRecipeEmptyText} /> : (
          <List density="balanced" hasDividers edge="outset">
            {rows.map((b) => (
              <ListItem
                key={b.idx}
                align="center"
                label={(
                  <VStack gap={1}>
                    <HStack gap={2} wrap="wrap" vAlign="center">
                      <Text weight="semibold">{b.school} · {b.set}</Text>
                      <Tags items={[b.cat, b.bowLabel].filter(Boolean)} />
                    </HStack>
                    <Text type="supporting" color="secondary">{b.recipe}</Text>
                  </VStack>
                )}
                endContent={(
                  <Button
                    label={t.gearRecipeSetTargetLabel}
                    variant="secondary"
                    size="md"
                    onClick={() => {
                      requestGearTarget(b.idx);
                      show('success', fill(t.gearRecipeTargetToastTemplate ?? '', {
                        school: b.school, set: b.set,
                      }));
                    }}
                  />
                )}
              />
            ))}
          </List>
        )}
      </VStack>

      <VStack gap={3}>
        <Heading level={3}>{t.gearAffixTableTitle}</Heading>
        <List density="compact" hasDividers edge="outset">
          {(t.gearAffixes as Rec[]).map((a) => (
            <ListItem
              key={a.key}
              align="center"
              label={(
                <VStack gap={0}>
                  <Text weight="semibold">
                    {a.label}
                    {(a.recipeNames as string[]).length === 0 ? ` · ${t.gearSurvivalNote}` : ''}
                  </Text>
                  <Text type="supporting" color="secondary">
                    {(a.recipeNames as string[]).length ? a.recipeNames.join(' / ') : '—'}
                  </Text>
                </VStack>
              )}
              endContent={(
                <Text color="secondary">
                  {t.gradColMaxLabel} {fmt1(a.max)}
                  {` · ${t.gearColCyLabel} ${fmt1(a.cy)}`}
                  {` · ${t.gearColCyPctLabel} ${Math.round(a.cyPct * 1000) / 10}%`}
                </Text>
              )}
            />
          ))}
        </List>
      </VStack>

      <VStack gap={3}>
        <Heading level={3}>{t.gearSlotTableTitle}</Heading>
        {slotTable(t.gearSlotsBigTitle, t.gearSlotsBig)}
        {slotTable(t.gearSlotsSmallTitle, t.gearSlotsSmall)}
      </VStack>

      <VStack gap={2}>
        <Heading level={3}>{t.gearFormulaTitle}</Heading>
        <Text weight="semibold">{t.gearFormulaRatesTitle}</Text>
        <Text>· {fill(t.gearFormulaAccTemplate ?? '', { white: 130 })}</Text>
        <Text>· {fill(t.gearFormulaCritTemplate ?? '', { white: 148 })}</Text>
        <Text>· {fill(t.gearFormulaIntTemplate ?? '', { white: 74 })}</Text>
        <Text>· {fill(t.gearFormulaBarsTemplate ?? '', { acc: 8.8, crit: 9.8, int: 4.9, minCrit: 4.1, shiInt: 2.1 })}</Text>
        <Text>· {fill(t.gearFormulaBowTemplate ?? '', { acc: 4.7, crit: 5.2, int: 2.6, res: t.gearResDefault })}</Text>
        <Text weight="semibold">{t.gearFormulaDimsTitle}</Text>
        <List density="compact" hasDividers edge="outset">
          {(t.gearDimRows as Rec[]).map((d) => (
            <ListItem
              key={d.name}
              label={<Text weight="semibold">{d.name}</Text>}
              endContent={<Text color="secondary">{d.conv} · {d.full}</Text>}
            />
          ))}
        </List>
        <Text>
          <Text weight="semibold">{t.gearFormulaOrderTitle}: </Text>
          {t.gearFormulaOrderText}
        </Text>
      </VStack>
    </VStack>
  );
}

export function GearSectRecipes(props: {
  unknownErrorText: string;
  sectName: string;
  onPicked: () => void;
}) {
  const { data } = useOperationQuery<Rec>('GearSectRecipesQuery');
  const { notice, show } = useNotice();
  const t: Rec | null = data?.gradPage ?? null;
  if (!t) return null;
  const rows = (t.gearBuilds as Rec[]).filter((b) => b.sectName === props.sectName);
  if (!rows.length) return null;
  return (
    <VStack gap={3}>
      <NoticeBanner notice={notice} />
      <Heading level={3}>{t.gearSectRecipesTitle}</Heading>
      {rows.map((b) => (
        <Card key={b.idx} padding={4} elevation="low">
          <HStack gap={3} wrap="wrap" vAlign="center">
            <Text weight="semibold">{b.school} · {b.set}</Text>
            <StackItem size="fill">
              <Text color="secondary">
                {b.recipe}{b.bowLabel ? ` · ${b.bowLabel}` : ''}
              </Text>
            </StackItem>
            <Button
              label={t.gearRecipeSetTargetLabel}
              variant="secondary"
              size="md"
              onClick={() => {
                requestGearTarget(b.idx);
                show('success', fill(t.gearRecipeTargetToastTemplate ?? '', {
                  school: b.school, set: b.set,
                }));
                props.onPicked();
              }}
            />
          </HStack>
        </Card>
      ))}
    </VStack>
  );
}
