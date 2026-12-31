import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { type Palette } from '../theme';
import { GuildMark } from '../components/ui';
import { useSession } from '../session';
import { useTheme, useStyles } from '../appearance';
import {
  applyToGuildRemote,
  type HomeRecruitData,
  type HomeRecruitGuildItem,
  type RecruitApplicationItem,
} from '../api';

// Platform-home recruit section: open directory only (newcomer
// section deleted 2026-12-31). Summary rows push the detail page.
function StatusChip({ label }: { label: string }) {
  const s = useStyles(createStyles);
  return <Text style={s.statusChip}>{label}</Text>;
}

export function ApplicationBlock({ section, slug, application }: {
  section: HomeRecruitData;
  slug: string;
  application?: RecruitApplicationItem | null;
}) {
  const theme = useTheme(); const s = useStyles(createStyles);
  const { refresh, text } = useSession();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const app = application ?? null;
  // The apply form shows when there is no application yet, or the
  // latest one was rejected (the backend allows a fresh application
  // then, and the rejected hint copy says so).
  const showApplyForm = !app || app.status === 'REJECTED';
  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await applyToGuildRemote(slug, message.trim() ? message : undefined);
      if (res?.ok) {
        setMessage('');
        await refresh();
      } else {
        setError(res?.error || text.commonUnknownErrorText || '');
      }
    } catch {
      setError(text.commonUnknownErrorText || '');
    } finally {
      setBusy(false);
    }
  };
  return (
    <View>
      {!!app && (
        <View style={{ marginBottom: showApplyForm ? 14 : 0 }}>
          <Text style={s.subTitle}>{section.myApplicationTitle}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <Text style={s.memberName}>{app.applicantName}</Text>
            <StatusChip label={app.statusLabel} />
            <Text style={s.muted}>{app.createdAtText}</Text>
            {!!app.reviewedAtText && (
              <Text style={s.muted}>{app.reviewedByName} · {app.reviewedAtText}</Text>
            )}
          </View>
          {!!app.message && <Text style={[s.body, { color: theme.text, marginTop: 6 }]}>{app.message}</Text>}
          {app.status === 'PENDING' && <Text style={[s.body, { marginTop: 6 }]}>{section.pendingHint}</Text>}
          {app.status === 'APPROVED' && <Text style={[s.body, { color: theme.text, marginTop: 6 }]}>{section.approvedNextStepText}</Text>}
          {app.status === 'REJECTED' && <Text style={[s.body, { marginTop: 6 }]}>{section.rejectedHint}</Text>}
        </View>
      )}
      {showApplyForm && (
        <View>
          <Text style={s.subTitle}>{section.applySectionTitle}</Text>
          <Text style={s.label}>{section.messageLabel}</Text>
          <TextInput
            style={s.input}
            value={message}
            maxLength={200}
            multiline
            placeholder={section.messagePlaceholder}
            placeholderTextColor={theme.textSecondary}
            onChangeText={setMessage}
          />
          {!!error && <Text style={s.error}>{error}</Text>}
          <Pressable style={s.goldBtn} disabled={busy} onPress={() => { void submit(); }}>
            <Text style={s.goldBtnText}>{busy ? section.submittingLabel : section.submitLabel}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

function DirectorySummary({ g }: { g: HomeRecruitGuildItem }) {
  const s = useStyles(createStyles);
  const router = useRouter();
  const app = g.myApplicationSection?.application ?? null;
  const clickable = !!g.myApplicationSection;
  return (
    <Pressable
      style={s.card}
      disabled={!clickable}
      onPress={() => router.push({ pathname: '/home-recruit/[slug]', params: { slug: g.slug, kind: 'guild' } })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        {g.avatarUrl ? (
          <Image source={{ uri: g.avatarUrl }} style={s.avatar} />
        ) : (
          <GuildMark char="燕" size={48} />
        )}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={s.gname}>{g.name}</Text>
          {!app && !!g.slogan && <Text style={s.slogan} numberOfLines={1}>{g.slogan}</Text>}
        </View>
        {!!app && <StatusChip label={app.statusLabel} />}
        {clickable && <Text style={s.chevron}>›</Text>}
      </View>
    </Pressable>
  );
}

export default function HomeRecruitSection({ section }: { section: HomeRecruitData | null }) {
  const s = useStyles(createStyles);
  if (!section) return null;
  if (section.guilds.length === 0) return null;
  // Two independent sections, one per audience (ruling 2026-10-28,
  // same split as Web): "newcomers" (my checklist, for
  // members) above "recruiting" (the open directory + applications,
  // for the not-yet-member). Each renders only when its composed
  // list is non-empty.
  return (
    <>
      {section.guilds.length > 0 && (
        <View style={{ marginTop: 34 }}>
          <View style={s.sectionHead}>
            <Text style={s.sectionZh}>{section.directoryTitle}</Text>
          </View>
          <Text style={s.body}>{section.homeBody}</Text>
          {section.guilds.map((g) => (
            <DirectorySummary key={g.slug} g={g} />
          ))}
        </View>
      )}
    </>
  );
}

const createStyles = (theme: Palette) => StyleSheet.create({
  sectionHead: { flexDirection: 'row', alignItems: 'baseline', marginBottom: 12 },
  sectionZh: { color: theme.accentText, fontSize: 22, letterSpacing: 2 },
  sectionTitle: { color: theme.accent, fontSize: 15, letterSpacing: 2, marginBottom: 10 },
  subTitle: { color: theme.accent, fontSize: 13, letterSpacing: 1, marginBottom: 8 },
  subTitleNoMargin: { color: theme.accent, fontSize: 13, letterSpacing: 1 },
  card: {
    marginTop: 14, padding: 16, borderRadius: 14, borderWidth: 1, overflow: 'hidden',
    borderColor: theme.border, backgroundColor: theme.surface,
  },
  avatar: {
    width: 48, height: 48, borderRadius: 24,
    borderWidth: 1, borderColor: theme.border, backgroundColor: theme.accentMuted,
  },
  gname: { color: theme.accentText, fontSize: 17, fontWeight: '600' },
  slogan: { color: theme.textSecondary, fontSize: 13, marginTop: 3 },
  chevron: { color: theme.accent, fontSize: 19 },
  body: { color: theme.textSecondary, fontSize: 13, lineHeight: 20 },
  muted: { color: theme.textSecondary, fontSize: 12.5 },
  memberName: { color: theme.text, fontSize: 14 },
  label: { color: theme.textSecondary, fontSize: 12, marginBottom: 6 },
  input: {
    color: theme.text, fontSize: 14, minHeight: 64,
    borderWidth: 1, borderColor: theme.border, borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 9, textAlignVertical: 'top',
  },
  statusChip: {
    fontSize: 11, color: theme.textSecondary,
    borderWidth: 1, borderColor: theme.border, borderRadius: 999,
    paddingVertical: 1, paddingHorizontal: 8, overflow: 'hidden',
  },
  checkDot: {
    width: 22, height: 22, borderRadius: 11, marginTop: 1,
    borderWidth: 1, borderColor: theme.border,
    alignItems: 'center', justifyContent: 'center',
  },
  checkDotDone: { borderColor: theme.accent, backgroundColor: theme.border },
  error: { color: theme.danger, fontSize: 13, marginTop: 8 },
  goldBtn: {
    marginTop: 12, alignSelf: 'flex-start', borderRadius: 10,
    backgroundColor: theme.border, borderWidth: 1, borderColor: theme.accent,
    paddingVertical: 9, paddingHorizontal: 24,
  },
  goldBtnText: { color: theme.accentText, fontSize: 14 },
});
