// Create/edit car form as an Astryx dialog, wired to
// GroupingFormDungeonsQuery + GroupingFormCreate/UpdateMutation and
// the guild-shared template mutations. Behavior parity with the
// production GroupingForm: auto-title follows nickname/type until
// edited, capacity is derived per type (EXPLORE picks 5/10, submitted
// as maxSlots), dungeon only for TALENT/RACE, leader nickname is
// read-only (server names the seat), weekly recurrence and custom
// signup fields are create-only, templates prefill/save/delete.
// All copy arrives in the `text` bundle from the host page query.
import { useMemo, useState, type ReactNode } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Divider } from '@astryxdesign/core/Divider';
import { List, ListItem } from '@astryxdesign/core/List';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack';
import { Switch } from '@astryxdesign/core/Switch';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useOperationQuery } from '../../lib/graphql';
import { fill, parseStartsAt } from '../../lib/format';
import {
  ConfirmDialog, FormDialog, NoticeBanner, SelectField, failureText, runMutation, useNotice,
  type Rec,
} from './common';

export interface CustomFieldDraft {
  label: string;
  fieldType: string;
  optionsText: string;
  required: boolean;
}

function draftsFromFields(fields: Rec[] | null | undefined): CustomFieldDraft[] {
  return (fields ?? []).map((f) => ({
    label: f.label ?? '',
    fieldType: f.fieldType ?? 'TEXT',
    optionsText: ((f.options ?? []) as string[]).join('\n'),
    required: !!f.required,
  }));
}

function fieldInputsFromDrafts(drafts: CustomFieldDraft[]) {
  return drafts
    .filter((d) => d.label.trim())
    .map((d) => ({
      label: d.label.trim(),
      fieldType: d.fieldType,
      options: d.fieldType === 'CHOICE'
        ? d.optionsText.split('\n').map((o) => o.trim()).filter(Boolean)
        : [],
      required: d.required,
    }));
}

/** One labelled form field: visible label row + control, so
 * controls with aria-only labels (SegmentedControl) align with
 * labelled fields (Selector/TextInput) in the same row. */
function FormField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <VStack gap={2}>
      <Text weight="semibold">{label}</Text>
      {children}
    </VStack>
  );
}

export interface CarFormInitial {
  title: string;
  type: string;
  startsAt: string;
  maxSlots?: number | null;
}

