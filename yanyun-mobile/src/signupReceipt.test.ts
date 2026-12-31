import { afterEach, expect, it, vi } from 'vitest';
import { checkSeat, readSeat, receiptLine } from './signupReceipt';

afterEach(() => vi.unstubAllGlobals());

const car = { id: '7', title: 'Run', startDateText: '04/01', startClockText: '18:00' };

it('formats the booked member, school and local departure without empty separators', () => {
  expect(receiptLine(car, 'School', 'Member')).toBe('Member · Run · School · 04/01 · 18:00');
  expect(receiptLine({ ...car, startDateText: '', startClockText: '' })).toBe('Run');
});

it('rechecks the exact seat after a lost response without retrying the mutation', async () => {
  const response = (viewerSeated: boolean) => ({
    json: async () => ({ data: { viewer: { guild: { grouping: {
      seatToastJoined: 'Joined', grouping: { ...car, viewerSeated },
    } } } } }),
  });
  const fetch = vi.fn().mockResolvedValueOnce(response(true)).mockResolvedValueOnce(response(false))
    .mockRejectedValueOnce(new Error('offline'));
  vi.stubGlobal('fetch', fetch);
  expect(await readSeat('guild', car.id)).toMatchObject({ ...car, label: 'Joined' });
  expect(await checkSeat('guild', car.id)).toBe(false);
  expect(await checkSeat('guild', car.id)).toBeNull();
  expect(fetch).toHaveBeenCalledTimes(3);
  for (const [, request] of fetch.mock.calls) {
    expect(JSON.parse(request.body)).toMatchObject({
      query: expect.stringMatching(/^query documentsSeatReceiptQuery/),
      variables: { slug: 'guild', id: car.id },
    });
  }
});
