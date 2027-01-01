// Only the public dex determines capacity. Guild-specific settings are private.
export const rideTypes = ['TALENT', 'RACE', 'EXPLORE'] as const;
export type RideType = typeof rideTypes[number];
type Dungeon = { id: string; name: string; size: number };
export type PublicDex = { current: readonly Dungeon[]; past: readonly Dungeon[] };
export type LobbyDungeon = Dungeon & { size: 5 | 10 };

export function publicDungeons(dex?: PublicDex | null) {
  return dex ? [...dex.current, ...dex.past].filter((d): d is LobbyDungeon => d.size === 5 || d.size === 10) : [];
}

export type RideSelection = {
  rideType: RideType;
  dungeon?: LobbyDungeon;
  partySize: 5 | 10;
};
export const initialSelection: RideSelection = { rideType: 'TALENT', partySize: 5 };

export function publicRideFields({ rideType, dungeon, partySize }: RideSelection) {
  if (rideType === 'EXPLORE') return { rideType, capacity: partySize };
  if (dungeon) return { rideType, dungeonId: dungeon.id, capacity: dungeon.size };
  return { rideType, capacity: rideType === 'TALENT' ? 5 : 10 };
}

export type LobbyCopy = {
  formTypeLabel: string;
  formTypeTalentLabel: string;
  formTypeRaceLabel: string;
  formTypeExploreLabel: string;
  formDungeonLabel: string;
  formDungeonNoneLabel: string;
  formSizeLabel: string;
  formSizeOptionTemplate: string;
  formHintTalent: string;
  formHintRace: string;
  formHintExplore: string;
  formHintDungeonTemplate: string;
  formCapacityTemplate: string;
  formCancelLabel: string;
  formTitleTemplate: string;
  typeShortTalent: string;
  typeShortRace: string;
  typeShortCoopExplore: string;
};

export type LobbyCatalog = { lobbyForm: LobbyCopy; dexPage: PublicDex };

export function rideTypeLabel(type: RideType, text: LobbyCopy) {
  return { TALENT: text.formTypeTalentLabel, RACE: text.formTypeRaceLabel, EXPLORE: text.formTypeExploreLabel }[type];
}

export function capacityLabel(selection: RideSelection, text: LobbyCopy) {
  const { capacity, rideType } = publicRideFields(selection);
  const max = String(capacity);
  const dungeon = selection.dungeon;
  const hint = rideType === 'EXPLORE' ? text.formHintExplore
    : dungeon ? text.formHintDungeonTemplate.replace('{max}', max).replace('{name}', () => dungeon.name)
    : rideType === 'TALENT' ? text.formHintTalent : text.formHintRace;
  return text.formCapacityTemplate.replace('{max}', max).replace('{hint}', () => hint);
}

export function suggestedTitle(nickname: string, type: RideType, text?: LobbyCopy) {
  if (!text || !nickname.trim()) return '';
  const short = { TALENT: text.typeShortTalent, RACE: text.typeShortRace, EXPLORE: text.typeShortCoopExplore }[type];
  return text.formTitleTemplate.replace(/\{(nickname|type)\}/g, (_, key) => key === 'nickname' ? nickname.trim() : short);
}

export function rideDescription(
  ride: { rideType?: string | null; dungeonId?: string | null }, catalog?: LobbyCatalog | null,
) {
  const type = rideTypes.find(value => value === ride.rideType);
  if (!type || !catalog) return '';
  const { current, past } = catalog.dexPage;
  const match = (d: Dungeon) => d.id === ride.dungeonId;
  const dungeon = type !== 'EXPLORE' && ride.dungeonId && (current.find(match) ?? past.find(match));
  return [rideTypeLabel(type, catalog.lobbyForm), dungeon && dungeon.name].filter(Boolean).join(' · ');
}
