import { expect, it } from 'vitest';
import { fillRateText, registrationChange } from '../../../../packages/guildStats';

const week = { isCurrent: true, participantCount: 5, filledSeats: 7, totalSeats: 10, fillRate: 0.7 };
const prior = { ...week, isCurrent: false, participantCount: 4, filledSeats: 8 };

it('counts signed changes in distinct members and booked seats separately', () => {
  expect(registrationChange([week, prior])).toEqual({ people: '+1', seats: '-1' });
  expect(registrationChange([week, { ...week, isCurrent: false }])).toEqual({ people: '0', seats: '0' });
});

it('skips comparisons without a current and prior week', () => {
  expect(registrationChange([])).toBeNull();
  expect(registrationChange([week])).toBeNull();
  expect(registrationChange([prior, week])).toBeNull();
});

it('distinguishes an empty car from a week with no capacity', () => {
  expect(fillRateText(week)).toBe('70%');
  expect(fillRateText({ ...week, filledSeats: 0, fillRate: 0 })).toBe('0%');
  expect(fillRateText({ ...week, totalSeats: 0 })).toBe('—');
});
