import { expect, it, vi } from 'vitest';
import { invalidatePushSession, ensurePushRegistration, startPushSession, unregisterCurrentPushToken } from './push';

const mocks = vi.hoisted(() => ({
  register: vi.fn(), unregister: vi.fn(), remove: vi.fn(), token: vi.fn(),
}));
vi.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
vi.mock('expo-constants', () => ({ default: {} }));
vi.mock('expo-router', () => ({ router: {} }));
vi.mock('expo-notifications', () => ({
  setNotificationHandler: vi.fn(), getPermissionsAsync: async () => ({ status: 'granted' }),
  getExpoPushTokenAsync: mocks.token, addPushTokenListener: () => ({ remove: mocks.remove }),
}));
vi.mock('./api', () => ({ registerPushTokenRemote: mocks.register, unregisterPushTokenRemote: mocks.unregister }));

it('ignores token results after logout and detaches rotation listeners', async () => {
  let resolve!: (value: { data: string }) => void;
  mocks.token.mockReturnValueOnce(new Promise(done => { resolve = done; }));
  const pending = startPushSession('a');
  await vi.waitFor(() => expect(mocks.token).toHaveBeenCalled());
  await unregisterCurrentPushToken();
  resolve({ data: 'old' });
  await pending;
  expect(mocks.register).not.toHaveBeenCalled();

  mocks.token.mockResolvedValue({ data: 'fresh' });
  mocks.register.mockResolvedValue({ ok: true });
  await startPushSession('a');
  await unregisterCurrentPushToken();
  await ensurePushRegistration();
  expect(mocks.remove).toHaveBeenCalledOnce();
  expect(mocks.register).toHaveBeenCalledOnce();
  expect(mocks.unregister).toHaveBeenCalledWith('fresh');
});

it('unregisters a token when the registration response races logout', async () => {
  let resolve!: (value: { ok: boolean }) => void;
  mocks.token.mockResolvedValue({ data: 'late' });
  mocks.register.mockReturnValueOnce(new Promise(done => { resolve = done; }));
  const start = startPushSession('a');
  await vi.waitFor(() => expect(mocks.register).toHaveBeenCalledWith('late', 'ios'));
  const stop = unregisterCurrentPushToken();
  resolve({ ok: true });
  await Promise.all([start, stop]);
  expect(mocks.unregister).toHaveBeenCalledWith('late');
});

it('reclaims the same installation on account changes, expiry and failed logout', async () => {
  mocks.register.mockClear().mockResolvedValue({ ok: true });
  mocks.token.mockResolvedValue({ data: 'shared' });
  await startPushSession('a');
  await startPushSession('a');
  expect(mocks.register).toHaveBeenCalledOnce();
  await startPushSession('b');
  expect(mocks.register).toHaveBeenCalledTimes(2);
  invalidatePushSession();
  await ensurePushRegistration();
  await startPushSession('b');
  expect(mocks.register).toHaveBeenCalledTimes(3);
  mocks.unregister.mockRejectedValueOnce(new Error('offline'));
  await unregisterCurrentPushToken();
  await startPushSession('a');
  expect(mocks.register).toHaveBeenCalledTimes(4);
  invalidatePushSession();
});
