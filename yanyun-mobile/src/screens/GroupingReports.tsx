import React, { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { deleteCombatEncounter, generateGroupingRecap } from '../api';
import { useStyles } from '../appearance';
import type { Palette } from '../theme';
import type { documentsGroupingDetailBlocksQuery } from '../__generated__/documentsGroupingDetailBlocksQuery.graphql';
import { captureDialogVisit, dialogStack, openDialogPage, popDialogPage } from '../infra/dialog';

type Grouping = NonNullable<NonNullable<documentsGroupingDetailBlocksQuery['response']['viewer']['guild']>['grouping']>;
type Context = {
  grouping: Grouping;
  refresh: () => void;
  unknown: string;
};

function ConfirmReportAction({ grouping, refresh, unknown, label, pendingLabel, destructive, title, message, success, failure, submit }: Context & {
  label: string; pendingLabel?: string; destructive?: boolean; title: string; message: string;
  success: string; failure: string;
  submit: () => Promise<{ ok: boolean; error?: string | null }>;
}) {
  const s = useStyles(styles);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const focused = useRef<object | null>(null);
  const ownsDialog = useRef<() => boolean>(() => false);
  useFocusEffect(useCallback(() => {
    focused.current = {};
    return () => {
      focused.current = null;
      // Losing the server action also unmounts this trigger. Never close
      // another action opened after this one was dismissed.
      if (ownsDialog.current()) popDialogPage();
    };
  }, []));

  const open = () => {
    if (busy || dialogStack().length) return;
    const visit = focused.current;
    const confirm = async () => {
      if (!visit || visit !== focused.current || !ownsDialog.current()) return;
      popDialogPage();
      setBusy(true);
      setNotice('');
      try {
        const result = await submit();
        if (visit !== focused.current) return;
        if (result.ok) {
          setNotice(success);
          refresh();
        } else setNotice(failure.replace('{error}', () => result.error || unknown));
      } catch {
        if (visit === focused.current) setNotice(failure.replace('{error}', () => unknown));
      } finally {
        setBusy(false);
      }
    };
    openDialogPage({
      id: 'grouping-report-confirm',
      title,
      content: (
        <View style={s.stack}>
          <Text style={s.text}>{message}</Text>
          <View style={s.row}>
            <Pressable accessibilityRole="button" onPress={popDialogPage} style={s.button}>
              <Text style={s.text}>{grouping.confirmCancelLabel}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={confirm} style={s.button}>
              <Text style={destructive ? s.danger : s.action}>{grouping.confirmOkLabel}</Text>
            </Pressable>
          </View>
        </View>
      ),
    });
    ownsDialog.current = captureDialogVisit();
  };

  return (
    <View>
      <Pressable accessibilityRole="button" style={s.button} onPress={open} disabled={busy} accessibilityState={{ busy }}>
        <Text style={destructive ? s.danger : s.action}>{busy && pendingLabel ? pendingLabel : label}</Text>
      </Pressable>
      {!!notice && <Text accessibilityRole="alert" style={s.text}>{notice}</Text>}
    </View>
  );
}

type Props = Context & { id: string; title: string };

export function GroupingReports(props: Props) {
  return (
    <>
      <Recap {...props} />
      <CombatReports {...props} />
    </>
  );
}

function CombatReports(context: Context) {
  const s = useStyles(styles);
  const report = context.grouping.combatReport;
  if (!report || report.__typename === '%other') return null;
  return (
    <View style={s.card}>
      <Text accessibilityRole="header" style={s.title}>{report.title}</Text>
      {report.__typename === 'GroupingCombatReportReady' ? (
        <View style={s.stack}>
          <Text style={s.hint}>{report.encountersTitle}</Text>
          {report.encounters.map(row => (
            <View style={s.stack} key={row.id}>
              <Text style={s.text}>{row.bossName} · {row.resultText}</Text>
              <Text style={s.hint}>{[row.startedAtText, row.durationText, row.teamDpsText].filter(Boolean).join(' · ')}</Text>
              <Text style={s.hint}>{[row.uploaderText, row.sourceText].filter(Boolean).join(' · ')}</Text>
              {row.deleteAction && (
                <ConfirmReportAction {...context} destructive label={row.deleteAction.deleteLabel}
                  title={row.deleteAction.confirmTitle}
                  message={row.deleteAction.confirmMessageTemplate.replace('{boss}', () => row.bossName)}
                  success={row.deleteAction.toastDeleted} failure={row.deleteAction.toastDeleteFailedTemplate}
                  submit={() => deleteCombatEncounter(row.id)} />
              )}
            </View>
          ))}
        </View>
      ) : <Text style={s.hint}>{report.body}</Text>}
      {'failedHint' in report && !!report.failedHint && <Text style={s.hint}>{report.failedHint}</Text>}
    </View>
  );
}

function Recap({ id, title, ...context }: Props) {
  const s = useStyles(styles);
  const recap = context.grouping.recap;
  if (!recap || recap.__typename === '%other') return null;
  const actions = 'actions' in recap ? recap.actions : null;
  return (
    <View style={s.card}>
      <Text accessibilityRole="header" style={s.title}>{recap.title}</Text>
      {recap.__typename === 'GroupingRecapReady' ? (
        <View style={s.stack}>
          {recap.summaryLines.map((line, i) => <Text key={i} style={s.text}>{line}</Text>)}
          {recap.paragraphs.map((line, i) => <Text key={i} style={s.text}>{line}</Text>)}
          <Text style={s.hint}>{[recap.generatedAtText, recap.providerText, recap.versionText].filter(Boolean).join(' · ')}</Text>
        </View>
      ) : <Text style={s.hint}>{recap.body}</Text>}
      {'failedHint' in recap && !!recap.failedHint && <Text style={s.hint}>{recap.failedHint}</Text>}
      {actions && (
        <ConfirmReportAction {...context} key={recap.__typename}
          label={'generateLabel' in actions ? actions.generateLabel : actions.regenerateLabel}
          pendingLabel={actions.generatingLabel} title={actions.confirmTitle}
          message={actions.confirmMessageTemplate.replace('{title}', () => title)}
          success={actions.toastGenerated} failure={actions.toastFailedTemplate}
          submit={() => generateGroupingRecap(id)} />
      )}
    </View>
  );
}

const styles = (theme: Palette) => StyleSheet.create({
  card: { marginTop: 16, padding: 16, borderRadius: 14, gap: 10, backgroundColor: theme.surface },
  stack: { gap: 10 },
  row: { gap: 12, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end' },
  title: { color: theme.text, fontSize: 17, fontWeight: '600' },
  hint: { color: theme.textSecondary, fontSize: 14 },
  text: { color: theme.text, fontSize: 15, lineHeight: 22 },
  button: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start', paddingHorizontal: 12, borderWidth: 1, borderColor: theme.border, borderRadius: 10 },
  danger: { color: theme.danger, fontWeight: '600', fontSize: 15 },
  action: { color: theme.accentText, fontWeight: '600', fontSize: 15 },
});
