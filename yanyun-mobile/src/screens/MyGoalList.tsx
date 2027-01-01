import React, { Suspense, useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { useLazyLoadQuery } from 'react-relay';
import { MyGuildGoalsQuery } from '../documents';
import type { documentsMyGuildGoalsQuery } from '../__generated__/documentsMyGuildGoalsQuery.graphql';
import { AsyncBoundary } from '../components/AsyncBoundary';
import { useSession } from '../session';
import { useStyles } from '../appearance';
import type { Palette } from '../theme';

export default function MyGoalList({ slug }: { slug?: string }) {
  const { user } = useSession();
  const [epoch, setEpoch] = useState(0);
  if (!user) return null;
  return (
    <AsyncBoundary key={JSON.stringify([epoch, user.discordId, slug])} onRetry={() => setEpoch(n => n + 1)}>
      <Suspense fallback={null}>
        <GoalList owner={user.discordId} slug={slug} />
      </Suspense>
    </AsyncBoundary>
  );
}

function GoalList({ owner, slug }: { owner: string; slug?: string }) {
  const s = useStyles(styles);
  const data = useLazyLoadQuery<documentsMyGuildGoalsQuery>(MyGuildGoalsQuery, {}, { fetchPolicy: 'store-and-network' });
  const page = data.settingsPage?.seasonGoals;
  const [open, setOpen] = useState(false);
  const [intro, setIntro] = useState(false);
  useEffect(() => {
    if (!open || slug || !page?.hint) return;
    let active = true;
    const key = 'yy_goal_intro.' + owner;
    async function markSeen() {
      try {
        const web = Platform.OS === 'web';
        const seen = web ? localStorage.getItem(key) : await SecureStore.getItemAsync(key);
        if (!active || seen) return;
        setIntro(true);
        if (web) localStorage.setItem(key, '1');
        else await SecureStore.setItemAsync(key, '1');
      } catch { if (active) setIntro(true); }
    }
    void markSeen();
    return () => { active = false; };
  }, [open, slug, page?.hint, owner]);
  if (!page) return null;
  const goals = page.goals.filter(goal => !slug || goal.guildSlug === slug);
  return (
    <View style={s.group}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }}
        onPress={() => { setOpen(!open); setIntro(false); }} style={s.toggle}>
        <Text style={s.title}>{page.entryLabel} ({goals.length})</Text>
        <Text style={s.title}>{open ? '−' : '+'}</Text>
      </Pressable>
      {open && <>
        {intro && <Text style={s.meta}>{page.hint}</Text>}
        {!goals.length && <Text style={s.meta}>{page.emptyText}</Text>}
        {goals.map(goal => (
          <View key={goal.id} style={s.goal}>
            <Text style={s.title}>{goal.title}</Text>
            <Text style={s.meta}>{[!slug && goal.guildName, goal.statusLabel, goal.dungeonName].filter(Boolean).join(' · ')}</Text>
            {!!goal.note && <Text style={s.meta}>{goal.note}</Text>}
          </View>
        ))}
      </>}
    </View>
  );
}

const styles = (t: Palette) => StyleSheet.create({
  group: { marginTop: 10, gap: 8 },
  toggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  title: { color: t.text, fontSize: 16, fontWeight: '600', flexShrink: 1 },
  goal: { borderRadius: 14, padding: 14, backgroundColor: t.surface, gap: 4 },
  meta: { color: t.textSecondary, fontSize: 14, lineHeight: 20 },
});
