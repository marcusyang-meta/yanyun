// Shape of the AppViewerQuery shell payload (operations.ts). Every
// copy field is backend-served per locale; the frontend renders them
// and holds no UI strings of its own.
import type { ViewerUser } from './user';

export interface PickerGuild {
  slug: string;
  name?: string | null;
  slogan?: string | null;
  gameVersion: string;
  memberCount: number;
  avatarUrl?: string | null;
  // The viewer's nickname in this guild's bound Discord server;
  // null when unset/unbound (fall back to the global name). A
  // person may be called differently in every guild.
  viewerNick?: string | null;
  // Shell guild-nav labels (Guild.homeTab*Label): the sidebar and
  // mobile tab bar compose the selected guild's section entries
  // from these; null where the backend gates the surface away.
  homeTabTeamLabel?: string | null;
  homeTabDexLabel?: string | null;
  homeTabSectLabel?: string | null;
  homeTabAlliesLabel?: string | null;
  homeTabInsightsLabel?: string | null;
  homeAdminLabel?: string | null;
  homeRailProfileLabel?: string | null;
}

export interface RecruitApplication {
  id: string;
  applicantName: string;
  message?: string | null;
  status: string;
  statusLabel: string;
  createdAtText: string;
  reviewedByName?: string | null;
  reviewedAtText?: string | null;
}

export interface RecruitGuild {
  slug: string;
  name: string;
  slogan?: string | null;
  avatarUrl?: string | null;
  myApplicationSection?: { application?: RecruitApplication | null } | null;
}

export interface NewcomerEntry {
  slug: string;
  guildName: string;
  avatarUrl?: string | null;
  checklist?: {
    progressText: string;
    items: Array<{ key: string; label: string; hint: string; done: boolean }>;
  } | null;
}

export interface HomeRecruit {
  directoryTitle: string;
  newcomerTitle: string;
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
  guilds: RecruitGuild[];
  myNewcomer: NewcomerEntry[];
}

export interface Viewer {
  user: ViewerUser | null;
  guilds: PickerGuild[];
  siteTitle: string;
  siteSubtitle: string;
  siteHeroAlt: string;
  siteSealText: string;
  loginCardTitle: string;
  loginCardBody1: string;
  loginCardBody2: string;
  loginButtonLabel: string;
  loginPrivacyText: string;
  loginSessionExpiredTitle: string;
  loginSessionExpiredBody: string;
  loginSessionExpiredStayLabel: string;
  landingFeaturesTitle: string;
  landingGroupingTitle: string;
  landingGroupingBody: string;
  landingReminderTitle: string;
  landingReminderBody: string;
  landingDexTitle: string;
  landingDexBody: string;
  landingGearTitle: string;
  landingGearBody: string;
  footerDisclaimerText: string;
  footerTermsLabel: string;
  footerPrivacyLabel: string;
  userBarLogoutLabel: string;
  userBarLoggingOutLabel: string;
  userBarSettingsLabel: string;
  myLocalePref: string | null;
  myEffectiveLocale: string;
  myThemePref: string;
  commonGuildSectionUnavailableText: string;
  commonGuildAccessText: string;
  commonBackToHubLabel: string;
  pickerMyGuildsLabel: string;
  pickerMyGuildsEnLabel: string;
  pickerEmptyTitle: string;
  pickerEmptyBody: string;
  pickerCreateGuildLabel: string;
  pickerCreateGuildMoreLabel: string;
  pickerJoinOtherGuildLabel: string;
  reportUnavailableTitle: string;
  reportLoadErrorTitle: string;
  reportRetryLabel: string;
  commonUnknownErrorText: string;
  personalHomeNavLabel: string;
  personalModeLabel: string;
  guildModeLabel: string;
  personalNavMyCarsLabel: string;
  personalNavFindLabel: string;
  personalNavReservedLabel: string;
  personalNavLogsLabel: string;
  personalNavGearLabel: string;
  personalNavDexLabel: string;
  personalNavGuildsLabel: string;
  homeRecruit: HomeRecruit;
}
