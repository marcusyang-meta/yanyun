import React, { useMemo, useRef } from 'react';
import {
  Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View,
} from 'react-native';
import { useFragment } from 'react-relay';
import {
  SegmentedBlockFragment, SelectBlockFragment, TextInputBlockFragment,
  ToggleBlockFragment, WheelPickerBlockFragment,
} from '../fragments';
import type {
  fragments_SegmentedBlock$key, fragments_SelectBlock$key,
  fragments_TextInputBlock$key, fragments_ToggleBlock$key,
  fragments_WheelPickerBlock$key,
} from '@yanyun/blocks-core';
import { fieldVisible, useFormRuntime } from '../formContext';
import { GoldFill } from '../../components/ui';
import { WheelColumn } from '../../components/GroupingForm';
import {
  dateStripDays, dateStripIndex, minuteWheelValues, startOfLocalDay, localEchoParts,
} from '../../groupingTime';
import { effectiveLocaleTag } from '../../locale';
import { fonts, theme } from '../../theme';

// Vocabulary v6 field leaves: labels/options/placeholders are the
// tree's; values live in the FormBlockView's engine via context.
// Outside a form (should not happen) a field renders read-only from
// its initial value rather than crashing.

function Label({ text }: { text: string }) {
  return <Text style={s.label}>{text}</Text>;
}

export function TextInputBlockView(props: { TextInputBlock: fragments_TextInputBlock$key }) {
  const data = useFragment(TextInputBlockFragment, props.TextInputBlock);
  const runtime = useFormRuntime();
  if (!fieldVisible(runtime, data.visibleWhenField, data.visibleWhenValues)) return null;
  const value = runtime ? String(runtime.values[data.fieldKey] ?? '') : (data.initialValue ?? '');
  const error = runtime?.error(data.fieldKey);
  return (
    <View>
      <Label text={data.label} />
      <TextInput
        style={s.input}
        value={value}
        onChangeText={(v) => runtime?.setValue(data.fieldKey, v)}
        placeholder={data.placeholder ?? undefined}
        placeholderTextColor={theme.muted}
      />
      {!!error && <Text style={s.error}>{error}</Text>}
    </View>
  );
}

