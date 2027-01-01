// Shared page frame + primitives for the Astryx surfaces: Astryx
// Layout (contentWidth caps per docs/layout: 640 text/forms, 960
// mixed, master-detail = 640 + panel), one lead title + one primary
// action in the header, rows for dense data, StatusDot/Token for
// status/tags (Badge = counts only), md controls. Adapted from the
// v2 preview's screens/shared.tsx; every string rendered here arrives
// via props from backend copy fields.
import type { ReactNode } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Grid } from '@astryxdesign/core/Grid';
import { Layout, LayoutContent, LayoutFooter, LayoutHeader, LayoutPanel } from '@astryxdesign/core/Layout';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack';
import { Heading, Text } from '@astryxdesign/core/Text';
import { Token } from '@astryxdesign/core/Token';
import { useMediaQuery } from '@astryxdesign/core/hooks';
import { Icon } from '@astryxdesign/core/Icon';
import { ChevronLeftIcon } from '@heroicons/react/24/outline';

// Keep the five personal tabs aligned as the sidebar stays in place.
export const PERSONAL_TAB_WIDTH = 720;

export function useCompact(): boolean {
  return useMediaQuery('(max-width: 768px)');
}

/**
 * Standard page: LayoutHeader (title, supporting line, optional
 * primary action + toolbar row), LayoutContent, optional end panel
 * (master-detail; dropped by caller on narrow), optional footer.
 * contentWidth is the TOTAL aligned width including the panel.
 */
export function Page({ title, fixedHeader, subtitle, titleLeading, action, toolbar, contentWidth = 960, panel, panelLabel, panelWidth = 360, showActionOnCompact = false, headerDivider = true, className, footer, children }: {
  title: string;
  fixedHeader?: boolean;
  subtitle?: string;
  /** Identity mark rendered left of the title block (guild header). */
  titleLeading?: ReactNode;
  action?: ReactNode;
  toolbar?: ReactNode;
  /**
   * Hairline under the header. Surfaces whose toolbar already
   * carries its own selected-state rule (guild home tabs) turn it
   * off: layering and spacing separate header from content, not a
   * full-bleed line (site design draft, 2026-12-27).
   */
  headerDivider?: boolean;
  /** Page-scoped styling hook (guild home type scale). */
  className?: string;
  contentWidth?: number;
  panel?: ReactNode;
  panelLabel?: string;
  panelWidth?: number;
  /** Header action also on compact; default off (in-content CTA carries it). */
  showActionOnCompact?: boolean;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const isCompact = useCompact();
  return (
    <Layout
      height={fixedHeader ? 'fill' : 'auto'}
      contentWidth={contentWidth}
      className={className}
      header={
        <LayoutHeader hasDivider={headerDivider && !isCompact} padding={isCompact ? 4 : 5}>
          <VStack gap={3}>
            <HStack gap={3} vAlign="center">
              {titleLeading}
              <StackItem size="fill">
                <VStack gap={1}>
                  <Heading level={1} type={isCompact ? undefined : 'display-3'} maxLines={1}>{title}</Heading>
                  {subtitle ? (
                    <Text type="supporting" color="secondary">{subtitle}</Text>
                  ) : null}
                </VStack>
              </StackItem>
              {!isCompact && action ? action : null}
            </HStack>
            {toolbar}
            {isCompact && showActionOnCompact && action ? (
              <HStack gap={2} hAlign="end">{action}</HStack>
            ) : null}
          </VStack>
        </LayoutHeader>
      }
      content={
        <LayoutContent padding={isCompact ? 4 : 5}>
          <VStack gap={5}>{children}</VStack>
        </LayoutContent>
      }
      end={panel ? (
        <LayoutPanel width={panelWidth} hasDivider isScrollable padding={5} label={panelLabel ?? title}>
          {panel}
        </LayoutPanel>
      ) : undefined}
      footer={footer ? (
        <LayoutFooter hasDivider padding={isCompact ? 4 : 5}>
          {footer}
        </LayoutFooter>
      ) : undefined}
    />
  );
}

export function SectionTitle({ title, subtitle, action }: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <HStack gap={3} vAlign="center">
      <StackItem size="fill">
        <VStack gap={0}>
          <Heading level={2}>{title}</Heading>
          {subtitle ? <Text color="secondary">{subtitle}</Text> : null}
        </VStack>
      </StackItem>
      {action}
    </HStack>
  );
}

/** Status = dot + text at a fixed left edge, never a Badge. */
export function StatusLine({ variant, label, meta }: {
  variant: 'success' | 'neutral' | 'warning' | 'error' | 'accent';
  label: string;
  meta?: string;
}) {
  return (
    <HStack gap={2} vAlign="center">
      <StatusDot variant={variant} label={label} />
      <Text color="secondary" maxLines={1}>{meta ? `${label} · ${meta}` : label}</Text>
    </HStack>
  );
}

export function Tags({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <HStack gap={2} wrap="wrap">
      {items.map((item) => <Token key={item} label={item} size="md" />)}
    </HStack>
  );
}

/** Headline numbers as discrete widget tiles (dashboard pattern). */
export function StatTiles({ items }: { items: Array<{ label: string; value: string; note?: string }> }) {
  return (
    <Grid columns={{ minWidth: 132, max: 4 }} gap={3}>
      {items.map((item) => (
        <Card key={item.label} padding={4} elevation="low">
          <VStack gap={1}>
            <Text color="secondary">{item.label}</Text>
            <Heading level={2}>{item.value}</Heading>
            {item.note ? <Text type="supporting" color="secondary">{item.note}</Text> : null}
          </VStack>
        </Card>
      ))}
    </Grid>
  );
}

export function BackButton({ label, onClick }: { label: string; onClick: () => void }) {
  // One clean affordance: chevron icon + label. Backend copy is
  // arrow-free; strip any legacy leading arrow so a stale label
  // can never double up with the icon.
  const clean = label.replace(/^[‹←<\s]+/, '');
  return (
    <HStack gap={0} hAlign="start">
      <Button
        label={clean}
        icon={<Icon icon={ChevronLeftIcon} size="sm" />}
        variant="ghost"
        size="md"
        onClick={onClick}
      />
    </HStack>
  );
}

/** Text-free loading placeholder (no copy exists before data lands). */
export function LoadingRows() {
  return (
    <VStack gap={3} aria-busy="true">
      <Skeleton height={28} width="45%" />
      <Skeleton height={64} />
      <Skeleton height={64} />
      <Skeleton height={64} />
    </VStack>
  );
}

/** Error surface: title is the backend's generic error copy. */
export function ErrorBanner({ title }: { title: string }) {
  return <Banner status="error" title={title} />;
}
