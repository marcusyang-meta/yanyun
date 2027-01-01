import { useFeedbackDraft } from '../../../packages/feedbackDraft';
import { useSession } from '../session';
import React, { Suspense, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { returnFromAccountPage } from '../accountReturn';
import { copy } from '../copy';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLazyLoadQuery } from 'react-relay';
import { type Palette } from '../theme';
import { AsyncBoundary, LoadingView } from '../components/AsyncBoundary';
import { FeedbackPageQuery } from '../documents';
import { submitFeedback, type FeedbackCategoryInput } from '../api';
import type { documentsFeedbackPageQuery } from '../__generated__/documentsFeedbackPageQuery.graphql';
import { useTheme, useStyles } from '../appearance';

// Feedback (the mobile form of the Web Profile feedback view; a push
// page reached from Profile): category chips + free text, submitted
// through the submitFeedback mutation. The server validates, caps
// (rolling 24h per user) and stores the row for hub triage; its
// localized error returns on the payload and the success text is a
// settingsPage field — this file holds no UI copy.
export default function FeedbackScreen() {
  const s = useStyles(createStyles);
  const insets = useSafeAreaInsets();
  const { user } = useSession();
  const [epoch, setEpoch] = useState(0);
  return (
    <View style={s.root}>
      <AsyncBoundary key={epoch} onRetry={() => setEpoch((e) => e + 1)}>
        <Suspense fallback={<LoadingView />}>
          <FeedbackInner key={user?.discordId} topInset={insets.top} bottomInset={insets.bottom} />
        </Suspense>
      </AsyncBoundary>
    </View>
  );
}

function FeedbackInner({ topInset, bottomInset }: { topInset: number; bottomInset: number }) {
  const theme = useTheme(); const s = useStyles(createStyles);
  const router = useRouter();
  const data = useLazyLoadQuery<documentsFeedbackPageQuery>(
    FeedbackPageQuery, {}, { fetchPolicy: 'store-or-network' },
  );
  const page = data.settingsPage;
  const { category, setCategory, text, setText, busy: inFlight, send } = useFeedbackDraft();
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  if (!page) return <LoadingView />;

  const categories: { value: FeedbackCategoryInput; label: string }[] = [
    { value: 'PROBLEM', label: page.feedbackCategoryProblemLabel },
    { value: 'SUGGESTION', label: page.feedbackCategorySuggestionLabel },
    { value: 'OTHER', label: page.feedbackCategoryOtherLabel },
  ];

  const submit = async () => {
    if (inFlight || !text.trim()) return;
    setError('');
    try {
      const payload = await send(submitFeedback);
      if (payload?.ok) {
        setDone(true);
      } else {
        setError(payload?.error || data.viewer?.commonUnknownErrorText || '');
      }
    } catch {
      setError(data.viewer?.commonUnknownErrorText || '');
    }
  };

  return (
    <ScrollView
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        paddingHorizontal: 20,
        paddingTop: 12 + topInset,
        paddingBottom: 32 + bottomInset,
      }}
    >
      <View style={s.head}>
        <Pressable accessibilityRole="button" accessibilityLabel={copy('Back')} hitSlop={11}
          onPress={() => returnFromAccountPage(router, 'feedback')}>
          <Text style={s.back}>‹</Text>
        </Pressable>
        <Text style={s.title}>{page.feedbackTitle}</Text>
        <View style={{ width: 22 }} />
      </View>

      {done ? (
        <Text style={s.success}>✓ {page.feedbackSuccessText}</Text>
      ) : (
        <>
          <Text style={s.label}>{page.feedbackCategoryLabel}</Text>
          <View style={s.chips}>
            {categories.map((cat) => {
              const active = cat.value === category;
              return (
                <Pressable
                  key={cat.value}
                  accessibilityRole="radio"
                  aria-checked={active}
                  disabled={inFlight}
                  style={[s.chip, active && s.chipOn]}
                  onPress={() => setCategory(cat.value)}
                >
                  <Text style={[s.chipText, active && s.chipTextOn]}>{cat.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <TextInput
            style={s.input}
            editable={!inFlight}
            value={text}
            onChangeText={setText}
            placeholder={page.feedbackPlaceholder}
            placeholderTextColor={theme.textSecondary}
            multiline
            textAlignVertical="top"
          />
          {!!error && <Text style={s.error}>{error}</Text>}
          <Pressable
            accessibilityRole="button"
            style={[s.submitBtn, (inFlight || !text.trim()) && s.submitDisabled]}
            onPress={() => void submit()}
            disabled={inFlight || !text.trim()}
          >
            <Text style={s.submitText}>
              {inFlight ? page.feedbackSubmittingLabel : page.feedbackSubmitLabel}
            </Text>
          </Pressable>
        </>
      )}
    </ScrollView>
  );
}

const createStyles = (theme: Palette) => StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: 22 },
  back: { color: theme.accent, fontSize: 30, lineHeight: 32, width: 22 },
  title: { flex: 1, textAlign: 'center', color: theme.accentText, fontSize: 22, letterSpacing: 3 },
  label: { color: theme.text, fontSize: 16, marginBottom: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 18 },
  chip: {
    minHeight: 44, justifyContent: 'center', paddingVertical: 9, paddingHorizontal: 18, borderRadius: 999,
    backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border,
  },
  chipOn: { backgroundColor: theme.border, borderColor: theme.accent },
  chipText: { color: theme.text, fontSize: 14 },
  chipTextOn: { color: theme.accentText },
  input: {
    minHeight: 130, borderWidth: 1, borderColor: theme.border, borderRadius: 10,
    backgroundColor: theme.surface, paddingHorizontal: 14, paddingVertical: 12,
    color: theme.text, fontSize: 14.5, lineHeight: 22,
  },
  error: { color: theme.danger, fontSize: 13, marginTop: 12 },
  success: { color: theme.success, fontSize: 15, marginTop: 18 },
  submitBtn: {
    minHeight: 44, justifyContent: 'center', marginTop: 20, borderWidth: 1, borderColor: theme.accent, borderRadius: 10,
    backgroundColor: theme.border, paddingVertical: 13, alignItems: 'center',
  },
  submitDisabled: { opacity: 0.45 },
  submitText: { color: theme.accentText, fontSize: 15, letterSpacing: 1 },
});
