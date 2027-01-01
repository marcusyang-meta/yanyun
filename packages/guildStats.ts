// Guild stats returns consecutive weeks, newest first, including empty weeks.
type Week = {
  isCurrent: boolean;
  participantCount: number;
  filledSeats: number;
  totalSeats: number;
  fillRate: number;
};

export function fillRateText(week: Week) {
  return week.totalSeats > 0 ? Math.round(week.fillRate * 100) + '%' : '—';
}

function signed(delta: number) {
  return delta > 0 ? '+' + delta : String(delta);
}

export function registrationChange(weeks: readonly Week[]) {
  const [current, previous] = weeks;
  if (!current?.isCurrent || !previous || previous.isCurrent) return null;
  return {
    people: signed(current.participantCount - previous.participantCount),
    seats: signed(current.filledSeats - previous.filledSeats),
  };
}
