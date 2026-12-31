import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchViewer } from './api';
import { UpdateRequiredError } from './updateRequired';

afterEach(() => { vi.unstubAllGlobals(); });

describe('session bootstrap', () => {
  it('reports an upgrade before the viewer is available', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({
      json: async () => ({ errors: [{ message: 'Upgrade', extensions: { code: 'UPDATE_REQUIRED' } }] }),
    })));
    await expect(fetchViewer()).rejects.toBeInstanceOf(UpdateRequiredError);
  });
  it('does not turn transport failures into anonymous viewers', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    await expect(fetchViewer()).rejects.toThrow('offline');
  });
});
