import React from 'react';
import { Image, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { router } from 'expo-router';
import { useAppearance, useTheme } from '../appearance';
import { useSession } from '../session';
import { useChrome } from '../useChrome';

// Shared modern primitives (UI unify): solid accent / accent-muted
// fills for selected chips and primary buttons, chrome surfaces
// for the control layer, the page ground, and the guild mark /
// header. The ink-gold gradients, hero backdrop and seal stamp
// are retired; surfaces are the warm-grey layered palette web uses.

// Absolute accent fill inside a selected chip / primary button
// (container owns radius + overflow hidden).
export function AccentFill() {
  const theme = useTheme();
  return (
    <View
      style={[StyleSheet.absoluteFill, { backgroundColor: theme.accent }]}
      pointerEvents="none"
    />
  );
}

// Absolute accent-muted fill (active tab lens, selected rows).
export function AccentMutedFill() {
  const theme = useTheme();
  return (
    <View
      style={[StyleSheet.absoluteFill, { backgroundColor: theme.accentMuted }]}
      pointerEvents="none"
    />
  );
}

// Chrome surfaces (account classic/glass material): the shared
// primitives every control-layer bar / tab row / sheet shell
// renders through, in whichever appearance mode is showing.
// Classic is opaque; glass renders a real expo-blur BlurView under
// a translucent fill with a specular highlight line inset at the
// top edge. Reduce Transparency resolves to classic inside
// useChrome, so glass layers simply never render then.
export type ChromeKind = 'bar' | 'tabs' | 'sheet';

function chromeFill(kind: ChromeKind, chrome: ReturnType<typeof useChrome>['chrome']): string {
  return kind === 'tabs' ? chrome.tabsFill : kind === 'sheet' ? chrome.sheetFill : chrome.barFill;
}

function chromeBorder(kind: ChromeKind, chrome: ReturnType<typeof useChrome>['chrome']): string {
  return kind === 'sheet' ? chrome.sheetBorder : chrome.border;
}

// Absolute glass layers for a chrome container (the container itself
// owns geometry / border / overflow). Renders nothing outside glass.
export function ChromeBackdrop({ kind }: { kind: ChromeKind }) {
  const { chrome, blurIntensity, isGlass, mode } = useChrome();
  if (!isGlass) return null;
  return (
    <>
      <BlurView
        intensity={blurIntensity}
        tint={mode === 'dark' ? 'dark' : 'light'}
        blurMethod="dimezisBlurViewSdk31Plus"
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View
        style={[StyleSheet.absoluteFill, { backgroundColor: chromeFill(kind, chrome) }]}
        pointerEvents="none"
      />
      {/* Specular highlight: a hairline inset from the top edge */}
      <View
        style={{
          position: 'absolute', top: 0, left: 16, right: 16, height: 1,
          backgroundColor: chrome.highlight,
        }}
        pointerEvents="none"
      />
    </>
  );
}

// A chrome container: `style` carries geometry (size / margins /
// radius), `contentStyle` carries the inner layout (padding / row).
// `bareClassic` skips even the classic fill/border for surfaces
// that are transparent in classic (header rows over the page
// ground) and only gain a surface under glass. `radius` sets the
// corner radius in classic and is raised to at least the glass
// token radius in glass.
export function ChromeSurface({
  kind, style, contentStyle, radius, bareClassic = false, glassPadding, children,
}: {
  kind: ChromeKind;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  radius?: number;
  bareClassic?: boolean;
  glassPadding?: number;
  children: React.ReactNode;
}) {
  const { chrome, isGlass } = useChrome();
  if (!isGlass) {
    if (bareClassic) return <View style={contentStyle}>{children}</View>;
    return (
      <View
        style={[
          {
            backgroundColor: chromeFill(kind, chrome),
            borderWidth: 1,
            borderColor: chromeBorder(kind, chrome),
            ...(radius !== undefined ? { borderRadius: radius } : null),
          },
          style,
          contentStyle,
        ]}
      >
        {children}
      </View>
    );
  }
  return (
    <View
      style={[
        {
          borderWidth: 1,
          borderColor: chromeBorder(kind, chrome),
          overflow: 'hidden',
          ...(radius !== undefined ? { borderRadius: Math.max(radius, chrome.radius) } : null),
        },
        style,
      ]}
    >
      <ChromeBackdrop kind={kind} />
      <View style={[contentStyle, glassPadding !== undefined ? { padding: glassPadding } : null]}>
        {children}
      </View>
    </View>
  );
}

// Page ground: the modern body color, flat — web has no hero
// backdrop in the modern register.
export function PageBackdrop() {
  const theme = useTheme();
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: theme.bg }]}
    />
  );
}

