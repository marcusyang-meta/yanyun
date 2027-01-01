import type { documentsDeleteCombatEncounterMutation } from './__generated__/documentsDeleteCombatEncounterMutation.graphql';
import type { documentsGenerateGroupingRecapMutation } from './__generated__/documentsGenerateGroupingRecapMutation.graphql';
import type { documentsHomeAnnouncementQuery } from './__generated__/documentsHomeAnnouncementQuery.graphql';
import type { documentsToolLinksQuery } from './__generated__/documentsToolLinksQuery.graphql';
import type { documentsLobbyMutation, LobbyRequest } from './__generated__/documentsLobbyMutation.graphql';
import type { documentsLobbyCatalogQuery } from './__generated__/documentsLobbyCatalogQuery.graphql';
import type { documentsLobbyQuery } from './__generated__/documentsLobbyQuery.graphql';
import { signupTelemetry, type SignupEntry } from './infra/signupTelemetry';
import { commitMutation, fetchQuery, type GraphQLTaggedNode, type MutationParameters } from 'relay-runtime';
import { createRelayEnvironment, relayEnvironment } from './relay';
import {
  HomeAnnouncementQuery,
  ToolLinksQuery,
  LobbyQuery,
  LobbyCatalogQuery,
  LobbyMutation,
  CompleteGroupingMutation,
  CreateGroupingMutation,
  CreateGroupingTemplateMutation,
  UpdateGroupingTemplateMutation,
  DeleteGroupingTemplateMutation,
  SaveGroupingTemplateMutation,
  CloneGroupingMutation,
  StopRecurrenceMutation,
  SetAutoSignupMutation,
  CreateGuildMutation,
  DisbandGroupingMutation,
  MergeGroupingMutation,
  JoinGroupingMutation,
  GenerateGroupingRecapMutation,
  DeleteCombatEncounterMutation,
  LeaveGroupingMutation,
  RegisterPushTokenMutation,
  SubmitFeedbackMutation,
  ReopenGroupingMutation,
  UnregisterPushTokenMutation,
  ExportMyDataMutation,
  GuildMemberExportMutation,
  RequestAccountDeletionMutation,
  CancelAccountDeletionMutation,
  ResetCalendarFeedMutation,
  RevokeAgentGrantMutation,
  UpdateGroupingMutation,
  UpdateMyLocaleMutation,
  UpdateMyThemeMutation,
  ViewerQuery,
  PersonalHomeQuery,
  UpdateGuildProfileAdminMutation,
  SetGuildAvatarAdminMutation,
  DeleteGuildAvatarAdminMutation,
  UpdateGuildDiscordAdminMutation,
  UpdateGuildReminderSettingsAdminMutation,
  UpdateGuildWhiteLabelAdminMutation,
  BindGuildCustomDomainAdminMutation,
  VerifyGuildCustomDomainAdminMutation,
  RemoveGuildCustomDomainAdminMutation,
  StartPremiumCheckoutAdminMutation,
  CreateLotteryAdminMutation,
  DrawLotteryAdminMutation,
  ReviewGuildApplicationAdminMutation,
  ApplyToGuildMutation,
  UpdateGuildVisibilityAdminMutation,
  UpdateGuildRecruitOpenAdminMutation,
  UpsertGearStandardAdminMutation,
  DeleteGearStandardAdminMutation,
  CreateAdminEventMutation,
  UpdateAdminEventMutation,
  DeleteAdminEventMutation,
  RemoveEventSignupAdminMutation,
  AddEventResultAdminMutation,
  DeleteEventResultAdminMutation,
  UpdateSchoolGuideAdminMutation,
  SetSeasonChecklistItemAdminMutation,
  SeasonRolloverMutation,
  PreviewRosterImportAdminMutation,
  ConfirmRosterImportAdminMutation,
  DeleteGuildRosterEntryAdminMutation,
  GuildAlliesEndMutation,
  GuildAlliesInviteMutation,
  GuildAlliesRespondMutation,
  GuildAlliesJoinMutation,
} from './documents';
import type { documentsViewerQuery } from './__generated__/documentsViewerQuery.graphql';
import type { documentsPersonalHomeQuery, documentsPersonalHomeQuery$variables } from './__generated__/documentsPersonalHomeQuery.graphql';
import type { documentsGuildAlliesEndMutation } from './__generated__/documentsGuildAlliesEndMutation.graphql';
import type { documentsGuildAlliesInviteMutation } from './__generated__/documentsGuildAlliesInviteMutation.graphql';
import type { documentsGuildAlliesRespondMutation } from './__generated__/documentsGuildAlliesRespondMutation.graphql';
import type { documentsGuildAlliesJoinMutation } from './__generated__/documentsGuildAlliesJoinMutation.graphql';
import type { documentsJoinGroupingMutation } from './__generated__/documentsJoinGroupingMutation.graphql';
import type { documentsLeaveGroupingMutation } from './__generated__/documentsLeaveGroupingMutation.graphql';
import type { documentsDisbandGroupingMutation } from './__generated__/documentsDisbandGroupingMutation.graphql';
import type { documentsMergeGroupingMutation } from './__generated__/documentsMergeGroupingMutation.graphql';
import type { documentsCompleteGroupingMutation } from './__generated__/documentsCompleteGroupingMutation.graphql';
import type { documentsReopenGroupingMutation } from './__generated__/documentsReopenGroupingMutation.graphql';
import type { documentsCreateGroupingMutation } from './__generated__/documentsCreateGroupingMutation.graphql';
import type { documentsCreateGroupingTemplateMutation } from './__generated__/documentsCreateGroupingTemplateMutation.graphql';
import type { documentsUpdateGroupingTemplateMutation } from './__generated__/documentsUpdateGroupingTemplateMutation.graphql';
import type { documentsDeleteGroupingTemplateMutation } from './__generated__/documentsDeleteGroupingTemplateMutation.graphql';
import type { documentsSaveGroupingTemplateMutation } from './__generated__/documentsSaveGroupingTemplateMutation.graphql';
import type { documentsCloneGroupingMutation } from './__generated__/documentsCloneGroupingMutation.graphql';
import type { documentsStopRecurrenceMutation } from './__generated__/documentsStopRecurrenceMutation.graphql';
import type { documentsSetAutoSignupMutation } from './__generated__/documentsSetAutoSignupMutation.graphql';
import type { documentsCreateGuildMutation } from './__generated__/documentsCreateGuildMutation.graphql';
import type { documentsUpdateGroupingMutation } from './__generated__/documentsUpdateGroupingMutation.graphql';
import type { documentsUpdateMyLocaleMutation } from './__generated__/documentsUpdateMyLocaleMutation.graphql';
import type { documentsUpdateMyThemeMutation } from './__generated__/documentsUpdateMyThemeMutation.graphql';
import type { documentsSubmitFeedbackMutation } from './__generated__/documentsSubmitFeedbackMutation.graphql';
import type { documentsRegisterPushTokenMutation } from './__generated__/documentsRegisterPushTokenMutation.graphql';
import type { documentsUnregisterPushTokenMutation } from './__generated__/documentsUnregisterPushTokenMutation.graphql';
import type { documentsGuildMemberExportMutation } from './__generated__/documentsGuildMemberExportMutation.graphql';
import type { documentsExportMyDataMutation } from './__generated__/documentsExportMyDataMutation.graphql';
import type { documentsRequestAccountDeletionMutation } from './__generated__/documentsRequestAccountDeletionMutation.graphql';
import type { documentsCancelAccountDeletionMutation } from './__generated__/documentsCancelAccountDeletionMutation.graphql';
import type { documentsRevokeAgentGrantMutation } from './__generated__/documentsRevokeAgentGrantMutation.graphql';
import type { documentsResetCalendarFeedMutation } from './__generated__/documentsResetCalendarFeedMutation.graphql';
import type { documentsApplyToGuildMutation } from './__generated__/documentsApplyToGuildMutation.graphql';

