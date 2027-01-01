// Top-left personal/guild mode switcher (marcus rulings
// 2026-12-31): trigger names the current mode — personal (mode +
// global name) or guild (guild name + mode + my nickname in that
// guild's Discord server) — and the sheet switches between the
// personal home and every guild, grouped under mode headings,
// each guild row naming me by that server's nick when it differs.
// Join-other and create stay their own destinations below.
import React, { useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type Palette } from '../theme';
import { useSession } from '../session';
import { useStyles } from '../appearance';
import { GuildMark } from './ui';
import {
  guildRowDescription, modeTriggerLines, type ShellMode,
} from '../modeSwitch';

export function ModeSwitcher({ mode, guildSlug }: {
  mode: ShellMode;
  guildSlug?: string;
}) {
  const s = useStyles(createStyles);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, guilds, text, homeRecruit } = useSession();
  const [open, setOpen] = useState(false);
  if (!user) return null;

  const guild = guilds.find((g) => g.slug === guildSlug) ?? null;
  const lines = modeTriggerLines({
    mode,
    personalModeLabel: text.personalModeLabel ?? '',
    guildModeLabel: text.guildModeLabel ?? '',
    globalName: user.name,
    guild,
  });

  const goGuild = (slug: string) => {
    setOpen(false);
    const g = guilds.find((item) => item.slug === slug);
    router.replace({
      pathname: '/guild/[slug]',
      params: {
        slug,
        name: g?.name || slug,
        nick: g?.viewerNick || '',
        version: g?.gameVersion || '',
        avatar: g?.avatarUrl || '',
      },
    });
  };

  return (
    <>
      <Pressable
        style={s.trigger}
        accessibilityRole="button"
        accessibilityLabel={`${lines.primary} · ${lines.secondary}`}
        onPress={() => setOpen(true)}
      >
        {mode === 'personal' ? (
          user.avatar ? (
            <Image source={{ uri: user.avatar }} style={s.avatar} />
          ) : (
            <GuildMark char={user.name.slice(0, 1)} size={36} />
          )
        ) : guild?.avatarUrl ? (
          <Image source={{ uri: guild.avatarUrl }} style={s.avatar} />
        ) : (
          <GuildMark char={(guild?.name || lines.primary).slice(0, 1)} size={36} />
        )}
        <View style={s.triggerText}>
          <Text style={s.primary} numberOfLines={1}>{lines.primary}</Text>
          <Text style={s.secondary} numberOfLines={1}>{lines.secondary}</Text>
        </View>
        <Text style={s.chevron}>⌄</Text>
      </Pressable>

      {/* Scope selector is a sheet, never a pushed page. */}
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={s.scrim} onPress={() => setOpen(false)}>
          <Pressable
            style={[s.sheet, { paddingBottom: 16 + insets.bottom }]}
            onPress={() => {}}
          >
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={s.sectionTitle}>{text.personalModeLabel ?? ''}</Text>
              <Pressable
                style={s.row}
                onPress={() => { setOpen(false); router.replace('/'); }}
              >
                <View style={s.rowMain}>
                  <Text style={s.rowLabel}>{text.personalHomeNavLabel ?? ''}</Text>
                  <Text style={s.rowDesc}>{user.name}</Text>
                </View>
                {mode === 'personal' ? <Text style={s.check}>✓</Text> : null}
              </Pressable>

              {guilds.length > 0 ? (
                <>
                  <Text style={s.sectionTitle}>{text.guildModeLabel ?? ''}</Text>
                  {guilds.map((g) => {
                    const desc = guildRowDescription(g, user.name);
                    return (
                      <Pressable key={g.slug} style={s.row} onPress={() => goGuild(g.slug)}>
                        {g.avatarUrl ? (
                          <Image source={{ uri: g.avatarUrl }} style={s.rowAvatar} />
                        ) : (
                          <GuildMark char={(g.name || g.slug).slice(0, 1)} size={32} />
                        )}
                        <View style={s.rowMain}>
                          <Text style={s.rowLabel} numberOfLines={1}>{g.name || g.slug}</Text>
                          {desc ? <Text style={s.rowDesc} numberOfLines={1}>{desc}</Text> : null}
                        </View>
                        <Text style={s.count}>{g.memberCount}</Text>
                        {mode === 'guild' && g.slug === guildSlug
                          ? <Text style={s.check}>✓</Text>
                          : null}
                      </Pressable>
                    );
                  })}
                </>
              ) : null}

              <View style={s.divider} />
              <Pressable
                style={s.row}
                onPress={() => {
                  setOpen(false);
                  router.replace({ pathname: '/', params: { tab: 'recruit' } });
                }}
              >
                <Text style={s.rowLabel}>{homeRecruit?.directoryTitle ?? text.pickerJoinOtherGuildLabel ?? ''}</Text>
              </Pressable>
              <Pressable
                style={s.row}
                onPress={() => { setOpen(false); router.push('/create'); }}
              >
                <Text style={s.rowLabel}>{text.pickerCreateGuildLabel ?? ''}</Text>
              </Pressable>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const createStyles = (theme: Palette) => StyleSheet.create({
  trigger: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    alignSelf: 'flex-start', maxWidth: '100%',
    paddingVertical: 6, paddingHorizontal: 8, borderRadius: 12,
  },
  avatar: {
    width: 36, height: 36, borderRadius: 18,
    borderWidth: 1, borderColor: theme.border, backgroundColor: theme.accentMuted,
  },
  triggerText: { flexShrink: 1, minWidth: 0 },
  primary: { color: theme.text, fontSize: 16, fontWeight: '700', lineHeight: 20 },
  secondary: { color: theme.textSecondary, fontSize: 12, lineHeight: 16 },
  chevron: { color: theme.textSecondary, fontSize: 16 },
  scrim: { flex: 1, backgroundColor: theme.scrim, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: theme.popover, borderTopLeftRadius: 20, borderTopRightRadius: 20,
    paddingHorizontal: 20, paddingTop: 14, maxHeight: '80%',
  },
  sectionTitle: {
    color: theme.textSecondary, fontSize: 12, fontWeight: '700',
    letterSpacing: 1, marginTop: 14, marginBottom: 6,
  },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 12, borderRadius: 12,
  },
  rowAvatar: {
    width: 32, height: 32, borderRadius: 16,
    borderWidth: 1, borderColor: theme.border, backgroundColor: theme.accentMuted,
  },
  rowMain: { flex: 1, minWidth: 0 },
  rowLabel: { color: theme.text, fontSize: 16, fontWeight: '600' },
  rowDesc: { color: theme.textSecondary, fontSize: 13, marginTop: 2 },
  count: { color: theme.textSecondary, fontSize: 13 },
  check: { color: theme.accentText, fontSize: 16, fontWeight: '700' },
  divider: { height: 1, backgroundColor: theme.border, marginVertical: 8 },
});
