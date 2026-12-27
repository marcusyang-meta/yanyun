// @vitest-environment jsdom
// Batch OCR queue parity: fake-engine recognition through the
// injection seam, single sequential pump across enqueues, drop
// enqueue, retry, thumbnail/frame overlay + caption, frame
// adjuster re-recognition, zero-line blank seeding, seg lowConf
// marking, schools editor, dingyin clearing on slot change,
// include/override two-checkbox duplicate semantics, and the
// countedThrough import-accounting watermark (ported from the
// production GearOcrBatch test). Copy values are sentinels proving
// text comes from the payload, not the frontend. The last test
// mounts GearLibrary with GraphQL stubbed to prove document paste
// routes into the always-mounted batch queue and the single-image
// drop zone recognizes through the default engine.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GearOcrBatch } from './GearOcrBatch';
import { GearLibrary } from './GearLibrary';
import type {
  OcrEngine, OcrEngineResult, OcrMaps, OcrParsed, PanelBox,
} from './legacy/GearOcr';
import type { GearItem } from './legacy/gearStore';
import type { Rec } from '../guild/common';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Default-engine + GraphQL stubs for the GearLibrary-level test;
// the batch tests inject their own fake engine per render.
const hoisted = vi.hoisted(() => ({
  process: vi.fn(),
  rerunBox: vi.fn(),
  queryData: null as unknown,
}));
vi.mock('./legacy/GearOcr', async (importOriginal) => {
  const orig = await importOriginal<typeof import('./legacy/GearOcr')>();
  return {
    ...orig,
    defaultOcrEngine: { process: hoisted.process, rerunBox: hoisted.rerunBox },
  };
});
vi.mock('../../lib/graphql', () => ({
  useOperationQuery: () => hoisted.queryData,
  executeOperation: vi.fn(async () => ({})),
}));

const t: Rec = {
  gearOcrBatchTitle: 'BatchTitle',
  gearOcrBatchDropText: 'BatchDrop',
  gearOcrBatchQueuedText: 'Queued',
  gearOcrBatchRunningText: 'Running',
  gearOcrBatchReadyText: 'Ready',
  gearOcrBatchFailedText: 'Failed',
  gearOcrBatchImportedText: 'Imported',
  gearOcrBatchRetryLabel: 'Retry recognition',
  gearOcrBatchRemoveLabel: 'Remove',
  gearOcrBatchAdjustLabel: 'Adjust frame',
  gearOcrBatchApplyBoxLabel: 'Apply box',
  gearOcrBatchDetectedText: 'Frame detected',
  gearOcrBatchFullImageText: 'Full image',
  gearOcrBatchDupTag: 'Duplicate',
  gearOcrBatchDupLibText: 'Dup of library',
  gearOcrBatchDupRowText: 'Dup of row',
  gearOcrBatchIncludeLabel: 'Include',
  gearOcrBatchNoLinesText: 'No lines',
  gearOcrBatchImportTemplate: 'Import {n}',
  gearOcrBatchResultTemplate: 'Imported {n}, skipped {m}',
  gearOcrSlotLabel: 'Slot',
  gearOcrNameLabel: 'Name',
  gearDyNameLabel: 'Dingyin',
  gearDyValLabel: 'Dingyin value',
  gearAffixPlaceholder: 'Affix',
  gearValuePlaceholder: 'Value',
  gearOcrLowConfTag: 'Low confidence',
  gearDelRowLabel: 'Delete row',
  gearOcrAddRowLabel: 'Add row',
  gearSchoolsLabel: 'Schools',
  gearOcrUnknownTitle: 'Unknown',
  gearGearSlots: ['WeaponSlot', 'HatSlot'],
  gearSchoolTags: ['SchoolA', 'SchoolB'],
  gearAffixes: [{ key: 'jin', label: 'JinLabel', max: 10, cy: 8 }],
  gearDingyinGroups: [
    { slots: ['WeaponSlot'], options: [{ name: 'DyWeapon', label: 'DyWeaponLabel', max: 5 }] },
    { slots: ['HatSlot'], options: [{ name: 'DyHat', label: 'DyHatLabel', max: 5 }] },
  ],
};

