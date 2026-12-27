// Gear bench: target/bow/extras/base values/loadout/panel. Work
// state persists in localStorage (gearStore); plan + auto-combine
// are server calculations (GearBenchPlanMutation /
// GearBenchAutoMutation, debounced). The library below is the
// shared GearLibrary in bench mode. All copy is backend-served.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Grid } from '@astryxdesign/core/Grid';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { executeOperation, useOperationQuery } from '../../lib/graphql';
import { fill } from '../../lib/format';
import {
  consumePendingGearTarget, fmt1, hasWorkState, loadWorkState,
  onGearTarget, pct1, poolOf, ratioPct1, requestOcrSlot, saveWorkState,
  type GearItem, type GearWorkState, type SavedBuild,
} from '../../guild/components/gearStore';
import { ErrorBanner, LoadingRows, StatTiles, Tags } from '../shared';
import {
  ConfirmDialog, NoticeBanner, SelectField, copyText, useNotice, type Rec,
} from '../guild/common';
import { GearLibrary, type GearEvalLite } from './GearLibrary';

export type Whites = { acc: number; crit: number; int: number; res: number } | null;

export function GearBench(props: {
  unknownErrorText: string;
  onWhites?: (w: NonNullable<Whites>) => void;
  defaultTargetSect?: string;
}) {
  const { data, error, loading } = useOperationQuery<Rec>('GearBenchQuery');
  if (loading && !data) return <LoadingRows />;
  if (error || !data?.gradPage) return <ErrorBanner title={props.unknownErrorText} />;
  return <GearBenchInner {...props} t={data.gradPage} />;
}

