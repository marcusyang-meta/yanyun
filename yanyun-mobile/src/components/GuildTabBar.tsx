import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type Palette } from '../theme';
import { useChrome } from '../useChrome';
import { ChromeBackdrop, AccentMutedFill } from './ui';
import type { GuildTabEntry, GuildTabIcon } from '../guildTabEntries';
import { useTheme, useStyles } from '../appearance';

// Floating bottom capsule bar (IG-style main navigation for the guild
// home): the ONE glass surface of the glass theme on this screen —
// every other chrome row here (top bar, guide switch, filter chips)
// is opaque. The capsule floats above the safe area with 16px side
// margins and the screen's scroll views pad their content clear of it
// (TAB_BAR_CLEARANCE).
//
// Material: classic renders the opaque modern capsule (chrome barFill).
// Glass prefers the native iOS liquid glass (expo-glass-effect's
// GlassView over UIVisualEffectView) and falls back to the shared
// expo-blur backdrop (ChromeBackdrop) everywhere else — Android,
// older iOS, and binaries built before the native module landed (an
// OTA can reach those, so the native import is guarded: a missing
// module must degrade to blur, never crash). Reduce Transparency
// resolves to classic inside useChrome, so no glass layer renders
// then at all.
export const TAB_BAR_HEIGHT = 54;
// Bottom clearance a scroll view needs so its last card can scroll
// fully out from behind the capsule: float gap + capsule height + a
// breathing margin, on top of the safe-area inset the caller adds.
export const TAB_BAR_CLEARANCE = 8 + TAB_BAR_HEIGHT + 12;

let NativeGlassView: React.ComponentType<any> | null = null;
try {
  // Dynamic require on purpose: static import would throw at bundle
  // evaluation on binaries without the native module.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const ge = require('expo-glass-effect');
  if (
    ge?.GlassView &&
    typeof ge.isGlassEffectAPIAvailable === 'function' && ge.isGlassEffectAPIAvailable() &&
    typeof ge.isLiquidGlassAvailable === 'function' && ge.isLiquidGlassAvailable()
  ) {
    NativeGlassView = ge.GlassView as React.ComponentType<unknown>;
  }
} catch { /* module absent (older binary): blur fallback below */ }

export function nativeGlassAvailable(): boolean {
  return NativeGlassView != null;
}

const ICONS: Record<GuildTabIcon, [string, string]> = {
  // [active (filled), inactive (outline)] Ionicons glyph names,
  // matching the web sidebar glyphs (people / book / sparkles /
  // link / chart / person).
  team: ['people', 'people-outline'],
  dex: ['book', 'book-outline'],
  sect: ['sparkles', 'sparkles-outline'],
  allies: ['link', 'link-outline'],
  insights: ['bar-chart', 'bar-chart-outline'],
  profile: ['person', 'person-outline'],
  home: ['home', 'home-outline'],
  my: ['people', 'people-outline'],
  find: ['search', 'search-outline'],
  reserved: ['calendar', 'calendar-outline'],
  logs: ['document-text', 'document-text-outline'],
  guilds: ['people-circle', 'people-circle-outline'],
};

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

export function GuildTabBar({
  entries, onSelect,
}: {
  entries: GuildTabEntry[];
  onSelect: (entry: GuildTabEntry) => void;
}) {
  const theme = useTheme(); const s = useStyles(createStyles);
  const insets = useSafeAreaInsets();
  const { chrome, isGlass, mode } = useChrome();
  const Glass = NativeGlassView;
  return (
    <View pointerEvents="box-none" style={[s.wrap, { bottom: insets.bottom + 8 }]}>
      <View style={s.shadow}>
        <View style={[s.capsule, { borderColor: chrome.border, backgroundColor: isGlass ? 'transparent' : chrome.barFill }]}>
          {isGlass && (Glass ? (
            <Glass
              style={StyleSheet.absoluteFill}
              glassEffectStyle="regular"
              colorScheme={mode}
              tintColor={chrome.barFill}
              pointerEvents="none"
            />
          ) : (
            <ChromeBackdrop kind="bar" />
          ))}
          <View style={s.row}>
            {entries.map((entry) => {
              const [filled, outline] = ICONS[entry.icon];
              const iconName = (entry.active ? filled : outline) as IoniconName;
              return (
                <Pressable
                  key={entry.key}
                  onPress={() => onSelect(entry)}
                  style={s.entry}
                  accessibilityRole="button"
                  accessibilityState={{ selected: entry.active }}
                  accessibilityLabel={entry.label || undefined}
                  hitSlop={4}
                >
                  {entry.active && (
                    <View style={s.lens}>
                      {isGlass
                        ? <View style={[StyleSheet.absoluteFill, s.lensGlass]} />
                        : <AccentMutedFill />}
                    </View>
                  )}
                  {/* Every entry — profile included — renders its line
                      icon from the one icon system; the capsule never
                      shows the photo avatar. No top bar in the app
                      renders an avatar either, so this icon is the
                      app's one personal entry. */}
                  <Ionicons
                    name={iconName}
                    size={21}
                    color={entry.active ? theme.accentText : theme.textSecondary}
                  />
                  {entry.label ? (
                    <Text
                      numberOfLines={1}
                      style={[s.label, entry.active && s.labelActive]}
                    >
                      {entry.label}
                    </Text>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </View>
  );
}

const createStyles = (theme: Palette) => StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16, zIndex: 20 },
  shadow: {
    borderRadius: 999,
    shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 16, shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  capsule: { borderRadius: 999, borderWidth: 1, overflow: 'hidden', height: TAB_BAR_HEIGHT },
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 },
  entry: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 2 },
  label: { color: theme.textSecondary, fontSize: 10.5, fontWeight: '600', lineHeight: 13 },
  labelActive: { color: theme.accentText, fontWeight: '700' },
  // Selected-state lens: an accent-muted pill behind the active
  // icon in both materials.
  lens: {
    position: 'absolute', width: 52, height: 44, borderRadius: 999, overflow: 'hidden',
    borderWidth: 1, borderColor: theme.borderControl,
  },
  lensGlass: { backgroundColor: theme.accentMuted },
});