const maps: OcrMaps = {
  pasteNames: [], nameToClass: [], slotAliases: [], ocrAliases: [],
  dingyinLeft: [], affixes: [], schoolTags: [],
  rules: {
    weaponSlot: 'WeaponSlot', weaponPositions: ['MainHand', 'OffHand'],
    ocrStripPrefixes: [], ocrDingyinMarker: '', ocrDingyinFallbacks: [],
  },
};

function parsed(over: Partial<OcrParsed> = {}): OcrParsed {
  return {
    slot: 'HatSlot', name: '', lines: [{ key: 'jin', val: 1 }],
    dingyin: null, unknowns: [], schools: [], ...over,
  };
}
function gearParsed(value: number): OcrParsed {
  return parsed({ name: `Gear ${value}`, lines: [{ key: 'jin', val: value }] });
}
function result(p: OcrParsed, over: Partial<OcrEngineResult> = {}): OcrEngineResult {
  return { parsed: p, text: '', box: null, width: 200, height: 100, ...over };
}
function libItem(value: number): GearItem {
  return {
    id: 1, slot: 'HatSlot', name: `Gear ${value}`,
    lines: [{ key: 'jin', val: value }], dingyin: null, schools: [], warnings: [],
  };
}
const imgFile = (name: string) => new File([], name, { type: 'image/png' });

/* Deferred fake engine: each process() parks until finishAll()
 * releases it, so tests can observe the queue mid-flight and prove
 * recognitions never overlap. Handler returns 'fail' to reject. */
function deferredEngine(
  handler: (name: string, attempt: number) => OcrEngineResult | 'fail',
) {
  const pending: Array<() => void> = [];
  const calls: string[] = [];
  const attempts = new Map<string, number>();
  let active = 0;
  let maxActive = 0;
  const engine: OcrEngine = {
    process: (file) => new Promise((resolve, reject) => {
      const name = (file as File).name;
      calls.push(name);
      active += 1;
      maxActive = Math.max(maxActive, active);
      const attempt = (attempts.get(name) ?? 0) + 1;
      attempts.set(name, attempt);
      pending.push(() => {
        active -= 1;
        const r = handler(name, attempt);
        if (r === 'fail') reject(new Error('Unrecognized screenshot'));
        else resolve(r);
      });
    }),
    rerunBox: vi.fn(async () => result(gearParsed(31))),
  };
  const finishAll = async () => {
    for (let finish = pending.shift(); finish; finish = pending.shift()) {
      await act(async () => finish());
    }
  };
  return { engine, calls, finishAll, maxActive: () => maxActive };
}

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  window.matchMedia = window.matchMedia || ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
    onchange: null,
  }) as MediaQueryList);
  globalThis.ResizeObserver = globalThis.ResizeObserver || class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  const proto = HTMLDialogElement.prototype as unknown as Record<string, unknown>;
  proto.showModal = function showModal(this: HTMLDialogElement) { this.open = true; };
  proto.close = function close(this: HTMLDialogElement) { this.open = false; };
  URL.createObjectURL = vi.fn(() => 'blob:fake-thumb');
  URL.revokeObjectURL = vi.fn();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => { root.unmount(); });
  container.remove();
  vi.clearAllMocks();
  window.localStorage.clear();
});

async function renderBatch(engine: OcrEngine, items: GearItem[] = []) {
  let enqueue: ((files: Array<File | Blob>) => void) | null = null;
  const importItems = vi.fn();
  const show = vi.fn();
  await act(async () => {
    root.render(
      <GearOcrBatch
        t={t}
        maps={maps}
        items={items}
        loggedIn
        engine={engine}
        registerEnqueue={(fn) => { enqueue = fn; }}
        onImport={importItems}
        show={show}
      />,
    );
  });
  return {
    enqueue: (files: Array<File | Blob>) => enqueue?.(files),
    importItems,
    show,
  };
}

