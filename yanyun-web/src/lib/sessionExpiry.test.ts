import { describe, expect, it, vi } from 'vitest';
import {
  emitSessionExpired, onSessionExpired, payloadHasLoginRequired,
} from './sessionExpiry';

describe('payloadHasLoginRequired', () => {
  it('finds the code nested in a mutation payload', () => {
    expect(payloadHasLoginRequired({
      joinGrouping: { ok: false, error: 'x', errorCode: 'loginRequired', seats: [] },
    })).toBe(true);
  });

  it('finds the short variant inside arrays', () => {
    expect(payloadHasLoginRequired({
      results: [{ ok: true, errorCode: null }, { ok: false, errorCode: 'loginRequiredShort' }],
    })).toBe(true);
  });

  it('ignores other codes, copy text and empty payloads', () => {
    expect(payloadHasLoginRequired({
      joinGrouping: { ok: false, errorCode: 'alreadyBookedThisWeek' },
    })).toBe(false);
    // The localized error text is copy, not a signal: only the
    // stable code counts, so a member named loginRequired in a
    // roster cannot trip the prompt.
    expect(payloadHasLoginRequired({ seats: [{ nickname: 'loginRequired' }] })).toBe(false);
    expect(payloadHasLoginRequired(null)).toBe(false);
    expect(payloadHasLoginRequired({ viewer: { user: null } })).toBe(false);
  });
});

describe('session expiry signal', () => {
  it('notifies subscribers until they unsubscribe', () => {
    const listener = vi.fn();
    const off = onSessionExpired(listener);
    emitSessionExpired();
    expect(listener).toHaveBeenCalledTimes(1);
    off();
    emitSessionExpired();
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
