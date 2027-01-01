import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { capacityLabel, publicDungeons, rideTypeLabel, rideTypes, type LobbyCatalog, type RideSelection } from '../../../packages/lobbyRide';
import { useStyles } from '../appearance';
import type { Palette } from '../theme';

export default function LobbyRidePicker({ catalog, selection, onChange, busy }: {
  catalog: LobbyCatalog;
  selection: RideSelection;
  onChange: (value: RideSelection) => void;
  busy: boolean;
}) {
  const s = useStyles(styles);
  const [expanded, setExpanded] = useState(false);
  const text = catalog.lobbyForm;
  const size = (n: number) => text.formSizeOptionTemplate.replace('{n}', String(n));
  const choice = (key: string, label: string, checked: boolean, next: RideSelection) => (
    <Pressable key={key} accessibilityRole="radio" accessibilityState={{ checked }} disabled={busy}
      onPress={() => { setExpanded(false); onChange(next); }} style={[s.option, checked && s.active]}>
      <Text style={[s.label, checked && s.selected]}>{label}</Text>
    </Pressable>
  );
  return <>
    <Text style={s.label}>{text.formTypeLabel}</Text>
    <View style={s.options} accessibilityRole="radiogroup" accessibilityLabel={text.formTypeLabel}>
      {rideTypes.map(rideType => choice(rideType, rideTypeLabel(rideType, text),
        selection.rideType === rideType, { ...selection, rideType }))}
    </View>
    {selection.rideType === 'EXPLORE' ? <>
      <Text style={s.label}>{text.formSizeLabel}</Text>
      <View style={s.options} accessibilityRole="radiogroup" accessibilityLabel={text.formSizeLabel}>
        {([5, 10] as const).map(partySize => choice(String(partySize), size(partySize),
          partySize === selection.partySize, { ...selection, partySize }))}
      </View>
    </> : <>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded }} disabled={busy}
        style={s.selector} onPress={() => setExpanded(value => !value)}>
        <Text style={s.label}>{text.formDungeonLabel}</Text>
        <Text style={s.selected}>{selection.dungeon?.name ?? text.formDungeonNoneLabel}</Text>
        <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={s.label.color} />
      </Pressable>
      {expanded && <View style={s.options} accessibilityRole="radiogroup" accessibilityLabel={text.formDungeonLabel}>
        {choice('none', text.formDungeonNoneLabel, !selection.dungeon, { ...selection, dungeon: undefined })}
        {publicDungeons(catalog.dexPage).map(dungeon => choice(dungeon.id, dungeon.name + ' · ' + size(dungeon.size),
          selection.dungeon?.id === dungeon.id, { ...selection, dungeon }))}
      </View>}
    </>}
    <Text accessibilityLiveRegion="polite" style={s.note}>{capacityLabel(selection, text)}</Text>
  </>;
}

const styles = (t: Palette) => StyleSheet.create({
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  option: {
    minHeight: 44, borderColor: t.borderControl, borderWidth: 1, borderRadius: 10, flexGrow: 1,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, backgroundColor: t.surface,
  },
  active: { borderColor: t.accentText, backgroundColor: t.accentMuted },
  selector: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 10,
    minHeight: 44, borderColor: t.borderControl, borderWidth: 1, borderRadius: 10, backgroundColor: t.surface,
  },
  label: { fontSize: 14, color: t.text, flexShrink: 1 },
  selected: { fontSize: 14, fontWeight: '600', color: t.accentText, flexShrink: 1 },
  note: { color: t.textSecondary, fontSize: 14 },
});
