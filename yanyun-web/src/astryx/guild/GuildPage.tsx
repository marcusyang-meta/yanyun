// Guild route root: GuildRouteQuery($slug) — presence of the Guild
// face IS the access verdict (server 3D). A null guild (missing /
// unbound / non-member) leaves to the platform home, or to the apex
// home on a guild subdomain instead of looping. The member face
// carries section labels; sections render only when their label was
// composed. Section navigation lives in the shell (sidebar on
// desktop, tab bar on mobile, see guildNav.ts); the page header
// names the active section, never the guild — the switcher in the
// corner already does. Secondary sections keep an in-page tab row
// on mobile, where the tab bar carries only the primary four.
// ?tab= deep-links the section; a car detail expands in place
// under the same header.
import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { VStack } from '@astryxdesign/core/Stack';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import { useOperationQuery } from '../../lib/graphql';
import { hostGuildSlug } from '../../lib/hostGuild';
import type { Viewer } from '../../lib/viewer';
import {
  ALL_SECTIONS, SECONDARY_SECTIONS, isSectionKey, sectionLabel, type SectionKey,
} from '../guildNav';
import { ErrorBanner, LoadingRows, Page, useCompact } from '../shared';
import { CarDetail } from './CarDetail';
import { CarList } from './CarList';
import { DexSection, SectSection } from './Guides';
import {
  AlliesSection, AnnouncementsSection, InsightsSection, MarketSection, ScheduleSection,
  insightsNodeOf,
} from './Sections';
import { guildBase, type Rec } from './common';


export function GuildPage({ viewer, slug, carId }: {
  viewer: Viewer;
  slug: string;
  carId?: string;
}) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const isCompact = useCompact();
  const [section, setSection] = useState<SectionKey>(() => {
    const t = searchParams.get('tab');
    return isSectionKey(t) ? t : 'team';
  });
  // Keep the section in sync with ?tab= when shell navigation lands
  // here (same component instance, new search params); no tab param
  // is the team section, so sidebar/tab-bar taps always land right.
  const tabParam = searchParams.get('tab');
  useEffect(() => {
    if (!carId) setSection(isSectionKey(tabParam) ? tabParam : 'team');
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
      <Page title={slug} contentWidth={880}>
        <LoadingRows />
      </Page>
    );
  }
  if (error) {
    return (
      <Page title={slug} contentWidth={880}>
        <ErrorBanner title={viewer.commonUnknownErrorText} />
      </Page>
    );
  }
  if (!guild) {
    if (onHost) {
      return (
        <Page title={slug} contentWidth={880}>
          <LoadingRows />
        </Page>
      );
    }
    return <Navigate to="/" replace />;
  }

  const insights = insightsNodeOf(guild);
  const tabs = ALL_SECTIONS
    .map((key) => ({ key, label: sectionLabel(guild, key) }))
    .filter((t): t is { key: SectionKey; label: string } => !!t.label);
  const activeSection = tabs.some((t) => t.key === section) ? section : 'team';
  const activeLabel = tabs.find((t) => t.key === activeSection)?.label
    ?? sectionLabel(guild, 'team') ?? slug;
  // Secondary sections have no mobile tab-bar slot; their tab row
  // (plus the admin entry, which the desktop sidebar carries)
  // renders in-page on compact widths only.
  const secondaryTabs = tabs.filter(
    (t) => (SECONDARY_SECTIONS as readonly string[]).includes(t.key),
  );
  const defaultNickname = guild.viewerNick || viewer.user?.name || '';
  const base = guildBase(slug);

  const selectSection = (key: string) => {
    if (key === 'admin') {
      navigate(`${base}/admin`);
    } else if (carId) {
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
      title={activeLabel}
      subtitle={[guild.slogan, guild.gameVersion].filter(Boolean).join(' · ') || undefined}
      contentWidth={880}
      headerDivider={false}
      className="guild-page"
      toolbar={isCompact && (secondaryTabs.length > 0 || guild.homeAdminLabel) ? (
        <TabList
          value={carId ? '' : activeSection}
          onChange={selectSection}
          size="md"
          hasDivider={false}
          className="guild-tabs"
        >
          {secondaryTabs.map((t) => (
            <Tab key={t.key} value={t.key} label={t.label} />
          ))}
          {guild.homeAdminLabel ? (
            <Tab value="admin" label={guild.homeAdminLabel} />
          ) : null}
        </TabList>
      ) : undefined}
    >
      <VStack gap={4}>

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
