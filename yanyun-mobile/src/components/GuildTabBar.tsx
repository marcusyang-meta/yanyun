import React from 'react';
import { Animated, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type Palette } from '../theme';
import { useChrome } from '../useChrome';
import { ChromeBackdrop, AccentMutedFill } from './ui';
import { copy } from '../copy';
import { tabCaption, type GuildTabEntry, type GuildTabIcon } from '../guildTabEntries';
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
export const TAB_BAR_HEIGHT = 62;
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
  lobby: ['globe', 'globe-outline'],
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
  const { fontScale } = useWindowDimensions();
  const { chrome, isGlass, mode } = useChrome();
  const Glass = NativeGlassView;
  // Sliding selected lens (Apple-style): one lens glides between
  // entries on a spring instead of popping in place.
  const activeIndex = Math.max(0, entries.findIndex((e) => e.active));
  const [rowWidth, setRowWidth] = React.useState(0);
  const entryWidth = entries.length > 0 ? rowWidth / entries.length : 0;
  const [slide] = React.useState(() => new Animated.Value(0));
  const placed = React.useRef(false);
  React.useEffect(() => {
    if (!entryWidth) return;
    const target = activeIndex * entryWidth;
    if (!placed.current) {
      slide.setValue(target);
      placed.current = true;
      return;
    }
    Animated.spring(slide, {
      toValue: target, useNativeDriver: true,
      stiffness: 320, damping: 30, mass: 0.9,
    }).start();
  }, [activeIndex, entryWidth, slide]);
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
          <View
            style={s.row}
            onLayout={(e) => setRowWidth(e.nativeEvent.layout.width - 10)}
          >
            {entryWidth > 0 ? (
              <Animated.View
                pointerEvents="none"
                style={[
                  s.lens,
                  { width: entryWidth, transform: [{ translateX: slide }] },
                ]}
              >
                {isGlass
                  ? <View style={[StyleSheet.absoluteFill, s.lensGlass]} />
                  : <AccentMutedFill />}
              </Animated.View>
            ) : null}
            {entries.map((entry) => {
              const caption = tabCaption(entry, entryWidth, fontScale, copy('Lobby'));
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
                  {/* Every entry — profile included — renders its line
                      icon from the one icon system; the capsule never
                      shows the photo avatar. No top bar in the app
                      renders an avatar either, so this icon is the
                      app's one personal entry. */}
                  <Ionicons
                    name={iconName}
                    size={24}
                    color={entry.active ? theme.accentText : theme.textSecondary}
                  />
                  {entry.label ? (
                    <Text
                      numberOfLines={1}
                      maxFontSizeMultiplier={caption.maxScale}
                      adjustsFontSizeToFit
                      style={[s.label, entry.active && s.labelActive]}
                    >
                      {caption.text}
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
  // Apple-style floating tab bar: inset from the screen edges,
  // fully rounded, soft shadow, hairline border, glass material
  // where available. Entries split the width equally — with two
  // options each fills half.
  wrap: { position: 'absolute', left: 20, right: 20, zIndex: 20 },
  shadow: {
    borderRadius: 999,
    shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 24, shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  capsule: {
    borderRadius: 999, borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden', height: TAB_BAR_HEIGHT,
  },
  row: { flex: 1, flexDirection: 'row', alignItems: 'stretch', padding: 5 },
  entry: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    gap: 3, paddingHorizontal: 2, borderRadius: 999,
  },
  label: { color: theme.textSecondary, fontSize: 11, fontWeight: '500', lineHeight: 13 },
  labelActive: { color: theme.accentText, fontWeight: '600' },
  // Selected-state lens fills the whole entry (half the bar with
  // two options), inset by the row padding — never a fixed pill
  // floating inside a wider slot.
  lens: {
    position: 'absolute', left: 5, top: 5, bottom: 5,
    borderRadius: 999, overflow: 'hidden',
  },
  lensGlass: { backgroundColor: theme.accentMuted },
});
