// Guild admin route: Astryx shell wired to GuildAdminRouteQuery,
// filled in by the admin cutover chunk. (Guild home, car detail and
// combat report are real surfaces under ./guild/.)
import { useNavigate } from 'react-router-dom';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Card } from '@astryxdesign/core/Card';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { useOperationQuery } from '../lib/graphql';
import type { Viewer } from '../lib/viewer';
import { avatarToneClass } from './avatarTone';
import { BackButton, ErrorBanner, LoadingRows, Page } from './shared';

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

export function GuildAdminPlaceholder({ viewer, slug }: { viewer: Viewer; slug: string }) {
  const navigate = useNavigate();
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
      {!loading && !error ? (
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
              <Text color="secondary">{slug}</Text>
            </VStack>
          </Card>
        </VStack>
      ) : null}
    </Page>
  );
}
