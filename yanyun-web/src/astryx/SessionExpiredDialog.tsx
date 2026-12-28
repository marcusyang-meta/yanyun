// In-page session expiry prompt. The dialog overlays the page
// without unmounting it, so unsubmitted form state stays exactly
// where it was. Re-login opens in a new window: the fresh session
// cookie lands on the same host family, and the member returns to
// this tab and retries — no navigation away from the form, no
// returnTo round trip through the page they were editing. All copy
// is backend-served on the viewer shell.
import { Button } from '@astryxdesign/core/Button';
import { Dialog } from '@astryxdesign/core/Dialog';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Heading, Text } from '@astryxdesign/core/Text';
import type { Viewer } from '../lib/viewer';
import { loginHref } from './HubPage';

export function SessionExpiredDialog({ viewer, returnTo, onDismiss }: {
  viewer: Viewer;
  returnTo: string;
  onDismiss: () => void;
}) {
  return (
    <Dialog
      isOpen
      onOpenChange={(isOpen) => { if (!isOpen) onDismiss(); }}
      width={480}
      padding={6}
      aria-label={viewer.loginSessionExpiredTitle}
    >
      <VStack gap={4}>
        <Heading level={2}>{viewer.loginSessionExpiredTitle}</Heading>
        <Text color="secondary">{viewer.loginSessionExpiredBody}</Text>
        <HStack gap={2} hAlign="end" wrap="wrap">
          <Button
            label={viewer.loginSessionExpiredStayLabel}
            variant="secondary"
            size="md"
            onClick={onDismiss}
          />
          <Button
            label={viewer.loginButtonLabel}
            variant="primary"
            size="md"
            href={loginHref(returnTo)}
            target="_blank"
            rel="noopener noreferrer"
          />
        </HStack>
      </VStack>
    </Dialog>
  );
}