// Guild mark: rounded-square accent-muted tile with the guild's
// initial(s) — the modern counterpart of the retired seal stamp,
// same brand-not-person rule as web's guild mark.
export function GuildMark({ char, size }: { char: string; size: number }) {
  const theme = useTheme();
  return (
    <View
      style={{
        width: size, height: size, borderRadius: size >= 44 ? 12 : 10,
        backgroundColor: theme.accentMuted, alignItems: 'center', justifyContent: 'center',
      }}
    >
      <Text
        style={{
          color: theme.accentText, fontSize: size * 0.42, fontWeight: '700',
          lineHeight: size * 0.52,
        }}
      >
        {char}
      </Text>
    </View>
  );
}

// The chrome row's user slot carries exactly one thing: the
// signed-out login entry. Signed-in users get no top-right avatar
// anywhere in the app (marcus ruling 2026-11-17) — the one personal
// entry is the guild home capsule's profile line icon, routing to
// the Profile page. Signed out — guild pages are reachable by deep
// link without a session — the entry is one compact login button
// routing to the entry gate, which renders the login screen.
export function UserBar() {
  const theme = useTheme();
  const { user, text } = useSession();
  if (!user) {
    return (
      <Pressable
        onPress={() => router.replace('/')}
        style={{
          borderWidth: 1, borderColor: theme.borderControl, borderRadius: 10,
          backgroundColor: theme.card,
          paddingVertical: 7, paddingHorizontal: 14,
        }}
      >
        <Text style={{ color: theme.text, fontSize: 13, fontWeight: '600' }}>
          {text.loginButtonLabel ?? ''}
        </Text>
      </Pressable>
    );
  }
  return null;
}

// Guild header row: left back link to the guild picker, right the
// UserBar slot (a login entry when signed out, nothing when signed
// in). The back label is the guild's server-composed chrome copy
// (pageBackLabel); without one it falls back to the platform label.
// `solid` pins the row to its opaque classic form in both themes:
// the guild home uses it because the floating bottom capsule is
// that screen's only glass surface.
export function SiteChrome({ backLabel, solid = false }: { backLabel?: string | null; solid?: boolean }) {
  const theme = useTheme();
  const { text } = useSession();
  const row = (
    <>
      <Pressable onPress={() => router.navigate('/')} hitSlop={8} style={{ flexShrink: 1 }}>
        <Text numberOfLines={1} style={{ color: theme.textSecondary, fontSize: 13.5, fontWeight: '600' }}>
          {backLabel ?? `← ${text.siteTitle ?? ''}`}
        </Text>
      </Pressable>
      <UserBar />
    </>
  );
  const rowStyle = { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 } as const;
  if (solid) {
    return <View style={rowStyle}>{row}</View>;
  }
  return (
    <ChromeSurface
      kind="bar"
      bareClassic
      radius={22}
      glassPadding={10}
      contentStyle={rowStyle}
    >
      {row}
    </ChromeSurface>
  );
}

// Guild header: avatar (when the guild has one) + name in the
// modern heading register + gameVersion row, mirroring the web
// shell's guild identity block.
export function GuildHeader({ name, version, avatarUrl }: { name: string; version?: string | null; avatarUrl?: string | null }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10, marginBottom: 2 }}>
      {avatarUrl ? (
        <Image
          source={{ uri: avatarUrl }}
          style={{
            width: 36, height: 36, borderRadius: 10,
            borderWidth: 1, borderColor: theme.border, backgroundColor: theme.accentMuted,
          }}
        />
      ) : (
        <GuildMark char={name.slice(0, 1)} size={36} />
      )}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ fontSize: 20, fontWeight: '700', color: theme.text, lineHeight: 25 }}>
          {name}
        </Text>
        {version ? (
          <Text numberOfLines={1} style={{ color: theme.textSecondary, fontSize: 12, lineHeight: 16 }}>{version}</Text>
        ) : null}
      </View>
    </View>
  );
}

// Mode-aware status bar style helper for the root layout.
export function useStatusBarStyle(): 'light' | 'dark' {
  const { mode } = useAppearance();
  return mode === 'dark' ? 'light' : 'dark';
}