function GearBenchInner(props: {
  unknownErrorText: string;
  t: Rec;
  onWhites?: (w: NonNullable<Whites>) => void;
  defaultTargetSect?: string;
}) {
  const { t } = props;
  const rules = t.gearVocabRules;
  const { notice, show } = useNotice();
  const [items, setItems] = useState<GearItem[]>([]);
  const [work, setWork] = useState<GearWorkState>(() => {
    const w = loadWorkState();
    const pending = consumePendingGearTarget();
    if (pending != null) w.targetIdx = pending;
    else if (!hasWorkState() && props.defaultTargetSect) {
      const hit = (t.gearBuilds as Rec[]).find((b) => b.sectName === props.defaultTargetSect);
      if (hit) w.targetIdx = hit.idx;
    }
    return w;
  });
  useEffect(() => { saveWorkState(work); }, [work]);
  useEffect(() => onGearTarget((idx) => setWork((w) => ({ ...w, targetIdx: idx }))), []);

  const patchWork = (p: Partial<GearWorkState>) => setWork((w) => ({ ...w, ...p }));
  const build: Rec = t.gearBuilds[work.targetIdx] || t.gearBuilds[0];
  const bowKind = (build && work.bowBySchool[build.school]) || (build ? build.bowKind : '') || '';
  const affixByKey = useMemo(
    () => new Map((t.gearAffixes as Rec[]).map((a) => [a.key, a])), [t],
  );
  const classLabel = useMemo(
    () => new Map((t.gearClassLabels as Rec[]).map((r) => [r.name, r.cls])), [t],
  );

  const [plan, setPlan] = useState<Rec | null>(null);
  const libInput = useMemo(() => items.map((g) => ({
    id: String(g.id), slot: g.slot, name: g.name,
    lines: g.lines.map((l) => ({ key: l.key, val: l.val })),
    dingyin: g.dingyin ? { name: g.dingyin.name, val: g.dingyin.val } : null,
    schools: [...g.schools],
  })), [items]);
  const planKey = useMemo(() => JSON.stringify({
    items, lo: work.loadout, ti: work.targetIdx, bv: work.baseValues,
    xf: work.xinfa, res: work.res, ea: work.extraAcc, ec: work.extraCrit,
    ei: work.extraInt, bowKind, sim: work.sim, dy: work.gradDy,
  }), [items, work, bowKind]);
  const planKeyRef = useRef('');
  const onWhitesRef = useRef(props.onWhites);
  onWhitesRef.current = props.onWhites;
  useEffect(() => {
    if (planKeyRef.current === planKey) return undefined;
    const timer = setTimeout(() => {
      planKeyRef.current = planKey;
      executeOperation<Rec>('GearBenchPlanMutation', {
        input: {
          targetIdx: work.targetIdx,
          lib: libInput,
          loadout: Object.entries(work.loadout).map(([slot, gearId]) => ({
            slot, gearId: String(gearId),
          })),
          baseValues: (t.gearBaseFields as Rec[]).map((f) => ({
            key: f.key, val: work.baseValues[f.key] ?? f.preset,
          })),
          xinfa: work.xinfa,
          res: work.res, extraAcc: work.extraAcc,
          extraCrit: work.extraCrit, extraInt: work.extraInt,
          bowKind, gradDingyinOn: work.gradDy,
          sim: Object.entries(work.sim).filter(([, v]) => v)
            .map(([id, tier]) => ({ id, tier })),
        },
      }).then((resp) => {
        const next = resp?.gearPlan;
        if (!next) { show('error', t.gearCalcFailedText); return; }
        setPlan(next);
        onWhitesRef.current?.({
          acc: Math.round(next.panel.whiteAcc * 10) / 10,
          crit: Math.round(next.panel.whiteCrit * 10) / 10,
          int: Math.round(next.panel.whiteInt * 10) / 10,
          res: work.res,
        });
      }).catch(() => show('error', t.gearCalcFailedText));
    }, 400);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planKey]);

  const evalById = useMemo(() => new Map<number, GearEvalLite>(
    (plan?.gearEvals || []).map((e: Rec) => [Number(e.id), e] as [number, GearEvalLite]),
  ), [plan]);
  const libById = useMemo(() => new Map(items.map((g) => [g.id, g])), [items]);
  const positions: string[] = t.gearSlots;

  const equip = (gear: GearItem, pos?: string) => {
    const lo = { ...work.loadout };
    for (const k of Object.keys(lo)) if (lo[k] === gear.id) delete lo[k];
    let target = pos;
    if (!target) {
      const pool = poolOf(gear.slot, rules);
      target = pool.find((p) => !lo[p]) || pool[0];
    }
    if (target) lo[target] = gear.id;
    patchWork({ loadout: lo });
  };
  const unequipPos = (pos: string) => {
    const lo = { ...work.loadout };
    delete lo[pos];
    patchWork({ loadout: lo });
  };
  const getBenchState = () => ({
    targetIdx: work.targetIdx,
    baseValues: (t.gearBaseFields as Rec[]).map((f) => ({
      key: f.key, val: work.baseValues[f.key] ?? f.preset,
    })),
    xinfa: work.xinfa, res: work.res,
    extraAcc: work.extraAcc, extraCrit: work.extraCrit, extraInt: work.extraInt,
    bowKind, gradDingyinOn: work.gradDy,
  });
  const loadScheme = (b: SavedBuild) => {
    const target: Rec = t.gearBuilds[b.targetIdx] || t.gearBuilds[0];
    const lo: Record<string, number> = {};
    Object.entries(b.loadout).forEach(([pos, gid]) => { if (libById.has(gid)) lo[pos] = gid; });
    setWork((w) => ({
      ...w, targetIdx: b.targetIdx, baseValues: { ...b.baseValues },
      xinfa: [...b.xinfa], res: b.res, extraAcc: b.extraAcc,
      extraCrit: b.extraCrit, extraInt: b.extraInt,
      bowBySchool: { ...w.bowBySchool, [target.school]: b.bowKind },
      gradDy: b.gradDingyinOn, loadout: lo,
    }));
  };

  const [autoBusy, setAutoBusy] = useState(false);
  const runAuto = async () => {
    setAutoBusy(true);
    try {
      const resp = await executeOperation<Rec>('GearBenchAutoMutation', {
        lib: libInput, targetIdx: work.targetIdx,
      });
      const result = resp?.gearAutoCombine;
      if (!result) throw new Error('no result');
      const lo: Record<string, number> = {};
      (result.loadout as Rec[]).forEach((e) => { lo[e.slot] = Number(e.gearId); });
      patchWork({ loadout: lo });
      show('success', result.fallbackUsed ? t.gearAutoFallbackToast : t.gearAutoDoneToast);
    } catch {
      show('error', t.gearCalcFailedText);
    } finally {
      setAutoBusy(false);
    }
  };

  const copySummary = async () => {
    if (!plan || !build) return;
    const lines = [
      `${build.school} · ${build.set}`,
      `${t.gearGradLabel} ${ratioPct1(plan.grad.total)}`,
      `${t.gearYAccLabel} ${pct1(plan.panel.yAcc)} · ${t.gearYCritLabel} ${pct1(plan.panel.yCrit)} · ${t.gearYIntLabel} ${pct1(plan.panel.yInt)}`,
      ...positions.map((pos) => {
        const g = libById.get(work.loadout[pos] || -1);
        if (!g) return `${pos}: —`;
        const ev = evalById.get(g.id);
        return `${pos}: ${g.name || g.slot} (${ev ? ev.score : '—'})`;
      }),
    ];
    const ok = await copyText(lines.join('\n'));
    show(ok ? 'success' : 'error', ok ? t.gearCopiedToast : t.gearCopyFailedToast);
  };

  const [unlocked, setUnlocked] = useState<ReadonlySet<string>>(new Set());
  const [pickerPos, setPickerPos] = useState<string | null>(null);
  const [confirmBase, setConfirmBase] = useState(false);
  const grad: Rec | undefined = plan?.grad;
  const simActive = plan != null && Object.entries(work.sim).some(
    ([id, tier]) => tier && Object.values(work.loadout).includes(Number(id)),
  );
  const numField = (
    label: string, value: number, onChange: (n: number) => void,
  ) => (
    <TextInput
      label={label}
      value={String(value)}
      width="100%"
      onChange={(v) => onChange(parseFloat(v) || 0)}
    />
  );

  return (
    <VStack gap={5}>
      <NoticeBanner notice={notice} />
      <VStack gap={1}>
        <Heading level={2}>{t.gearBenchTitle}</Heading>
        <Text color="secondary">{t.gearBenchIntro}</Text>
      </VStack>

      <Grid columns={{ minWidth: 220, max: 2 }} gap={3}>
        <SelectField
          label={t.gearTargetLabel}
          value={String(work.targetIdx)}
          options={(t.gearBuilds as Rec[]).map((b) => ({
            value: String(b.idx), label: `${b.school} · ${b.set}`,
          }))}
          onChange={(v) => patchWork({ targetIdx: Number(v) })}
        />
        <SelectField
          label={t.gearBowLabel}
          value={bowKind}
          options={[
            { value: '', label: t.gearBowNoneLabel },
            ...(t.gearBows as Rec[]).map((b) => ({ value: b.kind, label: b.label })),
          ]}
          onChange={(v) => {
            if (build) patchWork({ bowBySchool: { ...work.bowBySchool, [build.school]: v } });
          }}
        />
      </Grid>

      <Grid columns={{ minWidth: 300, max: 2 }} gap={3}>
        <Card padding={5} elevation="low">
          <VStack gap={3}>
            <Heading level={3}>{t.gearExtrasTitle}</Heading>
            <Grid columns={{ minWidth: 130, max: 2 }} gap={3}>
              {numField(t.gearResLabel, work.res,
                (n) => patchWork({ res: Math.max(0.5, n || 1.85) }))}
              {numField(t.gearExtraAccLabel, work.extraAcc,
                (n) => patchWork({ extraAcc: n }))}
              {numField(t.gearExtraCritLabel, work.extraCrit,
                (n) => patchWork({ extraCrit: n }))}
              {numField(t.gearExtraIntLabel, work.extraInt,
                (n) => patchWork({ extraInt: n }))}
            </Grid>
            <Grid columns={{ minWidth: 160, max: 2 }} gap={3}>
              {[0, 1, 2, 3].map((i) => (
                <SelectField
                  key={i}
                  label={fill(t.gearXinfaLabelTemplate ?? '', { n: i + 1 })}
                  value={work.xinfa[i] || ''}
                  options={[
                    { value: '', label: t.gearXinfaNoneLabel },
                    ...(t.gearXinfa as Rec[]).map((x) => ({ value: x.name, label: x.name })),
                  ]}
                  onChange={(v) => {
                    const xf = [...work.xinfa];
                    xf[i] = v;
                    patchWork({ xinfa: xf });
                  }}
                />
              ))}
            </Grid>
            {plan && (plan.baseNotes.length > 0 || plan.xinfaDuplicates.length > 0) ? (
              <VStack gap={1}>
                {(plan.baseNotes as string[]).map((n, i) => (
                  <Text key={i} color="secondary">{n}</Text>
                ))}
                {(plan.xinfaDuplicates as string[]).map((n, i) => (
                  <Text key={`d${i}`} color="secondary">{n}</Text>
                ))}
              </VStack>
            ) : null}
          </VStack>
        </Card>

        <Card padding={5} elevation="low">
          <VStack gap={3}>
            <HStack gap={2} vAlign="center">
              <StackItem size="fill"><Heading level={3}>{t.gearBaseTitle}</Heading></StackItem>
              <Button
                label={t.gearBaseResetLabel}
                variant="ghost"
                size="md"
                onClick={() => setConfirmBase(true)}
              />
            </HStack>
            <Grid columns={{ minWidth: 140, max: 3 }} gap={3}>
              {(t.gearBaseFields as Rec[]).map((f) => {
                const val = work.baseValues[f.key] ?? f.preset;
                const modified = val !== f.preset && val != null;
                const isUnlocked = unlocked.has(f.key);
                return (
                  <VStack key={f.key} gap={1}>
                    <HStack gap={1} vAlign="center">
                      <Text type="supporting" color="secondary">
                        {f.label}{modified ? ` · ${t.gearModifiedTag}` : ''}
                      </Text>
                      <StackItem size="fill" />
                      <Button
                        label={isUnlocked ? t.gearLockLabel : t.gearUnlockLabel}
                        variant="ghost"
                        size="md"
                        onClick={() => setUnlocked((prev) => {
                          const next = new Set(prev);
                          if (next.has(f.key)) next.delete(f.key);
                          else next.add(f.key);
                          return next;
                        })}
                      />
                    </HStack>
                    <TextInput
                      label={f.label}
                      isLabelHidden
                      value={val == null ? '' : String(val)}
                      width="100%"
                      isDisabled={!isUnlocked}
                      onChange={(v) => patchWork({
                        baseValues: {
                          ...work.baseValues,
                          [f.key]: v === '' ? null : parseFloat(v),
                        },
                      })}
                    />
                  </VStack>
                );
              })}
            </Grid>
          </VStack>
        </Card>
      </Grid>

      <GearLibrary
        mode="bench"
        unknownErrorText={props.unknownErrorText}
        loadout={work.loadout}
        sim={work.sim}
        evalById={evalById}
        onItemsChange={setItems}
        onEquipItem={equip}
        onUnequipPos={unequipPos}
        onItemDeleted={(id) => setWork((w) => {
          const lo = { ...w.loadout };
          for (const k of Object.keys(lo)) if (lo[k] === id) delete lo[k];
          const sim = { ...w.sim };
          delete sim[String(id)];
          return { ...w, loadout: lo, sim };
        })}
        onItemUpdated={(g) => setWork((w) => {
          const lo = { ...w.loadout };
          for (const [pos, gid] of Object.entries(lo)) {
            if (gid === g.id && !poolOf(g.slot, rules).includes(pos)) delete lo[pos];
          }
          return { ...w, loadout: lo };
        })}
        onAutoSelect={(entries) => setWork((w) => {
          const lo = { ...w.loadout };
          entries.forEach((e) => { lo[e.slot] = e.gearId; });
          return { ...w, loadout: lo };
        })}
        onCleared={() => patchWork({ loadout: {}, sim: {} })}
        onSimChange={(id, tier) => patchWork({ sim: { ...work.sim, [String(id)]: tier } })}
        getBenchState={getBenchState}
        getExportContext={() => ({ work, bowKind })}
        onLoadBuild={loadScheme}
      />

      <VStack gap={3}>
        <HStack gap={2} wrap="wrap" vAlign="center">
          <StackItem size="fill"><Heading level={2}>{t.gearLoadoutTitle}</Heading></StackItem>
          <Button
            label={t.gearAutoLabel}
            variant="secondary"
            size="md"
            isDisabled={autoBusy || !items.length}
            isLoading={autoBusy}
            onClick={() => { void runAuto(); }}
          />
          <Button
            label={t.gearUnequipAllLabel}
            variant="ghost"
            size="md"
            onClick={() => patchWork({ loadout: {} })}
          />
          <Button
            label={t.gearCopySummaryLabel}
            variant="ghost"
            size="md"
            onClick={() => { void copySummary(); }}
          />
        </HStack>
        <Grid columns={{ minWidth: 170, max: 4 }} gap={3}>
          {positions.map((pos) => {
            const g = libById.get(work.loadout[pos] || -1);
            const ev = g ? evalById.get(g.id) : undefined;
            const pool = items.filter((x) => poolOf(x.slot, rules).includes(pos));
            return (
              <Card key={pos} padding={4} elevation="low">
                <VStack gap={2}>
                  <Text type="supporting" color="secondary">{pos}</Text>
                  <HStack gap={2} wrap="wrap" vAlign="center">
                    <Text weight={g ? 'semibold' : 'normal'} color={g ? undefined : 'secondary'}>
                      {g ? (g.name || g.slot) : t.gearSlotEmptyText}
                      {ev ? ` · ${ev.score}` : ''}
                    </Text>
                    {ev?.verdict === 'heirloom' ? <Tags items={[t.gearVerdictHeirloom]} /> : null}
                    {ev?.verdict === 'dud' ? <Tags items={[t.gearVerdictDud]} /> : null}
                  </HStack>
                  <HStack gap={1} wrap="wrap">
                    <Button
                      label={t.gearEquipLabel}
                      variant="secondary"
                      size="md"
                      onClick={() => setPickerPos(pickerPos === pos ? null : pos)}
                    />
                    <Button
                      label={fill(t.gearOcrImportSlotTemplate ?? '', { slot: pos })}
                      variant="ghost"
                      size="md"
                      onClick={() => requestOcrSlot(pos)}
                    />
                    {g ? (
                      <Button
                        label={t.gearUnequipAllLabel}
                        variant="ghost"
                        size="md"
                        onClick={() => unequipPos(pos)}
                      />
                    ) : null}
                  </HStack>
                  {pickerPos === pos ? (
                    pool.length === 0
                      ? <Text color="secondary">{t.gearLibEmptyText}</Text>
                      : (
                        <VStack gap={1}>
                          {pool.map((x) => (
                            <Button
                              key={x.id}
                              label={`${x.name || x.slot} · ${evalById.get(x.id)?.score ?? '—'}`}
                              variant="ghost"
                              size="md"
                              onClick={() => { equip(x, pos); setPickerPos(null); }}
                            />
                          ))}
                        </VStack>
                      )
                  ) : null}
                </VStack>
              </Card>
            );
          })}
        </Grid>
      </VStack>

      {plan && grad ? (
        <VStack gap={3}>
          <Heading level={2}>{t.gearPanelTitle}</Heading>
          <Grid columns={{ minWidth: 320, max: 2 }} gap={3}>
            <Card padding={5} elevation="low">
              <VStack gap={3}>
                <HStack gap={3} wrap="wrap" vAlign="center">
                  <Text weight="semibold">{t.gearGradLabel}</Text>
                  <Heading level={2}>{ratioPct1(grad.total)}</Heading>
                  <StackItem size="fill" />
                  <CheckboxInput
                    label={t.gearGradDyToggleLabel}
                    value={work.gradDy}
                    onChange={(v) => patchWork({ gradDy: v })}
                  />
                </HStack>
                <Text>
                  {t.gearGradCountLabel} {ratioPct1(grad.a)}
                  {` · ${t.gearGradValueLabel} ${ratioPct1(grad.b)}`}
                  {` · ${t.gearGradDyLabel} ${ratioPct1(grad.d)}`}
                  {` · ${grad.got}/${grad.totalBars}`}
                </Text>
                <Text color="secondary">
                  {t.gearLoanLabel}: {ratioPct1(plan.loanGrad.total)}
                  {simActive ? ` · ${t.gearSimActiveTag} (${ratioPct1(plan.realGrad.total)})` : ''}
                </Text>
                <StatTiles items={[
                  { label: t.gearYAccLabel, value: pct1(plan.panel.yAcc) },
                  { label: t.gearYCritLabel, value: pct1(plan.panel.yCrit) },
                  { label: t.gearYIntLabel, value: pct1(plan.panel.yInt) },
                  { label: t.gearFinalCritLabel, value: pct1(plan.panel.finalCrit) },
                  { label: t.gearDawaiLabel, value: String(Math.round(plan.panel.dawai)) },
                  { label: t.gearXiaowaiLabel, value: String(Math.round(plan.panel.xiaowai)) },
                  { label: t.gearDashuLabel, value: String(Math.round(plan.panel.dashu)) },
                  { label: t.gearXiaoshuLabel, value: String(Math.round(plan.panel.xiaoshu)) },
                  { label: t.gearHpLabel, value: String(Math.round(plan.panel.hp)) },
                  { label: t.gearDefLabel, value: String(Math.round(plan.panel.def)) },
                ]} />
                <Text color="secondary">
                  {t.gearWhiteLabel}: {pct1(plan.panel.whiteAcc)}
                  {` / ${pct1(plan.panel.whiteCrit)} / ${pct1(plan.panel.whiteInt)}`}
                </Text>
                <Text color="secondary">
                  {(plan.panel.classCounts as Rec[]).filter((c) => c.val > 0)
                    .map((c) => `${classLabel.get(c.key) || c.key}×${Math.round(c.val)}`)
                    .join(' · ')}
                </Text>
                {(grad.dingyinRows as Rec[]).length > 0 ? (
                  <VStack gap={1}>
                    <Heading level={3}>{t.gearDySummaryTitle}</Heading>
                    {(grad.dingyinRows as Rec[]).map((d, i) => (
                      <Text key={i}>
                        {d.slot}: {d.has ? `${d.name || ''} ${d.val != null ? fmt1(d.val) : ''}` : '—'}
                        {d.has ? ` ${d.correct ? t.gearDyCorrectText : t.gearDyWrongText}` : ''}
                      </Text>
                    ))}
                  </VStack>
                ) : null}
              </VStack>
            </Card>

            <Card padding={5} elevation="low">
              <VStack gap={3}>
                <Heading level={3}>{t.gearDiffTitle}</Heading>
                {Object.keys(work.loadout).length === 0 ? (
                  <Text color="secondary">{t.gearDiffEmptyText}</Text>
                ) : (
                  <VStack gap={1}>
                    {(grad.rows as Rec[]).map((r) => (
                      <HStack key={r.cls} gap={2}>
                        <StackItem size="fill"><Text>{r.label} {r.cur}/{r.n}</Text></StackItem>
                        <Text color="secondary">
                          {r.cur < r.n
                            ? fill(t.gearDiffLackTemplate ?? '', { n: r.n - r.cur })
                            : r.cur > r.n
                              ? fill(t.gearDiffOverTemplate ?? '', { n: r.cur - r.n })
                              : t.gearDiffExactText}
                        </Text>
                      </HStack>
                    ))}
                    {(plan.extraClasses as Rec[]).length > 0 ? (
                      <Text color="secondary">
                        {t.gearDiffExtraTitle}: {(plan.extraClasses as Rec[])
                          .map((c) => `${c.label}×${c.count}`).join(', ')}
                      </Text>
                    ) : null}
                    {(grad.lowLines as Rec[]).length > 0 ? (
                      <Text color="secondary">
                        {t.gearDiffLowTitle}: {(grad.lowLines as Rec[]).slice(0, 10)
                          .map((l) => `${affixByKey.get(l.key)?.label || l.key} ${fmt1(l.val)} (${Math.round(l.score * 100)}%)`)
                          .join(' · ')}
                      </Text>
                    ) : null}
                    {(plan.panel.invalidLines as Rec[]).length > 0 ? (
                      <Text>{fill(t.gearDiffInvalidTemplate ?? '', { n: plan.panel.invalidLines.length })}</Text>
                    ) : (grad.got >= grad.totalBars
                      && plan.extraClasses.length === 0
                      && grad.lowLines.length === 0) ? (
                        <Text>{t.gearDiffDoneText}</Text>
                      ) : null}
                  </VStack>
                )}
                <Heading level={3}>{t.gearSuggestTitle}</Heading>
                {(plan.suggestions.list as Rec[]).length === 0 ? (
                  <Text color="secondary">{t.gearSuggestNoneText}</Text>
                ) : (
                  <VStack gap={1}>
                    <Text weight="semibold">
                      {fill(t.gearSuggestHeadTemplate ?? '', {
                        cur: Math.round(plan.suggestions.cur * 1000) / 10,
                        final: Math.round(plan.suggestions.final * 1000) / 10,
                      })}
                    </Text>
                    {(plan.suggestions.list as Rec[]).map((s, i) => (
                      <Text key={i}>
                        {s.kind === 'swap'
                          ? fill(t.gearSuggestSwapTemplate ?? '', { slot: s.slot, name: s.name || '' })
                          : fill(t.gearSuggestWashTemplate ?? '', {
                            slot: s.slot, line: (s.lineIdx ?? 0) + 1,
                            from: classLabel.get(s.fromCls || '') || s.fromCls || '',
                            to: classLabel.get(s.toCls || '') || s.toCls || '',
                          })}
                        {` +${(s.gain * 100).toFixed(2)}`}
                      </Text>
                    ))}
                  </VStack>
                )}
              </VStack>
            </Card>
          </Grid>
        </VStack>
      ) : null}

      <ConfirmDialog
        isOpen={confirmBase}
        title={t.gearBaseResetTitle}
        message={t.gearBaseResetBody}
        okLabel={t.gearBaseResetLabel}
        cancelLabel={t.gradCancelLabel}
        onOk={() => { setConfirmBase(false); patchWork({ baseValues: {} }); }}
        onCancel={() => setConfirmBase(false)}
      />
    </VStack>
  );
}