export function CarForm({ slug, text, mode, groupingId, initial, defaultType, defaultNickname, templates, onTemplatesChanged, onClose, onDone }: {
  slug: string;
  text: Rec;
  mode: 'create' | 'edit';
  groupingId?: string;
  initial?: CarFormInitial;
  defaultType?: string;
  defaultNickname?: string;
  templates?: Rec[] | null;
  onTemplatesChanged?: () => void;
  onClose: () => void;
  onDone: () => void;
}) {
  const isEdit = mode === 'edit';
  const { notice, show } = useNotice();
  const now = useMemo(() => new Date(), []);
  const initDate = useMemo(() => {
    if (initial?.startsAt) {
      const d = parseStartsAt(initial.startsAt);
      if (d) return d;
    }
    return now;
  }, [initial, now]);

  const [title, setTitle] = useState(initial?.title || '');
  // A prefilled title (schedule launch / edit) counts as touched so
  // the auto-title does not overwrite it.
  const [titleTouched, setTitleTouched] = useState(isEdit || !!initial?.title);
  const [type, setType] = useState(initial?.type || defaultType || 'ACTIVITY');
  const [month, setMonth] = useState(initDate.getMonth() + 1);
  const [day, setDay] = useState(initDate.getDate());
  const [hour, setHour] = useState(isEdit || initial?.startsAt ? initDate.getHours() : 20);
  const [minute, setMinute] = useState(isEdit || initial?.startsAt ? initDate.getMinutes() : 0);
  const [dungeonId, setDungeonId] = useState('');
  const nickname = defaultNickname || '';
  const [sect, setSect] = useState('');
  const [exploreSize, setExploreSize] = useState(10);
  const [weekly, setWeekly] = useState(false);
  const [fieldDrafts, setFieldDrafts] = useState<CustomFieldDraft[]>([]);
  const [busy, setBusy] = useState(false);
  const [titleErr, setTitleErr] = useState(false);

  const dex = useOperationQuery<Rec>('GroupingFormDungeonsQuery');
  const dungeons: Rec[] = dex.data?.dexPage?.current ?? [];
  const sectOptions: Rec[] = dex.data?.dexPage?.sectOptions ?? [];

  const typeShorts: Record<string, string> = {
    ACTIVITY: text.typeShortActivity, TALENT: text.typeShortTalent, RACE: text.typeShortRace,
    TOWER: text.typeShortTower, EXPLORE: text.typeShortCoopExplore,
  };
  const typeOpts = [
    { value: 'ACTIVITY', label: text.formTypeActivityLabel },
    { value: 'TALENT', label: text.formTypeTalentLabel },
    { value: 'RACE', label: text.formTypeRaceLabel },
    { value: 'TOWER', label: text.formTypeTowerLabel },
    { value: 'EXPLORE', label: text.formTypeExploreLabel },
  ];
  const autoTitle = fill(text.formTitleTemplate ?? '', {
    nickname: nickname.trim(),
    type: typeShorts[type] ?? '',
  });
  const shownTitle = isEdit || titleTouched ? title : autoTitle;

  const selectedDungeon = dungeons.find((d) => String(d.id) === String(dungeonId));
  const maxSlots = type === 'EXPLORE' ? (isEdit ? (initial?.maxSlots ?? 10) : exploreSize)
    : type === 'ACTIVITY' || type === 'TOWER' ? 10
      : selectedDungeon && (Number(selectedDungeon.size) === 5 || Number(selectedDungeon.size) === 10)
        ? Number(selectedDungeon.size)
        : type === 'TALENT' ? 5 : 10;
  const slotsHint = type === 'ACTIVITY' ? text.formHintActivity
    : type === 'TOWER' ? text.formHintTower
      : type === 'EXPLORE' ? text.formHintExplore
        : selectedDungeon
          ? fill(text.formHintDungeonTemplate ?? '', { name: selectedDungeon.name, max: maxSlots })
          : type === 'TALENT' ? text.formHintTalent : text.formHintRace;

  const submit = async () => {
    const t = shownTitle.trim();
    if (!t) { setTitleErr(true); return; }
    setTitleErr(false);
    if (!isEdit && !sect) { show('error', text.formToastSect); return; }
    const dt = new Date(now.getFullYear(), month - 1, day, hour, minute, 0);
    const startsAt = String(Math.floor(dt.getTime() / 1000));
    setBusy(true);
    try {
      if (isEdit) {
        const res = await runMutation('GroupingFormUpdateMutation',
          { id: groupingId, input: { title: t, startsAt } }, 'updateGrouping');
        if (res.ok) { show('success', text.formToastSaved); onDone(); }
        else show('error', failureText(text.formToastSaveFailedTemplate, res.error, text.unknownErrorText));
      } else {
        const res = await runMutation('GroupingFormCreateMutation', {
          input: {
            slug, title: t, type, startsAt,
            dungeonId: type === 'ACTIVITY' || type === 'TOWER' || type === 'EXPLORE'
              ? null : (dungeonId || null),
            ...(type === 'EXPLORE' ? { maxSlots: exploreSize } : {}),
            ...(weekly ? { weeklyRecurring: true } : {}),
            seats: [{ nickname: nickname.trim(), weapon: sect }],
            customFields: fieldInputsFromDrafts(fieldDrafts),
          },
        }, 'createGrouping');
        if (res.ok) { show('success', text.formToastPosted); onDone(); }
        else show('error', failureText(text.formToastCreateFailedTemplate, res.error, text.unknownErrorText));
      }
    } finally {
      setBusy(false);
    }
  };

  /* ---- Guild-shared templates (create mode only) ---- */
  const showTemplates = !isEdit && !!text.templateSectionTitle;
  const [appliedTemplateId, setAppliedTemplateId] = useState<string | null>(null);
  const [editingTemplate, setEditingTemplate] = useState<Rec | null>(null);
  const [templateName, setTemplateName] = useState('');
  const [confirmDeleteTemplate, setConfirmDeleteTemplate] = useState<Rec | null>(null);
  const [templateBusy, setTemplateBusy] = useState(false);

  const applyTemplate = (t: Rec) => {
    setType(t.type);
    setTitle(t.title);
    setTitleTouched(true);
    if (t.type === 'EXPLORE' && (t.maxSlots === 5 || t.maxSlots === 10)) setExploreSize(t.maxSlots);
    setDungeonId(t.dungeonId ?? '');
    const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + (t.startDaysAhead || 0));
    setMonth(target.getMonth() + 1);
    setDay(target.getDate());
    setHour(t.startHour);
    setMinute(t.startMinute);
    setAppliedTemplateId(t.id);
    setFieldDrafts(draftsFromFields(t.customFields));
    setTitleErr(false);
  };

  const daysAheadFromForm = () => {
    const picked = new Date(now.getFullYear(), month - 1, day);
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.max(0, Math.round((picked.getTime() - today.getTime()) / 86400000));
  };

  const saveTemplate = async () => {
    const t = shownTitle.trim();
    if (!t) { setTitleErr(true); return; }
    const input = {
      name: templateName.trim() || t, type, title: t,
      dungeonId: type === 'ACTIVITY' || type === 'TOWER' || type === 'EXPLORE'
        ? null : (dungeonId || null),
      ...(type === 'EXPLORE' ? { maxSlots: exploreSize } : {}),
      startsInDays: daysAheadFromForm(), startHour: hour, startMinute: minute,
      customFields: fieldInputsFromDrafts(fieldDrafts),
    };
    setTemplateBusy(true);
    try {
      const res = editingTemplate
        ? await runMutation('GroupingFormUpdateTemplateMutation',
          { id: editingTemplate.id, input }, 'updateGroupingTemplate')
        : await runMutation('GroupingFormCreateTemplateMutation',
          { input: { slug, ...input } }, 'createGroupingTemplate');
      if (res.ok) {
        show('success', text.templateToastSaved);
        setEditingTemplate(null);
        setTemplateName('');
        onTemplatesChanged?.();
      } else {
        show('error', failureText(text.templateToastSaveFailedTemplate, res.error, text.unknownErrorText));
      }
    } finally {
      setTemplateBusy(false);
    }
  };

  const deleteTemplate = async (t: Rec) => {
    const res = await runMutation('GroupingFormDeleteTemplateMutation', { id: t.id }, 'deleteGroupingTemplate');
    if (res.ok) {
      show('success', text.templateToastDeleted);
      if (editingTemplate?.id === t.id) { setEditingTemplate(null); setTemplateName(''); }
      if (appliedTemplateId === t.id) setAppliedTemplateId(null);
      onTemplatesChanged?.();
    } else {
      show('error', failureText(text.templateToastDeleteFailedTemplate, res.error, text.unknownErrorText));
    }
  };

  const templateWhen = (t: Rec) => {
    const time = `${String(t.startHour).padStart(2, '0')}:${String(t.startMinute).padStart(2, '0')}`;
    if (t.startDaysAhead === 0) return fill(text.templateWhenTodayTemplate ?? '', { time });
    if (t.startDaysAhead === 1) return fill(text.templateWhenTomorrowTemplate ?? '', { time });
    return fill(text.templateWhenDaysTemplate ?? '', { days: t.startDaysAhead, time });
  };

  const minuteOptions = [...new Set([0, 15, 30, 45, minute])].sort((a, b) => a - b);

  return (
    <>
      <FormDialog
        isOpen
        onClose={onClose}
        title={isEdit ? text.formEditTitle : text.formCreateTitle}
        width={640}
        footer={(
          <HStack gap={2} hAlign="end">
            <Button label={text.formCancelLabel} variant="secondary" size="md" isDisabled={busy} onClick={onClose} />
            <Button
              label={busy ? text.formSubmittingLabel : isEdit ? text.formSubmitEditLabel : text.formSubmitCreateLabel}
              variant="primary"
              size="md"
              isDisabled={busy}
              isLoading={busy}
              onClick={() => { void submit(); }}
            />
          </HStack>
        )}
      >
        <VStack gap={4}>
          {!isEdit && text.createAudience ? (
            <Text type="supporting" color="secondary">{text.createAudience}</Text>
          ) : null}
          <NoticeBanner notice={notice} />

          {showTemplates ? (
            <VStack gap={2}>
              <Heading level={3}>{text.templateSectionTitle}</Heading>
              {!templates?.length ? (
                <Text color="secondary">{text.templateEmptyText}</Text>
              ) : (
                <List density="compact" hasDividers edge="outset">
                  {(templates ?? []).map((t) => (
                    <ListItem
                      key={t.id}
                      align="center"
                      isSelected={appliedTemplateId === t.id}
                      onClick={() => applyTemplate(t)}
                      label={(
                        <VStack gap={0}>
                          <Text weight="semibold" maxLines={1}>{t.name}</Text>
                          <Text type="supporting" color="secondary" maxLines={1}>
                            {fill(text.templateMetaTemplate ?? '', {
                              type: typeShorts[t.type] ?? '',
                              dungeon: t.dungeonName ? ` · ${t.dungeonName}` : '',
                              max: t.maxSlots,
                            })}
                            {' · '}{templateWhen(t)}
                            {t.creatorName ? ` · ${t.creatorName}` : ''}
                          </Text>
                        </VStack>
                      )}
                      endContent={t.manageActions ? (
                        <HStack gap={1}>
                          <Button
                            label={t.manageActions.editLabel}
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              applyTemplate(t);
                              setEditingTemplate(t);
                              setTemplateName(t.name);
                            }}
                          />
                          <Button
                            label={t.manageActions.deleteLabel}
                            variant="ghost"
                            size="sm"
                            onClick={() => setConfirmDeleteTemplate(t)}
                          />
                        </HStack>
                      ) : undefined}
                    />
                  ))}
                </List>
              )}
            </VStack>
          ) : null}

          <HStack gap={3} wrap="wrap" vAlign="start">
            <StackItem size="fill">
              <FormField label={text.formTypeLabel}>
                <SelectField
                  label={text.formTypeLabel}
                  isLabelHidden
                  value={type}
                  options={typeOpts}
                  isDisabled={isEdit}
                  onChange={setType}
                />
              </FormField>
            </StackItem>
            {!isEdit && type === 'EXPLORE' ? (
              <StackItem size="fill">
                <FormField label={text.formSizeLabel}>
                  <SegmentedControl
                    label={text.formSizeLabel}
                    value={String(exploreSize)}
                    onChange={(v) => setExploreSize(Number(v))}
                    size="md"
                    layout="fill"
                  >
                    {[5, 10].map((n) => (
                      <SegmentedControlItem
                        key={n}
                        value={String(n)}
                        label={fill(text.formSizeOptionTemplate ?? '', { n })}
                      />
                    ))}
                  </SegmentedControl>
                </FormField>
              </StackItem>
            ) : null}
          </HStack>
          {slotsHint ? <Text type="supporting" color="secondary">{slotsHint}</Text> : null}
          {text.formCapacityTemplate ? (
            <Text type="supporting" color="secondary">
              {fill(text.formCapacityTemplate, { max: maxSlots })}
            </Text>
          ) : null}

          <TextInput
            label={text.formTitleLabel}
            placeholder={text.formTitlePlaceholder}
            value={shownTitle}
            onChange={(v) => { setTitle(v); setTitleTouched(true); setTitleErr(false); }}
            width="100%"
            status={titleErr ? { type: 'error' } : undefined}
          />

          <VStack gap={2}>
            <Text weight="semibold">{text.formStartsLabel}</Text>
            <HStack gap={2} wrap="wrap">
              <StackItem size="fill">
                <SelectField
                  label={fill(text.formMonthTemplate ?? '', { n: month })}
                  isLabelHidden
                  value={String(month)}
                  options={Array.from({ length: 12 }, (_, i) => ({
                    value: String(i + 1),
                    label: fill(text.formMonthTemplate ?? '', { n: i + 1 }),
                  }))}
                  onChange={(v) => setMonth(Number(v))}
                />
              </StackItem>
              <StackItem size="fill">
                <SelectField
                  label={fill(text.formDayTemplate ?? '', { n: day })}
                  isLabelHidden
                  value={String(day)}
                  options={Array.from({ length: 31 }, (_, i) => ({
                    value: String(i + 1),
                    label: fill(text.formDayTemplate ?? '', { n: i + 1 }),
                  }))}
                  onChange={(v) => setDay(Number(v))}
                />
              </StackItem>
              <StackItem size="fill">
                <SelectField
                  label={fill(text.formHourTemplate ?? '', { n: hour })}
                  isLabelHidden
                  value={String(hour)}
                  options={Array.from({ length: 24 }, (_, i) => ({
                    value: String(i),
                    label: fill(text.formHourTemplate ?? '', { n: i }),
                  }))}
                  onChange={(v) => setHour(Number(v))}
                />
              </StackItem>
              <StackItem size="fill">
                <SelectField
                  label={fill(text.formMinuteTemplate ?? '', { n: minute })}
                  isLabelHidden
                  value={String(minute)}
                  options={minuteOptions.map((m) => ({
                    value: String(m),
                    label: fill(text.formMinuteTemplate ?? '', { n: m }),
                  }))}
                  onChange={(v) => setMinute(Number(v))}
                />
              </StackItem>
            </HStack>
          </VStack>

          {!isEdit && type !== 'ACTIVITY' && type !== 'TOWER' && type !== 'EXPLORE' ? (
            <SelectField
              label={text.formDungeonLabel}
              value={dungeonId}
              options={[
                { value: '', label: text.formDungeonNoneLabel },
                ...dungeons.map((d) => ({ value: String(d.id), label: d.name })),
              ]}
              onChange={setDungeonId}
            />
          ) : null}

          {!isEdit ? (
            <>
              <TextInput
                label={text.formNicknameLabel}
                placeholder={text.formNicknamePlaceholder}
                value={nickname}
                onChange={() => {}}
                isDisabled
                width="100%"
              />
              <SelectField
                label={text.formSectLabel}
                value={sect}
                options={sectOptions.map((s) => ({ value: s.name, label: s.name }))}
                onChange={setSect}
              />
              {text.formWeeklyLabel ? (
                <Switch
                  label={text.formWeeklyLabel}
                  description={text.formWeeklyHint}
                  value={weekly}
                  onChange={setWeekly}
                />
              ) : null}
            </>
          ) : null}

          {!isEdit && text.formCustomFieldsTitle ? (
            <VStack gap={3}>
              <Divider />
              <Heading level={3}>{text.formCustomFieldsTitle}</Heading>
              {!fieldDrafts.length ? (
                <Text color="secondary">{text.formCustomFieldEmptyText}</Text>
              ) : null}
              {fieldDrafts.map((d, i) => (
                <VStack key={i} gap={2}>
                  <HStack gap={2} wrap="wrap" vAlign="end">
                    <StackItem size="fill">
                      <TextInput
                        label={text.formCustomFieldsTitle}
                        isLabelHidden
                        placeholder={text.formCustomFieldLabelPlaceholder}
                        value={d.label}
                        onChange={(v) => setFieldDrafts(
                          fieldDrafts.map((x, xi) => (xi === i ? { ...x, label: v } : x)),
                        )}
                        width="100%"
                      />
                    </StackItem>
                    <SelectField
                      label={text.formCustomFieldTypeText}
                      isLabelHidden
                      value={d.fieldType}
                      options={[
                        { value: 'TEXT', label: text.formCustomFieldTypeText },
                        { value: 'CHOICE', label: text.formCustomFieldTypeChoice },
                      ]}
                      onChange={(v) => setFieldDrafts(
                        fieldDrafts.map((x, xi) => (xi === i ? { ...x, fieldType: v } : x)),
                      )}
                    />
                    <Button
                      label={text.formCustomFieldRemoveLabel}
                      variant="ghost"
                      size="md"
                      onClick={() => setFieldDrafts(fieldDrafts.filter((_, xi) => xi !== i))}
                    />
                  </HStack>
                  {d.fieldType === 'CHOICE' ? (
                    <TextArea
                      label={text.formCustomFieldOptionsPlaceholder}
                      isLabelHidden
                      placeholder={text.formCustomFieldOptionsPlaceholder}
                      value={d.optionsText}
                      onChange={(v) => setFieldDrafts(
                        fieldDrafts.map((x, xi) => (xi === i ? { ...x, optionsText: v } : x)),
                      )}
                      rows={3}
                    />
                  ) : null}
                  <CheckboxInput
                    label={text.formCustomFieldRequiredLabel}
                    value={d.required}
                    onChange={(checked) => setFieldDrafts(
                      fieldDrafts.map((x, xi) => (xi === i ? { ...x, required: checked } : x)),
                    )}
                  />
                </VStack>
              ))}
              {fieldDrafts.length < 5 ? (
                <HStack gap={2} hAlign="start">
                  <Button
                    label={text.formCustomFieldAddLabel}
                    variant="secondary"
                    size="md"
                    onClick={() => setFieldDrafts([
                      ...fieldDrafts,
                      { label: '', fieldType: 'TEXT', optionsText: '', required: false },
                    ])}
                  />
                </HStack>
              ) : null}
            </VStack>
          ) : null}

          {showTemplates ? (
            <VStack gap={2}>
              <Divider />
              {editingTemplate ? (
                <Text color="secondary">
                  {fill(text.templateEditingNoticeTemplate ?? '', { name: editingTemplate.name })}
                </Text>
              ) : null}
              <HStack gap={2} wrap="wrap" vAlign="end">
                <StackItem size="fill">
                  <TextInput
                    label={text.templateNameLabel}
                    placeholder={text.templateNamePlaceholder}
                    value={templateName}
                    onChange={setTemplateName}
                    width="100%"
                  />
                </StackItem>
                <Button
                  label={editingTemplate ? text.templateUpdateLabel : text.templateSaveLabel}
                  variant="secondary"
                  size="md"
                  isDisabled={templateBusy}
                  isLoading={templateBusy}
                  onClick={() => { void saveTemplate(); }}
                />
                {editingTemplate ? (
                  <Button
                    label={text.templateCancelEditLabel}
                    variant="ghost"
                    size="md"
                    onClick={() => { setEditingTemplate(null); setTemplateName(''); }}
                  />
                ) : null}
              </HStack>
            </VStack>
          ) : null}
        </VStack>
      </FormDialog>

      {confirmDeleteTemplate?.manageActions ? (
        <ConfirmDialog
          isOpen
          title={confirmDeleteTemplate.manageActions.deleteConfirmTitle}
          message={fill(
            confirmDeleteTemplate.manageActions.deleteConfirmMessageTemplate ?? '',
            { name: confirmDeleteTemplate.name },
          )}
          okLabel={confirmDeleteTemplate.manageActions.deleteLabel}
          cancelLabel={text.formCancelLabel}
          onOk={() => {
            const t = confirmDeleteTemplate;
            setConfirmDeleteTemplate(null);
            void deleteTemplate(t);
          }}
          onCancel={() => setConfirmDeleteTemplate(null)}
        />
      ) : null}
    </>
  );
}