// Data layer is Relay (same GraphQL contract and schema as Web).
// Auth uses Authorization Bearer (injected by relay.ts fetch); the backend
// validates it on the same path as cookies (incl. Discord grant integrity /
// revocation checks) -- failure surfaces as viewer user=null, and
// session.tsx clears the local token and returns to login.

export type DiscordUser = { discordId: string; name: string; avatar?: string | null };
export type GuildItem = {
  slug: string;
  name?: string | null;
  slogan?: string | null;
  gameVersion?: string | null;
  memberCount: number;
  // Guild avatar (backend avatarUrl; null = none, display falls back to the guild mark)
  avatarUrl?: string | null;
  viewerNick?: string | null;
  // Guild home tab labels (supplied by the Guild shell per locale; same source as Web GuildHome)
  homeTabTeamLabel?: string | null;
  homeTabDexLabel?: string | null;
  homeTabSectLabel?: string | null;
  // Gated section labels (null = surface does not exist for this
  // guild, same verdict as the web sidebar).
  homeTabAlliesLabel?: string | null;
  homeTabInsightsLabel?: string | null;
  // Premium insights board tab (P15): the label plus the board's
  // composed variant — the guild screen shows the tab only when the
  // variant is the full RaceSeasonBoard (tier verdict as type).
  homeInsightsRaceTitle?: string | null;
  raceSeasonBoard?: { __typename: string } | null;
  // Server-composed white-label chrome copy (carries the platform name
  // only while this guild shows platform branding)
  pageBackLabel?: string | null;
};

// Site/login/picker copy: same viewer copy fields as Web AppViewerQuery,
// all generated by the backend per locale; components only consume them.
export type SiteText = {
  siteTitle?: string | null;
  siteSubtitle?: string | null;
  loginCardTitle?: string | null;
  loginCardBody1?: string | null;
  loginCardBody2?: string | null;
  loginButtonLabel?: string | null;
  loginPrivacyText?: string | null;
  footerDisclaimerText?: string | null;
  footerTermsLabel?: string | null;
  footerPrivacyLabel?: string | null;
  feedbackEntryLabel?: string | null;
  userBarSettingsLabel?: string | null;
  userBarLogoutLabel?: string | null;
  userBarLoggingOutLabel?: string | null;
  commonGuildSectionUnavailableText?: string | null;
  commonGuildAccessText?: string | null;
  commonBackToHubLabel?: string | null;
  pickerMyGuildsLabel?: string | null;
  pickerMyGuildsEnLabel?: string | null;
  pickerEmptyTitle?: string | null;
  pickerEmptyBody?: string | null;
  pickerCreateGuildLabel?: string | null;
  pickerCreateGuildMoreLabel?: string | null;
  pickerJoinOtherGuildLabel?: string | null;
  personalHomeNavLabel?: string | null;
  personalModeLabel?: string | null;
  guildModeLabel?: string | null;
  personalNavMyCarsLabel?: string | null;
  personalNavFindLabel?: string | null;
  personalNavReservedLabel?: string | null;
  personalNavLogsLabel?: string | null;
  personalNavGearLabel?: string | null;
  personalNavDexLabel?: string | null;
  personalNavGuildsLabel?: string | null;
  commonUnknownErrorText?: string | null;
  commonRenderErrorTemplate?: string | null;
  commonRenderErrorHint?: string | null;
  commonUpdateRequiredActionLabel?: string | null;
  commonUpdateRequiredUnavailableHint?: string | null;
};
export type Seat = {
  index: number;
  nickname?: string | null;
  weapon?: string | null;
  role?: string | null;
  uid?: string | null;
  occupied: boolean;
  mine?: boolean;
};
export type SeatPayload = { ok: boolean; error?: string | null; errorCode?: string | null; seats?: Seat[] | null };

