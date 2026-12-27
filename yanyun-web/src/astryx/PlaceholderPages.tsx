// Guild / car / admin / combat-report routes: Astryx shell wired to
// the route params and the real route queries, filled in by the next
// cutover chunks. Fetching GuildRouteQuery / GuildAdminRouteQuery /
// CombatReportPageQuery here also exercises the assembled documents
// (transitive fragments, stripped Relay directives) end to end.
import { useNavigate } from 'react-router-dom';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Card } from '@astryxdesign/core/Card';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { useOperationQuery } from '../lib/graphql';
import type { Viewer } from '../lib/viewer';
import { avatarToneClass } from './avatarTone';
import { BackButton, ErrorBanner, LoadingRows, Page } from './shared';

interface GuildRouteData {
  viewer: {
    commonLoadingGuildText: string;
    guild?: {
      slug: string;
      name: string;
      slogan?: string | null;
      avatarUrl?: string | null;
    } | null;
  };
}

interface GuildAdminRouteData {
  viewer: {
    commonLoadingGuildText: string;
    commonUnknownErrorText: string;
    guildAdmin?: {
      slug?: string;
      name?: string;
      adminLockedTitle?: string;
      adminLockedBody?: string;
    } | null;
  };
}

interface CombatReportData {
  combatReportPage: {
    __typename: string;
    title: string;
    body?: string;
  };
}

function ShellCard({ viewer, lines }: { viewer: Viewer; lines: string[] }) {
  const navigate = useNavigate();
  return (
    <VStack gap={4}>
      <BackButton label={viewer.pickerMyGuildsLabel} onClick={() => navigate('/')} />
      <Card padding={5} elevation="low">
        <VStack gap={3}>
          {viewer.user ? (
            <HStack gap={3} vAlign="center">
              <Avatar
                name={viewer.user.name}
                src={viewer.user.avatar ?? undefined}
                shape="circle"
                size="md"
                tooltip={false}
                className={avatarToneClass(viewer.user.discordId)}
              />
              <Text weight="semibold">{viewer.user.name}</Text>
            </HStack>
          ) : null}
          {lines.filter(Boolean).map((line, index) => (
            <Text key={index} color="secondary">{line}</Text>
          ))}
        </VStack>
      </Card>
    </VStack>
  );
}

export function GuildPlaceholder({ viewer, slug, carId }: {
  viewer: Viewer;
  slug: string;
  carId?: string;
}) {
  const { data, error, loading } = useOperationQuery<GuildRouteData>('GuildRouteQuery', { slug });
  const guild = data?.viewer?.guild ?? null;
  return (
    <Page
      title={guild?.name ?? slug}
      subtitle={guild?.slogan ?? data?.viewer?.commonLoadingGuildText}
      contentWidth={960}
    >
      {loading && !data ? <LoadingRows /> : null}
      {error ? <ErrorBanner title={viewer.commonUnknownErrorText} /> : null}
      {!loading && !error ? (
        <ShellCard viewer={viewer} lines={[slug, carId ?? '']} />
      ) : null}
    </Page>
  );
}

export function GuildAdminPlaceholder({ viewer, slug }: { viewer: Viewer; slug: string }) {
  const { data, error, loading } = useOperationQuery<GuildAdminRouteData>(
    'GuildAdminRouteQuery',
    { slug },
  );
  const guildAdmin = data?.viewer?.guildAdmin ?? null;
  return (
    <Page
      title={guildAdmin?.name ?? guildAdmin?.adminLockedTitle ?? slug}
      subtitle={guildAdmin?.adminLockedBody ?? data?.viewer?.commonLoadingGuildText}
      contentWidth={960}
    >
      {loading && !data ? <LoadingRows /> : null}
      {error ? <ErrorBanner title={data?.viewer?.commonUnknownErrorText ?? viewer.commonUnknownErrorText} /> : null}
      {!loading && !error ? <ShellCard viewer={viewer} lines={[slug]} /> : null}
    </Page>
  );
}

export function CombatReportPlaceholder({ viewer, slug, carId }: {
  viewer: Viewer;
  slug: string;
  carId: string;
}) {
  const { data, error, loading } = useOperationQuery<CombatReportData>('CombatReportPageQuery', {
    slug,
    groupingId: carId,
  });
  const page = data?.combatReportPage ?? null;
  return (
    <Page title={page?.title ?? slug} subtitle={page?.body} contentWidth={960}>
      {loading && !data ? <LoadingRows /> : null}
      {error ? <ErrorBanner title={viewer.commonUnknownErrorText} /> : null}
      {!loading && !error ? <ShellCard viewer={viewer} lines={[slug, carId]} /> : null}
    </Page>
  );
}
