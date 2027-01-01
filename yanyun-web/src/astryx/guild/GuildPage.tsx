// Guild route root: GuildRouteQuery($slug) — presence of the Guild
// face IS the access verdict (server 3D). A null guild (missing /
// non-member) shows the same membership notice regardless of
// whether the link exists. The member face
// carries section labels; sections render only when their label was
// composed. Section navigation lives in the shell (sidebar on
// desktop, tab bar on mobile, see guildNav.ts); the page header
// names the active section, never the guild — the switcher in the
// corner already does. Secondary sections keep an in-page tab row
// on mobile, where the tab bar carries only the primary four.
// ?tab= deep-links the section; a car detail expands in place
// under the same header.
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ParentButton, useParentAction } from '../PersonalNavigation';
import { VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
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
import { AlliesSection, InsightsSection, insightsNodeOf } from './Sections';
import { guildBase, type Rec } from './common';
import { PersonalHomePage } from '../PersonalHomePage';


export function GuildPage({ viewer, slug, carId }: {
  viewer: Viewer;
  slug: string;
  carId?: string;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const returnFromCar = useParentAction(guildBase(slug) || '/');
  const [searchParams, setSearchParams] = useSearchParams();
  const isCompact = useCompact();
  const requested = carId ? null : searchParams.get('tab');
  const { data, error, loading } = useOperationQuery<Rec>('GuildRouteQuery', { slug });
  const guild: Rec | null = data?.viewer?.guild ?? null;
  const back = carId ? <ParentButton fallback={guildBase(slug) || '/'} /> : undefined;
  if (loading && !data) {
    return (
      <Page title={slug} titleLeading={back} contentWidth={880}>
        <LoadingRows />
      </Page>
    );
  }
  if (error) {
    return (
      <Page title={slug} titleLeading={back} contentWidth={880}>
        <ErrorBanner title={viewer.commonUnknownErrorText} />
      </Page>
    );
  }
  const unavailableCar = (
    <VStack gap={4}>
      <Text color="secondary">{data?.viewer?.commonCarAccessText}</Text>
      <Button label={data?.viewer?.commonCarBackLabel} variant="secondary" onClick={() =>
        location.state?.guildLink ? returnFromCar() : navigate(guildBase(slug) || '/', { replace: true })} />
    </VStack>
  );
  if (!guild && carId) {
    return <Page title={viewer.guildModeLabel} titleLeading={back} contentWidth={640}>{unavailableCar}</Page>;
  }
  if (!guild) {
    return (
      <Page title={viewer.guildModeLabel} subtitle={viewer.commonGuildAccessText} contentWidth={640}>
        <Button label={viewer.pickerMyGuildsLabel} variant="secondary" onClick={() =>
          hostGuildSlug() ? window.location.replace('https://yanyun.app/?tab=guilds')
            : navigate('/?tab=guilds', { replace: true })} />
      </Page>
    );
  }

  const insights = insightsNodeOf(guild);
  const tabs = ALL_SECTIONS
    .map((key) => ({
      key,
      label: sectionLabel(
        { ...guild, homeTabReservedLabel: viewer.personalNavReservedLabel }, key,
      ),
    }))
    .filter((t): t is { key: SectionKey; label: string } => !!t.label);
  // A shell label may outlive a board or an alliance permission.
  // Correct the current entry without dropping filters or the return path.
  const team = new URLSearchParams(searchParams);
  team.delete('tab');
  const unavailable = <Navigate replace to={{ pathname: location.pathname, search: team.toString(), hash: location.hash }}
    state={{ ...location.state, guildSectionUnavailable: requested }} />;
  if (requested && requested !== 'team' && (
    !isSectionKey(requested) || !tabs.some((t) => t.key === requested)
    || (requested === 'insights' && !insights)
  )) return unavailable;
  const activeSection = isSectionKey(requested) ? requested : 'team';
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
      navigate(`${base}/admin`, { state: { guildLink: true } });
    } else if (carId) {
      // A car detail is open: the section lives behind the home
      // route, so navigate there carrying the intended section.
      navigate(`${base || '/'}?tab=${key}`);
    } else {
      if (key !== 'team') team.set('tab', key);
      setSearchParams(team, { replace: true, state: { ...location.state, guildSectionUnavailable: false } });
    }
  };

  const frame = (content: React.ReactNode, carTitle?: string) => (
    <Page
      title={carTitle || activeLabel}
      titleLeading={back}
      subtitle={carId ? guild.name : [guild.slogan, guild.gameVersion].filter(Boolean).join(' · ') || undefined}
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
      {content}
    </Page>
  );

  if (carId) return (
    <CarDetail
      key={carId}
      slug={slug}
      carId={carId}
      frame={frame}
      defaultNickname={defaultNickname}
      unknownErrorText={viewer.commonUnknownErrorText}
      unavailable={unavailableCar}
      onBack={returnFromCar}
    />
  );
  return frame(
      <VStack gap={4}>
        {!requested && location.state?.guildSectionUnavailable && (
          <Banner status="info" title={viewer.commonGuildSectionUnavailableText} />
        )}
        {activeSection === 'team' ? (
          <CarList
            key={slug}
            slug={slug}
            defaultNickname={defaultNickname}
            unknownErrorText={viewer.commonUnknownErrorText}
          />
        ) : activeSection === 'reserved' ? (
          <PersonalHomePage key={slug} viewer={viewer} reservedGuildSlug={slug} />
        ) : activeSection === 'allies' ? (
          <AlliesSection key={slug} slug={slug} unavailable={unavailable} unknownErrorText={viewer.commonUnknownErrorText} />
        ) : insights ? (
          <InsightsSection guild={guild} />
        ) : null}
      </VStack>
  );
}