// Platform-home recruit section (Viewer.homeRecruit): composed by the
// server per viewer — directory entries carry an application section
// only for a logged-in non-member of that guild. Newcomer section
// deleted 2026-12-31. Mirrors the Web home section's selection.
export type RecruitApplicationItem = {
  id: string;
  applicantName: string;
  message?: string | null;
  status: string;
  statusLabel: string;
  createdAtText: string;
  reviewedByName?: string | null;
  reviewedAtText?: string | null;
};
export type HomeRecruitGuildItem = {
  slug: string;
  name: string;
  slogan?: string | null;
  avatarUrl?: string | null;
  myApplicationSection?: { application?: RecruitApplicationItem | null } | null;
};
export type HomeRecruitData = {
  directoryTitle: string;
  homeBody: string;
  homeLoginHint: string;
  applySectionTitle: string;
  messageLabel: string;
  messagePlaceholder: string;
  submitLabel: string;
  submittingLabel: string;
  myApplicationTitle: string;
  pendingHint: string;
  approvedNextStepText: string;
  rejectedHint: string;
  checklistTitle: string;
  guilds: HomeRecruitGuildItem[];
};

export type ViewerData = {
  user: DiscordUser | null;
  guilds: GuildItem[];
  homeRecruit: HomeRecruitData | null;
  localePref?: string | null;
  // Effective account chrome theme ('classic' | 'glass'); the server
  // resolves unset / anonymous to 'classic'.
  themePref?: string | null;
  text: SiteText;
};

export async function fetchViewer(): Promise<ViewerData> {
  // Identical viewer queries can overlap a token change. A separate store
  // keeps Relay from deduplicating the new check against an older identity.
  const data = await fetchQuery<documentsViewerQuery>(createRelayEnvironment(), ViewerQuery, {}).toPromise();
  const viewer = data?.viewer;
  if (!viewer) throw new Error("Viewer unavailable");
  return {
    user: viewer?.user
      ? { discordId: viewer.user.discordId, name: viewer.user.name, avatar: viewer.user.avatar }
      : null,
    guilds: (viewer?.guilds ?? []).map((g) => ({ ...g })),
    homeRecruit: (viewer?.homeRecruit as unknown as HomeRecruitData | undefined) ?? null,
    localePref: viewer?.myLocalePref ?? null,
    themePref: viewer?.myThemePref ?? null,
    text: {
      siteTitle: viewer?.siteTitle,
      siteSubtitle: viewer?.siteSubtitle,
      loginCardTitle: viewer?.loginCardTitle,
      loginCardBody1: viewer?.loginCardBody1,
      loginCardBody2: viewer?.loginCardBody2,
      loginButtonLabel: viewer?.loginButtonLabel,
      loginPrivacyText: viewer?.loginPrivacyText,
      footerDisclaimerText: viewer?.footerDisclaimerText,
      footerTermsLabel: viewer?.footerTermsLabel,
      footerPrivacyLabel: viewer?.footerPrivacyLabel,
      feedbackEntryLabel: data?.settingsPage?.feedbackEntryLabel,
      userBarSettingsLabel: viewer?.userBarSettingsLabel,
      userBarLogoutLabel: viewer?.userBarLogoutLabel,
      userBarLoggingOutLabel: viewer?.userBarLoggingOutLabel,
      commonGuildSectionUnavailableText: viewer?.commonGuildSectionUnavailableText,
      commonGuildAccessText: viewer?.commonGuildAccessText,
      commonBackToHubLabel: viewer?.commonBackToHubLabel,
      pickerMyGuildsLabel: viewer?.pickerMyGuildsLabel,
      pickerMyGuildsEnLabel: viewer?.pickerMyGuildsEnLabel,
      pickerEmptyTitle: viewer?.pickerEmptyTitle,
      pickerEmptyBody: viewer?.pickerEmptyBody,
      pickerCreateGuildLabel: viewer?.pickerCreateGuildLabel,
      pickerCreateGuildMoreLabel: viewer?.pickerCreateGuildMoreLabel,
      pickerJoinOtherGuildLabel: viewer?.pickerJoinOtherGuildLabel,
      personalHomeNavLabel: viewer?.personalHomeNavLabel,
      personalModeLabel: viewer?.personalModeLabel,
      guildModeLabel: viewer?.guildModeLabel,
      personalNavMyCarsLabel: viewer?.personalNavMyCarsLabel,
      personalNavFindLabel: viewer?.personalNavFindLabel,
      personalNavReservedLabel: viewer?.personalNavReservedLabel,
      personalNavLogsLabel: viewer?.personalNavLogsLabel,
      personalNavGearLabel: viewer?.personalNavGearLabel,
      personalNavDexLabel: viewer?.personalNavDexLabel,
      personalNavGuildsLabel: viewer?.personalNavGuildsLabel,
      commonUnknownErrorText: viewer?.commonUnknownErrorText,
      commonRenderErrorTemplate: viewer?.commonRenderErrorTemplate,
      commonRenderErrorHint: viewer?.commonRenderErrorHint,
      commonUpdateRequiredActionLabel: viewer?.commonUpdateRequiredActionLabel,
      commonUpdateRequiredUnavailableHint: viewer?.commonUpdateRequiredUnavailableHint,
    },
  };
}

