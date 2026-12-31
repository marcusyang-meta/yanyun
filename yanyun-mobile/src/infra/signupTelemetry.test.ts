import { expect, it } from 'vitest';
import { createSignupTelemetry } from './signupTelemetry';

it('separates rejected and uncertain submissions without retaining payloads', async () => {
  const metrics = createSignupTelemetry();
  const result = { ok: false, errorCode: 'signupAnswerRequired', error: 'private' };
  expect(await metrics.measure('home', async () => result)).toBe(result);
  await expect(metrics.measure('home', async () => { throw Error('timeout'); })).rejects.toThrow('timeout');
  expect(metrics.snapshot()).toEqual([{ entry: 'home', attempts: 2, accepted: 0, missingAnswers: 1,
    uncertain: 1, seatChecks: 0, missingSeat: 0, samples: 0, p50Ms: null, p90Ms: null }]);
});

it('bounds latency samples and excludes proxy seats from owner checks', async () => {
  let now = 0;
  const metrics = createSignupTelemetry(() => now);
  for (let i = 0; i <= 100; i++) {
    await metrics.measure('guild', async () => {
      now += i;
      return { ok: true, seats: [{ mine: i !== 0 }] };
    });
  }
  await metrics.measure('proxy', async () => ({ ok: true, seats: [{ mine: false }] }));
  expect(metrics.snapshot()[0]).toMatchObject({ accepted: 101, seatChecks: 101, missingSeat: 1,
    samples: 100, p50Ms: 50, p90Ms: 90 });
  expect(metrics.snapshot()[1]).toMatchObject({ accepted: 1, seatChecks: 0, missingSeat: 0 });
});
