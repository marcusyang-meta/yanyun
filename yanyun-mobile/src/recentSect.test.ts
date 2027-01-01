import { expect, it, vi } from 'vitest';
import { recentSect, rememberSect } from './recentSect';

const storage = vi.hoisted(() => new Map<string, string>());
vi.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
vi.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => storage.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => storage.set(key, value),
}));

it('remembers only the latest sect for each account on a shared device', async () => {
  await rememberSect('42', 'blade');
  expect(await recentSect('7')).toBeNull();
  await rememberSect('7', 'spear');
  await rememberSect('42', 'bow');
  expect(await recentSect('42')).toBe('bow');
  expect(await recentSect('7')).toBe('spear');
});