// Personal home composition (Viewer.personalHome), same shape the
// web home renders; null signed out.
export type PersonalHomeCar = {
  nextCursor?: string | null;
  autoEnrolled: boolean;
  reminderMinutes?: number | null;
  conflictTitle?: string | null;
  cancelReservedHint?: string | null;
  dungeonText?: string | null;
  guildSlug: string;
  guildName: string;
  guildAvatarUrl?: string | null;
  metaText: string;
  seatsText: string;
  seriesStateText?: string | null;
  cancelReservedKind?: string | null;
  cancelReservedLabel?: string | null;
  grouping: {
    id: string;
    title: string;
    startsAt: string;
    seats?: readonly { mine: boolean; nickname?: string | null; weapon?: string | null; role?: string | null; occupied: boolean; confirmed?: boolean | null; healer: boolean; uid?: string | null }[];
    startClockText: string;
    startWeekdayText: string;
    startDateText: string;
    occupiedCount: number;
    maxSlots: number;
    status: string;
    joinAction?: { seatIndex: number; defaultWeapon?: string | null } | null;
    leaveAction?: { uid: string; nickname: string } | null;
  };
};
export type PersonalHomeLog = {
  encounterId: string;
  groupingId: string;
  guildSlug: string;
  guildName: string;
  guildAvatarUrl?: string | null;
  bossName: string;
  metaText: string;
  startedAtText: string;
  durationText: string;
  resultText: string;
};
export type PersonalHomeData = {
  title: string;
  subtitle: string;
  findTitle: string;
  findSubtitle: string;
  findEmptyText: string;
  myCarsTitle: string;
  myCarsSubtitle: string;
  myCarsEmptyText: string;
  reservedTitle: string;
  reservedSubtitle: string;
  reservedEmptyText: string;
  logsTitle: string;
  logsSubtitle: string;
  logsEmptyText: string;
  guildsTitle: string;
  guildsSubtitle: string;
  viewCarLabel: string;
  gearLabel: string;
  dexLabel: string;
  page: NonNullable<documentsPersonalHomeQuery['response']['viewer']['personalHome']>['page'];
  leadingCars: readonly PersonalHomeCar[];
  findCars: readonly PersonalHomeCar[];
  myCars: readonly PersonalHomeCar[];
  reservedCars: readonly PersonalHomeCar[];
  pastLogs: readonly PersonalHomeLog[];
};

export async function fetchHomeAnnouncement() {
  const data = await fetchQuery<documentsHomeAnnouncementQuery>(
    relayEnvironment, HomeAnnouncementQuery, {}, { fetchPolicy: 'network-only' },
  ).toPromise();
  return data?.platformAnnouncements.items[0];
}

export function fetchToolLinks() {
  return fetchQuery<documentsToolLinksQuery>(
    relayEnvironment, ToolLinksQuery, {}, { fetchPolicy: 'network-only' },
  ).toPromise();
}

export type HomeOptions = Partial<documentsPersonalHomeQuery$variables>;
export async function fetchPersonalHome(options: HomeOptions = {}): Promise<PersonalHomeData> {
  const data = await fetchQuery<documentsPersonalHomeQuery>(
    relayEnvironment, PersonalHomeQuery, { seriesOnly: false, ...options }, { fetchPolicy: 'network-only' },
  ).toPromise();
  const home = data?.viewer?.personalHome;
  if (!home) throw new Error('Home unavailable');
  return { ...home, myCars: home.myCars ?? [], findCars: home.findCars ?? [],
    leadingCars: home.leadingCars ?? [], reservedCars: home.reservedCars ?? [], pastLogs: home.pastLogs ?? [] };
}


function commit<T extends MutationParameters>(mutation: GraphQLTaggedNode, variables: T['variables']): Promise<T['response']> {
  return new Promise<T['response']>((resolve, reject) => {
    commitMutation<T>(relayEnvironment, {
      mutation,
      variables,
      onCompleted: (response) => resolve(response),
      onError: (err) => reject(err),
    });
  });
}

// One custom signup-form field answer (F7), keyed by the car's own
// field id; the backend validates the set against the car's fields.
export type SignupAnswerInput = { fieldId: string; value: string };

