import React, { useCallback } from 'react';
import { ActivityIndicator, BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type Palette } from '../theme';
import { useSession } from '../session';
import { LoginGate } from './LoginScreen';
import { ApplicationBlock } from './HomeRecruitSection';
import { useStyles } from '../appearance';

// Resolve both directory and legacy links against the session. The server
// omits the application section for members and closed recruitment.
export default function HomeRecruitDetailScreen() {
  return <LoginGate page="recruit"><RecruitDetail /></LoginGate>;
}

function RecruitDetail() {
  const s = useStyles(createStyles);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ slug?: string; kind?: string }>();
  const { homeRecruit: section, ready } = useSession();
  const back = useCallback(() => {
    if (params.kind === 'guild' && router.canGoBack()) router.back();
    else router.replace({ pathname: '/', params: { tab: 'recruit' } });
    return true;
  }, [params.kind, router]);
  useFocusEffect(useCallback(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', back);
    return () => listener.remove();
  }, [back]));
  if (!ready) return <ActivityIndicator />;
  if (!section) return <Redirect href={{ pathname: '/', params: { tab: 'recruit' } }} />;
  const slug = String(params.slug || '');
  const guild = section.guilds.find((g) => g.slug === slug) ?? null;
  const title = guild?.name ?? section.applySectionTitle;
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        paddingHorizontal: 20,
        paddingTop: 12 + insets.top,
        paddingBottom: 32 + insets.bottom,
      }}
    >
      <View style={s.head}>
        <Pressable accessibilityRole="button" accessibilityLabel={section.directoryTitle} onPress={back} hitSlop={10}>
          <Text style={s.back}>‹</Text>
        </Pressable>
        <Text style={s.title}>{title}</Text>
        <View style={{ width: 22 }} />
      </View>
      {guild?.myApplicationSection ? (
        <View style={s.card}>
          <ApplicationBlock
            section={section}
            slug={guild.slug}
            application={guild.myApplicationSection.application}
          />
        </View>
      ) : (
        <View style={s.card}>
          <Text style={s.reason}>{section.homeBody}</Text>
          <Pressable accessibilityRole="button" onPress={back} style={s.directory}>
            <Text style={s.link}>{section.directoryTitle}</Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
  );
}

const createStyles = (theme: Palette) => StyleSheet.create({
  reason: { color: theme.textSecondary, fontSize: 15, lineHeight: 22 },
  directory: { minHeight: 44, justifyContent: 'center', marginTop: 8 },
  link: { color: theme.accentText, fontWeight: '600', fontSize: 16 },
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  back: { color: theme.accent, fontSize: 26, lineHeight: 30, width: 22 },
  title: {
    flex: 1, textAlign: 'center',
    color: theme.accentText, fontSize: 20, letterSpacing: 3,
  },
  card: {
    marginTop: 14, padding: 16, borderRadius: 14, borderWidth: 1, overflow: 'hidden',
    borderColor: theme.border, backgroundColor: theme.surface,
  },
});
