import { expect, it } from 'vitest';
import { capacityLabel, initialSelection, publicDungeons, publicRideFields, rideDescription, suggestedTitle } from '../../packages/lobbyRide';

const text = {
  formTypeLabel: '类型', formTypeTalentLabel: '天赋组队', formTypeRaceLabel: '竞速报名', formTypeExploreLabel: '联机探索',
  formDungeonLabel: '副本', formDungeonNoneLabel: '不限', formSizeLabel: '人数', formSizeOptionTemplate: '{n} 人',
  formHintTalent: '天赋', formHintRace: '竞速', formHintExplore: '探索', formHintDungeonTemplate: '{name} {max}人',
  formCapacityTemplate: '{max} 人（{hint}）', formCancelLabel: '取消', formTitleTemplate: '{nickname}的{type}车队',
  typeShortTalent: '天赋', typeShortRace: '竞速', typeShortCoopExplore: '联机探索',
};
const [small, large] = publicDungeons({
  current: [{ id: '1', name: '山林', size: 5 }, { id: '3', name: '隐藏', size: 20 }],
  past: [{ id: '2', name: '长夜', size: 10 }],
});

it('derives public capacities from the selected dungeon or ride type', () => {
  const race = { ...initialSelection, rideType: 'RACE' as const };
  expect(capacityLabel({ ...race, dungeon: small }, text)).toBe('5 人（山林 5人）');
  expect(publicRideFields(initialSelection)).toEqual({ rideType: 'TALENT', capacity: 5 });
  expect(publicRideFields(race)).toEqual({ rideType: 'RACE', capacity: 10 });
  expect(publicRideFields({ ...race, dungeon: small })).toEqual({ rideType: 'RACE', dungeonId: '1', capacity: 5 });
  expect(publicRideFields({ ...initialSelection, dungeon: large })).toEqual({ rideType: 'TALENT', dungeonId: '2', capacity: 10 });
});

it('never sends a previous dungeon when exploring', () => {
  for (const partySize of [5, 10] as const) {
    const input = publicRideFields({ rideType: 'EXPLORE', dungeon: small, partySize });
    expect(input).toEqual({ rideType: 'EXPLORE', capacity: partySize });
    expect(input).not.toHaveProperty('dungeonId');
  }
});

it('keeps legacy cards untyped and safely handles unlisted dungeons', () => {
  expect(publicDungeons({ current: [{ id: '3', name: '隐藏', size: 20 }], past: [] })).toEqual([]);
  const catalog = { lobbyForm: text, dexPage: { current: [small], past: [large] } };
  expect(rideDescription({ rideType: null }, catalog)).toBe('');
  expect(rideDescription({ rideType: 'RACE', dungeonId: '2' }, catalog)).toBe('竞速报名 · 长夜');
  expect(rideDescription({ rideType: 'TALENT', dungeonId: '99' }, catalog)).toBe('天赋组队');
  expect(suggestedTitle(' 归舟 ', 'TALENT', text)).toBe('归舟的天赋车队');
  expect(suggestedTitle('', 'RACE', text)).toBe('');
});