export async function joinGrouping(
  entry: SignupEntry,
  groupingId: string,
  nickname: string,
  weapon: string,
  seatIndex: number,
  // Proxy signup: Discord ID of the member being signed up (must be on this
  // guild's roster; re-validated server-side). Omitted = self signup: seat name
  // and identity stamp are set by the server from the session; a passed nickname
  // is kept only for compatibility, the canonical name wins.
  forDiscordId?: string,
  // F7 custom-form answers for this car's fields (empty = none).
  answers?: SignupAnswerInput[],
  // Weekly-duplicate confirmation: set only when the member has
  // confirmed the second same-week signup after the backend refused
  // the first attempt with alreadyBookedThisWeek.
  confirmWeekDuplicate?: boolean,
  // Auto-signup opt-in for weekly series cars (self signup only):
  // true records/refreshes the opt-in, false deletes it, omitted
  // leaves it unchanged. The join dialog sends it only when the
  // server composed the autoSignup control.
  autoSignupNext?: boolean,
): Promise<SeatPayload> {
  return signupTelemetry.measure(entry, async () => {
    const r = await commit<documentsJoinGroupingMutation>(JoinGroupingMutation, {
      input: {
        groupingId, nickname, weapon, seatIndex,
        ...(forDiscordId ? { forDiscordId } : {}),
        ...(answers && answers.length ? { answers } : {}),
        ...(confirmWeekDuplicate ? { confirmWeekDuplicate: true } : {}),
        ...(autoSignupNext !== undefined ? { autoSignupNext } : {}),
      },
    });
    return r.joinGrouping as SeatPayload;
  });
}

export async function generateGroupingRecap(id: string) {
  const result = await commit<documentsGenerateGroupingRecapMutation>(GenerateGroupingRecapMutation, { id });
  return result.generateGroupingRecap;
}

export async function deleteCombatEncounter(id: string) {
  const result = await commit<documentsDeleteCombatEncounterMutation>(DeleteCombatEncounterMutation, { id });
  return result.deleteCombatEncounter;
}

export async function leaveGrouping(groupingId: string, uid: string): Promise<SeatPayload> {
  const r = await commit<documentsLeaveGroupingMutation>(LeaveGroupingMutation, {
    input: { groupingId, uid },
  });
  return r.leaveGrouping as SeatPayload;
}

export async function disbandGrouping(id: string): Promise<{ ok: boolean; error?: string | null }> {
  const r = await commit<documentsDisbandGroupingMutation>(DisbandGroupingMutation, { id });
  return r.disbandGrouping;
}

export async function mergeGrouping(targetId: string, sourceId: string): Promise<{ ok: boolean; error?: string | null }> {
  const r = await commit<documentsMergeGroupingMutation>(MergeGroupingMutation, {
    input: { targetId, sourceId },
  });
  return r.mergeGrouping;
}

export async function completeGrouping(id: string): Promise<{ ok: boolean; error?: string | null }> {
  const r = await commit<documentsCompleteGroupingMutation>(CompleteGroupingMutation, { id });
  return r.completeGrouping;
}

export async function reopenGrouping(id: string): Promise<{ ok: boolean; error?: string | null }> {
  const r = await commit<documentsReopenGroupingMutation>(ReopenGroupingMutation, { id });
  return r.reopenGrouping;
}

export type GroupingPayload = {
  ok: boolean;
  error?: string | null;
  grouping?: { id: string; title: string } | null;
};

// One custom signup-form field definition (F7): creator-written
// label/options are data, not UI copy; the backend validates the set.
export type CustomFieldInput = {
  label: string;
  fieldType: 'TEXT' | 'CHOICE';
  options?: string[];
  required?: boolean;
};

export async function createGrouping(input: {
  slug: string;
  title: string;
  type: 'ACTIVITY' | 'TALENT' | 'RACE' | 'TOWER' | 'EXPLORE';
  startsAt: string;
  dungeonId?: string | null;
  // EXPLORE only: the chosen seat count (5 or 10); other types omit it.
  maxSlots?: number;
  seats?: { nickname: string; weapon: string }[];
  customFields?: CustomFieldInput[];
  // Weekly recurrence: the created grouping becomes the first
  // instance of a weekly series (backend snapshots its config).
  weeklyRecurring?: boolean;
}): Promise<GroupingPayload> {
  const r = await commit<documentsCreateGroupingMutation>(CreateGroupingMutation, { input });
  return r.createGrouping as GroupingPayload;
}

export async function updateGrouping(
  id: string,
  input: { title?: string; startsAt?: string },
): Promise<GroupingPayload> {
  const r = await commit<documentsUpdateGroupingMutation>(UpdateGroupingMutation, { id, input });
  return r.updateGrouping as GroupingPayload;
}

export type TemplatePayload = {
  ok: boolean;
  error?: string | null;
  template?: { id: string } | null;
};

export type GroupingTemplateInput = {
  name: string;
  type: 'ACTIVITY' | 'TALENT' | 'RACE' | 'TOWER' | 'EXPLORE';
  title: string;
  dungeonId?: string | null;
  // EXPLORE only: the template's seat count (5 or 10); other types omit it.
  maxSlots?: number;
  startsInDays: number;
  startHour: number;
  startMinute: number;
  customFields?: CustomFieldInput[];
};

