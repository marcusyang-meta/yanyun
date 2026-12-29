import { describe, expect, it, vi } from 'vitest';
import {
  UpdateRequiredError,
  checkAndApplyUpdate,
  isUpdateRequiredError,
  updateRequiredErrorFromPayload,
  type UpdatesLike,
} from './updateRequired';

// Force-update contract: the server answers stale documents and
// below-floor blocks versions with a single UPDATE_REQUIRED GraphQL
// error (backend domains/platform/force-update.ts). relay.ts turns
// that payload into UpdateRequiredError; AsyncBoundary renders the
// update screen and its button runs checkAndApplyUpdate.

describe('updateRequiredErrorFromPayload', () => {
  it('extracts the server message from an UPDATE_REQUIRED payload', () => {
    const err = updateRequiredErrorFromPayload({
      errors: [{
        message: '版本太旧，请更新到最新版后重试（关闭 App 重新打开即可获取更新）',
        extensions: { code: 'UPDATE_REQUIRED' },
      }],
    });
    expect(err).toBeInstanceOf(UpdateRequiredError);
    expect(err?.message).toContain('版本太旧');
    expect(isUpdateRequiredError(err)).toBe(true);
  });

  it('ignores data payloads and other errors', () => {
    expect(updateRequiredErrorFromPayload({ data: { viewer: {} } })).toBeNull();
    expect(updateRequiredErrorFromPayload({
      errors: [{ message: '百业不存在', extensions: { code: 'INTERNAL_SERVER_ERROR' } }],
    })).toBeNull();
    expect(updateRequiredErrorFromPayload(null)).toBeNull();
    expect(updateRequiredErrorFromPayload([{ errors: [] }])).toBeNull();
  });

  it('recognizes the structural shape across module instances', () => {
    const dup = Object.assign(new Error('版本太旧'), {
      name: 'UpdateRequiredError',
      code: 'UPDATE_REQUIRED',
    });
    expect(isUpdateRequiredError(dup)).toBe(true);
    expect(isUpdateRequiredError(new Error('版本太旧'))).toBe(false);
  });
});

function fakeUpdates(overrides: Partial<UpdatesLike>): UpdatesLike {
  return {
    isEnabled: true,
    checkForUpdateAsync: vi.fn(async () => ({ isAvailable: true })),
    fetchUpdateAsync: vi.fn(async () => ({ isNew: true })),
    reloadAsync: vi.fn(async () => undefined),
    ...overrides,
  };
}

describe('checkAndApplyUpdate', () => {
  it('checks, fetches, and reloads when an update is available', async () => {
    const updates = fakeUpdates({});
    await expect(checkAndApplyUpdate(updates)).resolves.toBe('reloading');
    expect(updates.checkForUpdateAsync).toHaveBeenCalledOnce();
    expect(updates.fetchUpdateAsync).toHaveBeenCalledOnce();
    expect(updates.reloadAsync).toHaveBeenCalledOnce();
  });

  it('reports unavailable when updates are disabled (dev / Expo Go)', async () => {
    const updates = fakeUpdates({ isEnabled: false });
    await expect(checkAndApplyUpdate(updates)).resolves.toBe('unavailable');
    expect(updates.checkForUpdateAsync).not.toHaveBeenCalled();
  });

  it('reports unavailable when no update is published yet', async () => {
    const updates = fakeUpdates({
      checkForUpdateAsync: vi.fn(async () => ({ isAvailable: false })),
    });
    await expect(checkAndApplyUpdate(updates)).resolves.toBe('unavailable');
    expect(updates.fetchUpdateAsync).not.toHaveBeenCalled();
    expect(updates.reloadAsync).not.toHaveBeenCalled();
  });

  it('reports unavailable when the fetched update is not new', async () => {
    const updates = fakeUpdates({
      fetchUpdateAsync: vi.fn(async () => ({ isNew: false })),
    });
    await expect(checkAndApplyUpdate(updates)).resolves.toBe('unavailable');
    expect(updates.reloadAsync).not.toHaveBeenCalled();
  });

  it('reports unavailable instead of throwing on update errors', async () => {
    const updates = fakeUpdates({
      checkForUpdateAsync: vi.fn(async () => { throw new Error('network'); }),
    });
    await expect(checkAndApplyUpdate(updates)).resolves.toBe('unavailable');
  });
});
