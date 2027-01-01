import { ParentButton } from './PersonalNavigation';
// Create a guild (self-serve onboarding): name + slug + binding one
// Discord server the user can manage. The server list is
// backend-filtered (manageable ones only); slug availability is
// judged by SlugAvailableQuery and re-verified at creation. All copy
// comes from the viewer's create* fields (CreateGuildPageQuery).
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Icon } from '@astryxdesign/core/Icon';
import { List, ListItem } from '@astryxdesign/core/List';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { CheckIcon } from '@heroicons/react/24/outline';
import { executeOperation, useOperationQuery } from '../lib/graphql';
import type { Viewer } from '../lib/viewer';
import { GuildMark } from './GuildMark';
import { ErrorBanner, LoadingRows, Page } from './shared';

interface CreateGuildPageData {
  viewer: {
    discordServers: Array<{ id: string; name: string; icon?: string | null }>;
    createTitle: string;
    createSubtitle: string;
    createNameLabel: string;
    createNamePlaceholder: string;
    createSlugLabel: string;
    createSlugPlaceholder: string;
    createSlugCheckingText: string;
    createSlugTakenText: string;
    createSlugNote: string;
    createServerLabel: string;
    createNoServers1: string;
    createNoServers2: string;
    createSubmitLabel: string;
    createSubmittingLabel: string;
    createToastNameShort: string;
    createToastSlugRequired: string;
    createToastSlugBad: string;
    createToastServerRequired: string;
    createToastCreated: string;
    createToastFailed: string;
  };
}

export function CreateGuildPage({ viewer }: { viewer: Viewer }) {
  const { data, error, loading } = useOperationQuery<CreateGuildPageData>('CreateGuildPageQuery');
  if (loading && !data) {
    return (
      <Page titleLeading={<ParentButton />} title={viewer.pickerCreateGuildLabel} contentWidth={640}>
        <LoadingRows />
      </Page>
    );
  }
  if (error || !data) {
    return (
      <Page titleLeading={<ParentButton />} title={viewer.pickerCreateGuildLabel} contentWidth={640}>
        <ErrorBanner title={viewer.commonUnknownErrorText} />
      </Page>
    );
  }
  return <CreateForm page={data.viewer} />;
}

function CreateForm({ page }: {
  page: CreateGuildPageData['viewer'];
}) {
  const navigate = useNavigate();
  const servers = page.discordServers ?? [];
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [serverId, setServerId] = useState('');
  const selected = servers.some((server) => server.id === serverId);
  const [slugState, setSlugState] = useState<'idle' | 'checking' | 'ok' | 'bad'>('idle');
  const [slugOkMessage, setSlugOkMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ status: 'error' | 'success'; title: string } | null>(null);
  const timer = useRef<number | null>(null);

  // Slug input: normalize + debounce, then ask the backend — both the
  // verdict and the availability copy live on the backend.
  useEffect(() => {
    const value = slug.trim().toLowerCase();
    if (!selected || !value) {
      setSlugState('idle');
      return;
    }
    setSlugState('checking');
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      executeOperation<{ slugAvailable: boolean; viewer: { slugAvailableMessage: string } }>(
        'SlugAvailableQuery',
        { slug: value },
      )
        .then((res) => {
          if (res.slugAvailable) {
            setSlugOkMessage(res.viewer?.slugAvailableMessage ?? '');
            setSlugState('ok');
          } else {
            setSlugState('bad');
          }
        })
        .catch(() => setSlugState('idle'));
    }, 400);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [slug, selected]);

  const submit = async () => {
    const trimmedName = name.trim();
    const trimmedSlug = slug.trim().toLowerCase();
    if (trimmedName.length < 2) {
      setNotice({ status: 'error', title: page.createToastNameShort });
      return;
    }
    if (!trimmedSlug) {
      setNotice({ status: 'error', title: page.createToastSlugRequired });
      return;
    }
    if (slugState === 'bad') {
      setNotice({ status: 'error', title: page.createToastSlugBad });
      return;
    }
    if (!selected) {
      setNotice({ status: 'error', title: page.createToastServerRequired });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const data = await executeOperation<{
        createGuild: { ok: boolean; error: string | null; guild?: { slug: string; name: string } | null };
      }>('CreateGuildMutation', {
        input: { name: trimmedName, slug: trimmedSlug, discordGuildId: serverId },
      });
      const payload = data.createGuild;
      if (payload?.ok && payload.guild?.slug) {
        setNotice({ status: 'success', title: page.createToastCreated });
        navigate(`/${payload.guild.slug}`);
      } else {
        setNotice({ status: 'error', title: payload?.error || page.createToastFailed });
      }
    } catch {
      setNotice({ status: 'error', title: page.createToastFailed });
    } finally {
      setBusy(false);
    }
  };

  const slugHint = slugState === 'checking'
    ? page.createSlugCheckingText
    : slugState === 'ok'
      ? slugOkMessage
      : slugState === 'bad'
        ? page.createSlugTakenText
        : page.createSlugNote;

  return (
    <Page titleLeading={<ParentButton />} title={page.createTitle} subtitle={page.createSubtitle} contentWidth={640}>
      {notice ? <Banner status={notice.status} title={notice.title} /> : null}
      <Card padding={5} elevation="low">
        <VStack gap={4}>
          {servers.length === 0 ? (
            <VStack gap={2}>
              <Text weight="semibold">{page.createNoServers1}</Text>
              <Text color="secondary">{page.createNoServers2}</Text>
            </VStack>
          ) : (
            <VStack gap={2}>
              <Text weight="semibold">{page.createServerLabel}</Text>
              <List density="balanced" hasDividers edge="outset">
                {servers.map((server) => (
                  <ListItem
                    key={server.id}
                    isDisabled={busy}
                    onClick={() => setServerId(server.id)}
                    isSelected={serverId === server.id}
                    align="center"
                    startContent={(
                      <GuildMark
                        name={server.name}
                        size="sm"
                        src={server.icon
                          ? `https://cdn.discordapp.com/icons/${server.id}/${server.icon}.${server.icon.startsWith('a_') ? 'gif' : 'png'}?size=128`
                          : undefined}
                      />
                    )}
                    label={<Text weight="semibold" maxLines={1}>{server.name}</Text>}
                    endContent={serverId === server.id
                      ? <Icon icon={CheckIcon} size="sm" color="accent" />
                      : undefined}
                  />
                ))}
              </List>
            </VStack>
          )}
          {selected && (
            <>
              <TextInput
                label={page.createNameLabel}
                placeholder={page.createNamePlaceholder}
                value={name}
                onChange={(value) => setName(value.slice(0, 20))}
                width="100%"
              />
              <VStack gap={1}>
                <TextInput
                  label={page.createSlugLabel}
                  placeholder={page.createSlugPlaceholder}
                  value={slug}
                  onChange={(value) => setSlug(value.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40))}
                  width="100%"
                />
                <Text type="supporting" color="secondary">{slugHint}</Text>
              </VStack>
              <HStack gap={0}>
                <Button
                  label={busy ? page.createSubmittingLabel : page.createSubmitLabel}
                  variant="primary"
                  size="lg"
                  width="100%"
                  isLoading={busy}
                  isDisabled={busy}
                  onClick={() => { void submit(); }}
                />
              </HStack>
            </>
          )}
        </VStack>
      </Card>
    </Page>
  );
}