function OptionChips({ options, value, onPick }: {
  options: readonly { value: string; label: string }[];
  value: string;
  onPick: (value: string) => void;
}) {
  return (
    <View style={s.chips}>
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Pressable
            key={option.value || '__none'}
            style={[s.chip, on && s.chipOn]}
            onPress={() => onPick(option.value)}
          >
            {on && <GoldFill />}
            <Text style={[s.chipText, on && s.chipTextOn]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function SegmentedBlockView(props: { SegmentedBlock: fragments_SegmentedBlock$key }) {
  const data = useFragment(SegmentedBlockFragment, props.SegmentedBlock);
  const runtime = useFormRuntime();
  if (!fieldVisible(runtime, data.visibleWhenField, data.visibleWhenValues)) return null;
  const value = runtime ? String(runtime.values[data.fieldKey] ?? '') : (data.initialValue ?? '');
  return (
    <View>
      <Label text={data.label} />
      <OptionChips
        options={data.options}
        value={value}
        onPick={(v) => runtime?.setValue(data.fieldKey, v)}
      />
    </View>
  );
}

export function SelectBlockView(props: { SelectBlock: fragments_SelectBlock$key }) {
  const data = useFragment(SelectBlockFragment, props.SelectBlock);
  const runtime = useFormRuntime();
  if (!fieldVisible(runtime, data.visibleWhenField, data.visibleWhenValues)) return null;
  const value = runtime ? String(runtime.values[data.fieldKey] ?? '') : (data.initialValue ?? '');
  const error = runtime?.error(data.fieldKey);
  return (
    <View>
      <Label text={data.label} />
      <OptionChips
        options={data.options}
        value={value}
        onPick={(v) => runtime?.setValue(data.fieldKey, v)}
      />
      {!!error && <Text style={s.error}>{error}</Text>}
    </View>
  );
}

export function ToggleBlockView(props: { ToggleBlock: fragments_ToggleBlock$key }) {
  const data = useFragment(ToggleBlockFragment, props.ToggleBlock);
  const runtime = useFormRuntime();
  if (!fieldVisible(runtime, data.visibleWhenField, data.visibleWhenValues)) return null;
  const value = runtime ? !!runtime.values[data.fieldKey] : data.initialOn;
  return (
    <View style={s.toggleRow}>
      <View style={{ flex: 1 }}>
        <Text style={s.toggleLabel}>{data.label}</Text>
        {!!data.hint && <Text style={s.hint}>{data.hint}</Text>}
      </View>
      <Switch
        value={value}
        onValueChange={(v) => runtime?.setValue(data.fieldKey, v)}
        trackColor={{ false: theme.border, true: theme.gold }}
      />
    </View>
  );
}

// Native wheel leaf (kind startTime): date strip + hour/minute
// wheels, the same mechanism the hand-written form used; the value
// is epoch seconds as a string. Hour/minute glyphs are numbers, the
// weekday echo is locale-formatted mechanism -- no copy invented.
const CELL_W = 54;
const CELL_GAP = 8;
const HOURS: readonly number[] = Array.from({ length: 24 }, (_, i) => i);

export function WheelPickerBlockView(props: { WheelPickerBlock: fragments_WheelPickerBlock$key }) {
  const data = useFragment(WheelPickerBlockFragment, props.WheelPickerBlock);
  const runtime = useFormRuntime();
  const locale = effectiveLocaleTag();
  const weekdayFmt = useMemo(
    () => new Intl.DateTimeFormat(locale, { weekday: 'short' }),
    [locale],
  );
  const stripRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  if (!fieldVisible(runtime, data.visibleWhenField, data.visibleWhenValues)) return null;
  const epoch = Number(runtime?.values[data.fieldKey] ?? data.initialValue ?? 0);
  const instant = epoch > 0 ? new Date(epoch * 1000) : new Date();
  const pickedDay = startOfLocalDay(instant);
  const hour = instant.getHours();
  const minute = instant.getMinutes();
  const now = new Date();
  const stripDays = dateStripDays(now, pickedDay);
  const selectedIndex = dateStripIndex(stripDays, pickedDay);
  const emit = (day: Date, h: number, m: number) => {
    const dt = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m, 0);
    runtime?.setValue(data.fieldKey, String(Math.floor(dt.getTime() / 1000)));
  };
  const echo = localEchoParts(instant, locale);
  return (
    <View>
      <Label text={data.label} />
      <ScrollView
        ref={stripRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={s.stripRow}
        onLayout={() => {
          stripRef.current?.scrollTo({
            x: Math.max(0, selectedIndex * (CELL_W + CELL_GAP) - CELL_GAP),
            animated: false,
          });
        }}
      >
        {stripDays.map((d, i) => {
          const on = i === selectedIndex;
          return (
            <Pressable
              key={d.getTime()}
              style={[s.dayCell, on && s.dayCellOn]}
              onPress={() => emit(d, hour, minute)}
            >
              {on && <GoldFill />}
              <Text style={[s.dayCellDate, on && s.cellTextOn]}>{`${d.getMonth() + 1}/${d.getDate()}`}</Text>
              <Text style={[s.dayCellWeekday, on && s.cellTextOn]}>{weekdayFmt.format(d)}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={s.wheelsRow}>
        <WheelColumn
          values={HOURS}
          value={hour}
          onChange={(h) => emit(pickedDay, h, minute)}
          format={(n) => String(n).padStart(2, '0')}
        />
        <WheelColumn
          values={minuteWheelValues(minute)}
          value={minute}
          onChange={(m) => emit(pickedDay, hour, m)}
          format={(n) => String(n).padStart(2, '0')}
        />
      </View>
      <Text style={s.echo}>{echo.weekday} {echo.time}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  label: {
    fontFamily: fonts.serif, color: theme.gold, fontSize: 13,
    fontWeight: '700', letterSpacing: 1, marginTop: 16, marginBottom: 8,
  },
  input: {
    fontFamily: fonts.serif, color: theme.paper, fontSize: 15,
    borderWidth: 1, borderColor: theme.border, borderRadius: 10,
    paddingVertical: 10, paddingHorizontal: 14, backgroundColor: theme.ink2,
  },
  error: { fontFamily: fonts.serif, color: theme.danger, fontSize: 12.5, marginTop: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    position: 'relative', overflow: 'hidden', borderWidth: 1,
    borderColor: theme.chipBorder, borderRadius: 999,
    paddingVertical: 6, paddingHorizontal: 14,
  },
  chipOn: { borderColor: theme.gold },
  chipText: { fontFamily: fonts.serif, color: theme.muted, fontSize: 13 },
  chipTextOn: { color: theme.onGold, fontWeight: '700' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16 },
  toggleLabel: { fontFamily: fonts.serif, color: theme.paper, fontSize: 14.5 },
  hint: { fontFamily: fonts.serif, color: theme.muted, fontSize: 12.5, marginTop: 2 },
  stripRow: { flexDirection: 'row', gap: CELL_GAP, paddingVertical: 2 },
  dayCell: {
    position: 'relative', overflow: 'hidden', width: CELL_W, paddingVertical: 8,
    borderRadius: 10, borderWidth: 1, borderColor: theme.border, alignItems: 'center',
  },
  dayCellOn: { borderColor: theme.gold },
  dayCellDate: { fontFamily: fonts.serif, color: theme.paper, fontSize: 14, fontWeight: '700' },
  dayCellWeekday: { fontFamily: fonts.serif, color: theme.muted, fontSize: 11.5, marginTop: 2 },
  cellTextOn: { color: theme.onGold },
  wheelsRow: { flexDirection: 'row', justifyContent: 'center', gap: 24, marginTop: 8 },
  echo: {
    fontFamily: fonts.serif, color: theme.muted, fontSize: 12.5,
    textAlign: 'center', marginTop: 6,
  },
});
