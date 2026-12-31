import { fetchQuery } from 'relay-runtime';
import { relayEnvironment } from './relay';
import { SeatReceiptQuery } from './documents';
import type { documentsSeatReceiptQuery } from './__generated__/documentsSeatReceiptQuery.graphql';

export async function checkSeat(slug: string, id: string) {
  try {
    const data = await fetchQuery<documentsSeatReceiptQuery>(
      relayEnvironment, SeatReceiptQuery, { slug, id }, { fetchPolicy: 'network-only' },
    ).toPromise();
    const page = data?.viewer?.guild?.grouping;
    const car = page?.grouping;
    if (!page || !car || car.id !== id) return null;
    return car.viewerSeated ? { ...car, label: page.seatToastJoined } : false;
  } catch {
    // A failed verification must never trigger a second write.
    return null;
  }
}

export async function readSeat(slug: string, id: string) {
  return (await checkSeat(slug, id)) || null;
}

type Car = { title: string; startDateText: string; startClockText: string };

export function receiptLine(car?: Car | null, weapon?: string | null, member?: string) {
  return [member, car?.title, weapon, car?.startDateText, car?.startClockText].filter(Boolean).join(' · ');
}