export async function createGroupingTemplate(
  input: GroupingTemplateInput & { slug: string },
): Promise<TemplatePayload> {
  const r = await commit<documentsCreateGroupingTemplateMutation>(CreateGroupingTemplateMutation, { input });
  return r.createGroupingTemplate as TemplatePayload;
}

export async function updateGroupingTemplate(
  id: string,
  input: GroupingTemplateInput,
): Promise<TemplatePayload> {
  const r = await commit<documentsUpdateGroupingTemplateMutation>(UpdateGroupingTemplateMutation, { id, input });
  return r.updateGroupingTemplate as TemplatePayload;
}

export async function deleteGroupingTemplate(id: string): Promise<{ ok: boolean; error?: string | null }> {
  const r = await commit<documentsDeleteGroupingTemplateMutation>(DeleteGroupingTemplateMutation, { id });
  return r.deleteGroupingTemplate;
}

export async function saveGroupingTemplate(input: {
  groupingId: string;
  name: string;
}): Promise<TemplatePayload> {
  const r = await commit<documentsSaveGroupingTemplateMutation>(SaveGroupingTemplateMutation, { input });
  return r.saveGroupingTemplate as TemplatePayload;
}

export type ClonePayload = {
  ok: boolean;
  error?: string | null;
  skippedNames?: string[] | null;
  grouping?: { id: string } | null;
};

// Clone a grouping ("run it again"): same mutation as Web; the
// server re-verifies the manage verdict and resolves the copied
// roster through the roster-only seat rules.
export async function cloneGrouping(input: {
  groupingId: string;
  title?: string;
  startsAt: string;
}): Promise<ClonePayload> {
  const r = await commit<documentsCloneGroupingMutation>(CloneGroupingMutation, { input });
  return r.cloneGrouping as ClonePayload;
}

export async function stopGroupingRecurrence(groupingId: string): Promise<GroupingPayload> {
  const r = await commit<documentsStopRecurrenceMutation>(StopRecurrenceMutation, { input: { groupingId } });
  return r.stopGroupingRecurrence as GroupingPayload;
}

export async function setGroupingAutoSignup(
  groupingId: string, enabled: boolean,
): Promise<GroupingPayload> {
  const r = await commit<documentsSetAutoSignupMutation>(SetAutoSignupMutation, {
    input: { groupingId, enabled },
  });
  return r.setGroupingAutoSignup as GroupingPayload;
}

export type LocalePayload = {
  ok: boolean;
  error?: string | null;
  localePref?: string | null;
  effectiveLocale?: string | null;
};

// Create guild: same mutation as Web; server manageability, slug and rate limits are all re-validated by the backend.
export async function createGuild(input: {
  name: string; slug: string; discordGuildId: string;
}): Promise<{ ok: boolean; error?: string | null; guild?: { slug: string; name?: string | null } | null }> {
  const res = await commit<documentsCreateGuildMutation>(CreateGuildMutation, { input });
  return res.createGuild ?? { ok: false };
}

export async function updateMyLocale(locale: string | null): Promise<LocalePayload> {
  const r = await commit<documentsUpdateMyLocaleMutation>(UpdateMyLocaleMutation, { locale });
  return r.updateMyLocale as LocalePayload;
}

export type ThemePayload = {
  ok: boolean;
  error?: string | null;
  errorCode?: string | null;
  themePref?: string | null;
};

// Account chrome theme write: the payload returns the effective theme
// after the write (the server validates the value; an unsupported one
// comes back ok=false with errorCode 'themeUnsupported').
export async function updateMyTheme(theme: string): Promise<ThemePayload> {
  const r = await commit<documentsUpdateMyThemeMutation>(UpdateMyThemeMutation, { theme });
  return r.updateMyTheme as ThemePayload;
}

export type FeedbackCategoryInput = 'PROBLEM' | 'SUGGESTION' | 'OTHER';

export async function submitFeedback(category: FeedbackCategoryInput, text: string): Promise<PushTokenPayload> {
  const r = await commit<documentsSubmitFeedbackMutation>(SubmitFeedbackMutation, { category, text });
  return r.submitFeedback as PushTokenPayload;
}


export type PushTokenPayload = { ok: boolean; error?: string | null; errorCode?: string | null };

export async function registerPushTokenRemote(token: string, platform: string): Promise<PushTokenPayload> {
  const r = await commit<documentsRegisterPushTokenMutation>(RegisterPushTokenMutation, { token, platform });
  return r.registerPushToken as PushTokenPayload;
}

export async function unregisterPushTokenRemote(token: string): Promise<PushTokenPayload> {
  const r = await commit<documentsUnregisterPushTokenMutation>(UnregisterPushTokenMutation, { token });
  return r.unregisterPushToken as PushTokenPayload;
}


/* My Data wrappers (account export / deletion; fresh-OAuth gating and
   the export rate limit are enforced server-side — errorCode carries
   the machine reason, error the localized message). */

export type ExportPayload = {
  ok: boolean;
  error?: string | null;
  errorCode?: string | null;
  json?: string | null;
  filename?: string | null;
};

export type AccountDeletionPayload = {
  ok: boolean;
  error?: string | null;
  errorCode?: string | null;
  executesAt?: string | null;
};

export async function exportGuildPackage(slug: string) {
  const payload = await commit<documentsGuildMemberExportMutation>(GuildMemberExportMutation, { slug });
  return payload.exportGuildDataPackage;
}

