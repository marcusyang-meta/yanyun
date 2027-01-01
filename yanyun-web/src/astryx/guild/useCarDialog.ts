import { useId, useLayoutEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { Rec } from './common';

type Cancellation =
  | { mode: 'withdraw'; slug: string; id: string }
  | { mode: 'reserved'; slug: string; id: string; kind: 'stop' | 'auto' };

type Target = Cancellation | { mode: 'create' } | {
  mode: 'self' | 'proxy';
  slug: string;
  id: string;
  seat: number;
} | { mode: 'invite'; slug: string; id: string; seat: number }
  | { mode: 'detail'; slug: string; id: string; action: DetailAction }
  | { mode: 'delete-report'; slug: string; id: string; encounterId: string }
  | { mode: 'remove'; slug: string; id: string; seat: number };

export type DetailAction = 'leave' | 'edit' | 'complete' | 'disband'
  | 'template' | 'merge' | 'clone' | 'recurrence' | 'nudge' | 'recap';

// Bind an async result to both the mounted component and history entry.
// A dismissed clone dialog can unmount while the car stays visible.
export function useCurrentCarVisit() {
  const { key } = useLocation();
  // Forward can reuse a location key after Back. It is a new visit.
  const visit = useMemo(() => ({ active: false }), [key]);
  useLayoutEffect(() => {
    visit.active = true;
    return () => { visit.active = false; };
  }, [visit]);
  return () => visit.active;
}

// Only an opaque marker enters history. The original request and the
// conflicting squad name belong to the mounted form, never to the URL
// or a history snapshot. Forward can display a warning but cannot submit.
export function useWeekWarning<T>() {
  const id = useId();
  const location = useLocation();
  const navigate = useNavigate();
  const isCurrent = useCurrentCarVisit();
  const [payload, setPayload] = useState<T>();
  const visible = location.state?.weekWarning === id;
  const open = (value: T) => {
    if (!isCurrent()) return;
    setPayload(value);
    navigate(location, { state: { ...location.state, weekWarning: id } });
  };
  const close = () => {
    if (visible && isCurrent()) navigate(-1);
  };
  return { value: visible ? payload : undefined, open, close, clear: () => setPayload(undefined) };
}

// Store the entry point only. Reopening an entry must use the live car
// and a fresh form, never a roster member, answers or a pending mutation.
export function useCarDialog() {
  const location = useLocation();
  const navigate = useNavigate();
  const target: Target | undefined = location.state?.carDialog;
  const isCurrent = useCurrentCarVisit();

  const open = (next: Target) => navigate(location, {
    state: { ...location.state, carDialog: { ...next, originKey: location.key } },
  });
  const close = () => {
    // The user may already have gone Back while a mutation was in flight.
    const nested = location.state?.weekWarning && (target?.mode === 'invite' || target?.mode === 'self' || target?.mode === 'proxy');
    if (target && isCurrent()) navigate(nested ? -2 : -1);
  };
  const signup = target && (target.mode === 'proxy' || target.mode === 'self') ? target : null;
  const matches = (slug: string, car: Rec) => {
    if (!signup) return false;
    const action = signup.mode === 'proxy' ? car.proxyAction : car.joinAction;
    return signup.slug === slug && signup.id === car.id && action?.seatIndex === signup.seat;
  };
  return { target, signup, open, close, matches, isCurrent };
}
