// Batch screenshot recognition queue, re-extracted from the
// production GearOcrBatch component with Astryx controls: queue
// multiple images (pick / drop / paste via the registered enqueue
// port) -> recognize each locally, one at a time through a single
// sequential pump (auto-frame the panel, fall back to the whole
// image) -> review one row per image in bulk (thumbnail with the
// detected-frame overlay and caption, slot / affixes / dingyin /
// schools editable, frame adjuster with re-recognition, retry for
// failed rows; low-confidence and unrecognized content marked;
// duplicates excluded from import by default behind a separate
// override checkbox) -> one bulk import through the same
// importGearItems persistence path as paste import, with the
// countedThrough watermark so each image is accounted exactly
// once across successive imports. Images never leave the browser;
// every string is backend copy from GearLibraryQuery.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Grid } from '@astryxdesign/core/Grid';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { fill } from '../../lib/format';
import {
  dingyinOptionsForSlot, dingyinSlotChange,
  type GearItem, type GearVocabRules,
} from './legacy/gearStore';
import {
  defaultOcrEngine, gearContentKey,
  type OcrEngine, type OcrMaps, type OcrParsed, type PanelBox,
} from './legacy/GearOcr';
import { Tags } from '../shared';
import { SelectField, type Notice, type Rec } from '../guild/common';

type LineRow = { key: string; val: string; conf?: number; seg?: string };
type RowStatus = 'queued' | 'running' | 'ready' | 'failed' | 'imported';

export type GearOcrBatchRow = {
  id: number;
  file: File | Blob;
  url: string;
  status: RowStatus;
  box: PanelBox | null;
  imgW: number;
  imgH: number;
  slot: string;
  name: string;
  rows: LineRow[];
  dyName: string;
  dyVal: string;
  schools: string[];
  unknowns: string[];
  include: boolean;
  dupOverride: boolean;
  expanded: boolean;
};

export type GearOcrBatchImportItem = {
  slot: string;
  name: string;
  lines: Array<{ key: string; val: number }>;
  dingyin: { name: string; val: number } | null;
  schools: string[];
};

function objectUrl(f: Blob): string {
  try { return URL.createObjectURL(f); } catch { return ''; }
}

function normSlot(s: string, rules: GearVocabRules): string {
  if (rules.weaponPositions.includes(s)) return rules.weaponSlot;
  return s || rules.weaponSlot;
}

function validLines(r: GearOcrBatchRow): Array<{ key: string; val: number }> {
  return r.rows
    .filter((x) => x.key && x.val !== '' && Number.isFinite(parseFloat(x.val)))
    .map((x) => ({ key: x.key, val: parseFloat(x.val) }));
}

function rowKey(r: GearOcrBatchRow, rules: GearVocabRules): string {
  return gearContentKey(
    r.slot,
    validLines(r),
    r.dyName ? { name: r.dyName, val: parseFloat(r.dyVal) || 0 } : null,
    rules,
  );
}

/* Frame adjuster: drag / resize / redraw the box on the original
 * image and re-recognize with that box (a simple crop box, not an
 * editor). Pointer math runs in natural-image pixels; the overlay
 * is positioned by percentage so it tracks the rendered size. */
