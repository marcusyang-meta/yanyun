import { capacityLabel, publicDungeons, rideTypeLabel, rideTypes, type LobbyCatalog, type RideSelection } from '../../../packages/lobbyRide';
import { fill } from '../lib/format';

export function LobbyRidePicker({ catalog, selection, onChange, busy }: {
  catalog: LobbyCatalog;
  selection: RideSelection;
  onChange: (value: RideSelection) => void;
  busy: boolean;
}) {
  const text = catalog.lobbyForm;
  const dungeons = publicDungeons(catalog.dexPage);
  const size = (n: number) => fill(text.formSizeOptionTemplate, { n });
  return <>
    <fieldset className="lobby-choice" disabled={busy}>
      <legend>{text.formTypeLabel}</legend>
      <div>
        {rideTypes.map(rideType => (
          <label key={rideType}>
            <input type="radio" name="rideType" value={rideType} checked={selection.rideType === rideType}
              onChange={() => onChange({ ...selection, rideType })} />
            {rideTypeLabel(rideType, text)}
          </label>
        ))}
      </div>
    </fieldset>
    {selection.rideType === 'EXPLORE' ? (
      <fieldset className="lobby-choice" disabled={busy}>
        <legend>{text.formSizeLabel}</legend>
        <div>
          {([5, 10] as const).map(partySize => (
            <label key={partySize}>
              <input type="radio" name="partySize" value={partySize} checked={selection.partySize === partySize}
                onChange={() => onChange({ ...selection, partySize })} />
              {size(partySize)}
            </label>
          ))}
        </div>
      </fieldset>
    ) : (
      <label>{text.formDungeonLabel}
        <select name="dungeonId" disabled={busy} value={selection.dungeon?.id ?? ''}
          onChange={event => onChange({ ...selection, dungeon: dungeons.find(d => d.id === event.target.value) })}>
          <option value="">{text.formDungeonNoneLabel}</option>
          {dungeons.map(d => <option key={d.id} value={d.id}>{d.name} · {size(d.size)}</option>)}
        </select>
      </label>
    )}
    <span aria-live="polite">{capacityLabel(selection, text)}</span>
  </>;
}
