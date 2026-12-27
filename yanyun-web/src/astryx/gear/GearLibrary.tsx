// Gear library + saved builds (server D1, keyed by Discord
// account): shared by the gear bench (bench mode, equip/simulate
// wiring) and the settings dialog (profile mode, management +
// loading lands in the saved work state). Paste import, manual
// entry, single-image OCR review and batch OCR queue reuse the
// production logic in guild/components/{gearStore,GearOcr}.ts;
// every string is backend copy from GearLibraryQuery.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { List, ListItem } from '@astryxdesign/core/List';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useOperationQuery } from '../../lib/graphql';
import { fill } from '../../lib/format';
import {
  applyBuildToSavedWork, applyEquipToSavedWork, buildExportFile,
  clearSavedWorkLoadout, dingyinOptionsForSlot, dingyinSlotChange, fmt1,
  loadWorkState, mergeAutoSelectIntoSavedWork, onOcrSlotRequest,
  parseImportFile, poolOf, ratioPct1, saveWorkState,
  type GearItem, type GearWorkState, type SavedBuild,
} from '../../guild/components/gearStore';
import {
  defaultOcrEngine, gearContentKey, type OcrMaps, type OcrParsed,
} from '../../guild/components/GearOcr';
import { ErrorBanner, LoadingRows, Tags } from '../shared';
import {
  ConfirmDialog, MultilineText, NoticeBanner, SelectField, copyText,
  runMutation, useNotice, type Rec,
} from '../guild/common';
import { downloadText } from '../admin/shared';

export type GearEvalLite = { score: number; quality: number; verdict: string };
export type GearBenchState = {
  targetIdx: number;
  baseValues: Array<{ key: string; val: number }>;
  xinfa: string[]; res: number;
  extraAcc: number; extraCrit: number; extraInt: number;
  bowKind: string; gradDingyinOn: boolean;
};

function mapItem(r: Rec): GearItem {
  return {
    id: Number(r.id), slot: r.slot, name: r.name,
    lines: (r.lines ?? []).map((l: Rec) => ({ key: l.key, val: l.val })),
    dingyin: r.dingyin ? { name: r.dingyin.name, val: r.dingyin.val } : null,
    schools: [...(r.schools ?? [])], warnings: [...(r.warnings ?? [])],
  };
}
function mapBuild(b: Rec): SavedBuild {
  return {
    id: Number(b.id), name: b.name, targetIdx: b.targetIdx,
    buildLabel: b.buildLabel, school: b.school,
    loadout: Object.fromEntries((b.loadout ?? []).map((e: Rec) => [e.slot, Number(e.gearId)])),
    baseValues: Object.fromEntries((b.baseValues ?? []).map((e: Rec) => [e.key, e.val ?? null])),
    xinfa: [...(b.xinfa ?? [])], res: b.res,
    extraAcc: b.extraAcc, extraCrit: b.extraCrit, extraInt: b.extraInt,
    bowKind: b.bowKind, gradDingyinOn: b.gradDingyinOn,
    snapTotal: b.snapTotal, snapA: b.snapA, snapB: b.snapB, snapD: b.snapD,
    snapLoan: b.snapLoan, snapYAcc: b.snapYAcc, snapYCrit: b.snapYCrit,
    snapYInt: b.snapYInt, snapDawai: b.snapDawai, snapXiaowai: b.snapXiaowai,
    shareUrl: b.shareUrl ?? null,
  };
}

type ImportItem = {
  slot: string; name: string;
  lines: Array<{ key: string; val: number }>;
  dingyin: { name: string; val: number } | null;
  schools: string[];
};

interface BatchRow {
  id: number;
  fileName: string;
  status: 'queued' | 'running' | 'ready' | 'failed' | 'imported';
  slot: string;
  name: string;
  rows: Array<{ key: string; val: string; conf?: number }>;
  dyName: string;
  dyVal: string;
  schools: string[];
  unknowns: string[];
  include: boolean;
  dupOverride: boolean;
}

export function GearLibrary(props: {
  mode: 'bench' | 'profile';
  unknownErrorText: string;
  loadout?: Record<string, number>;
  sim?: Record<string, string>;
  evalById?: ReadonlyMap<number, GearEvalLite>;
  onItemsChange?: (items: GearItem[]) => void;
  onEquipItem?: (g: GearItem, pos?: string) => void;
  onUnequipPos?: (pos: string) => void;
  onItemDeleted?: (id: number) => void;
  onItemUpdated?: (g: GearItem) => void;
  onAutoSelect?: (entries: Array<{ slot: string; gearId: number }>) => void;
  onCleared?: () => void;
  onSimChange?: (id: number, tier: string) => void;
  getBenchState?: () => GearBenchState | null;
  getExportContext?: () => { work: GearWorkState; bowKind: string };
  onLoadBuild?: (b: SavedBuild) => void;
}) {
  const { mode } = props;
  const { data, error, loading, refetch } = useOperationQuery<Rec>('GearLibraryQuery');
  const { notice, show } = useNotice();
  const t: Rec | null = data?.gradPage ?? null;

  if (loading && !data) return <LoadingRows />;
  if (error || !t) return <ErrorBanner title={props.unknownErrorText} />;
  return (
    <GearLibraryInner
      key={mode}
      {...props}
      t={t}
      loggedIn={!!data?.viewer?.user}
      initialItems={(data?.myGearItems ?? []).map(mapItem)}
      initialBuilds={(data?.myGearBuilds ?? []).map(mapBuild)}
      refetch={refetch}
      notice={notice}
      show={show}
    />
  );
}

