import { copy } from '../copy';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Updates from 'expo-updates';
import { type Palette } from '../theme';
import { useSession } from '../session';
import { checkAndApplyUpdate, isUpdateRequiredError } from '../updateRequired';
import { useStyles } from '../appearance';

// Relay surface boundary: a query error (incl. blocks field errors) shows
// a native retry state instead of a blank screen; retry is triggered by
// the parent changing fetchKey (remounting this boundary resets the error
// state). Error copy uses the viewer's commonRenderErrorTemplate
// ({message}) + commonRenderErrorHint (same fields as the Web error
// boundary); the placeholder below is used only before session copy is
// ready. Retry/loading copy has no catalog fields yet (commonLoadingText
// / commonRetryLabel are pending backend fields); placeholders are kept
// for now and listed in the missing-fields list.
//
// An UPDATE_REQUIRED verdict from the server (stale document or
// below-floor blocks version; see src/updateRequired.ts) renders the
// update screen instead: the server's catalog message, plus a button
// that checks expo-updates, applies the OTA, and reloads. Button and
// unavailable-hint copy come from the viewer fields
// commonUpdateRequiredActionLabel / commonUpdateRequiredUnavailableHint
// (zero-string rule: no local copy beyond the pre-existing
// placeholders; before session copy is ready the button shows an
// ellipsis and the hint waits for the server text).
export class AsyncBoundary extends React.Component<
  { children: React.ReactNode; onRetry: () => void; retrySignal?: number },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidUpdate(previous: Readonly<AsyncBoundary['props']>) {
    // Restore a failed query on reconnect without remounting a healthy
    // form or bypassing a required update.
    const { error } = this.state;
    if (error && previous.retrySignal !== this.props.retrySignal && !isUpdateRequiredError(error)) {
      this.setState({ error: null });
    }
  }

  render() {
    if (this.state.error) {
      if (isUpdateRequiredError(this.state.error)) {
        return <UpdateRequiredView message={this.state.error.message} />;
      }
      const error = this.state.error;
      const offline = this.props.retrySignal !== undefined &&
        (error.name === 'AbortError' || /network request failed|failed to fetch|load failed/i.test(error.message));
      return <BoundaryError offline={offline} message={String(error.message || error)} onRetry={this.props.onRetry} />;
    }
    return this.props.children;
  }
}

export function UpdateRequiredView({ message }: { message: string }) {
  const styles = useStyles(createStyles);
  const { text } = useSession();
  const [checking, setChecking] = React.useState(false);
  const [unavailable, setUnavailable] = React.useState(false);
  const onUpdate = React.useCallback(async () => {
    if (checking) return;
    setChecking(true);
    setUnavailable(false);
    const outcome = await checkAndApplyUpdate(Updates);
    // 'reloading' restarts the app; only the dead end needs state.
    if (outcome === 'unavailable') {
      setUnavailable(true);
      setChecking(false);
    }
  }, [checking]);
  return (
    <View style={styles.box}>
      <Text style={styles.text}>{message}</Text>
      {unavailable && (
        <Text style={styles.hint}>{text.commonUpdateRequiredUnavailableHint || copy('Install the latest version and try again.')}</Text>
      )}
      <Pressable style={styles.btn} onPress={onUpdate} disabled={checking}>
        <Text style={styles.btnText}>
          {checking ? '…' : (text.commonUpdateRequiredActionLabel || copy('Check for updates'))}
        </Text>
      </Pressable>
    </View>
  );
}

function BoundaryError({ offline, message, onRetry }: { offline: boolean; message: string; onRetry: () => void }) {
  const styles = useStyles(createStyles);
  const { text } = useSession();
  const tpl = text.commonRenderErrorTemplate;
  const main = tpl ? tpl.split('{message}').join(message) : '加载失败，请检查网络后重试';
  return (
    <View style={styles.box}>
      <Text style={styles.text}>{offline ? copy('Could not connect. Check your connection.') : main}</Text>
      {!offline && !!text.commonRenderErrorHint && <Text style={styles.hint}>{text.commonRenderErrorHint}</Text>}
      <Pressable accessibilityRole="button" style={styles.btn} onPress={onRetry}>
        <Text style={styles.btnText}>{copy('Retry')}</Text>
      </Pressable>
    </View>
  );
}

export function LoadingView({ label = '加载中…' }: { label?: string }) {
  const styles = useStyles(createStyles);
  return (
    <View style={styles.box}>
      <Text style={styles.loadingText}>{label}</Text>
    </View>
  );
}

const createStyles = (theme: Palette) => StyleSheet.create({
  box: { paddingVertical: 48, alignItems: 'center', gap: 16 },
  text: { color: theme.danger, fontSize: 14, textAlign: 'center', paddingHorizontal: 24 },
  loadingText: { color: theme.textSecondary, fontSize: 14 },
  hint: { color: theme.textSecondary, fontSize: 13, textAlign: 'center', paddingHorizontal: 24 },
  btn: { borderWidth: 1, borderColor: theme.border, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 22 },
  btnText: { color: theme.accentText, fontSize: 14, fontWeight: '600' },
});
