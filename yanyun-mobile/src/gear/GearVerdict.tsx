import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { modernAvatarTones } from '@yanyun/theme';
import { useAppearance, useStyles } from '../appearance';
import type { Palette } from '../theme';

// Gear verdict badge (modern register; the ink-gold seal, jade
// pendant and gold dust are retired with the UI unify). Verdicts
// are decided server-side and supplied via gearEvals[].verdict;
// this module is visuals only. Copy (heirloom/dud labels) comes
// from the backend, passed in by the caller. The celebration
// confetti keeps the old burst mechanics in avatar-tone colors.

export function VerdictBadge({ verdict, heirloomLabel, dudLabel }: {
  verdict?: string | null;
  heirloomLabel: string;
  dudLabel: string;
}) {
  const s = useStyles(createStyles);
  if (verdict === 'heirloom') {
    return (
      <View style={s.heirloom}>
        <Text style={s.heirloomText}>{heirloomLabel}</Text>
      </View>
    );
  }
  if (verdict === 'dud') {
    return (
      <View style={s.dud}>
        <Text style={s.dudText}>{dudLabel}</Text>
      </View>
    );
  }
  return null;
}

type Particle = {
  dx: number; dy: number; size: number; color: string; rot: number; dur: number;
};
type Burst = { id: number; cx: number; cy: number; parts: Particle[] };

const burstListeners = new Set<(b: Burst) => void>();
let burstId = 1;
let burstColors: string[] = modernAvatarTones.light.map((t) => t.fg);

export function celebrationBurst(cx: number, cy: number, count = 24, spread = 90): void {
  const parts: Particle[] = [];
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const dist = (0.3 + Math.random() * 0.7) * spread;
    parts.push({
      dx: Math.cos(ang) * dist,
      dy: Math.sin(ang) * dist * 0.7 + spread * 0.55,
      size: 2 + Math.random() * 3.6,
      color: burstColors[i % burstColors.length],
      rot: Math.round(Math.random() * 260 - 130),
      dur: Math.round(560 + Math.random() * 300),
    });
  }
  const b: Burst = { id: burstId++, cx, cy, parts };
  burstListeners.forEach((f) => f(b));
}

function ConfettiParticle({ cx, cy, p }: { cx: number; cy: number; p: Particle }) {
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(t, {
      toValue: 1, duration: p.dur, easing: Easing.bezier(0.17, 0.67, 0.35, 1), useNativeDriver: true,
    }).start();
  }, [t, p.dur]);
  const translateX = t.interpolate({ inputRange: [0, 1], outputRange: [0, p.dx] });
  const translateY = t.interpolate({ inputRange: [0, 1], outputRange: [0, p.dy] });
  const rotate = t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.rot}deg`] });
  const opacity = t.interpolate({ inputRange: [0, 0.75, 1], outputRange: [1, 1, 0] });
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute', left: cx - p.size / 2, top: cy - p.size / 2,
        width: p.size, height: p.size, borderRadius: p.size / 2,
        backgroundColor: p.color, opacity,
        transform: [{ translateX }, { translateY }, { rotate }],
      }}
    />
  );
}

// Confetti host: mounted at the root of screens using verdict
// badges (absolute, full-screen, touch-through). Also publishes
// the showing mode's tone colors for bursts.
export function ConfettiHost() {
  const { mode } = useAppearance();
  const [bursts, setBursts] = useState<Burst[]>([]);
  useEffect(() => {
    burstColors = modernAvatarTones[mode].map((t) => t.fg);
  }, [mode]);
  useEffect(() => {
    const fn = (b: Burst) => {
      setBursts((prev) => [...prev.slice(-5), b]);
      setTimeout(() => setBursts((prev) => prev.filter((x) => x.id !== b.id)), 1100);
    };
    burstListeners.add(fn);
    return () => { burstListeners.delete(fn); };
  }, []);
  if (!bursts.length) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {bursts.map((b) => (
        <View key={b.id} pointerEvents="none" style={StyleSheet.absoluteFill}>
          {b.parts.map((p, i) => (
            <ConfettiParticle key={i} cx={b.cx} cy={b.cy} p={p} />
          ))}
        </View>
      ))}
    </View>
  );
}

/* Celebration burst: 110 + 50 particles from the score */
export function fireHeirloomCelebrationAt(cx: number, cy: number): void {
  celebrationBurst(cx, cy, 110, 300);
  celebrationBurst(cx, cy, 50, 170);
}

/* Full-set celebration state machine (same semantics as before) */
export type HeirloomParty = {
  readonly complete: boolean;
  readonly fires: number;
  check: (completeNow: boolean, fire: () => void) => boolean;
};

export function createHeirloomParty(): HeirloomParty {
  const st = { complete: false, fires: 0 };
  return {
    get complete() { return st.complete; },
    get fires() { return st.fires; },
    check(completeNow: boolean, fire: () => void) {
      const shouldFire = completeNow && !st.complete;
      st.complete = completeNow;
      if (shouldFire) {
        st.fires++;
        setTimeout(fire, 400);
      }
      return shouldFire;
    },
  };
}

const createStyles = (theme: Palette) => StyleSheet.create({
  heirloom: {
    backgroundColor: theme.accent,
    borderRadius: 999,
    paddingVertical: 3, paddingHorizontal: 10,
  },
  heirloomText: {
    fontWeight: '700', fontSize: 12.5, color: theme.onAccent,
  },
  dud: {
    backgroundColor: theme.mutedBg,
    borderRadius: 999,
    paddingVertical: 3, paddingHorizontal: 10,
  },
  dudText: {
    fontWeight: '600', fontSize: 12.5, color: theme.textSecondary,
  },
});
