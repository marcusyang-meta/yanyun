import React, { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { searchMembers } from '../../../packages/members';
import { useSession } from '../session';
import { runAccountAction } from '../auth';
import { exportGuildPackage } from '../api';
import { useStyles, useTheme } from '../appearance';
import type { Palette } from '../theme';
import type { documentsGuildAdminQuery } from '../__generated__/documentsGuildAdminQuery.graphql';

type Officer = Extract<documentsGuildAdminQuery['response']['viewer']['guildAdmin'],
  { __typename: 'GuildAdmin' }>['officer'];

export function MembersPanel({ page, slug, unknownError }: { page: Officer; slug: string; unknownError: string }) {
  const s = useStyles(styles);
  const theme = useTheme();
  const { user } = useSession();
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const members = searchMembers(page.members, search);
  const visit = useRef<{ slug: string; account?: string } | null>(null);
  useFocusEffect(useCallback(() => {
    visit.current = { slug, account: user?.discordId };
    return () => { visit.current = null; };
  }, [slug, user?.discordId]));

  const share = async () => {
    if (busy || !visit.current) return;
    const current = visit.current;
    const active = () => visit.current === current;
    setError('');
    setBusy(true);
    let file: File | undefined;
    try {
      if (!await Sharing.isAvailableAsync()) throw new Error();
      const result = await runAccountAction(current.account, active, () => exportGuildPackage(current.slug));
      if (!active()) return;
      if (!result?.ok || !result.json) { setError(result?.error || unknownError); return; }
      // Only create a temporary file after an explicit request in this
      // visit. Never use guild-supplied strings as file paths.
      file = new File(Paths.cache, `guild-${Date.now()}.json`);
      file.create();
      file.write(result.json);
      await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: page.exportTitle });
    } catch {
      if (active()) setError(unknownError);
    } finally {
      try { if (file?.exists) file.delete(); } catch { /* Cache cleanup is best effort. */ }
      setBusy(false);
    }
  };

  return (
    <View style={s.stack}>
      <TextInput style={s.search} value={search} onChangeText={setSearch}
        accessibilityLabel={page.memberSearchLabel} placeholder={page.memberSearchLabel}
        autoCorrect={false} placeholderTextColor={theme.textSecondary} />
      <Text style={s.hint}>{page.notesHint}</Text>
      {members.length === 0 && <Text style={s.hint}>{search.trim() ? page.noMatchesText : page.notesEmptyText}</Text>}
      {members.map(member => (
        <View key={member.discordId} style={s.card}>
          <Text style={s.title}>{member.displayName}</Text>
          <Text style={s.hint}>{page.notesTitle}</Text>
          {member.notes.length === 0 && <Text style={s.hint}>{page.memberNoNotesText}</Text>}
          {member.notes.map(note => (
            <View key={note.id}>
              <Text style={s.body}>{note.body}</Text>
              <Text style={s.hint}>{[note.authorText, note.updatedAtText].filter(Boolean).join(' · ')}</Text>
            </View>
          ))}
          {member.goals.length > 0 && <Text style={s.hint}>{page.goalsTitle}</Text>}
          {member.goals.map(goal => (
            <View key={goal.id}>
              <Text style={s.body}>{goal.title} · {goal.statusLabel}</Text>
              {!!goal.note && <Text style={s.hint}>{goal.note}</Text>}
              <Text style={s.hint}>{[goal.dungeonName, goal.seasonName, goal.updatedAtText].filter(Boolean).join(' · ')}</Text>
            </View>
          ))}
        </View>
      ))}
      <Text style={s.hint}>{page.exportHint}</Text>
      <Pressable accessibilityRole="button" disabled={busy} accessibilityState={{ busy }}
        style={s.export} onPress={share}>
        <Text style={s.body}>{page.exportLabel}</Text>
      </Pressable>
      {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    </View>
  );
}

const styles = (theme: Palette) => StyleSheet.create({
  stack: { gap: 12 },
  search: { borderRadius: 10, padding: 12, backgroundColor: theme.neutral, color: theme.text, fontSize: 16 },
  card: { gap: 8, borderRadius: 12, padding: 16, backgroundColor: theme.surface },
  title: { fontWeight: '600', color: theme.text, fontSize: 17 },
  hint: { color: theme.textSecondary, fontSize: 14 },
  body: { color: theme.text, fontSize: 15 },
  export: { alignItems: 'center', justifyContent: 'center', minHeight: 44, borderWidth: 1, borderRadius: 10, borderColor: theme.border },
  error: { color: theme.danger },
});