function GearLibraryInner(props: Parameters<typeof GearLibrary>[0] & {
  t: Rec;
  loggedIn: boolean;
  initialItems: GearItem[];
  initialBuilds: SavedBuild[];
  refetch: () => void;
  notice: ReturnType<typeof useNotice>['notice'];
  show: ReturnType<typeof useNotice>['show'];
}) {
  const { mode, t, show } = props;
  const rules = t.gearVocabRules;
  const [items, setItems] = useState<GearItem[]>(props.initialItems);
  const [builds, setBuilds] = useState<SavedBuild[]>(props.initialBuilds);
  const [workTick, setWorkTick] = useState(0);
  const bumpWork = () => setWorkTick((n) => n + 1);

  useEffect(() => { props.onItemsChange?.(items); }, [items]); // eslint-disable-line react-hooks/exhaustive-deps

  const affixByKey = useMemo(
    () => new Map((t.gearAffixes as Rec[]).map((a) => [a.key, a])), [t],
  );
  const loadout = props.loadout ?? {};
  const equippedPosOf = (id: number): string | null => {
    for (const [pos, gid] of Object.entries(loadout)) if (gid === id) return pos;
    return null;
  };
  const syncLibrary = () => props.refetch();

  const deleteItem = async (g: GearItem) => {
    const res = await runMutation('GearLibraryDeleteItemMutation',
      { id: String(g.id) }, 'deleteGearItem');
    if (!res.ok) { show('error', res.error || t.gearCalcFailedText); return; }
    setItems((prev) => prev.filter((x) => x.id !== g.id));
    props.onItemDeleted?.(g.id);
    syncLibrary();
    if (mode === 'profile') {
      const w = loadWorkState();
      const lo = { ...w.loadout };
      for (const k of Object.keys(lo)) if (lo[k] === g.id) delete lo[k];
      const sim = { ...w.sim };
      delete sim[String(g.id)];
      w.loadout = lo;
      w.sim = sim;
      saveWorkState(w);
    }
    bumpWork();
    show('success', t.gearDeletedToast);
  };

  const importItems = async (
    list: ImportItem[],
    onDone?: (added: GearItem[]) => void,
    opts?: { source?: string; imageCount?: number; onFailed?: () => void },
  ) => {
    if (!list.length) return;
    const res = await runMutation('GearLibraryImportMutation', {
      items: list,
      loadout: Object.entries(loadout).map(([slot, gearId]) => ({
        slot, gearId: String(gearId),
      })),
      source: opts?.source ?? null,
      imageCount: opts?.imageCount ?? null,
    }, 'importGearItems');
    if (!res.ok || !res.payload) {
      show('error', res.error || t.gearCalcFailedText);
      opts?.onFailed?.();
      return;
    }
    const added = (res.payload.items ?? []).map(mapItem);
    setItems((prev) => [...prev, ...added]);
    const autoSelect = (res.payload.autoSelect ?? []).map((e: Rec) => ({
      slot: e.slot, gearId: Number(e.gearId),
    }));
    if (autoSelect.length) {
      if (mode === 'bench') props.onAutoSelect?.(autoSelect);
      else mergeAutoSelectIntoSavedWork(autoSelect);
    }
    bumpWork();
    onDone?.(added);
    syncLibrary();
  };

  /* ---- manual form ---- */
  type FormState = {
    id: number | null; slot: string; name: string;
    rows: Array<{ key: string; val: string }>;
    dyName: string; dyVal: string; schools: string[];
  };
  const blankForm = (): FormState => ({
    id: null, slot: t.gearGearSlots[0] ?? '', name: '',
    rows: Array.from({ length: 5 }, () => ({ key: '', val: '' })),
    dyName: '', dyVal: '', schools: [],
  });
  const [form, setForm] = useState<FormState>(blankForm);
  const [libFilter, setLibFilter] = useState('');
  type AddMode = 'paste' | 'ocr' | 'manual';
  const [addMode, setAddMode] = useState<AddMode | null>(null);

  const startEdit = (g: GearItem) => {
    const rows: Array<{ key: string; val: string; conf?: number }> = g.lines.map((l) => ({ key: l.key, val: String(l.val) }));
    while (rows.length < 5) rows.push({ key: '', val: '', conf: undefined });
    setForm({
      id: g.id, slot: g.slot, name: g.name, rows,
      dyName: g.dingyin ? g.dingyin.name : '',
      dyVal: g.dingyin ? String(g.dingyin.val) : '',
      schools: [...g.schools],
    });
    setAddMode('manual');
  };

  const submitForm = async () => {
    const lines = form.rows
      .filter((r) => r.key && r.val !== '' && Number.isFinite(parseFloat(r.val)))
      .map((r) => ({ key: r.key, val: parseFloat(r.val) }));
    const dingyin = form.dyName ? { name: form.dyName, val: parseFloat(form.dyVal) || 0 } : null;
    const input = {
      slot: form.slot, name: form.name.trim(), lines, dingyin,
      schools: form.slot === rules.weaponSlot ? form.schools : [],
    };
    const res = form.id != null
      ? await runMutation('GearLibraryUpdateItemMutation',
        { id: String(form.id), input }, 'updateGearItem')
      : await runMutation('GearLibraryAddItemMutation', { input }, 'addGearItem');
    if (!res.ok || !res.payload?.item) {
      show('error', res.error || t.gearCalcFailedText);
      return;
    }
    const g = mapItem(res.payload.item);
    setItems((prev) => (form.id != null
      ? prev.map((x) => (x.id === g.id ? g : x)) : [...prev, g]));
    if (form.id != null) props.onItemUpdated?.(g);
    syncLibrary();
    setForm(blankForm());
    show('success', fill(t.gearSavedToastTemplate ?? '', { name: g.name || g.slot }));
  };

  /* ---- paste import ---- */
  const [pasteText, setPasteText] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const demoItems = (): ImportItem[] => (t.gearDemoKit as Rec[]).map((g) => ({
    slot: g.slot,
    name: g.name,
    lines: (g.keys as string[]).map((k) => ({ key: k, val: affixByKey.get(k)?.cy ?? 0 })),
    dingyin: g.dingyinName ? { name: g.dingyinName, val: g.dingyinVal } : null,
    schools: [],
  }));

  const parseGearText = async (rawText: string, fromFile = false) => {
    const text = rawText.trim();
    if (!text) {
      show('error', fromFile ? t.gearImportFailedToast : t.gearPasteEmptyText);
      return;
    }
    const clearPaste = () => {
      if (!fromFile) setPasteText((current) => (current === rawText ? '' : current));
    };
    let r: Rec;
    try {
      const data = await runMutation('GearLibraryPasteMutation', { text }, 'gearParsePaste');
      if (!data.payload) throw new Error('no payload');
      r = data.payload;
    } catch {
      show('error', t.gearPasteFailText);
      return;
    }
    if (r.mode === 'full' && r.fullExportJson) {
      const parsed = parseImportFile(r.fullExportJson);
      if (parsed.ok) {
        void importItems(parsed.items, (added) => {
          show('success', `${t.gearPasteFullText} ${fill(t.gearImportedToastTemplate ?? '', { n: added.length })}`);
          clearPaste();
        });
        return;
      }
    }
    if ((r.gears ?? []).length) {
      const linesTotal = (r.gears as Rec[]).reduce((s, g) => s + g.lines.length, 0);
      void importItems((r.gears as Rec[]).map((g) => ({
        slot: g.slot,
        name: g.name || fill(t.gearImportNameTemplate ?? '', { slot: g.slot }),
        lines: g.lines.map((l: Rec) => ({ key: l.key, val: l.val })),
        dingyin: g.dingyin ? { name: g.dingyin.name, val: g.dingyin.val } : null,
        schools: [],
      })), (added) => {
        let msg = fill(t.gearPasteOkTemplate ?? '', {
          mode: r.mode, n: added.length, lines: linesTotal,
        });
        if (r.unknown > 0) msg += ` ${fill(t.gearPasteUnknownTemplate ?? '', { n: r.unknown })}`;
        show('success', msg);
        clearPaste();
      }, r.mode === 'WWM Dashboard' ? { source: 'wwm-dashboard' } : undefined);
    } else {
      show('error', t.gearPasteFailText);
    }
  };

  const fillDemoPaste = () => {
    const code = JSON.stringify({
      equipments: demoItems().map((g) => ({
        slot: g.slot,
        name: g.name,
        affixes: g.lines.map((l) => ({
          name: affixByKey.get(l.key)?.label || l.key, value: l.val,
        })),
        ...(g.dingyin ? { dingyin: g.dingyin } : {}),
      })),
    });
    setPasteText(code);
  };

  const exportFile = () => {
    let ctx = props.getExportContext?.();
    if (!ctx) {
      const w = loadWorkState();
      const b = t.gearBuilds[w.targetIdx] || t.gearBuilds[0];
      const bowKind = (b && w.bowBySchool[b.school]) || (b ? b.bowKind : '') || '';
      ctx = { work: w, bowKind };
    }
    downloadText(
      t.gearExportFileName,
      buildExportFile({ lib: items, work: ctx.work, bowKind: ctx.bowKind }),
      'application/json',
    );
  };

  const onImportFile = (f: File) => {
    f.text().then((text) => {
      const parsed = parseImportFile(text);
      if (parsed.ok) {
        void importItems(parsed.items, (added) => {
          show('success', fill(t.gearImportedToastTemplate ?? '', { n: added.length }));
        });
        return;
      }
      let data: { source?: unknown } | null = null;
      try { data = JSON.parse(text); } catch { data = null; }
      if (data?.source === 'wwm-dashboard') void parseGearText(text, true);
      else show('error', t.gearImportFailedToast);
    }).catch(() => show('error', t.gearImportFailedToast));
  };

  const clearLib = async () => {
    setConfirmClear(false);
    await Promise.all([
      ...items.map((g) => runMutation('GearLibraryDeleteItemMutation',
        { id: String(g.id) }, 'deleteGearItem')),
      ...builds.map((b) => runMutation('GearLibraryDeleteBuildMutation',
        { id: String(b.id) }, 'deleteGearBuild')),
    ]);
    setItems([]);
    setBuilds([]);
    if (mode === 'bench') props.onCleared?.();
    else clearSavedWorkLoadout();
    bumpWork();
    syncLibrary();
    show('success', t.gearClearedToast);
  };

  /* ---- OCR (single review + batch queue) ---- */
  const ocrMaps: OcrMaps = useMemo(() => ({
    pasteNames: (t.gearPasteNames as Rec[]).map((r) => ({ name: r.name, key: r.key })),
    nameToClass: (t.gearNameToClass as Rec[]).map((r) => ({ name: r.name, cls: r.cls })),
    slotAliases: (t.gearSlotAliases as Rec[]).map((r) => ({ name: r.name, key: r.key })),
    ocrAliases: (t.gearOcrAliases as Rec[]).map((r) => ({ name: r.name, key: r.key })),
    dingyinLeft: (t.gearDingyinLeft as Rec[]).map((r) => ({ name: r.name, max: r.max })),
    affixes: (t.gearAffixes as Rec[]).map((a) => ({
      key: a.key, name: a.label, max: a.max, cy: a.cy,
    })),
    schoolTags: [...t.gearSchoolTags],
    rules: t.gearVocabRules,
  }), [t]);
  const ocrFileRef = useRef<HTMLInputElement>(null);
  const batchFileRef = useRef<HTMLInputElement>(null);
  const [ocrBusy, setOcrBusy] = useState<'prep' | 'run' | 'second' | ''>('');
  const [ocrPreferredSlot, setOcrPreferredSlot] = useState('');
  const [review, setReview] = useState<{
    slot: string; name: string;
    rows: Array<{ key: string; val: string; conf?: number }>;
    dyName: string; dyVal: string; schools: string[];
    unknowns: string[]; equip: boolean;
  } | null>(null);
  const [batchRows, setBatchRows] = useState<BatchRow[]>([]);
  const batchSeq = useRef(0);
  const [batchImporting, setBatchImporting] = useState(false);

  const parsedToReview = (parsed: OcrParsed) => {
    let slot = parsed.slot || ocrPreferredSlot;
    if (rules.weaponPositions.includes(slot)) slot = rules.weaponSlot;
    if (!slot) slot = rules.weaponSlot;
    const rows = parsed.lines.map((l) => ({ key: l.key, val: String(l.val), conf: l.conf }));
    while (rows.length < 5) rows.push({ key: '', val: '', conf: undefined });
    setAddMode('ocr');
    setReview({
      slot, name: parsed.name || '', rows,
      dyName: parsed.dingyin ? parsed.dingyin.name : '',
      dyVal: parsed.dingyin ? String(parsed.dingyin.val) : '',
      schools: [...(parsed.schools || [])],
      unknowns: parsed.unknowns || [], equip: true,
    });
  };

  const startOcr = async (file: File | Blob) => {
    setOcrBusy('prep');
    try {
      const { parsed } = await defaultOcrEngine.process(
        file, ocrMaps, (s) => setOcrBusy(s === '2' ? 'second' : 'run'),
      );
      show('success', fill(t.gearOcrDoneTemplate ?? '', {
        n: parsed.lines.length,
        slotPart: parsed.slot ? ` · ${parsed.slot}` : '',
        dyPart: parsed.dingyin ? ` · ${parsed.dingyin.name}` : '',
      }));
      parsedToReview(parsed);
    } catch {
      show('error', t.gearOcrFailedText);
    } finally {
      setOcrBusy('');
    }
  };

  const enqueueBatch = (files: Array<File | Blob>) => {
    const images = files.filter((f) => !('type' in f) || f.type.startsWith('image/'));
    if (!images.length) return;
    setAddMode('ocr');
    const newRows: BatchRow[] = images.map((f) => ({
      id: ++batchSeq.current,
      fileName: 'name' in f ? f.name : '',
      status: 'queued', slot: '', name: '', rows: [],
      dyName: '', dyVal: '', schools: [], unknowns: [],
      include: true, dupOverride: false,
    }));
    setBatchRows((prev) => [...prev, ...newRows]);
    // Sequential queue: one OCR worker at a time, like production.
    void (async () => {
      for (let i = 0; i < images.length; i++) {
        const rowId = newRows[i].id;
        setBatchRows((prev) => prev.map((r) => (
          r.id === rowId ? { ...r, status: 'running' } : r
        )));
        try {
          const { parsed } = await defaultOcrEngine.process(images[i], ocrMaps);
          let slot = parsed.slot;
          if (rules.weaponPositions.includes(slot)) slot = rules.weaponSlot;
          if (!slot) slot = rules.weaponSlot;
          setBatchRows((prev) => prev.map((r) => (r.id === rowId ? {
            ...r,
            status: 'ready',
            slot,
            name: parsed.name || '',
            rows: parsed.lines.map((l) => ({ key: l.key, val: String(l.val), conf: l.conf })),
            dyName: parsed.dingyin ? parsed.dingyin.name : '',
            dyVal: parsed.dingyin ? String(parsed.dingyin.val) : '',
            schools: [...(parsed.schools || [])],
            unknowns: parsed.unknowns || [],
          } : r)));
        } catch {
          setBatchRows((prev) => prev.map((r) => (
            r.id === rowId ? { ...r, status: 'failed' } : r
          )));
        }
      }
    })();
  };

  // Document-level pasted images route to the batch queue.
  const enqueueRef = useRef(enqueueBatch);
  useEffect(() => { enqueueRef.current = enqueueBatch; });
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const item = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith('image/'));
      const f = item?.getAsFile();
      if (f) {
        e.preventDefault();
        enqueueRef.current([f]);
      }
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, []);

  // Bench build cells request OCR import for a slot (bench mode only).
  useEffect(() => {
    if (mode !== 'bench') return undefined;
    return onOcrSlotRequest((pos) => {
      setOcrPreferredSlot(pos);
      setAddMode('ocr');
      window.setTimeout(() => ocrFileRef.current?.click(), 80);
    });
  }, [mode]);

  const confirmReview = async () => {
    if (!review) return;
    const lines = review.rows
      .filter((r) => r.key && r.val !== '' && Number.isFinite(parseFloat(r.val)))
      .map((r) => ({ key: r.key, val: parseFloat(r.val) }));
    if (!lines.length) { show('error', t.gearOcrNeedLineToast); return; }
    const dingyin = review.dyName ? { name: review.dyName, val: parseFloat(review.dyVal) || 0 } : null;
    const res = await runMutation('GearLibraryAddItemMutation', {
      input: {
        slot: review.slot, name: review.name.trim(), lines, dingyin,
        schools: review.slot === rules.weaponSlot ? review.schools : [],
      },
    }, 'addGearItem');
    if (!res.ok || !res.payload?.item) {
      show('error', res.error || t.gearCalcFailedText);
      return;
    }
    const g = mapItem(res.payload.item);
    setItems((prev) => [...prev, g]);
    if (review.equip) {
      const pos = ocrPreferredSlot && poolOf(g.slot, rules).includes(ocrPreferredSlot)
        ? ocrPreferredSlot : undefined;
      if (mode === 'bench') props.onEquipItem?.(g, pos);
      else applyEquipToSavedWork(g, rules, pos);
    }
    bumpWork();
    setReview(null);
    setOcrPreferredSlot('');
    syncLibrary();
    show('success', fill(t.gearOcrSavedTemplate ?? '', { slot: g.slot, n: g.lines.length }));
  };

  const libKeys = useMemo(() => new Set(items.map(
    (g) => gearContentKey(g.slot, g.lines, g.dingyin, rules),
  )), [items, rules]);
  const batchRowKey = (r: BatchRow) => gearContentKey(
    r.slot,
    r.rows.filter((x) => x.key && x.val !== '').map((x) => ({ key: x.key, val: parseFloat(x.val) || 0 })),
    r.dyName ? { name: r.dyName, val: parseFloat(r.dyVal) || 0 } : null,
    rules,
  );
  const batchDupOf = (r: BatchRow, idx: number): 'lib' | 'row' | null => {
    if (r.status !== 'ready') return null;
    const k = batchRowKey(r);
    if (libKeys.has(k)) return 'lib';
    for (let j = 0; j < idx; j++) {
      const o = batchRows[j];
      if (o.status === 'ready' && batchRowKey(o) === k) return 'row';
    }
    return null;
  };
  const batchImportable = batchRows.filter((r, i) => {
    if (r.status !== 'ready' || !r.include) return false;
    const dup = batchDupOf(r, i);
    if (dup && !r.dupOverride) return false;
    return r.rows.some((x) => x.key && x.val !== '');
  });
  const importBatch = () => {
    if (!batchImportable.length || batchImporting) return;
    const picked = batchImportable;
    const ids = new Set(picked.map((r) => r.id));
    const readyCount = batchRows.filter((r) => r.status === 'ready').length;
    const list: ImportItem[] = picked.map((r) => ({
      slot: r.slot,
      name: r.name.trim(),
      lines: r.rows
        .filter((x) => x.key && x.val !== '' && Number.isFinite(parseFloat(x.val)))
        .map((x) => ({ key: x.key, val: parseFloat(x.val) })),
      dingyin: r.dyName ? { name: r.dyName, val: parseFloat(r.dyVal) || 0 } : null,
      schools: r.slot === rules.weaponSlot ? r.schools : [],
    }));
    setBatchImporting(true);
    void importItems(list, (added) => {
      setBatchImporting(false);
      setBatchRows((prev) => prev.map((r) => (
        ids.has(r.id) ? { ...r, status: 'imported' } : r
      )));
      show('success', fill(t.gearOcrBatchResultTemplate ?? '', {
        n: added.length, m: readyCount - picked.length,
      }));
    }, {
      source: 'ocr',
      imageCount: batchRows.length,
      onFailed: () => setBatchImporting(false),
    });
  };

  /* ---- saved builds ---- */
  const [schemeName, setSchemeName] = useState('');
  const benchStateFromWork = (w: GearWorkState): GearBenchState => {
    const b = t.gearBuilds[w.targetIdx] || t.gearBuilds[0];
    const bowKind = (b && w.bowBySchool[b.school]) || (b ? b.bowKind : '') || '';
    return {
      targetIdx: w.targetIdx,
      baseValues: (t.gearBaseFields as Rec[]).map((f) => ({
        key: f.key, val: w.baseValues[f.key] ?? f.preset,
      })),
      xinfa: w.xinfa, res: w.res,
      extraAcc: w.extraAcc, extraCrit: w.extraCrit, extraInt: w.extraInt,
      bowKind, gradDingyinOn: w.gradDy,
    };
  };
  const savedCompOf = (w: GearWorkState): Record<string, number> => {
    const ids = new Set(items.map((g) => g.id));
    const lo: Record<string, number> = {};
    Object.entries(w.loadout).forEach(([pos, gid]) => { if (ids.has(gid)) lo[pos] = gid; });
    return lo;
  };
  const savedCompCount = mode === 'profile'
    ? Object.keys(savedCompOf(loadWorkState())).length : 0;
  void workTick;

  const saveScheme = async () => {
    let st: GearBenchState | null = null;
    let lo: Record<string, number> = loadout;
    if (mode === 'bench') {
      st = props.getBenchState?.() ?? null;
    } else {
      const w = loadWorkState();
      lo = savedCompOf(w);
      if (Object.keys(lo).length) st = benchStateFromWork(w);
    }
    if (!st) return;
    const name = schemeName.trim() || fill(t.gearSchemeNameTemplate ?? '', { n: builds.length + 1 });
    const res = await runMutation('GearLibrarySaveBuildMutation', {
      input: {
        name, targetIdx: st.targetIdx,
        loadout: Object.entries(lo).map(([slot, gearId]) => ({ slot, gearId: String(gearId) })),
        baseValues: st.baseValues,
        xinfa: st.xinfa, res: st.res,
        extraAcc: st.extraAcc, extraCrit: st.extraCrit, extraInt: st.extraInt,
        bowKind: st.bowKind, gradDingyinOn: st.gradDingyinOn,
      },
    }, 'saveGearBuild');
    if (!res.ok || !res.payload?.build) {
      show('error', res.error || t.gearCalcFailedText);
      return;
    }
    setBuilds((prev) => [...prev, mapBuild(res.payload!.build)]);
    setSchemeName('');
    syncLibrary();
    show('success', fill(t.gearSchemeSavedToastTemplate ?? '', { name }));
  };

  const loadScheme = (b: SavedBuild) => {
    if (mode === 'bench' && props.onLoadBuild) {
      props.onLoadBuild(b);
    } else {
      applyBuildToSavedWork(
        b, new Set(items.map((g) => g.id)),
        (idx) => (t.gearBuilds as Rec[]).find((x) => x.idx === idx)?.school || '',
      );
      bumpWork();
    }
    show('success', fill(t.gearSchemeLoadedToastTemplate ?? '', { name: b.name }));
  };

  const shareScheme = async (b: SavedBuild) => {
    const res = await runMutation('GearLibraryShareBuildMutation',
      { id: String(b.id) }, 'shareGearBuild');
    if (!res.ok || !res.payload?.shareUrl) {
      show('error', res.error || t.gearCalcFailedText);
      return;
    }
    const url = res.payload.shareUrl as string;
    setBuilds((prev) => prev.map((x) => (x.id === b.id ? { ...x, shareUrl: url } : x)));
    syncLibrary();
    const ok = await copyText(url);
    show(ok ? 'success' : 'error', ok ? t.gearCopiedToast : t.gearCopyFailedToast);
  };

  const revokeScheme = async (b: SavedBuild) => {
    const res = await runMutation('GearLibraryRevokeShareMutation',
      { id: String(b.id) }, 'revokeGearBuildShare');
    if (!res.ok) { show('error', res.error || t.gearCalcFailedText); return; }
    setBuilds((prev) => prev.map((x) => (x.id === b.id ? { ...x, shareUrl: null } : x)));
    syncLibrary();
    show('success', t.gearShareRevokedToast);
  };

  const libShown = items.filter((g) => !libFilter || g.slot === libFilter);
  const libHeading = mode === 'profile' ? t.gearMyLibTitle : t.gearLibTitle;
  const buildsHeading = mode === 'profile' ? t.gearMyBuildsTitle : t.gearSchemeTitle;
  const affixOptions = (t.gearAffixes as Rec[]).map((a) => ({ value: a.key, label: a.label }));
  const slotOptions = (t.gearGearSlots as string[]).map((s) => ({ value: s, label: s }));

  const lineEditor = (
    rows: Array<{ key: string; val: string; conf?: number }>,
    setRows: (rows: Array<{ key: string; val: string; conf?: number }>) => void,
    labels: { add: string; del: string },
  ) => (
    <VStack gap={2}>
      {rows.map((row, i) => (
        <HStack key={i} gap={2} wrap="wrap" vAlign="end">
          <StackItem size="fill">
            <SelectField
              label={t.gearAffixPlaceholder}
              value={row.key}
              options={affixOptions}
              onChange={(v) => setRows(rows.map((x, xi) => (xi === i ? { ...x, key: v } : x)))}
            />
          </StackItem>
          <TextInput
            label={t.gearValuePlaceholder}
            value={row.val}
            width={110}
            onChange={(v) => setRows(rows.map((x, xi) => (xi === i ? { ...x, val: v } : x)))}
          />
          {row.conf != null && row.conf < 60 ? <Tags items={[t.gearOcrLowConfTag]} /> : null}
          {row.key && affixByKey.get(row.key) ? (
            <Text color="secondary">
              {fill(t.gearRefTemplate ?? '', {
                max: affixByKey.get(row.key)!.max, cy: affixByKey.get(row.key)!.cy,
              })}
            </Text>
          ) : null}
          <Button
            label={labels.del}
            variant="ghost"
            size="md"
            onClick={() => setRows(rows.filter((_, xi) => xi !== i))}
          />
        </HStack>
      ))}
      <HStack gap={0} hAlign="start">
        <Button
          label={labels.add}
          variant="secondary"
          size="md"
          onClick={() => setRows([...rows, { key: '', val: '', conf: undefined }])}
        />
      </HStack>
    </VStack>
  );

  const schoolsEditor = (schools: string[], setSchools: (s: string[]) => void) => (
    <VStack gap={2}>
      <Text color="secondary">{t.gearSchoolsLabel}</Text>
      <HStack gap={3} wrap="wrap">
        {(t.gearSchoolTags as string[]).map((tag) => (
          <CheckboxInput
            key={tag}
            label={tag}
            value={schools.includes(tag)}
            onChange={(checked) => setSchools(
              checked ? [...schools, tag] : schools.filter((s) => s !== tag),
            )}
          />
        ))}
      </HStack>
    </VStack>
  );

  const dingyinEditor = (
    slot: string, dyName: string, dyVal: string,
    setDy: (name: string, val: string) => void,
  ) => {
    const options = dingyinOptionsForSlot(t.gearDingyinGroups, slot, dyName);
    return (
      <HStack gap={2} wrap="wrap" vAlign="end">
        <StackItem size="fill">
          <SelectField
            label={t.gearDyNameLabel}
            value={dyName}
            options={options.map((o) => ({ value: o.name, label: o.label }))}
            onChange={(v) => setDy(v, dyVal)}
          />
        </StackItem>
        <TextInput
          label={t.gearDyValLabel}
          value={dyVal}
          width={110}
          onChange={(v) => setDy(dyName, v)}
        />
      </HStack>
    );
  };

  if (!props.loggedIn) {
    return (
      <VStack gap={4}>
        <Heading level={2}>{libHeading}</Heading>
        <Text color="secondary">{t.gearLoginHint}</Text>
      </VStack>
    );
  }

  return (
    <VStack gap={5}>
      <NoticeBanner notice={props.notice} />
      <HStack gap={3} wrap="wrap" vAlign="center">
        <StackItem size="fill">
          <VStack gap={0}>
            <Heading level={2}>{libHeading}</Heading>
            <Text color="secondary">
              {fill(t.gearLibCountTemplate ?? '', { n: items.length })}
              {t.gearUsageTemplate
                ? ` · ${fill(t.gearUsageTemplate, { used: t.gearUsageCount, limit: t.gearUsageLimit })}`
                : ''}
            </Text>
            {t.gearUsageNearLimitText
              && t.gearUsageLimit > 0 && t.gearUsageCount >= t.gearUsageLimit * 0.9 ? (
                <Text color="secondary">{t.gearUsageNearLimitText}</Text>
              ) : null}
          </VStack>
        </StackItem>
        <Button
          label={t.gearAddGearLabel}
          variant="primary"
          size="md"
          onClick={() => setAddMode(addMode ? null : 'paste')}
        />
      </HStack>

      {addMode ? (
        <Card padding={5} elevation="low">
          <VStack gap={4}>
            <SegmentedControl
              label={t.gearAddGearLabel}
              value={addMode}
              onChange={(v) => setAddMode(v as AddMode)}
              size="md"
              layout="hug"
            >
              <SegmentedControlItem value="paste" label={t.gearPasteTitle} />
              <SegmentedControlItem value="ocr" label={t.gearOcrTitle} />
              <SegmentedControlItem value="manual" label={t.gearManualTitle} />
            </SegmentedControl>

            {addMode === 'paste' ? (
              <VStack gap={3}>
                <TextArea
                  label={t.gearPasteTitle}
                  isLabelHidden
                  placeholder={t.gearPastePlaceholder}
                  value={pasteText}
                  rows={5}
                  onChange={setPasteText}
                />
                <HStack gap={2} wrap="wrap">
                  <Button
                    label={t.gearPasteButtonLabel}
                    variant="primary"
                    size="md"
                    onClick={() => { void parseGearText(pasteText); }}
                  />
                  <Button
                    label={t.gearPasteDemoLabel}
                    variant="secondary"
                    size="md"
                    onClick={fillDemoPaste}
                  />
                  <Button
                    label={t.gearDemoLabel}
                    variant="secondary"
                    size="md"
                    onClick={() => {
                      void importItems(demoItems(), () => show('success', t.gearDemoLoadedToast));
                    }}
                  />
                </HStack>
              </VStack>
            ) : null}

            {addMode === 'manual' ? (
              <VStack gap={3}>
                <Grid columns={{ minWidth: 180, max: 2 }} gap={3}>
                  <SelectField
                    label={t.gearFormSlotLabel}
                    value={form.slot}
                    options={slotOptions}
                    onChange={(slot) => {
                      const next = dingyinSlotChange(t.gearDingyinGroups, form, slot);
                      setForm({ ...form, slot: next.slot, dyName: next.dyName, dyVal: next.dyVal });
                    }}
                  />
                  <TextInput
                    label={t.gearFormNameLabel}
                    placeholder={t.gearFormNamePlaceholder}
                    value={form.name}
                    width="100%"
                    onChange={(v) => setForm({ ...form, name: v })}
                  />
                </Grid>
                {lineEditor(
                  form.rows,
                  (rows) => setForm({ ...form, rows }),
                  { add: t.gearAddRowLabel, del: t.gearDelRowLabel },
                )}
                {dingyinEditor(form.slot, form.dyName, form.dyVal,
                  (dyName, dyVal) => setForm({ ...form, dyName, dyVal }))}
                {form.slot === rules.weaponSlot
                  ? schoolsEditor(form.schools, (schools) => setForm({ ...form, schools }))
                  : null}
                <HStack gap={2} wrap="wrap">
                  <Button
                    label={form.id != null ? t.gearUpdateGearLabel : t.gearEntryLabel}
                    variant="primary"
                    size="md"
                    onClick={() => { void submitForm(); }}
                  />
                  {form.id != null ? (
                    <Button
                      label={t.gearCancelEditLabel}
                      variant="ghost"
                      size="md"
                      onClick={() => setForm(blankForm())}
                    />
                  ) : null}
                </HStack>
              </VStack>
            ) : null}

            {addMode === 'ocr' ? (
              <VStack gap={4}>
                <Text color="secondary">{t.gearOcrDropText}</Text>
                <HStack gap={2} wrap="wrap" vAlign="center">
                  <Button
                    label={t.gearOcrTitle}
                    variant="primary"
                    size="md"
                    isDisabled={!!ocrBusy}
                    isLoading={!!ocrBusy}
                    onClick={() => ocrFileRef.current?.click()}
                  />
                  <Button
                    label={t.gearOcrBatchTitle}
                    variant="secondary"
                    size="md"
                    onClick={() => batchFileRef.current?.click()}
                  />
                  {ocrBusy ? (
                    <Text color="secondary">
                      {ocrBusy === 'prep' ? t.gearOcrPreparingText
                        : ocrBusy === 'second' ? t.gearOcrSecondText : t.gearOcrRunningText}
                    </Text>
                  ) : null}
                </HStack>
                <input
                  ref={ocrFileRef}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) void startOcr(f);
                  }}
                />
                <input
                  ref={batchFileRef}
                  type="file"
                  accept="image/*"
                  multiple
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    enqueueBatch([...(e.target.files || [])]);
                    e.target.value = '';
                  }}
                />
                <Text color="secondary">{t.gearOcrBatchDropText}</Text>

                {review ? (
                  <VStack gap={3}>
                    <Grid columns={{ minWidth: 180, max: 2 }} gap={3}>
                      <SelectField
                        label={t.gearOcrSlotLabel}
                        value={review.slot}
                        options={slotOptions}
                        onChange={(slot) => setReview({ ...review, slot })}
                      />
                      <TextInput
                        label={t.gearOcrNameLabel}
                        value={review.name}
                        width="100%"
                        onChange={(v) => setReview({ ...review, name: v })}
                      />
                    </Grid>
                    {lineEditor(
                      review.rows,
                      (rows) => setReview({ ...review, rows }),
                      { add: t.gearOcrAddRowLabel, del: t.gearDelRowLabel },
                    )}
                    {dingyinEditor(review.slot, review.dyName, review.dyVal,
                      (dyName, dyVal) => setReview({ ...review, dyName, dyVal }))}
                    {review.slot === rules.weaponSlot
                      ? schoolsEditor(review.schools, (schools) => setReview({ ...review, schools }))
                      : null}
                    {review.unknowns.length > 0 ? (
                      <VStack gap={1}>
                        <Text weight="semibold">{t.gearOcrUnknownTitle}</Text>
                        <MultilineText text={review.unknowns.join('\n')} color="secondary" />
                      </VStack>
                    ) : null}
                    <CheckboxInput
                      label={t.gearOcrEquipLabel}
                      value={review.equip}
                      onChange={(equip) => setReview({ ...review, equip })}
                    />
                    <HStack gap={2}>
                      <Button
                        label={t.gearOcrConfirmLabel}
                        variant="primary"
                        size="md"
                        onClick={() => { void confirmReview(); }}
                      />
                      <Button
                        label={t.gearOcrCancelLabel}
                        variant="ghost"
                        size="md"
                        onClick={() => setReview(null)}
                      />
                    </HStack>
                  </VStack>
                ) : null}

                {batchRows.length > 0 ? (
                  <VStack gap={3}>
                    <Heading level={3}>{t.gearOcrBatchTitle}</Heading>
                    {batchRows.map((r, idx) => {
                      const dup = batchDupOf(r, idx);
                      const statusText = r.status === 'queued' ? t.gearOcrBatchQueuedText
                        : r.status === 'running' ? t.gearOcrBatchRunningText
                          : r.status === 'ready' ? t.gearOcrBatchReadyText
                            : r.status === 'failed' ? t.gearOcrBatchFailedText
                              : t.gearOcrBatchImportedText;
                      return (
                        <Card key={r.id} padding={4} elevation="low">
                          <VStack gap={2}>
                            <HStack gap={2} wrap="wrap" vAlign="center">
                              <Text weight="semibold">{r.name || r.slot || r.fileName}</Text>
                              <Tags items={[statusText, dup ? t.gearOcrBatchDupTag : ''].filter(Boolean)} />
                              {dup ? (
                                <Text color="secondary">
                                  {dup === 'lib' ? t.gearOcrBatchDupLibText : t.gearOcrBatchDupRowText}
                                </Text>
                              ) : null}
                              <StackItem size="fill" />
                              {r.status === 'ready' ? (
                                <CheckboxInput
                                  label={t.gearOcrBatchIncludeLabel}
                                  value={r.include && (!dup || r.dupOverride)}
                                  onChange={(checked) => setBatchRows((prev) => prev.map((x) => (
                                    x.id === r.id
                                      ? { ...x, include: checked, dupOverride: checked && !!dup }
                                      : x
                                  )))}
                                />
                              ) : null}
                              <Button
                                label={t.gearOcrBatchRemoveLabel}
                                variant="ghost"
                                size="md"
                                onClick={() => setBatchRows((prev) => prev.filter((x) => x.id !== r.id))}
                              />
                            </HStack>
                            {r.status === 'ready' ? (
                              <>
                                <Grid columns={{ minWidth: 180, max: 2 }} gap={3}>
                                  <SelectField
                                    label={t.gearOcrSlotLabel}
                                    value={r.slot}
                                    options={slotOptions}
                                    onChange={(slot) => setBatchRows((prev) => prev.map((x) => (
                                      x.id === r.id ? { ...x, slot } : x
                                    )))}
                                  />
                                  <TextInput
                                    label={t.gearOcrNameLabel}
                                    value={r.name}
                                    width="100%"
                                    onChange={(v) => setBatchRows((prev) => prev.map((x) => (
                                      x.id === r.id ? { ...x, name: v } : x
                                    )))}
                                  />
                                </Grid>
                                {r.rows.length === 0 ? (
                                  <Text color="secondary">{t.gearOcrBatchNoLinesText}</Text>
                                ) : lineEditor(
                                  r.rows,
                                  (rows) => setBatchRows((prev) => prev.map((x) => (
                                    x.id === r.id ? { ...x, rows } : x
                                  ))),
                                  { add: t.gearOcrAddRowLabel, del: t.gearDelRowLabel },
                                )}
                                {dingyinEditor(r.slot, r.dyName, r.dyVal, (dyName, dyVal) => {
                                  setBatchRows((prev) => prev.map((x) => (
                                    x.id === r.id ? { ...x, dyName, dyVal } : x
                                  )));
                                })}
                                {r.unknowns.length > 0 ? (
                                  <MultilineText text={r.unknowns.join('\n')} color="secondary" />
                                ) : null}
                              </>
                            ) : null}
                          </VStack>
                        </Card>
                      );
                    })}
                    <HStack gap={0} hAlign="start">
                      <Button
                        label={fill(t.gearOcrBatchImportTemplate ?? '', { n: batchImportable.length })}
                        variant="primary"
                        size="md"
                        isDisabled={!batchImportable.length || batchImporting}
                        isLoading={batchImporting}
                        onClick={importBatch}
                      />
                    </HStack>
                  </VStack>
                ) : null}
              </VStack>
            ) : null}
          </VStack>
        </Card>
      ) : null}

      <HStack gap={2} wrap="wrap" vAlign="center">
        <SelectField
          label={t.gearFormSlotLabel}
          value={libFilter}
          options={[
            { value: '', label: t.gearRecipeAllLabel },
            ...slotOptions,
          ]}
          onChange={setLibFilter}
        />
        <StackItem size="fill" />
        <Button label={t.gearExportLabel} variant="secondary" size="md" onClick={exportFile} />
        <Button
          label={t.gearImportLabel}
          variant="secondary"
          size="md"
          onClick={() => fileRef.current?.click()}
        />
        <Button
          label={t.gearClearLibLabel}
          variant="ghost"
          size="md"
          onClick={() => setConfirmClear(true)}
        />
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          style={{ display: 'none' }}
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) onImportFile(f);
          }}
        />
      </HStack>

      {libShown.length === 0 ? <EmptyState title={t.gearLibEmptyText} /> : (
        <List density="balanced" hasDividers edge="outset">
          {libShown.map((g) => {
            const pos = equippedPosOf(g.id);
            const ev = props.evalById?.get(g.id);
            const simTier = props.sim?.[String(g.id)] ?? '';
            return (
              <ListItem
                key={g.id}
                align="center"
                label={(
                  <VStack gap={1}>
                    <HStack gap={2} wrap="wrap" vAlign="center">
                      <Text weight="semibold">{g.name || g.slot}</Text>
                      <Tags items={[
                        g.slot,
                        pos ? t.gearEquippedTag : '',
                        ev?.verdict === 'heirloom' ? t.gearVerdictHeirloom : '',
                        ev?.verdict === 'dud' ? t.gearVerdictDud : '',
                        ...g.schools,
                      ].filter(Boolean)} />
                      {ev ? (
                        <Text color="secondary">
                          {fill(t.gearScoreTemplate ?? '', { score: fmt1(ev.score) })}
                          {` · ${t.gearQualityLabel} ${fmt1(ev.quality)}`}
                        </Text>
                      ) : null}
                    </HStack>
                    <Text type="supporting" color="secondary">
                      {g.lines.map((l) => `${affixByKey.get(l.key)?.label || l.key} ${fmt1(l.val)}`).join(' · ')}
                      {g.dingyin ? ` · ${g.dingyin.name} ${fmt1(g.dingyin.val)}` : ''}
                    </Text>
                    {g.warnings.length > 0 ? (
                      <Text type="supporting" color="secondary">{g.warnings.join(' · ')}</Text>
                    ) : null}
                  </VStack>
                )}
                endContent={(
                  <HStack gap={1} wrap="wrap" vAlign="center">
                    {mode === 'bench' && props.onSimChange ? (
                      <SegmentedControl
                        label={t.gearSimLabel}
                        value={simTier}
                        onChange={(v) => props.onSimChange?.(g.id, v)}
                        size="md"
                        layout="hug"
                      >
                        <SegmentedControlItem value="" label={t.gearSimRealLabel} />
                        <SegmentedControlItem value="cy" label={t.gearSimCyLabel} />
                        <SegmentedControlItem value="max" label={t.gearSimMaxLabel} />
                      </SegmentedControl>
                    ) : null}
                    {pos && mode === 'bench' ? (
                      <Button
                        label={t.gearUnequipLabel}
                        variant="ghost"
                        size="md"
                        onClick={() => props.onUnequipPos?.(pos)}
                      />
                    ) : (
                      <Button
                        label={t.gearEquipLabel}
                        variant="secondary"
                        size="md"
                        onClick={() => {
                          if (mode === 'bench') props.onEquipItem?.(g);
                          else { applyEquipToSavedWork(g, rules); bumpWork(); }
                        }}
                      />
                    )}
                    <Button
                      label={t.gearEditLabel}
                      variant="ghost"
                      size="md"
                      onClick={() => startEdit(g)}
                    />
                    <Button
                      label={t.gearDeleteLabel}
                      variant="ghost"
                      size="md"
                      onClick={() => { void deleteItem(g); }}
                    />
                  </HStack>
                )}
              />
            );
          })}
        </List>
      )}

      <VStack gap={3}>
        <Heading level={2}>{buildsHeading}</Heading>
        <HStack gap={2} wrap="wrap" vAlign="end">
          <StackItem size="fill">
            <TextInput
              label={t.gearSchemeSaveLabel}
              placeholder={fill(t.gearSchemeNameTemplate ?? '', { n: builds.length + 1 })}
              value={schemeName}
              width="100%"
              onChange={setSchemeName}
            />
          </StackItem>
          <Button
            label={t.gearSchemeSaveLabel}
            variant="primary"
            size="md"
            isDisabled={mode === 'profile' && savedCompCount === 0}
            onClick={() => { void saveScheme(); }}
          />
        </HStack>
        {mode === 'profile' && savedCompCount === 0 ? (
          <Text color="secondary">{t.gearSchemeComposeFirstText}</Text>
        ) : null}
        {builds.length === 0 ? <EmptyState title={t.gearSchemeEmptyText} /> : (
          <List density="balanced" hasDividers edge="outset">
            {[...builds].reverse().map((b) => (
              <ListItem
                key={b.id}
                align="center"
                label={(
                  <VStack gap={1}>
                    <HStack gap={2} wrap="wrap" vAlign="center">
                      <Text weight="semibold">{b.name}</Text>
                      <Tags items={[b.school, b.buildLabel].filter(Boolean)} />
                    </HStack>
                    <Text type="supporting" color="secondary">
                      {t.gearGradLabel} {ratioPct1(b.snapTotal)}
                      {` · ${t.gearYAccLabel} ${fmt1(b.snapYAcc)}%`}
                      {` · ${t.gearYCritLabel} ${fmt1(b.snapYCrit)}%`}
                      {` · ${t.gearYIntLabel} ${fmt1(b.snapYInt)}%`}
                    </Text>
                    {b.shareUrl ? <Text type="supporting" color="secondary">{b.shareUrl}</Text> : null}
                  </VStack>
                )}
                endContent={(
                  <HStack gap={1} wrap="wrap">
                    <Button
                      label={t.gearSchemeLoadLabel}
                      variant="secondary"
                      size="md"
                      onClick={() => loadScheme(b)}
                    />
                    {b.shareUrl ? (
                      <>
                        <Button
                          label={t.gearCopyLinkLabel}
                          variant="ghost"
                          size="md"
                          onClick={() => {
                            void copyText(b.shareUrl!).then((ok) => {
                              show(ok ? 'success' : 'error', ok ? t.gearCopiedToast : t.gearCopyFailedToast);
                            });
                          }}
                        />
                        <Button
                          label={t.gearRevokeShareLabel}
                          variant="ghost"
                          size="md"
                          onClick={() => { void revokeScheme(b); }}
                        />
                      </>
                    ) : (
                      <Button
                        label={t.gearShareLabel}
                        variant="ghost"
                        size="md"
                        onClick={() => { void shareScheme(b); }}
                      />
                    )}
                    <Button
                      label={t.gearSchemeDeleteLabel}
                      variant="ghost"
                      size="md"
                      onClick={() => {
                        void runMutation('GearLibraryDeleteBuildMutation',
                          { id: String(b.id) }, 'deleteGearBuild').then((res) => {
                          if (!res.ok) { show('error', res.error || t.gearCalcFailedText); return; }
                          setBuilds((prev) => prev.filter((x) => x.id !== b.id));
                          syncLibrary();
                          show('success', t.gearDeletedToast);
                        });
                      }}
                    />
                  </HStack>
                )}
              />
            ))}
          </List>
        )}
      </VStack>

      <ConfirmDialog
        isOpen={confirmClear}
        title={t.gearClearConfirmTitle}
        message={t.gearClearConfirmBody}
        okLabel={t.gearClearLibLabel}
        cancelLabel={t.gradCancelLabel}
        onOk={() => { void clearLib(); }}
        onCancel={() => setConfirmClear(false)}
      />
    </VStack>
  );
}
