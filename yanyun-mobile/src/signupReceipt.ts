import { fetchQuery } from 'relay-runtime';
import { relayEnvironment } from './relay';
import { SeatReceiptQuery } from './documents';
import type { documentsSeatReceiptQuery } from './__generated__/documentsSeatReceiptQuery.graphql';

export async function readSeat(slug: string, id: string) {
  try {
    const data = await fetchQuery<documentsSeatReceiptQuery>(
      relayEnvironment, SeatReceiptQuery, { slug, id }, { fetchPolicy: 'network-only' },
    ).toPromise();
    const page = data?.viewer?.guild?.grouping;
    const car = page?.grouping;
    return page && car?.viewerSeated && car.id === id ? { ...car, label: page.seatToastJoined } : null;
  } catch {
    // A failed verification must never trigger a second write.
    return null;
  }
}

type Car = { title: string; startDateText: string; startClockText: string };

export function receiptLine(car?: Car | null, weapon?: string | null, member?: string) {
  return [member, car?.title, weapon, car?.startDateText, car?.startClockText].filter(Boolean).join(' · ');
}