async function settle() {
  await act(async () => {});
}

async function click(el: HTMLElement) {
  await act(async () => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  await settle();
}

function buttonByText(label: string, scope: ParentNode = container): HTMLButtonElement {
  const found = [...scope.querySelectorAll('button')]
    .find((b) => (b.textContent ?? '').trim() === label);
  if (!found) {
    throw new Error(`button "${label}" not found; buttons: ${
      [...scope.querySelectorAll('button')].map((b) => b.textContent).join(' | ')}`);
  }
  return found as HTMLButtonElement;
}

function rowEls(): HTMLElement[] {
  return [...container.querySelectorAll('[data-testid="ocr-batch-row"]')] as HTMLElement[];
}

function checkboxes(scope: ParentNode): HTMLInputElement[] {
  return [...scope.querySelectorAll('input[type="checkbox"]')] as HTMLInputElement[];
}

describe('GearOcrBatch', () => {
  it('counts each successful OCR batch separately and keeps failed imports retryable', async () => {
    const fake = deferredEngine((name, attempt) => {
      const value = Number(name);
      if (value === -1 && attempt === 1) return 'fail';
      return result(gearParsed(value === -1 ? 30 : value));
    });
    const { enqueue, importItems, show } = await renderBatch(fake.engine, [libItem(0)]);
    const addImages = async (values: number[]) => {
      await act(async () => enqueue(values.map((v) => imgFile(String(v)))));
      await fake.finishAll();
    };
    const clickImport = async (label: string) => {
      const button = buttonByText(label);
      expect(button.disabled).toBe(false);
      await click(button);
    };

    await addImages([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 0, -1]);
    await clickImport('Import 10');
    const first = importItems.mock.calls[0];
    expect(first[0]).toHaveLength(10);
    expect(first[2]).toMatchObject({ source: 'ocr', imageCount: 12 });

    await addImages([11, 12, 13, 14, 15, 16, 17, 18, 19]);
    await act(async () => first[1](10));
    expect(show).toHaveBeenCalledWith('success', 'Imported 10, skipped 1');
    await clickImport('Import 9');
    const second = importItems.mock.calls[1];
    expect(second[2].imageCount).toBe(9);

    await act(async () => second[2].onFailed());
    await clickImport('Import 9');
    const retry = importItems.mock.calls[2];
    expect(retry[2].imageCount).toBe(9);
    await act(async () => retry[1](9));

    await click(buttonByText('Retry recognition'));
    await fake.finishAll();
    await clickImport('Import 1');
    expect(importItems.mock.calls[3][2].imageCount).toBe(1);
    // 21 Astryx review rows render through this test; the plain-DOM
    // original fit the default timeout, this one needs headroom.
  }, 30000);

  it('runs one sequential pump across enqueues and drop enqueues images', async () => {
    const fake = deferredEngine((name) => result(gearParsed(Number(name))));
    const { enqueue } = await renderBatch(fake.engine);
    expect(container.textContent).toContain('BatchTitle');
    const drop = container.querySelector('[data-testid="ocr-batch-drop"]') as HTMLElement;
    expect(drop.textContent).toContain('BatchDrop');

    await act(async () => enqueue([imgFile('1')]));
    expect(fake.calls).toEqual(['1']);
    // Enqueue while the first recognition is still in flight: the
    // running pump picks these up; no second process starts.
    await act(async () => enqueue([imgFile('2'), imgFile('3')]));
    expect(fake.calls).toEqual(['1']);
    expect(rowEls()).toHaveLength(3);
    expect(container.textContent).toContain('Running');
    expect(container.textContent).toContain('Queued');

    // Drop enqueues image files only.
    const dropEvent = new Event('drop', { bubbles: true, cancelable: true });
    Object.defineProperty(dropEvent, 'dataTransfer', {
      value: { files: [imgFile('4'), new File([], 'notes.txt', { type: 'text/plain' })] },
    });
    await act(async () => { drop.dispatchEvent(dropEvent); });
    expect(rowEls()).toHaveLength(4);
    expect(fake.calls).toEqual(['1']);

    await fake.finishAll();
    expect(fake.calls).toEqual(['1', '2', '3', '4']);
    expect(fake.maxActive()).toBe(1);
    expect(container.textContent).toContain('Ready');
    expect(buttonByText('Import 4')).toBeTruthy();
  });

  it('retries failed rows, shows thumbnail overlay + caption, reruns an adjusted frame', async () => {
    const fake = deferredEngine((name, attempt) => {
      if (name === '1' && attempt === 1) return 'fail';
      if (name === '1') {
        return result(gearParsed(30), { box: { x: 10, y: 20, w: 100, h: 50 } });
      }
      return result(gearParsed(2));
    });
    const rerunBox = vi.fn(async (_file: Blob, _box: PanelBox) => result(gearParsed(31), {
      box: { x: 150, y: 80, w: 40, h: 20 },
    }));
    fake.engine.rerunBox = rerunBox;
    const { enqueue } = await renderBatch(fake.engine);
    await act(async () => enqueue([imgFile('1'), imgFile('2')]));
    await fake.finishAll();

    const [failedRow, fullRow] = rowEls();
    expect(failedRow.textContent).toContain('Failed');
    expect(fullRow.textContent).toContain('Full image');
    expect(fullRow.querySelector('[data-testid="ocr-batch-box"]')).toBeNull();

    await click(buttonByText('Retry recognition', failedRow));
    await fake.finishAll();
    const [readyRow] = rowEls();
    expect(readyRow.textContent).toContain('Ready');
    expect(readyRow.textContent).toContain('Frame detected');
    const thumb = readyRow.querySelector('img') as HTMLImageElement;
    expect(thumb.src).toContain('blob:fake-thumb');
    const overlay = readyRow.querySelector('[data-testid="ocr-batch-box"]') as HTMLElement;
    expect(overlay.style.left).toBe('5%');
    expect(overlay.style.top).toBe('20%');
    expect(overlay.style.width).toBe('50%');
    expect(overlay.style.height).toBe('50%');

    await click(buttonByText('Adjust frame', readyRow));
    const adjuster = readyRow.querySelector('[data-testid="ocr-batch-adjuster"]') as HTMLElement;
    expect(adjuster).not.toBeNull();
    adjuster.getBoundingClientRect = () => ({
      left: 0, top: 0, width: 200, height: 100, right: 200, bottom: 100, x: 0, y: 0,
      toJSON: () => ({}),
    }) as DOMRect;
    const pointer = async (type: string, x: number, y: number) => {
      await act(async () => {
        adjuster.dispatchEvent(new MouseEvent(type, {
          bubbles: true, clientX: x, clientY: y,
        }));
      });
    };
    // Draw a fresh frame outside the detected box, then apply it.
    await pointer('pointerdown', 150, 80);
    await pointer('pointermove', 190, 100);
    await pointer('pointerup', 190, 100);
    const drawn = readyRow.querySelector('[data-testid="ocr-batch-adjuster-box"]') as HTMLElement;
    expect(drawn.style.left).toBe('75%');
    expect(drawn.style.top).toBe('80%');
    expect(drawn.style.width).toBe('20%');
    expect(drawn.style.height).toBe('20%');
    await click(buttonByText('Apply box', readyRow));
    expect(rerunBox).toHaveBeenCalledTimes(1);
    expect(rerunBox.mock.calls[0][1]).toEqual({ x: 150, y: 80, w: 40, h: 20 });
    expect(rowEls()[0].textContent).toContain('Ready');
  });

  it('seeds a blank row on zero lines, marks seg lowConf, edits schools, clears dingyin on slot change', async () => {
    const fake = deferredEngine((name) => (name === '1'
      ? result(parsed({
        lines: [], dingyin: { name: 'DyHat', val: 3 }, unknowns: ['Mystery'],
      }))
      : result(parsed({
        slot: 'WeaponSlot',
        lines: [{ key: 'jin', val: 5, conf: 90, seg: 'segment lowConf tail' }],
        dingyin: { name: 'DyWeapon', val: 2 },
        schools: ['SchoolA'],
      }))));
    const { enqueue, importItems } = await renderBatch(fake.engine);
    await act(async () => enqueue([imgFile('1'), imgFile('2')]));
    await fake.finishAll();

    const [blankRow, weaponRow] = rowEls();
    expect(blankRow.textContent).toContain('No lines');
    expect(blankRow.textContent).toContain('Unknown Mystery');
    // Slot + dingyin + one seeded blank affix row.
    expect(blankRow.querySelectorAll('[role="combobox"]')).toHaveLength(3);
    expect(blankRow.textContent).toContain('DyHatLabel');
    expect(weaponRow.textContent).toContain('Low confidence');
    expect(weaponRow.textContent).toContain('Schools');
    expect(buttonByText('Import 1')).toBeTruthy();

    // Slot change across dingyin groups clears the dingyin pick.
    const slotTrigger = blankRow.querySelector('[role="combobox"]') as HTMLElement;
    await click(slotTrigger);
    const option = [...container.querySelectorAll('[role="option"]')]
      .find((el) => (el.textContent ?? '').trim() === 'WeaponSlot') as HTMLElement;
    expect(option).toBeDefined();
    await click(option);
    expect(rowEls()[0].textContent).not.toContain('DyHatLabel');
    expect(rowEls()[0].textContent).toContain('Schools');
    // Dingyin stays clearable via the explicit empty option.
    const dyTrigger = rowEls()[0].querySelectorAll('[role="combobox"]')[1] as HTMLElement;
    await click(dyTrigger);
    const dyOptions = [...container.querySelectorAll('[role="option"]')]
      .map((el) => (el.textContent ?? '').trim());
    expect(dyOptions).toContain('—');
    expect(dyOptions).toContain('DyWeaponLabel');
    await click(dyTrigger);

    // Schools editor: SchoolA starts on, toggle SchoolB on too.
    const schoolBoxes = checkboxes(rowEls()[1]);
    expect(schoolBoxes[0].checked).toBe(true);
    expect(schoolBoxes[1].checked).toBe(false);
    await click(schoolBoxes[1]);
    expect(checkboxes(rowEls()[1])[1].checked).toBe(true);

    await click(buttonByText('Import 1'));
    expect(importItems.mock.calls[0][0]).toEqual([{
      slot: 'WeaponSlot',
      name: '',
      lines: [{ key: 'jin', val: 5 }],
      dingyin: { name: 'DyWeapon', val: 2 },
      schools: ['SchoolA', 'SchoolB'],
    }]);
  });

  it('excludes duplicates behind include + override checkboxes', async () => {
    const fake = deferredEngine((name) => result(gearParsed(name === '0' ? 0 : 5)));
    const { enqueue, importItems, show } = await renderBatch(fake.engine, [libItem(0)]);
    await act(async () => enqueue([imgFile('0'), imgFile('5'), imgFile('6')]));
    await fake.finishAll();

    const [libDup, , rowDup] = rowEls();
    expect(libDup.textContent).toContain('Duplicate');
    expect(libDup.textContent).toContain('Dup of library');
    expect(rowDup.textContent).toContain('Dup of row');
    expect(buttonByText('Import 1')).toBeTruthy();

    // Include is forced off + disabled; override is the second box.
    const [include, override] = checkboxes(libDup);
    expect(include.checked).toBe(false);
    expect(include.disabled || include.getAttribute('aria-disabled') === 'true').toBe(true);
    expect(override.checked).toBe(false);

    await click(override);
    const [includeOn] = checkboxes(rowEls()[0]);
    expect(includeOn.checked).toBe(true);
    expect(includeOn.disabled).toBe(false);
    expect(buttonByText('Import 2')).toBeTruthy();

    // Include still gates independently of the override.
    await click(includeOn);
    expect(buttonByText('Import 1')).toBeTruthy();
    await click(checkboxes(rowEls()[0])[0]);
    expect(buttonByText('Import 2')).toBeTruthy();

    await click(buttonByText('Import 2'));
    const [list, onDone, meta] = importItems.mock.calls[0];
    expect(list.map((g: Rec) => g.lines[0].val)).toEqual([0, 5]);
    expect(meta.imageCount).toBe(3);
    await act(async () => onDone(2));
    expect(show).toHaveBeenCalledWith('success', 'Imported 2, skipped 1');
    expect(rowEls()[0].textContent).toContain('Imported');
    expect(rowEls()[2].textContent).toContain('Ready');
  });

  it('routes document paste into the mounted batch queue and single drop to the default engine', async () => {
    const batchProcess = vi.fn(async () => result(gearParsed(7)));
    const batchEngine: OcrEngine = {
      process: batchProcess,
      rerunBox: vi.fn(async () => result(gearParsed(7))),
    };
    hoisted.process.mockResolvedValue(result(gearParsed(8)));
    // Payload copy by field name via proxy; structured fields real.
    const gradPage = new Proxy({
      ...t,
      gearUsageCount: 0,
      gearUsageLimit: 0,
      gearBuilds: [{ idx: 0, school: 'SchoolA', bowKind: '' }],
      gearBaseFields: [],
      gearDemoKit: [],
      gearPasteNames: [],
      gearNameToClass: [],
      gearSlotAliases: [],
      gearOcrAliases: [],
      gearDingyinLeft: [],
      gearVocabRules: maps.rules,
    } as Rec, {
      get: (target, prop) => {
        if (prop in target) return target[prop as string];
        return String(prop).includes('Template') ? '{n}' : String(prop);
      },
    });
    hoisted.queryData = {
      data: {
        gradPage,
        viewer: { user: { discordId: '1' } },
        myGearItems: [],
        myGearBuilds: [],
      },
      error: null,
      loading: false,
      refetch: vi.fn(),
    };
    await act(async () => {
      root.render(
        <GearLibrary mode="bench" unknownErrorText="Unknown" ocrEngine={batchEngine} />,
      );
    });
    await settle();
    // Batch queue is mounted (hidden) before the add panel opens.
    expect(container.querySelector('[data-testid="ocr-batch-drop"]')).not.toBeNull();
    expect(rowEls()).toHaveLength(0);

    const paste = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(paste, 'clipboardData', {
      value: {
        items: [{ type: 'image/png', getAsFile: () => imgFile('pasted') }],
      },
    });
    await act(async () => { document.body.dispatchEvent(paste); });
    await settle();
    expect(batchProcess).toHaveBeenCalledTimes(1);
    expect(hoisted.process).not.toHaveBeenCalled();
    expect(rowEls()).toHaveLength(1);
    expect(rowEls()[0].textContent).toContain('Ready');

    // Single-image drop zone recognizes through the default engine
    // and opens the single review.
    const singleDrop = container.querySelector('[data-testid="ocr-single-drop"]') as HTMLElement;
    expect(singleDrop.textContent).toContain('gearOcrDropText');
    const dropEvent = new Event('drop', { bubbles: true, cancelable: true });
    Object.defineProperty(dropEvent, 'dataTransfer', {
      value: { files: [imgFile('single')] },
    });
    await act(async () => { singleDrop.dispatchEvent(dropEvent); });
    await settle();
    expect(hoisted.process).toHaveBeenCalledTimes(1);
    expect(batchProcess).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain('gearOcrConfirmLabel');
  });
});
