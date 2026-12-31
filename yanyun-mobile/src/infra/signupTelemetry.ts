// Process-local diagnostics. Never persist or transmit responses, identifiers or answers.
export type SignupEntry = 'home' | 'guild' | 'detail' | 'form' | 'proxy';
type Result = {
  ok: boolean;
  errorCode?: string | null;
  seats?: readonly { mine?: boolean }[] | null;
};

export function createSignupTelemetry(now = () => performance.now()) {
  const entries = new Map<SignupEntry, {
    attempts: number; accepted: number; missingAnswers: number; uncertain: number;
    seatChecks: number; missingSeat: number; timings: number[];
  }>();
  async function measure<T extends Result>(entry: SignupEntry, submit: () => Promise<T>) {
    const row = entries.get(entry) ?? {
      attempts: 0, accepted: 0, missingAnswers: 0, uncertain: 0,
      seatChecks: 0, missingSeat: 0, timings: [] as number[],
    };
    entries.set(entry, row);
    row.attempts++;
    const start = now();
    try {
      const result = await submit();
      if (result.ok) {
        row.accepted++;
        row.timings.push(Math.max(0, Math.round(now() - start)));
        if (row.timings.length > 100) row.timings.shift();
        if (entry !== 'proxy' && result.seats) {
          row.seatChecks++;
          if (!result.seats.some(seat => seat.mine)) row.missingSeat++;
        }
      } else if (result.errorCode === 'signupAnswerRequired') {
        row.missingAnswers++;
      }
      return result;
    } catch (error) {
      row.uncertain++;
      throw error;
    }
  }
  function snapshot() {
    return Array.from(entries, ([entry, { timings, ...counts }]) => {
      const samples = [...timings].sort((a, b) => a - b);
      const percentile = (p: number) => samples[Math.ceil(samples.length * p) - 1] ?? null;
      return { entry, ...counts, samples: samples.length, p50Ms: percentile(0.5), p90Ms: percentile(0.9) };
    });
  }
  return { measure, snapshot };
}

export const signupTelemetry = createSignupTelemetry();