function BatchAdjuster(props: {
  url: string; imgW: number; imgH: number; box: PanelBox | null;
  applyLabel: string;
  onRerun: (box: PanelBox) => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [edit, setEditState] = useState<PanelBox | null>(props.box);
  // The in-drag box is also kept in a ref: pointer events can arrive
  // faster than React flushes renders, so move/resize read the ref
  // instead of stale state captured in a closure — fast drags don't
  // lose steps.
  const editRef = useRef<PanelBox | null>(props.box);
  const setEdit = (b: PanelBox | null) => { editRef.current = b; setEditState(b); };
  const dragRef = useRef<{ mode: 'move' | 'resize' | 'draw'; dx: number; dy: number; sx: number; sy: number } | null>(null);
  // Re-seed the edit box when a re-recognition lands a new frame.
  const [prevBox, setPrevBox] = useState<PanelBox | null>(props.box);
  if (props.box !== prevBox) {
    setPrevBox(props.box);
    setEditState(props.box);
  }
  useEffect(() => { editRef.current = props.box; }, [props.box]);

  const toPx = (e: React.PointerEvent): { x: number; y: number } => {
    const rect = wrapRef.current!.getBoundingClientRect();
    return {
      x: Math.min(Math.max((e.clientX - rect.left) * (props.imgW / rect.width), 0), props.imgW),
      y: Math.min(Math.max((e.clientY - rect.top) * (props.imgH / rect.height), 0), props.imgH),
    };
  };
  const onDown = (e: React.PointerEvent) => {
    if (!props.imgW) return;
    const p = toPx(e);
    const b = editRef.current;
    const cornerTol = props.imgW * 0.05;
    if (b && Math.abs(p.x - (b.x + b.w)) < cornerTol && Math.abs(p.y - (b.y + b.h)) < cornerTol) {
      dragRef.current = { mode: 'resize', dx: 0, dy: 0, sx: p.x, sy: p.y };
    } else if (b && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      dragRef.current = { mode: 'move', dx: p.x - b.x, dy: p.y - b.y, sx: p.x, sy: p.y };
    } else {
      dragRef.current = { mode: 'draw', dx: 0, dy: 0, sx: p.x, sy: p.y };
      setEdit({ x: p.x, y: p.y, w: 1, h: 1 });
    }
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    const cur = editRef.current;
    if (!d || !cur) return;
    const p = toPx(e);
    if (d.mode === 'move') {
      setEdit({ ...cur, x: Math.min(Math.max(p.x - d.dx, 0), props.imgW - cur.w), y: Math.min(Math.max(p.y - d.dy, 0), props.imgH - cur.h) });
    } else if (d.mode === 'resize') {
      setEdit({ ...cur, w: Math.max(20, Math.min(p.x - cur.x, props.imgW - cur.x)), h: Math.max(20, Math.min(p.y - cur.y, props.imgH - cur.y)) });
    } else {
      setEdit({
        x: Math.min(d.sx, p.x), y: Math.min(d.sy, p.y),
        w: Math.abs(p.x - d.sx), h: Math.abs(p.y - d.sy),
      });
    }
  };
  const pct = (v: number, total: number) => `${total > 0 ? (v / total) * 100 : 0}%`;
  return (
    <VStack gap={2}>
      <div
        ref={wrapRef}
        data-testid="ocr-batch-adjuster"
        className="gear-ocr-adjuster"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={() => { dragRef.current = null; }}
      >
        {props.url
          ? <img src={props.url} alt="" draggable={false} className="gear-ocr-adjuster-img" />
          : <div className="gear-ocr-adjuster-empty" />}
        {edit && props.imgW > 0 && (
          <div
            data-testid="ocr-batch-adjuster-box"
            className="gear-ocr-adjuster-box"
            style={{
              left: pct(edit.x, props.imgW), top: pct(edit.y, props.imgH),
              width: pct(edit.w, props.imgW), height: pct(edit.h, props.imgH),
            }}
          />
        )}
      </div>
      <HStack gap={0} hAlign="start">
        <Button
          label={props.applyLabel}
          variant="secondary"
          size="md"
          isDisabled={!edit || edit.w < 20 || edit.h < 20}
          onClick={() => { if (edit) props.onRerun(edit); }}
        />
      </HStack>
    </VStack>
  );
}

export function GearOcrBatch(props: {
  t: Rec;
  maps: OcrMaps;
  items: GearItem[];
  loggedIn: boolean;
  // Engine injection seam: tests (and any future stand-in) supply a
  // fake recognizer; production uses the tesseract engine.
  engine?: OcrEngine;
  registerEnqueue: (fn: ((files: Array<File | Blob>) => void) | null) => void;
  onImport: (
    list: GearOcrBatchImportItem[],
    onDone: (added: number) => void,
    meta: { source: string; imageCount: number; onFailed: () => void },
  ) => void;
  show: (status: Notice['status'], title: string) => void;
}) {
  const t = props.t;
  const rules = props.maps.rules;
  const engine = props.engine ?? defaultOcrEngine;
  const [rows, setRows] = useState<GearOcrBatchRow[]>([]);
  const [importing, setImporting] = useState(false);
  const rowsRef = useRef<GearOcrBatchRow[]>([]);
  rowsRef.current = rows;
  const idRef = useRef(1);
  // Import accounting watermark: rows at or below this id have been
  // counted in a completed import's imageCount, so a later import
  // counts only newer rows (plus any older row picked again).
  const countedThroughRef = useRef(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const pumpingRef = useRef(false);

  // Every row mutation goes through here so rowsRef — which the pump
  // reads synchronously between awaits — always mirrors the latest
  // rows, not the last flushed render.
  const updateRows = (fn: (prev: GearOcrBatchRow[]) => GearOcrBatchRow[]) => {
    const next = fn(rowsRef.current);
    rowsRef.current = next;
    setRows(next);
  };

  const libKeys = useMemo(
    () => new Set(props.items.map((g) => gearContentKey(g.slot, g.lines, g.dingyin, props.maps.rules))),
    [props.items, props.maps],
  );

  const applyParsed = (id: number, parsed: OcrParsed, box: PanelBox | null, imgW: number, imgH: number) => {
    updateRows((prev) => prev.map((r) => {
      if (r.id !== id || r.status !== 'running') return r;
      const lineRows: LineRow[] = parsed.lines.map((l) => ({ key: l.key, val: String(l.val), conf: l.conf, seg: l.seg }));
      // Zero recognized lines still seed one blank editable row, so
      // the row can be filled in by hand instead of dead-ending.
      if (!lineRows.length) lineRows.push({ key: '', val: '' });
      return {
        ...r, status: 'ready' as RowStatus, box, imgW, imgH,
        slot: normSlot(parsed.slot, rules), name: parsed.name || '',
        rows: lineRows,
        dyName: parsed.dingyin ? parsed.dingyin.name : '',
        dyVal: parsed.dingyin ? String(parsed.dingyin.val) : '',
        schools: [...(parsed.schools || [])],
        unknowns: parsed.unknowns || [],
      };
    }));
  };

  // Single sequential pump across enqueues: pumpingRef makes every
  // enqueue/retry while a recognition is in flight a no-op kick —
  // the running loop picks the new rows up itself, so the engine
  // never processes two images in parallel.
  const pump = async () => {
    if (pumpingRef.current) return;
    pumpingRef.current = true;
    try {
      for (;;) {
        const next = rowsRef.current.find((r) => r.status === 'queued');
        if (!next) break;
        updateRows((prev) => prev.map((r) => (r.id === next.id ? { ...r, status: 'running' as RowStatus } : r)));
        try {
          const res = await engine.process(next.file, props.maps);
          if (rowsRef.current.some((r) => r.id === next.id && r.status === 'running')) {
            applyParsed(next.id, res.parsed, res.box, res.width, res.height);
          }
        } catch {
          updateRows((prev) => prev.map((r) => (r.id === next.id && r.status === 'running' ? { ...r, status: 'failed' as RowStatus } : r)));
        }
      }
    } finally {
      pumpingRef.current = false;
    }
  };
  const pumpRef = useRef(pump);
  pumpRef.current = pump;

  const enqueue = (files: Array<File | Blob>) => {
    const imgs = files.filter((f) => (f as File).type ? (f as File).type.startsWith('image/') : true);
    if (!imgs.length) return;
    const fresh: GearOcrBatchRow[] = imgs.map((f) => ({
      id: idRef.current++, file: f, url: objectUrl(f),
      status: 'queued' as RowStatus, box: null, imgW: 0, imgH: 0,
      slot: rules.weaponSlot, name: '', rows: [], dyName: '', dyVal: '', schools: [], unknowns: [],
      include: true, dupOverride: false, expanded: false,
    }));
    updateRows((prev) => [...prev, ...fresh]);
    void pumpRef.current();
  };
  const enqueueRef = useRef(enqueue);
  enqueueRef.current = enqueue;
  useEffect(() => {
    props.registerEnqueue((files) => enqueueRef.current(files));
    return () => props.registerEnqueue(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const removeRow = (id: number) => {
    const gone = rowsRef.current.find((r) => r.id === id);
    if (gone?.url) { try { URL.revokeObjectURL(gone.url); } catch { /* jsdom */ } }
    updateRows((prev) => prev.filter((r) => r.id !== id));
  };

  const retryRow = (id: number) => {
    updateRows((prev) => prev.map((r) => (r.id === id ? { ...r, status: 'queued' as RowStatus } : r)));
    void pumpRef.current();
  };

  const rerunWithBox = async (row: GearOcrBatchRow, box: PanelBox) => {
    updateRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, status: 'running' as RowStatus } : r)));
    try {
      const res = await engine.rerunBox(row.file, box, props.maps);
      applyParsed(row.id, res.parsed, res.box, res.width || row.imgW, res.height || row.imgH);
    } catch {
      updateRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, status: 'failed' as RowStatus } : r)));
    }
  };

  // Duplicate detection: computed live from the current edits
  // (library first, then first-wins among rows); editing any row
  // refreshes it immediately.
  const dupOf = (r: GearOcrBatchRow, idx: number): 'lib' | 'row' | null => {
    if (r.status !== 'ready') return null;
    const k = rowKey(r, rules);
    if (libKeys.has(k)) return 'lib';
    for (let j = 0; j < idx; j++) {
      const o = rows[j];
      if (o.status === 'ready' && rowKey(o, rules) === k) return 'row';
    }
    return null;
  };
  const importable = rows.filter((r, i) => {
    if (r.status !== 'ready' || !r.include) return false;
    const dup = dupOf(r, i);
    if (dup && !r.dupOverride) return false;
    return validLines(r).length > 0;
  });

  const doImport = () => {
    if (!importable.length || importing) return;
    const picked = importable;
    const ids = new Set(picked.map((r) => r.id));
    // Count new rows even if skipped, and count previously skipped
    // rows only when picked again. The watermark advances only on
    // success, so a failed import recounts the same batch on retry.
    const batchRows = rows.filter((r) => r.id > countedThroughRef.current || ids.has(r.id));
    const batchThrough = rows[rows.length - 1].id;
    const readyCount = batchRows.filter((r) => r.status === 'ready').length;
    const list = picked.map((r) => ({
      slot: r.slot, name: r.name.trim(),
      lines: validLines(r),
      dingyin: r.dyName ? { name: r.dyName, val: parseFloat(r.dyVal) || 0 } : null,
      schools: r.slot === rules.weaponSlot ? r.schools : [],
    }));
    setImporting(true);
    props.onImport(list, (added) => {
      countedThroughRef.current = batchThrough;
      setImporting(false);
      updateRows((prev) => prev.map((r) => (ids.has(r.id) ? { ...r, status: 'imported' as RowStatus } : r)));
      props.show('success', fill(t.gearOcrBatchResultTemplate, { n: added, m: readyCount - picked.length }));
    }, { source: 'ocr', imageCount: batchRows.length, onFailed: () => setImporting(false) });
  };

  const statusText = (r: GearOcrBatchRow): string => (
    r.status === 'queued' ? t.gearOcrBatchQueuedText
      : r.status === 'running' ? t.gearOcrBatchRunningText
        : r.status === 'ready' ? t.gearOcrBatchReadyText
          : r.status === 'failed' ? t.gearOcrBatchFailedText
            : t.gearOcrBatchImportedText
  );

  const patch = (id: number, p: Partial<GearOcrBatchRow>) =>
    updateRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...p } : r)));

  const slotOptions = (t.gearGearSlots as string[]).map((s) => ({ value: s, label: s }));
  // Explicit empty options keep affix/dingyin clearable, as in
  // production (placeholder label for affix, dash for dingyin).
  const affixOptions = [
    { value: '', label: t.gearAffixPlaceholder },
    ...(t.gearAffixes as Rec[]).map((a) => ({ value: a.key, label: a.label })),
  ];

  return (
    <VStack gap={3}>
      <Heading level={3}>{t.gearOcrBatchTitle}</Heading>
      <div
        data-testid="ocr-batch-drop"
        className="gear-ocr-drop"
        onClick={() => fileRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); enqueue([...(e.dataTransfer.files || [])]); }}
      >
        {t.gearOcrBatchDropText}
      </div>
      <input
        ref={fileRef}
        data-testid="ocr-batch-file"
        type="file"
        accept="image/*"
        multiple
        style={{ display: 'none' }}
        onChange={(e) => { enqueue([...(e.target.files || [])]); e.target.value = ''; }}
      />

      {rows.map((r, idx) => {
        const dup = dupOf(r, idx);
        const lines = validLines(r);
        const excluded = !!dup && !r.dupOverride;
        return (
          <Card key={r.id} padding={4} elevation="low">
            <div data-testid="ocr-batch-row">
              <HStack gap={3} vAlign="start">
                <div className="gear-ocr-thumb-col">
                  <div className="gear-ocr-thumb">
                    {r.url
                      ? <img src={r.url} alt="" className="gear-ocr-thumb-img" />
                      : <div className="gear-ocr-thumb-empty" />}
                    {r.box && r.imgW > 0 && (
                      <div
                        data-testid="ocr-batch-box"
                        className="gear-ocr-box"
                        style={{
                          left: `${(r.box.x / r.imgW) * 100}%`, top: `${(r.box.y / r.imgH) * 100}%`,
                          width: `${(r.box.w / r.imgW) * 100}%`, height: `${(r.box.h / r.imgH) * 100}%`,
                        }}
                      />
                    )}
                  </div>
                  <Text type="supporting" color="secondary">
                    {r.status === 'ready' || r.status === 'imported'
                      ? (r.box ? t.gearOcrBatchDetectedText : t.gearOcrBatchFullImageText)
                      : ''}
                  </Text>
                </div>

                <StackItem size="fill">
                  <VStack gap={2}>
                    <HStack gap={2} wrap="wrap" vAlign="center">
                      {r.status === 'failed'
                        ? <span className="gear-ocr-warn">{statusText(r)}</span>
                        : <Text weight="semibold">{statusText(r)}</Text>}
                      {dup ? <Tags items={[t.gearOcrBatchDupTag]} /> : null}
                      {dup ? (
                        <span className="gear-ocr-warn">
                          {dup === 'lib' ? t.gearOcrBatchDupLibText : t.gearOcrBatchDupRowText}
                        </span>
                      ) : null}
                      <StackItem size="fill" />
                      {r.status === 'failed' ? (
                        <Button
                          label={t.gearOcrBatchRetryLabel}
                          variant="secondary"
                          size="md"
                          onClick={() => retryRow(r.id)}
                        />
                      ) : null}
                      <Button
                        label={t.gearOcrBatchRemoveLabel}
                        variant="ghost"
                        size="md"
                        onClick={() => removeRow(r.id)}
                      />
                    </HStack>

                    {r.status === 'ready' ? (
                      <>
                        <Grid columns={{ minWidth: 180, max: 2 }} gap={3}>
                          <SelectField
                            label={t.gearOcrSlotLabel}
                            value={r.slot}
                            options={slotOptions}
                            onChange={(slot) => patch(r.id, dingyinSlotChange(t.gearDingyinGroups, r, slot))}
                          />
                          <TextInput
                            label={t.gearOcrNameLabel}
                            value={r.name}
                            width="100%"
                            onChange={(v) => patch(r.id, { name: v })}
                          />
                          <SelectField
                            label={t.gearDyNameLabel}
                            value={r.dyName}
                            options={[
                              { value: '', label: '—' },
                              ...dingyinOptionsForSlot(t.gearDingyinGroups, r.slot, r.dyName)
                                .map((o) => ({ value: o.name, label: o.label })),
                            ]}
                            onChange={(v) => patch(r.id, { dyName: v })}
                          />
                          <TextInput
                            label={t.gearDyValLabel}
                            value={r.dyVal}
                            width="100%"
                            onChange={(v) => patch(r.id, { dyVal: v })}
                          />
                        </Grid>
                        {r.rows.map((lr, i) => (
                          <HStack key={i} gap={2} wrap="wrap" vAlign="end">
                            <StackItem size="fill">
                              <SelectField
                                label={t.gearAffixPlaceholder}
                                value={lr.key}
                                options={affixOptions}
                                onChange={(v) => {
                                  const nr = [...r.rows];
                                  nr[i] = { ...nr[i], key: v };
                                  patch(r.id, { rows: nr });
                                }}
                              />
                            </StackItem>
                            <TextInput
                              label={t.gearValuePlaceholder}
                              value={lr.val}
                              width={110}
                              onChange={(v) => {
                                const nr = [...r.rows];
                                nr[i] = { ...nr[i], val: v };
                                patch(r.id, { rows: nr });
                              }}
                            />
                            {(lr.conf != null && lr.conf < 60) || (lr.seg || '').includes('lowConf')
                              ? <span className="gear-ocr-warn">{t.gearOcrLowConfTag}</span> : null}
                            <Button
                              label={t.gearDelRowLabel}
                              variant="ghost"
                              size="md"
                              onClick={() => patch(r.id, { rows: r.rows.filter((_, j) => j !== i) })}
                            />
                          </HStack>
                        ))}
                        <HStack gap={0} hAlign="start">
                          <Button
                            label={t.gearOcrAddRowLabel}
                            variant="secondary"
                            size="md"
                            onClick={() => patch(r.id, { rows: [...r.rows, { key: '', val: '' }] })}
                          />
                        </HStack>
                        {lines.length === 0 ? (
                          <span className="gear-ocr-warn">{t.gearOcrBatchNoLinesText}</span>
                        ) : null}
                        {r.slot === rules.weaponSlot ? (
                          <VStack gap={2}>
                            <Text color="secondary">{t.gearSchoolsLabel}</Text>
                            <HStack gap={3} wrap="wrap">
                              {(t.gearSchoolTags as string[]).map((tag) => (
                                <CheckboxInput
                                  key={tag}
                                  label={tag}
                                  value={r.schools.includes(tag)}
                                  onChange={(checked) => patch(r.id, {
                                    schools: checked
                                      ? [...r.schools, tag]
                                      : r.schools.filter((x) => x !== tag),
                                  })}
                                />
                              ))}
                            </HStack>
                          </VStack>
                        ) : null}
                        {r.unknowns.length > 0 ? (
                          <span className="gear-ocr-warn">
                            {t.gearOcrUnknownTitle} {r.unknowns.join(' / ')}
                          </span>
                        ) : null}
                        <HStack gap={3} wrap="wrap" vAlign="center">
                          {/* Two-checkbox duplicate semantics: include is
                              forced off and disabled while a duplicate is
                              excluded; the second checkbox is the
                              explicit override that re-enables it. */}
                          <CheckboxInput
                            label={t.gearOcrBatchIncludeLabel}
                            value={r.include && !excluded}
                            isDisabled={excluded}
                            onChange={(checked) => patch(r.id, { include: checked })}
                          />
                          {dup ? (
                            <CheckboxInput
                              label={t.gearOcrBatchIncludeLabel}
                              value={r.dupOverride}
                              onChange={(checked) => patch(r.id, { dupOverride: checked })}
                            />
                          ) : null}
                          <Button
                            label={t.gearOcrBatchAdjustLabel}
                            variant="secondary"
                            size="md"
                            onClick={() => patch(r.id, { expanded: !r.expanded })}
                          />
                        </HStack>
                        {r.expanded ? (
                          <BatchAdjuster
                            url={r.url}
                            imgW={r.imgW}
                            imgH={r.imgH}
                            box={r.box}
                            applyLabel={t.gearOcrBatchApplyBoxLabel}
                            onRerun={(box) => { void rerunWithBox(r, box); }}
                          />
                        ) : null}
                      </>
                    ) : null}
                  </VStack>
                </StackItem>
              </HStack>
            </div>
          </Card>
        );
      })}

      {rows.some((r) => r.status === 'ready') ? (
        <HStack gap={0} hAlign="start">
          <Button
            label={fill(t.gearOcrBatchImportTemplate, { n: importable.length })}
            variant="primary"
            size="md"
            isDisabled={!props.loggedIn || importing || importable.length === 0}
            isLoading={importing}
            onClick={doImport}
          />
        </HStack>
      ) : null}
    </VStack>
  );
}
