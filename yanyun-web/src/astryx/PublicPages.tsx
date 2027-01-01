// Public surfaces: legal pages and the anonymous share pages. All
// copy arrives from the page shells (LegalPageQuery /
// CarSharePageQuery / BuildSharePageQuery); unknown share codes
// render the shell's not-found state.
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Grid } from '@astryxdesign/core/Grid';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack';
import { Heading, Text } from '@astryxdesign/core/Text';
import { Token } from '@astryxdesign/core/Token';
import { useOperationQuery } from '../lib/graphql';
import { fill, fmtDate } from '../lib/format';
import { browserShareImageDeps, runShareImage, shareImageFileName } from '../lib/shareImage';
import { fmt1, pct1, ratioPct1 } from './gear/legacy/gearStore';
import type { Viewer } from '../lib/viewer';
import { loginHref } from './HubPage';
import { ParentButton } from './PersonalNavigation';
import { ErrorBanner, LoadingRows, Page, SectionTitle, Tags } from './shared';

interface LegalPageData {
  legalPage: {
    kind: string;
    title: string;
    updatedText: string;
    backLabel: string;
    sections: Array<{ heading: string; body: string }>;
  };
}

export function LegalPage({ viewer, kind }: { viewer: Viewer; kind: 'TERMS' | 'PRIVACY' }) {
  const { data, error, loading } = useOperationQuery<LegalPageData>('LegalPageQuery', { kind });
  const { hash, key, search, state } = useLocation();
  const privacy = kind === 'PRIVACY';
  // The server returns sections in s1…s6 order across locales. A cold
  // fragment visit arrives before the headings exist in the document.
  useEffect(() => {
    if (!privacy || !data || !/^#s[1-9]\d*$/.test(hash)) return;
    const heading = document.getElementById(hash.slice(1));
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView?.({ block: 'start' });
  }, [privacy, data, hash, key]);
  if (loading && !data) {
    return (
      <Page titleLeading={<ParentButton fallback="/" />} title={kind === 'TERMS' ? viewer.footerTermsLabel : viewer.footerPrivacyLabel} contentWidth={760}>
        <LoadingRows />
      </Page>
    );
  }
  if (error || !data) {
    return (
      <Page titleLeading={<ParentButton fallback="/" />} title={kind === 'TERMS' ? viewer.footerTermsLabel : viewer.footerPrivacyLabel} contentWidth={760}>
        <ErrorBanner title={viewer.commonUnknownErrorText} />
      </Page>
    );
  }
  const page = data.legalPage;
  return (
    <Page titleLeading={<ParentButton fallback="/" />} title={page.title} subtitle={page.updatedText} contentWidth={760}>
      {privacy && <nav aria-label={page.title} className="privacy-index">
        {page.sections.map((section, index) => (
          <Link key={index} to={{ search, hash: '#s' + (index + 1) }} replace state={state}>
            {section.heading}
          </Link>
        ))}
      </nav>}
      {page.sections.map((section, index) => (
        <VStack key={index} gap={2}>
          <Heading level={2} {...(privacy && { id: 's' + (index + 1), tabIndex: -1, className: 'privacy-section' })}>
            {section.heading}
          </Heading>
          <Text className="legal-body">{section.body}</Text>
        </VStack>
      ))}
    </Page>
  );
}

interface CarShareData {
  viewer: { user: { discordId: string } | null };
  sharedGrouping: {
    exists: boolean;
    guildName: string;
    title: string;
    dungeonName?: string | null;
    startsAt: string;
    status: string;
    occupiedCount: number;
    maxSlots: number;
    seats: Array<{ index: number; occupied: boolean }>;
    shareKicker: string;
    shareLoginLabel: string;
    shareOpenLabel: string;
    shareNotFoundTitle: string;
    shareNotFoundBody: string;
    shareReadonlyHint: string;
    shareStatusOpenLabel: string;
    shareStatusClosedLabel: string;
    shareStatusCompletedLabel: string;
    sharePeopleTemplate: string;
    shareSeatsTitle: string;
    shareTypeLabel: string;
    shareImageUrl?: string | null;
    shareImageLabel: string;
    shareImageSaved: string;
    shareImageCopied: string;
    shareImageFailed: string;
    shareCopyFailedManual: string;
  };
}

export function CarSharePage({ viewer }: { viewer: Viewer }) {
  const { code = '' } = useParams();
  const { data, error, loading } = useOperationQuery<CarShareData>('CarSharePageQuery', { code });
  const [notice, setNotice] = useState<string | null>(null);
  if (loading && !data) {
    return <Page titleLeading={<ParentButton fallback="/" />} title={viewer.siteTitle} contentWidth={880}><LoadingRows /></Page>;
  }
  if (error || !data) {
    return (
      <Page titleLeading={<ParentButton fallback="/" />} title={viewer.siteTitle} contentWidth={880}>
        <ErrorBanner title={viewer.commonUnknownErrorText} />
      </Page>
    );
  }
  const page = data.sharedGrouping;
  const loggedIn = !!data.viewer?.user;
  // The short link is the one onward path: its landing split sends
  // members to the full squad page; login returns here first.
  const shortPath = `/c/${code}`;
  const ctaHref = loggedIn ? shortPath : loginHref(shortPath);
  const statusLabel = page.status === 'open'
    ? page.shareStatusOpenLabel
    : page.status === 'completed'
      ? page.shareStatusCompletedLabel
      : page.shareStatusClosedLabel;

  const shareCardImage = async () => {
    const imageUrl = page.shareImageUrl;
    if (!imageUrl) return;
    const linkUrl = `${window.location.origin}${shortPath}`;
    const result = await runShareImage(browserShareImageDeps(), {
      imageUrl,
      fileName: shareImageFileName(imageUrl),
      shareText: `${page.title} ${linkUrl}`,
      linkUrl,
    });
    if (result.kind === 'clipboard') setNotice(page.shareImageCopied);
    else if (result.kind === 'fallback') setNotice(result.copied ? page.shareImageSaved : page.shareCopyFailedManual);
    else if (result.kind === 'failed') setNotice(page.shareImageFailed);
  };

  return (
    <Page
      titleLeading={page.exists ? undefined : <ParentButton fallback="/" />}
      title={page.exists ? page.title : page.shareNotFoundTitle}
      subtitle={page.exists ? page.guildName : page.shareNotFoundBody}
      contentWidth={880}
    >
      <HStack gap={3} vAlign="center" wrap="wrap">
        <Text type="supporting" color="secondary">{page.shareKicker}</Text>
        <StackItem size="fill" />
        {page.exists && page.shareImageUrl ? (
          <Button
            label={page.shareImageLabel}
            variant="secondary"
            size="md"
            onClick={() => { void shareCardImage(); }}
          />
        ) : null}
        {page.exists ? (
          <Button
            label={loggedIn ? page.shareOpenLabel : page.shareLoginLabel}
            variant="primary"
            size="md"
            href={ctaHref}
          />
        ) : null}
      </HStack>
      {notice ? <Banner status="info" title={notice} /> : null}
      {page.exists ? (
        <>
          <HStack gap={2} vAlign="center" wrap="wrap">
            <Tags items={[page.shareTypeLabel, ...(page.dungeonName ? [page.dungeonName] : []), statusLabel]} />
            <Text hasTabularNumbers>
              {`${fmtDate(page.startsAt)} · ${fill(page.sharePeopleTemplate ?? '', { occupied: page.occupiedCount, max: page.maxSlots })}`}
            </Text>
          </HStack>
          <Card padding={4} elevation="low">
            <VStack gap={3}>
              <SectionTitle title={page.shareSeatsTitle} />
              <HStack gap={2} wrap="wrap">
                {page.seats.map((seat) => (
                  <Token
                    key={seat.index}
                    label={String(seat.index + 1)}
                    color={seat.occupied ? 'purple' : undefined}
                    size="md"
                  />
                ))}
              </HStack>
              <Text type="supporting" color="secondary">{page.shareReadonlyHint}</Text>
            </VStack>
          </Card>
        </>
      ) : null}
    </Page>
  );
}

interface BuildShareData {
  sharedBuild: {
    exists: boolean;
    name: string;
    buildLabel: string;
    xinfa: string[];
    snapTotal: number;
    snapA: number;
    snapB: number;
    snapD: number;
    snapYAcc: number;
    snapYCrit: number;
    snapYInt: number;
    items: Array<{
      slot: string;
      name: string;
      lines: Array<{ key: string; val: number }>;
      dingyin?: { name: string; val: number } | null;
      warnings: string[];
    }>;
    buildShareKicker: string;
    buildShareLoginLabel: string;
    buildShareNotFoundTitle: string;
    buildShareNotFoundBody: string;
    buildShareXinfaLabel: string;
  };
  gradPage: {
    gearGradLabel: string;
    gearYAccLabel: string;
    gearYCritLabel: string;
    gearYIntLabel: string;
    gearAffixes: Array<{ key: string; label: string; max: number; cy: number }>;
  };
}

export function BuildSharePage({ viewer }: { viewer: Viewer }) {
  const { code = '' } = useParams();
  const navigate = useNavigate();
  const { data, error, loading } = useOperationQuery<BuildShareData>('BuildSharePageQuery', { code });
  if (loading && !data) {
    return <Page titleLeading={<ParentButton fallback="/" />} title={viewer.siteTitle} contentWidth={880}><LoadingRows /></Page>;
  }
  if (error || !data) {
    return (
      <Page titleLeading={<ParentButton fallback="/" />} title={viewer.siteTitle} contentWidth={880}>
        <ErrorBanner title={viewer.commonUnknownErrorText} />
      </Page>
    );
  }
  const page = data.sharedBuild;
  const grad = data.gradPage;
  const affixByKey = new Map((grad.gearAffixes || []).map((a) => [a.key, { label: a.label, cy: a.cy }]));

  return (
    <Page
      titleLeading={page.exists ? undefined : <ParentButton fallback="/" />}
      title={page.exists ? page.name : page.buildShareNotFoundTitle}
      subtitle={page.exists ? page.buildLabel : page.buildShareNotFoundBody}
      contentWidth={880}
    >
      <HStack gap={3} vAlign="center" wrap="wrap">
        <Text type="supporting" color="secondary">{page.buildShareKicker}</Text>
        <StackItem size="fill" />
        {page.exists && <Button
          label={page.buildShareLoginLabel}
          variant="secondary"
          size="md"
          onClick={() => navigate('/')}
        />}
      </HStack>
      {page.exists ? (
        <>
          <Card padding={4} elevation="low">
            <HStack gap={5} vAlign="center" wrap="wrap">
              <VStack gap={0}>
                <Heading level={2}>{ratioPct1(page.snapTotal)}</Heading>
                <Text type="supporting" color="secondary">{grad.gearGradLabel}</Text>
              </VStack>
              <VStack gap={0}>
                <Text hasTabularNumbers>
                  {`${grad.gearGradLabel} ${ratioPct1(page.snapA)} / ${ratioPct1(page.snapB)} / ${ratioPct1(page.snapD)}`}
                </Text>
                <Text type="supporting" color="secondary" hasTabularNumbers>
                  {`${grad.gearYAccLabel} ${pct1(page.snapYAcc)} · ${grad.gearYCritLabel} ${pct1(page.snapYCrit)} · ${grad.gearYIntLabel} ${pct1(page.snapYInt)}`}
                </Text>
              </VStack>
              {page.xinfa.length > 0 ? (
                <Text>
                  <Text type="supporting" color="secondary">{`${page.buildShareXinfaLabel} `}</Text>
                  {page.xinfa.join(' · ')}
                </Text>
              ) : null}
            </HStack>
          </Card>
          <Grid columns={{ minWidth: 230, max: 3 }} gap={3}>
            {page.items.map((item, index) => (
              <SharedItemCard key={index} item={item} affixByKey={affixByKey} />
            ))}
          </Grid>
        </>
      ) : null}
    </Page>
  );
}

function SharedItemCard({ item, affixByKey }: {
  item: BuildShareData['sharedBuild']['items'][number];
  affixByKey: Map<string, { label: string; cy: number }>;
}) {
  // The affix closest to its Chengyin value leads the card.
  let mainIdx = -1;
  let mainRatio = -1;
  item.lines.forEach((line, ix) => {
    const affix = affixByKey.get(line.key);
    if (affix && affix.cy > 0) {
      const ratio = line.val / affix.cy;
      if (ratio > mainRatio) {
        mainRatio = ratio;
        mainIdx = ix;
      }
    }
  });
  const lineRow = (line: { key: string; val: number }, ix: number) => {
    const affix = affixByKey.get(line.key);
    const isMain = ix === mainIdx;
    return (
      <HStack key={ix} gap={3} vAlign="center">
        <StackItem size="fill">
          <Text weight={isMain ? 'semibold' : undefined}>{affix ? affix.label : line.key}</Text>
        </StackItem>
        <Text weight={isMain ? 'bold' : 'semibold'} hasTabularNumbers>{fmt1(line.val)}</Text>
      </HStack>
    );
  };
  return (
    <Card padding={3} elevation="low">
      <VStack gap={2}>
        <Text type="supporting" color="secondary">{item.slot}</Text>
        <Heading level={3}>{item.name || item.slot}</Heading>
        {mainIdx >= 0 && lineRow(item.lines[mainIdx], mainIdx)}
        {item.lines.map((line, ix) => (ix === mainIdx ? null : lineRow(line, ix)))}
        {item.dingyin ? (
          <HStack gap={3} vAlign="center">
            <StackItem size="fill"><Text>{item.dingyin.name}</Text></StackItem>
            <Text weight="semibold" hasTabularNumbers>{fmt1(item.dingyin.val)}</Text>
          </HStack>
        ) : null}
        {item.warnings.length > 0 ? (
          <Text type="supporting" color="secondary">{item.warnings.join(' · ')}</Text>
        ) : null}
      </VStack>
    </Card>
  );
}