export async function exportMyDataRemote(): Promise<ExportPayload> {
  const r = await commit<documentsExportMyDataMutation>(ExportMyDataMutation, {});
  return r.exportMyData as ExportPayload;
}

export async function requestAccountDeletionRemote(typedUsername: string): Promise<AccountDeletionPayload> {
  const r = await commit<documentsRequestAccountDeletionMutation>(RequestAccountDeletionMutation, { typedUsername });
  return r.requestAccountDeletion as AccountDeletionPayload;
}

export async function cancelAccountDeletionRemote(): Promise<AccountDeletionPayload> {
  const r = await commit<documentsCancelAccountDeletionMutation>(CancelAccountDeletionMutation, {});
  return r.cancelAccountDeletion as AccountDeletionPayload;
}

/* Calendar subscription reset: rotates the member's feed token;
   the payload's calendarFeed carries the new subscription URL. */
export type ResetCalendarFeedPayload = {
  ok: boolean;
  error?: string | null;
  errorCode?: string | null;
  calendarFeed?: { calendarUrl: string } | null;
};

export async function revokeAgentGrantRemote(id: string) {
  const result = await commit<documentsRevokeAgentGrantMutation>(RevokeAgentGrantMutation, { id });
  return result.revokeAgentGrant;
}

export async function resetCalendarFeedRemote(): Promise<ResetCalendarFeedPayload> {
  const r = await commit<documentsResetCalendarFeedMutation>(ResetCalendarFeedMutation, {});
  return r.resetCalendarFeedToken as ResetCalendarFeedPayload;
}


/* Guild admin wrappers (GraphQL admin surface; payloads carry the
   backend-localized error). One generic runner keeps the 19 admin
   mutations uniform: the screen refreshes the admin query after any
   ok payload. */
export type AdminPayload = { ok: boolean; error?: string | null; avatarUrl?: string | null; id?: string | null; checkoutUrl?: string | null };

async function adminRun(mutation: any, variables: any, key: string): Promise<AdminPayload> {
  const res: any = await commit<any>(mutation, variables);
  return (res?.[key] as AdminPayload) ?? { ok: false };
}

export const adminUpdateProfile = (slug: string, input: any) => adminRun(UpdateGuildProfileAdminMutation, { slug, input }, 'updateGuildProfile');
export const adminSetAvatar = (slug: string, dataBase64: string) => adminRun(SetGuildAvatarAdminMutation, { slug, dataBase64 }, 'setGuildAvatar');
export const adminDeleteAvatar = (slug: string) => adminRun(DeleteGuildAvatarAdminMutation, { slug }, 'deleteGuildAvatar');
export const adminUpdateDiscord = (slug: string, input: any) => adminRun(UpdateGuildDiscordAdminMutation, { slug, input }, 'updateGuildDiscord');
export const adminUpdateReminderSettings = (slug: string, offsets: number[], customText: string) => adminRun(UpdateGuildReminderSettingsAdminMutation, { slug, offsets, customText }, 'updateGuildReminderSettings');
export const adminUpdateWhiteLabel = (slug: string, hideBranding: boolean, ogAccent: string, ogTitleSuffix: string) => adminRun(UpdateGuildWhiteLabelAdminMutation, { slug, hideBranding, ogAccent, ogTitleSuffix }, 'updateGuildWhiteLabel');
export const adminBindCustomDomain = (slug: string, hostname: string) => adminRun(BindGuildCustomDomainAdminMutation, { slug, hostname }, 'bindGuildCustomDomain');
export const adminVerifyCustomDomain = (slug: string) => adminRun(VerifyGuildCustomDomainAdminMutation, { slug }, 'verifyGuildCustomDomain');
export const adminRemoveCustomDomain = (slug: string) => adminRun(RemoveGuildCustomDomainAdminMutation, { slug }, 'removeGuildCustomDomain');
export const adminStartPremiumCheckout = (slug: string) => adminRun(StartPremiumCheckoutAdminMutation, { slug }, 'startPremiumCheckout');
export const adminCreateLottery = (slug: string, input: any) => adminRun(CreateLotteryAdminMutation, { slug, input }, 'createLottery');
export const adminDrawLottery = (slug: string, lotteryId: string) => adminRun(DrawLotteryAdminMutation, { slug, lotteryId }, 'drawLottery');
export const adminReviewGuildApplication = (slug: string, applicationId: string, approve: boolean) =>
  adminRun(ReviewGuildApplicationAdminMutation, { slug, applicationId, approve }, 'reviewGuildApplication');

/* Recruit line (F16): the member-side join application. The payload
 * carries the backend-localized error text like every admin write. */
export type RecruitPayload = { ok: boolean; error?: string | null };

