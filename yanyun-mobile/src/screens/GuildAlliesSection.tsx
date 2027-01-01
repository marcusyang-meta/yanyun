import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fetchQuery, useLazyLoadQuery, useRelayEnvironment } from 'react-relay';
import type { Palette } from '../theme';
import { useStyles } from '../appearance';
import { TAB_BAR_CLEARANCE } from '../components/GuildTabBar';
import { GuildAlliesQuery } from '../documents';
import {
  endAlliance, inviteAlliance, joinAllyGrouping, respondAlliance,
} from '../api';
import type { documentsGuildAlliesQuery } from '../__generated__/documentsGuildAlliesQuery.graphql';

// Allied guilds section (P20), mirroring the web allies section:
// active allies, admin relations (incoming/outgoing/invite) when
// the server composed adminSection, and ally-shared groupings with
// visitor join. Null page = the surface does not exist for this
// guild (paygate OFF) and no tab rendered it; Locked renders the
// locked copy. All copy is backend-served; composition is the
// permission verdict, mutations re-verify server-side.
export default function GuildAlliesSection({ slug, onUnavailable }: { slug: string; onUnavailable: () => void }) {
  const s = useStyles(createStyles);
  const env = useRelayEnvironment();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [inviteSlug, setInviteSlug] = useState('');
  const [weapons, setWeapons] = useState<Record<string, string>>({});
  const data = useLazyLoadQuery<documentsGuildAlliesQuery>(
    GuildAlliesQuery,
    { slug },
    { fetchPolicy: 'network-only' },
  );
  const page = data.viewer?.guildAllies;
  const unknown = data.viewer?.commonUnknownErrorText ?? '';
  useEffect(() => {
    if (!page) onUnavailable();
  }, [page, onUnavailable]);
  if (!page) return null;
  if (page.__typename === 'GuildAlliesLocked') {
    return (
      <View style={s.wrap}>
        <View style={s.card}>
          <Text style={s.cardTitle}>{page.lockedTitle}</Text>
          <Text style={s.muted}>{page.lockedBody}</Text>
        </View>
      </View>
    );
  }
  if (page.__typename !== 'GuildAlliesPage') return null;

  const admin = page.adminSection;
  const relations = admin?.relations ?? [];
  const incoming = relations.filter((r) => !r.outgoing && r.status === 'PENDING');
  const outgoing = relations.filter((r) => r.outgoing && r.status === 'PENDING');
  const activeRelations = relations.filter((r) => r.status === 'ACTIVE');

  const settle = async (
    promise: Promise<{ ok: boolean; error?: string | null }>,
    successText?: string,
  ) => {
    setBusy(true);
    setNotice('');
    try {
      const res = await promise;
      if (res.ok) {
        if (successText) setNotice(successText);
        await fetchQuery(env, GuildAlliesQuery, { slug }, { fetchPolicy: 'network-only' }).toPromise();
      } else {
        setNotice(res.error || unknown);
      }
    } catch {
      setNotice(unknown);
    } finally {
      setBusy(false);
    }
  };

  const relationRow = (
    r: (typeof relations)[number],
    actions: React.ReactNode,
  ) => (
    <View key={r.id} style={s.row}>
      <View style={s.rowMain}>
        <Text style={s.name}>{r.otherName}</Text>
        <Text style={s.muted}>
          {[r.statusLabel, r.requestedByName].filter(Boolean).join(' · ')}
        </Text>
      </View>
      {actions}
    </View>
  );

  const btn = (
    label: string,
    primary: boolean,
    onPress: () => void,
    disabled = false,
  ) => (
    <Pressable
      style={[s.btn, primary ? s.btnPrimary : s.btnSecondary, (busy || disabled) && s.btnDisabled]}
      disabled={busy || disabled}
      onPress={onPress}
    >
      <Text style={primary ? s.btnPrimaryText : s.btnSecondaryText}>{label}</Text>
    </Pressable>
  );

  return (
    <ScrollView
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[s.wrap, { paddingBottom: TAB_BAR_CLEARANCE + insets.bottom }]}
    >
      <Text style={s.title}>{page.alliesTitle}</Text>
      {page.alliesBody ? <Text style={s.muted}>{page.alliesBody}</Text> : null}
      {!!notice && <Text style={s.notice}>{notice}</Text>}

      <Text style={s.sectionTitle}>{page.activeTitle}</Text>
      {(page.allies ?? []).length === 0 ? (
        <Text style={s.muted}>{page.activeEmptyText}</Text>
      ) : (page.allies ?? []).map((a) => {
        const relation = activeRelations.find((r) => r.otherSlug === a.slug);
        return (
          <View key={a.slug} style={s.row}>
            <Text style={[s.name, s.rowMain]}>{a.name}</Text>
            {admin && relation
              ? btn(admin.endLabel, false, () => void settle(endAlliance(slug, relation.id)))
              : null}
          </View>
        );
      })}

      {admin ? (
        <>
          <Text style={s.sectionTitle}>{admin.adminTitle}</Text>
          {incoming.length > 0 ? (
            <>
              <Text style={s.subTitle}>{admin.incomingTitle}</Text>
              {incoming.map((r) => relationRow(r, (
                <View style={s.btnRow}>
                  {btn(admin.acceptLabel, true, () => void settle(respondAlliance(slug, r.id, true)))}
                  {btn(admin.rejectLabel, false, () => void settle(respondAlliance(slug, r.id, false)))}
                </View>
              )))}
            </>
          ) : null}
          {outgoing.length > 0 ? (
            <>
              <Text style={s.subTitle}>{admin.outgoingTitle}</Text>
              {outgoing.map((r) => relationRow(r,
                btn(admin.endLabel, false, () => void settle(endAlliance(slug, r.id)))))}
            </>
          ) : null}
          <Text style={s.subTitle}>{admin.inviteLabel}</Text>
          {admin.inviteHint ? <Text style={s.muted}>{admin.inviteHint}</Text> : null}
          {(admin.candidates ?? []).length > 0 ? (
            <>
              <View style={s.chips}>
                {(admin.candidates ?? []).map((c) => {
                  const on = inviteSlug === c.slug;
                  return (
                    <Pressable
                      key={c.slug}
                      style={[s.chip, on && s.chipOn]}
                      onPress={() => setInviteSlug(on ? '' : c.slug)}
                    >
                      <Text style={[s.chipText, on && s.chipTextOn]}>{c.name}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <View style={s.btnRow}>
                {btn(admin.inviteButtonLabel, true,
                  () => void settle(inviteAlliance(slug, inviteSlug)), !inviteSlug)}
              </View>
            </>
          ) : null}
        </>
      ) : null}

      <Text style={s.sectionTitle}>{page.sharedTitle}</Text>
      {(page.sharedGroupings ?? []).length === 0 ? (
        <Text style={s.muted}>{page.sharedEmptyText}</Text>
      ) : (page.sharedGroupings ?? []).map((ev) => (
        <View key={ev.id} style={s.card}>
          <Text style={s.cardTitle}>{ev.title}</Text>
          <Text style={s.muted}>
            {[ev.hostPattern ?? ev.hostName, ev.dungeon, ev.startsAtText, ev.visitorLeftPattern]
              .filter(Boolean).join(' · ')}
          </Text>
          {ev.joined ? (
            <Text style={s.joined}>{page.visitorJoinedLabel}</Text>
          ) : (
            <View style={s.joinRow}>
              <TextInput
                style={s.input}
                placeholder={page.visitorJoinLabel}
                value={weapons[ev.id] ?? ''}
                onChangeText={(v) => setWeapons({ ...weapons, [ev.id]: v })}
              />
              {btn(page.visitorJoinLabel, true, () => void settle(
                joinAllyGrouping(slug, ev.id, weapons[ev.id] ?? ''),
                page.visitorJoinedLabel,
              ))}
            </View>
          )}
        </View>
      ))}
    </ScrollView>
  );
}

const createStyles = (theme: Palette) => StyleSheet.create({
  wrap: { paddingHorizontal: 20 },
  title: { color: theme.text, fontSize: 20, fontWeight: '700', marginTop: 16 },
  sectionTitle: { color: theme.text, fontSize: 16, fontWeight: '700', marginTop: 24, marginBottom: 8 },
  subTitle: { color: theme.text, fontSize: 14, fontWeight: '600', marginTop: 16, marginBottom: 6 },
  muted: { color: theme.textSecondary, fontSize: 13, lineHeight: 19, marginTop: 4 },
  notice: { color: theme.accentText, fontSize: 13, fontWeight: '600', marginTop: 10 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: theme.border,
  },
  rowMain: { flex: 1, minWidth: 0 },
  name: { color: theme.text, fontSize: 14.5, fontWeight: '600' },
  btnRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  btn: {
    minHeight: 38, justifyContent: 'center', borderRadius: 10, borderWidth: 1,
    paddingVertical: 8, paddingHorizontal: 14, alignItems: 'center',
  },
  btnPrimary: { backgroundColor: theme.accent, borderColor: theme.accent },
  btnPrimaryText: { color: theme.onAccent, fontSize: 13.5, fontWeight: '600' },
  btnSecondary: { backgroundColor: theme.card, borderColor: theme.borderControl },
  btnSecondaryText: { color: theme.text, fontSize: 13.5, fontWeight: '600' },
  btnDisabled: { opacity: 0.55 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: {
    borderWidth: 1, borderColor: theme.borderControl, borderRadius: 999,
    backgroundColor: theme.card, minHeight: 36, justifyContent: 'center',
    paddingVertical: 6, paddingHorizontal: 14,
  },
  chipOn: { backgroundColor: theme.accent, borderColor: theme.accent },
  chipText: { color: theme.text, fontSize: 13.5, fontWeight: '600' },
  chipTextOn: { color: theme.onAccent },
  card: {
    backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border,
    borderRadius: 12, padding: 14, marginTop: 10,
  },
  cardTitle: { color: theme.text, fontSize: 15, fontWeight: '600' },
  joined: { color: theme.success, fontSize: 13, fontWeight: '600', marginTop: 10 },
  joinRow: { flexDirection: 'row', gap: 8, marginTop: 12, alignItems: 'center' },
  input: {
    flex: 1, color: theme.text, fontSize: 14, minHeight: 42,
    borderWidth: 1, borderColor: theme.borderControl, borderRadius: 10,
    paddingVertical: 9, paddingHorizontal: 12, backgroundColor: theme.card,
  },
});
