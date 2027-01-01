import { useLayoutEffect, useRef } from 'react';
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
} | { mode: 'invite'; slug: string; id: string; seat: number };

// Bind an async result to both the mounted component and history entry.
// A dismissed clone dialog can unmount while the car stays visible.
export function useCurrentCarVisit() {
  const { key } = useLocation();
  const active = useRef<string | null>(null);
  useLayoutEffect(() => {
    active.current = key;
    return () => { active.current = null; };
  }, [key]);
  return () => active.current === key;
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
    if (target && isCurrent()) navigate(-1);
  };
  const signup = target && (target.mode === 'proxy' || target.mode === 'self') ? target : null;
  const matches = (slug: string, car: Rec) => {
    if (!signup) return false;
    const action = signup.mode === 'proxy' ? car.proxyAction : car.joinAction;
    return signup.slug === slug && signup.id === car.id && action?.seatIndex === signup.seat;
  };
  return { target, signup, open, close, matches, isCurrent };
}
