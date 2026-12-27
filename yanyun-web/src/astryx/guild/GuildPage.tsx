// Guild route root: GuildRouteQuery($slug) — presence of the Guild
// face IS the access verdict (server 3D). A null guild (missing /
// unbound / non-member) leaves to the platform home, or to the apex
// home on a guild subdomain instead of looping. The member face
// carries section labels; sections render only when their label was
// composed, and insights only when the full RaceSeasonBoard variant
// was composed. ?tab= deep-links the initial section; a car detail
// expands in place under the same header/tabs.
import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Button } from '@astryxdesign/core/Button';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import { Text } from '@astryxdesign/core/Text';
import { useOperationQuery } from '../../lib/graphql';
import { hostGuildSlug } from '../../lib/hostGuild';
import type { Viewer } from '../../lib/viewer';
import { avatarToneClass } from '../avatarTone';
import { ErrorBanner, LoadingRows, Page } from '../shared';
import { CarDetail } from './CarDetail';
import { CarList } from './CarList';
import { DexSection, SectSection } from './Guides';
import {
  AlliesSection, AnnouncementsSection, InsightsSection, MarketSection, ScheduleSection,
  insightsNodeOf,
} from './Sections';
import { guildBase, type Rec } from './common';

const SECTIONS = [
  'team', 'dex', 'sect', 'announcements', 'schedule', 'market', 'allies', 'insights',
] as const;
type SectionKey = typeof SECTIONS[number];

export function GuildPage({ viewer, slug, carId }: {
  viewer: Viewer;
  slug: string;
  carId?: string;
}) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [section, setSection] = useState<SectionKey>(() => {
    const t = searchParams.get('tab');
    return t && (SECTIONS as readonly string[]).includes(t) ? (t as SectionKey) : 'team';
  });
  // Keep the section in sync with ?tab= when navigation lands here
  // from a car detail (same component instance, new search params).
  const tabParam = searchParams.get('tab');
  useEffect(() => {
    if (!carId && tabParam && (SECTIONS as readonly string[]).includes(tabParam)) {
      setSection(tabParam as SectionKey);
    }
  }, [tabParam, carId]);

  const { data, error, loading } = useOperationQuery<Rec>('GuildRouteQuery', { slug });
  const guild: Rec | null = data?.viewer?.guild ?? null;
  const onHost = hostGuildSlug() === slug;

  // Null guild on a guild subdomain: the root IS this page, so leave
  // to the apex home instead of looping (production disposition).
  useEffect(() => {
    if (data && !guild && onHost) {
      window.location.replace('https://yanyun.app/');
    }
  }, [data, guild, onHost]);

  if (loading && !data) {
    return (
      <Page title={slug} contentWidth={960}>
        <LoadingRows />
      </Page>
    );
  }
  if (error) {
    return (
      <Page title={slug} contentWidth={960}>
        <ErrorBanner title={viewer.commonUnknownErrorText} />
      </Page>
    );
  }
  if (!guild) {
    if (onHost) {
      return (
        <Page title={slug} contentWidth={960}>
          <LoadingRows />
        </Page>
      );
    }
    return <Navigate to="/" replace />;
  }

  const insights = insightsNodeOf(guild);
  const allTabs: Array<{ key: SectionKey; label: string }> = [
    { key: 'team', label: guild.homeTabTeamLabel },
    { key: 'dex', label: guild.homeTabDexLabel },
    { key: 'sect', label: guild.homeTabSectLabel },
    { key: 'announcements', label: guild.homeTabAnnouncementsLabel },
    { key: 'schedule', label: guild.homeTabScheduleLabel },
    { key: 'market', label: guild.homeTabMarketLabel },
    { key: 'allies', label: guild.homeTabAlliesLabel },
    ...(insights
      ? [{ key: 'insights' as SectionKey, label: guild.homeInsightsRaceTitle as string }]
      : []),
  ];
  const tabs = allTabs.filter((t) => t.label);
  const activeSection = tabs.some((t) => t.key === section) ? section : 'team';
  const defaultNickname = guild.viewerNick || viewer.user?.name || '';
  const base = guildBase(slug);

  const selectSection = (key: string) => {
    if (carId) {
      // A car detail is open: the section lives behind the home
      // route, so navigate there carrying the intended section.
      navigate(`${base || '/'}?tab=${key}`);
    } else {
      setSection(key as SectionKey);
      setSearchParams(key === 'team' ? {} : { tab: key }, { replace: true });
    }
  };

  return (
    <Page
      title={guild.name ?? slug}
      subtitle={[guild.slogan, guild.gameVersion].filter(Boolean).join(' · ') || undefined}
      contentWidth={960}
      action={guild.homeAdminLabel ? (
        <Button
          label={guild.homeAdminLabel}
          variant="secondary"
          size="md"
          onClick={() => navigate(`${base}/admin`)}
        />
      ) : undefined}
      toolbar={tabs.length > 0 ? (
        <TabList value={carId ? '' : activeSection} onChange={selectSection} size="md">
          {tabs.map((t) => (
            <Tab key={t.key} value={t.key} label={t.label} />
          ))}
        </TabList>
      ) : undefined}
    >
      <VStack gap={4}>
        <HStack gap={3} vAlign="center">
          <Avatar
            name={guild.name ?? slug}
            src={guild.avatarUrl ?? undefined}
            shape="rounded"
            size="md"
            tooltip={false}
            className={avatarToneClass(slug)}
          />
          <StackItem size="fill">
            <Text color="secondary" maxLines={1}>
              {guild.pageBackLabel}
              {guild.viewerNick ? ` · ${guild.viewerNick}` : ''}
            </Text>
          </StackItem>
          <Button
            label={guild.pageBackLabel}
            variant="ghost"
            size="md"
            onClick={() => navigate('/')}
          />
        </HStack>

        {carId ? (
          <CarDetail
            key={carId}
            slug={slug}
            carId={carId}
            defaultNickname={defaultNickname}
            unknownErrorText={viewer.commonUnknownErrorText}
            onBack={() => navigate(base || '/')}
          />
        ) : activeSection === 'team' ? (
          <CarList
            key={slug}
            slug={slug}
            defaultNickname={defaultNickname}
            unknownErrorText={viewer.commonUnknownErrorText}
          />
        ) : activeSection === 'dex' ? (
          <DexSection unknownErrorText={viewer.commonUnknownErrorText} />
        ) : activeSection === 'sect' ? (
          <SectSection unknownErrorText={viewer.commonUnknownErrorText} />
        ) : activeSection === 'announcements' ? (
          <AnnouncementsSection key={slug} slug={slug} unknownErrorText={viewer.commonUnknownErrorText} />
        ) : activeSection === 'schedule' ? (
          <ScheduleSection
            key={slug}
            slug={slug}
            defaultNickname={defaultNickname}
            unknownErrorText={viewer.commonUnknownErrorText}
          />
        ) : activeSection === 'market' ? (
          <MarketSection key={slug} slug={slug} unknownErrorText={viewer.commonUnknownErrorText} />
        ) : activeSection === 'allies' ? (
          <AlliesSection key={slug} slug={slug} unknownErrorText={viewer.commonUnknownErrorText} />
        ) : insights ? (
          <InsightsSection guild={guild} />
        ) : null}
      </VStack>
    </Page>
  );
}