export async function applyToGuildRemote(slug: string, message?: string): Promise<RecruitPayload> {
  const r = await commit<documentsApplyToGuildMutation>(ApplyToGuildMutation, { slug, message });
  return r.applyToGuild as RecruitPayload;
}
export const adminUpdateVisibility = (slug: string, devOnly: boolean) => adminRun(UpdateGuildVisibilityAdminMutation, { slug, devOnly }, 'updateGuildVisibility');
export const adminUpdateRecruitOpen = (slug: string, open: boolean) => adminRun(UpdateGuildRecruitOpenAdminMutation, { slug, open }, 'updateGuildRecruitOpen');
export const adminUpsertGearStandard = (slug: string, id: string | null, label: string, minScore: number) => adminRun(UpsertGearStandardAdminMutation, { slug, id, label, minScore }, 'upsertGearStandard');
export const adminDeleteGearStandard = (slug: string, id: string) => adminRun(DeleteGearStandardAdminMutation, { slug, id }, 'deleteGearStandard');
export const adminCreateEvent = (slug: string, input: any) => adminRun(CreateAdminEventMutation, { slug, input }, 'createAdminEvent');
export const adminUpdateEvent = (slug: string, eventId: string, input: any) => adminRun(UpdateAdminEventMutation, { slug, eventId, input }, 'updateAdminEvent');
export const adminDeleteEvent = (slug: string, eventId: string) => adminRun(DeleteAdminEventMutation, { slug, eventId }, 'deleteAdminEvent');
export const adminRemoveSignup = (slug: string, signupId: string) => adminRun(RemoveEventSignupAdminMutation, { slug, signupId }, 'removeEventSignup');
export const adminAddResult = (slug: string, eventId: string, input: any) => adminRun(AddEventResultAdminMutation, { slug, eventId, input }, 'addEventResult');
export const adminDeleteResult = (slug: string, resultId: string) => adminRun(DeleteEventResultAdminMutation, { slug, resultId }, 'deleteEventResult');
export const adminUpdateGuide = (slug: string, input: any) => adminRun(UpdateSchoolGuideAdminMutation, { slug, input }, 'updateSchoolGuide');

export const adminExecuteSeasonRollover = (slug: string) => adminRun(SeasonRolloverMutation, { slug }, 'executeSeasonRollover');
export const adminSetSeasonChecklistItem = (slug: string, itemKey: string, checked: boolean) => adminRun(SetSeasonChecklistItemAdminMutation, { slug, itemKey, checked }, 'setSeasonChecklistItem');
export const adminDeleteRosterEntry = (slug: string, entryId: string) => adminRun(DeleteGuildRosterEntryAdminMutation, { slug, entryId }, 'deleteGuildRosterEntry');

/* Roster import payloads carry the preview / import result next to
   the standard ok/error pair, so they get their own runner + type. */
export type RosterImportPayload = {
  ok: boolean; error?: string | null; importedCount?: number | null; message?: string | null;
  preview?: {
    batchId: string; matchedCount: number; newCount: number; unrecognizedCount: number;
    rows: { id: string; rawName: string; status: string; statusLabel: string; matchedName: string; importable: boolean }[];
  } | null;
};
async function rosterRun(mutation: any, variables: any, key: string): Promise<RosterImportPayload> {
  const res: any = await commit<any>(mutation, variables);
  return (res?.[key] as RosterImportPayload) ?? { ok: false };
}
export const adminPreviewRosterImport = (slug: string, lines: string[], imageCount: number) => rosterRun(PreviewRosterImportAdminMutation, { slug, lines, imageCount }, 'previewRosterImport');
export const adminConfirmRosterImport = (slug: string, batchId: string, rowIds: string[]) => rosterRun(ConfirmRosterImportAdminMutation, { slug, batchId, rowIds }, 'confirmRosterImport');

// Allied guilds (P20): same mutations the web allies section runs;
// composition (adminSection presence, shared rows) is the verdict,
// mutations re-verify server-side.
export type AlliancePayload = { ok: boolean; error?: string | null };

export async function endAlliance(slug: string, allianceId: string): Promise<AlliancePayload> {
  const r = await commit<documentsGuildAlliesEndMutation>(GuildAlliesEndMutation, { slug, allianceId });
  return r.endAlliance;
}

export async function inviteAlliance(slug: string, targetSlug: string): Promise<AlliancePayload> {
  const r = await commit<documentsGuildAlliesInviteMutation>(GuildAlliesInviteMutation, { slug, targetSlug });
  return r.inviteAlliance;
}

export async function respondAlliance(slug: string, allianceId: string, accept: boolean): Promise<AlliancePayload> {
  const r = await commit<documentsGuildAlliesRespondMutation>(GuildAlliesRespondMutation, { slug, allianceId, accept });
  return r.respondAlliance;
}

export async function joinAllyGrouping(slug: string, groupingId: string, weapon: string): Promise<AlliancePayload> {
  const r = await commit<documentsGuildAlliesJoinMutation>(GuildAlliesJoinMutation, { slug, groupingId, weapon });
  return r.joinAllyGrouping;
}

export async function fetchLobbyCatalog() {
  const data = await fetchQuery<documentsLobbyCatalogQuery>(relayEnvironment, LobbyCatalogQuery, {},
    { fetchPolicy: 'network-only' }).toPromise();
  if (!data) throw new Error('Lobby catalog unavailable');
  return data;
}

export async function fetchLobby(mine: boolean, after?: string) {
  // A live invalidation can arrive while this exact page is loading.
  // A separate request prevents Relay from reusing that older response.
  const data = await fetchQuery<documentsLobbyQuery>(
    createRelayEnvironment(), LobbyQuery, { mine, after }, { fetchPolicy: 'network-only' },
  ).toPromise();
  if (!data) throw new Error('Lobby unavailable');
  return data.lobbyRides;
}

export async function changeLobby(input: LobbyRequest) {
  return (await commit<documentsLobbyMutation>(LobbyMutation, { input })).updateLobby;
}
