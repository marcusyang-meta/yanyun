/**
 * @generated SignedSource<<daabd1db64df95c1a433f6857a44b166>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type CustomDomainStatus = "ACTIVE" | "DISABLED" | "NONE" | "PENDING" | "%future added value";
export type GroupingType = "ACTIVITY" | "EXPLORE" | "RACE" | "TALENT" | "TOWER" | "%future added value";
export type LotterySource = "GROUPING" | "MEMBERS" | "%future added value";
export type LotteryStatus = "DRAWN" | "OPEN" | "%future added value";
export type RecruitApplicationStatus = "APPROVED" | "PENDING" | "REJECTED" | "%future added value";
export type documentsGuildAdminQuery$variables = {
  slug: string;
};
export type documentsGuildAdminQuery$data = {
  readonly viewer: {
    readonly commonCancelLabel: string;
    readonly commonConfirmLabel: string;
    readonly commonGuildSectionUnavailableText: string;
    readonly commonUnknownErrorText: string;
    readonly guildAdmin: {
      readonly __typename: "GuildAdmin";
      readonly adminAddLabel: string;
      readonly adminAvatarLabel: string;
      readonly adminAvatarNoneText: string;
      readonly adminBackLinkLabel: string;
      readonly adminBgLabel: string;
      readonly adminCustomDomainBindLabel: string;
      readonly adminCustomDomainCnameLabel: string;
      readonly adminCustomDomainDnsTitle: string;
      readonly adminCustomDomainHint: string;
      readonly adminCustomDomainHostnameLabel: string;
      readonly adminCustomDomainHostnamePlaceholder: string;
      readonly adminCustomDomainRebindLabel: string;
      readonly adminCustomDomainRecordNameLabel: string;
      readonly adminCustomDomainRecordValueLabel: string;
      readonly adminCustomDomainRemoveLabel: string;
      readonly adminCustomDomainTitle: string;
      readonly adminCustomDomainTxtLabel: string;
      readonly adminCustomDomainVerifyLabel: string;
      readonly adminDeleteAvatarLabel: string;
      readonly adminDeleteLabel: string;
      readonly adminDiscordIdLabel: string;
      readonly adminDiscordTitle: string;
      readonly adminEditLabel: string;
      readonly adminEventDescLabel: string;
      readonly adminEventDungeonLabel: string;
      readonly adminEventEmptyText: string;
      readonly adminEventMeetLabel: string;
      readonly adminEventSlotsLabel: string;
      readonly adminEventStatusLabel: string;
      readonly adminEventTimeLabel: string;
      readonly adminEventTitleLabel: string;
      readonly adminEventTypeLabel: string;
      readonly adminEventsTitle: string;
      readonly adminExportCsvLabel: string;
      readonly adminGroupActivitiesLabel: string;
      readonly adminGroupDataLabel: string;
      readonly adminGroupMembersLabel: string;
      readonly adminGroupSettingsLabel: string;
      readonly adminGuideAttrLabel: string;
      readonly adminGuideBisLabel: string;
      readonly adminGuideBuildLabel: string;
      readonly adminGuideInvalidText: string;
      readonly adminGuidePreviewLabel: string;
      readonly adminGuideRateLabel: string;
      readonly adminGuideRotationLabel: string;
      readonly adminGuideSchoolLabel: string;
      readonly adminGuidesHint: string;
      readonly adminGuidesTitle: string;
      readonly adminGuildIdUnboundText: string;
      readonly adminHideBrandingHint: string;
      readonly adminHideBrandingLabel: string;
      readonly adminInsightsAttendedLabel: string;
      readonly adminInsightsGearAddLabel: string;
      readonly adminInsightsGearEmptyText: string;
      readonly adminInsightsGearGapLabel: string;
      readonly adminInsightsGearHint: string;
      readonly adminInsightsGearLabelLabel: string;
      readonly adminInsightsGearMinScoreLabel: string;
      readonly adminInsightsGearScoreLabel: string;
      readonly adminInsightsGearTitle: string;
      readonly adminInsightsHeatmapEmptyText: string;
      readonly adminInsightsHeatmapHint: string;
      readonly adminInsightsHeatmapTitle: string;
      readonly adminInsightsRaceBestLabel: string;
      readonly adminInsightsRaceEmptyText: string;
      readonly adminInsightsRaceRunsLabel: string;
      readonly adminInsightsRaceTeamLabel: string;
      readonly adminInsightsRaceTitle: string;
      readonly adminInsightsRaceWinsLabel: string;
      readonly adminInsightsReliabilityEmptyText: string;
      readonly adminInsightsReliabilityHint: string;
      readonly adminInsightsReliabilityTitle: string;
      readonly adminInsightsSignupsLabel: string;
      readonly adminLogoLabel: string;
      readonly adminLotteryCreateLabel: string;
      readonly adminLotteryDrawLabel: string;
      readonly adminLotteryEmptyText: string;
      readonly adminLotteryEntriesLabel: string;
      readonly adminLotteryGroupingLabel: string;
      readonly adminLotteryHint: string;
      readonly adminLotteryNameLabel: string;
      readonly adminLotteryPrizeLabel: string;
      readonly adminLotterySourceGroupingText: string;
      readonly adminLotterySourceLabel: string;
      readonly adminLotterySourceMembersText: string;
      readonly adminLotteryStatusDrawnText: string;
      readonly adminLotteryStatusOpenText: string;
      readonly adminLotteryTitle: string;
      readonly adminLotteryUniformWeightLabel: string;
      readonly adminLotteryWeightLabel: string;
      readonly adminLotteryWinnerCountLabel: string;
      readonly adminLotteryWinnersLabel: string;
      readonly adminMasterLabel: string;
      readonly adminNameLabel: string;
      readonly adminOgAccentLabel: string;
      readonly adminOgTitleSuffixHint: string;
      readonly adminOgTitleSuffixLabel: string;
      readonly adminPremiumTitle: string;
      readonly adminProfileTitle: string;
      readonly adminRecruitApplicationsEmptyText: string;
      readonly adminRecruitApplicationsTitle: string;
      readonly adminRecruitApproveLabel: string;
      readonly adminRecruitFirstRunLabel: string;
      readonly adminRecruitNewcomersEmptyText: string;
      readonly adminRecruitNewcomersTitle: string;
      readonly adminRecruitOpenHint: string;
      readonly adminRecruitOpenLabel: string;
      readonly adminRecruitProfileLabel: string;
      readonly adminRecruitRejectLabel: string;
      readonly adminReminderCustomTextHint: string;
      readonly adminReminderCustomTextLabel: string;
      readonly adminReminderOffsetTemplate: string;
      readonly adminReminderOffsetsLabel: string;
      readonly adminReminderTitle: string;
      readonly adminRemoveSignupLabel: string;
      readonly adminReplaceAvatarLabel: string;
      readonly adminResultMembersLabel: string;
      readonly adminResultNoteLabel: string;
      readonly adminResultProofLabel: string;
      readonly adminResultTeamLabel: string;
      readonly adminResultTimeLabel: string;
      readonly adminResultsTitle: string;
      readonly adminSaveLabel: string;
      readonly adminSavedText: string;
      readonly adminSignupEmptyText: string;
      readonly adminSignupsTitle: string;
      readonly adminSloganLabel: string;
      readonly adminStatsAttendanceHint: string;
      readonly adminStatsBoardEmptyText: string;
      readonly adminStatsCarCountLabel: string;
      readonly adminStatsCarsLabel: string;
      readonly adminStatsChangeLabel: string;
      readonly adminStatsCompletedLabel: string;
      readonly adminStatsCurrentWeekLabel: string;
      readonly adminStatsDetailsLabel: string;
      readonly adminStatsEmptyText: string;
      readonly adminStatsFillRateLabel: string;
      readonly adminStatsLeadersTitle: string;
      readonly adminStatsMembersTitle: string;
      readonly adminStatsParticipantsLabel: string;
      readonly adminStatsPerCapitaLabel: string;
      readonly adminStatsSeatCountLabel: string;
      readonly adminStatsSeatsLabel: string;
      readonly adminStatsTitle: string;
      readonly adminStatusClosedText: string;
      readonly adminStatusCompletedText: string;
      readonly adminStatusDraftText: string;
      readonly adminStatusOpenText: string;
      readonly adminTabDiscordLabel: string;
      readonly adminTabEventsLabel: string;
      readonly adminTabGuidesLabel: string;
      readonly adminTabInsightsLabel: string;
      readonly adminTabOfficerLabel: string;
      readonly adminTabProfileLabel: string;
      readonly adminTabRecruitLabel: string;
      readonly adminTabSeasonLabel: string;
      readonly adminTabStatsLabel: string;
      readonly adminTabToolsLabel: string;
      readonly adminTitle: string;
      readonly adminTypeActivityText: string;
      readonly adminTypeExploreText: string;
      readonly adminTypeRaceText: string;
      readonly adminTypeTalentText: string;
      readonly adminTypeTowerText: string;
      readonly adminUploadAvatarLabel: string;
      readonly adminVisibilityLabel: string;
      readonly adminVisibilityTitle: string;
      readonly adminWebhookClearLabel: string;
      readonly adminWebhookHint: string;
      readonly adminWebhookLabel: string;
      readonly adminWebhookSetText: string;
      readonly adminWebhookUnsetText: string;
      readonly adminWhiteLabelTitle: string;
      readonly avatarUrl: string | null | undefined;
      readonly bgImageUrl: string;
      readonly customDomain: {
        readonly __typename: "GuildAdminCustomDomain";
        readonly boundAtText: string | null | undefined;
        readonly dnsCnameName: string | null | undefined;
        readonly dnsCnameValue: string | null | undefined;
        readonly dnsTxtName: string | null | undefined;
        readonly dnsTxtValue: string | null | undefined;
        readonly guidanceText: string | null | undefined;
        readonly hostname: string | null | undefined;
        readonly status: CustomDomainStatus;
        readonly statusText: string;
      } | {
        readonly __typename: "GuildAdminCustomDomainLocked";
        readonly premiumBody: string;
        readonly premiumTitle: string;
      } | {
        // This will never be '%other', but we need some
        // value in case none of the concrete values match.
        readonly __typename: "%other";
      } | null | undefined;
      readonly devOnly: boolean;
      readonly discordGuildId: string;
      readonly events: ReadonlyArray<{
        readonly description: string;
        readonly dungeon: string;
        readonly id: string;
        readonly maxSlots: number;
        readonly meetInfo: string;
        readonly origin: string;
        readonly results: ReadonlyArray<{
          readonly id: string;
          readonly members: string;
          readonly note: string;
          readonly proofUrl: string;
          readonly teamName: string;
          readonly timeMs: number;
          readonly timeText: string;
        }>;
        readonly signupCount: number;
        readonly signups: ReadonlyArray<{
          readonly contact: string;
          readonly createdAt: string;
          readonly id: string;
          readonly members: string;
          readonly nickname: string;
          readonly note: string;
          readonly role: string;
          readonly teamName: string;
          readonly uid: string;
          readonly weapon: string;
        }>;
        readonly signupsCsv: string;
        readonly startsAtText: string;
        readonly startsAtUtc: number | null | undefined;
        readonly status: string;
        readonly title: string;
        readonly type: GroupingType;
      }>;
      readonly gearBoard: {
        readonly __typename: "GuildAdminGearBoard";
        readonly standards: ReadonlyArray<{
          readonly id: string;
          readonly label: string;
          readonly members: ReadonlyArray<{
            readonly bestScore: number | null | undefined;
            readonly discordId: string;
            readonly displayName: string;
            readonly gap: number;
            readonly hasBuild: boolean;
            readonly met: boolean;
            readonly statusText: string;
          }>;
          readonly metCount: number;
          readonly minScore: number;
          readonly noBuildCount: number;
          readonly summaryText: string;
          readonly unmetCount: number;
        }>;
      } | {
        readonly __typename: "GuildInsightsLocked";
        readonly premiumBody: string;
        readonly premiumTitle: string;
      } | {
        // This will never be '%other', but we need some
        // value in case none of the concrete values match.
        readonly __typename: "%other";
      } | null | undefined;
      readonly logoUrl: string;
      readonly lotteries: ReadonlyArray<{
        readonly createdAtText: string;
        readonly drawnAtText: string | null | undefined;
        readonly entries: ReadonlyArray<{
          readonly discordId: string;
          readonly displayName: string;
          readonly weight: number;
        }>;
        readonly entryCountText: string;
        readonly id: string;
        readonly prize: string;
        readonly source: LotterySource;
        readonly sourceEventId: string | null | undefined;
        readonly sourceEventTitle: string | null | undefined;
        readonly status: LotteryStatus;
        readonly title: string;
        readonly winnerCount: number;
        readonly winners: ReadonlyArray<{
          readonly discordId: string;
          readonly displayName: string;
          readonly weight: number;
        }>;
      }>;
      readonly lotteryRoster: ReadonlyArray<{
        readonly discordId: string;
        readonly displayName: string;
      }>;
      readonly masterName: string;
      readonly name: string | null | undefined;
      readonly newcomerProgress: ReadonlyArray<{
        readonly discordId: string;
        readonly displayName: string;
        readonly firstRunDone: boolean;
        readonly profileDone: boolean;
        readonly progressText: string;
      }>;
      readonly officer: {
        readonly exportHint: string;
        readonly exportLabel: string;
        readonly exportTitle: string;
        readonly goalsTitle: string;
        readonly memberNoNotesText: string;
        readonly memberSearchLabel: string;
        readonly members: ReadonlyArray<{
          readonly discordId: string;
          readonly displayName: string;
          readonly goals: ReadonlyArray<{
            readonly dungeonName: string | null | undefined;
            readonly id: string;
            readonly note: string;
            readonly seasonName: string | null | undefined;
            readonly statusLabel: string;
            readonly title: string;
            readonly updatedAtText: string;
          }>;
          readonly notes: ReadonlyArray<{
            readonly authorText: string | null | undefined;
            readonly body: string;
            readonly id: string;
            readonly updatedAtText: string;
          }>;
        }>;
        readonly noMatchesText: string;
        readonly notesEmptyText: string;
        readonly notesHint: string;
        readonly notesTitle: string;
      };
      readonly ogAccent: string;
      readonly ogAccentOptions: ReadonlyArray<{
        readonly hex: string;
        readonly key: string;
        readonly label: string;
      }>;
      readonly ogTitleSuffix: string;
      readonly participationHeatmap: {
        readonly __typename: "GuildAdminParticipationHeatmap";
        readonly cells: ReadonlyArray<{
          readonly count: number;
          readonly hour: number;
          readonly weekday: number;
          readonly weekdayLabel: string;
        }>;
        readonly peakCount: number;
        readonly timezone: string;
        readonly totalAttended: number;
        readonly totalText: string;
        readonly weekdayLabels: ReadonlyArray<string>;
      } | {
        readonly __typename: "GuildInsightsLocked";
        readonly premiumBody: string;
        readonly premiumTitle: string;
      } | {
        // This will never be '%other', but we need some
        // value in case none of the concrete values match.
        readonly __typename: "%other";
      } | null | undefined;
      readonly premium: {
        readonly __typename: "GuildAdminPremiumActive";
        readonly premiumPastDueText: string | null | undefined;
        readonly premiumPeriodEndText: string | null | undefined;
        readonly premiumPlanLabel: string;
        readonly premiumSourceText: string;
      } | {
        readonly __typename: "GuildAdminPremiumLocked";
        readonly premiumBody: string;
        readonly premiumCheckoutLabel: string;
        readonly premiumComingSoonText: string | null | undefined;
        readonly premiumPriceLabel: string | null | undefined;
        readonly premiumTierPlans: ReadonlyArray<{
          readonly name: string;
          readonly priceLabel: string;
          readonly subtitle: string;
          readonly tier: number;
        }>;
        readonly premiumTitle: string;
      } | {
        // This will never be '%other', but we need some
        // value in case none of the concrete values match.
        readonly __typename: "%other";
      } | null | undefined;
      readonly raceSeasonBoard: {
        readonly __typename: "GuildInsightsLocked";
        readonly premiumBody: string;
        readonly premiumTitle: string;
      } | {
        readonly __typename: "RaceSeasonBoard";
        readonly seasons: ReadonlyArray<{
          readonly entries: ReadonlyArray<{
            readonly bestTimeMs: number;
            readonly bestTimeText: string;
            readonly members: string;
            readonly runCount: number;
            readonly teamName: string;
            readonly winCount: number;
          }>;
          readonly season: string;
          readonly seasonLabel: string;
          readonly seasonName: string;
        }>;
      } | {
        // This will never be '%other', but we need some
        // value in case none of the concrete values match.
        readonly __typename: "%other";
      } | null | undefined;
      readonly recruitApplications: ReadonlyArray<{
        readonly applicantDiscordId: string;
        readonly applicantName: string;
        readonly createdAtText: string;
        readonly id: string;
        readonly message: string;
        readonly reviewedAtText: string | null | undefined;
        readonly reviewedByName: string | null | undefined;
        readonly status: RecruitApplicationStatus;
        readonly statusLabel: string;
      }>;
      readonly recruitOpen: boolean;
      readonly reliability: {
        readonly __typename: "GuildAdminReliability";
        readonly entries: ReadonlyArray<{
          readonly attendedCount: number;
          readonly discordId: string;
          readonly displayName: string;
          readonly signupCount: number;
        }>;
      } | {
        readonly __typename: "GuildInsightsLocked";
        readonly premiumBody: string;
        readonly premiumTitle: string;
      } | {
        // This will never be '%other', but we need some
        // value in case none of the concrete values match.
        readonly __typename: "%other";
      } | null | undefined;
      readonly reminderCustomText: string;
      readonly reminderOffsets: ReadonlyArray<number>;
      readonly reminderWebhookId: string | null | undefined;
      readonly reminderWebhookSet: boolean;
      readonly roster: {
        readonly entries: ReadonlyArray<{
          readonly createdAt: number;
          readonly displayName: string;
          readonly id: string;
          readonly matchedName: string | null | undefined;
          readonly source: string;
        }>;
        readonly rosterConfirmLabel: string;
        readonly rosterDeleteLabel: string;
        readonly rosterEmptyText: string;
        readonly rosterHint: string;
        readonly rosterMatchedMemberLabel: string;
        readonly rosterOcrRunningText: string;
        readonly rosterPreviewTitle: string;
        readonly rosterSourceOcrLabel: string;
        readonly rosterTitle: string;
        readonly rosterUploadLabel: string;
      };
      readonly schoolGuides: {
        readonly schools: ReadonlyArray<{
          readonly builds: ReadonlyArray<{
            readonly attr: string;
            readonly bisJson: string;
            readonly build: string;
            readonly rate: string;
          }>;
          readonly rotationJson: string;
          readonly school: string;
        }>;
      };
      readonly seasonChecklist: {
        readonly doneCount: number;
        readonly hint: string;
        readonly items: ReadonlyArray<{
          readonly checked: boolean;
          readonly checkedByName: string | null | undefined;
          readonly detail: string;
          readonly key: string;
          readonly title: string;
        }>;
        readonly progressTemplate: string;
        readonly seasonKey: string;
        readonly seasonLabel: string;
        readonly title: string;
        readonly totalCount: number;
        readonly versionLabel: string;
      };
      readonly seasonRollover: {
        readonly canExecute: boolean;
        readonly executeLabel: string;
        readonly hint: string;
        readonly rollover: {
          readonly gearNoteText: string;
          readonly lastText: string | null | undefined;
          readonly pendingCount: number;
          readonly pendingNames: ReadonlyArray<string>;
          readonly previewText: string;
          readonly seasonText: string;
          readonly thresholdNoteText: string;
        };
        readonly title: string;
      };
      readonly slogan: string | null | undefined;
      readonly slug: string;
      readonly stats: {
        readonly __typename: "GuildAdminStats";
        readonly leaderLeaders: ReadonlyArray<{
          readonly carCount: number;
          readonly discordId: string;
          readonly displayName: string;
        }>;
        readonly memberLeaders: ReadonlyArray<{
          readonly discordId: string;
          readonly displayName: string;
          readonly seatCount: number;
        }>;
        readonly weeks: ReadonlyArray<{
          readonly carsActivity: number;
          readonly carsExplore: number;
          readonly carsRace: number;
          readonly carsTalent: number;
          readonly carsTotal: number;
          readonly carsTower: number;
          readonly completedCount: number;
          readonly fillRate: number;
          readonly filledSeats: number;
          readonly isCurrent: boolean;
          readonly participantCount: number;
          readonly participationCount: number;
          readonly perCapita: number;
          readonly totalSeats: number;
          readonly weekLabel: string;
        }>;
      } | {
        // This will never be '%other', but we need some
        // value in case none of the concrete values match.
        readonly __typename: "%other";
      };
      readonly viewerCapabilities: ReadonlyArray<string>;
      readonly whiteLabelHideBranding: boolean;
    } | {
      readonly __typename: "GuildAdminLocked";
      readonly adminBackLinkLabel: string;
      readonly adminLockedBody: string;
      readonly adminLockedTitle: string;
      readonly slug: string;
    } | {
      // This will never be '%other', but we need some
      // value in case none of the concrete values match.
      readonly __typename: "%other";
    };
  };
};
export type documentsGuildAdminQuery = {
  response: documentsGuildAdminQuery$data;
  variables: documentsGuildAdminQuery$variables;
};

const node: ConcreteRequest = (function(){
var v0 = [
  {
    "defaultValue": null,
    "kind": "LocalArgument",
    "name": "slug"
  }
],
v1 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "__typename",
  "storageKey": null
},
v2 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "slug",
  "storageKey": null
},
v3 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "adminBackLinkLabel",
  "storageKey": null
},
v4 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "name",
  "storageKey": null
},
v5 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "key",
  "storageKey": null
},
v6 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "label",
  "storageKey": null
},
v7 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "premiumTitle",
  "storageKey": null
},
v8 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "premiumBody",
  "storageKey": null
},
v9 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "status",
  "storageKey": null
},
v10 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "statusText",
  "storageKey": null
},
v11 = [
  (v7/*:: as any*/),
  (v8/*:: as any*/)
],
v12 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "discordId",
  "storageKey": null
},
v13 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "displayName",
  "storageKey": null
},
v14 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "id",
  "storageKey": null
},
v15 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "updatedAtText",
  "storageKey": null
},
v16 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "title",
  "storageKey": null
},
v17 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "note",
  "storageKey": null
},
v18 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "statusLabel",
  "storageKey": null
},
v19 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "seasonName",
  "storageKey": null
},
v20 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "signupCount",
  "storageKey": null
},
v21 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "teamName",
  "storageKey": null
},
v22 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "members",
  "storageKey": null
},
v23 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "createdAt",
  "storageKey": null
},
v24 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "source",
  "storageKey": null
},
v25 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "createdAtText",
  "storageKey": null
},
v26 = [
  (v12/*:: as any*/),
  (v13/*:: as any*/),
  {
    "alias": null,
    "args": null,
    "kind": "ScalarField",
    "name": "weight",
    "storageKey": null
  }
],
v27 = {
  "kind": "InlineFragment",
  "selections": (v11/*:: as any*/),
  "type": "GuildInsightsLocked",
  "abstractKey": null
},
v28 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "seasonLabel",
  "storageKey": null
},
v29 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "hint",
  "storageKey": null
},
v30 = [
  {
    "alias": null,
    "args": null,
    "concreteType": "Viewer",
    "kind": "LinkedField",
    "name": "viewer",
    "plural": false,
    "selections": [
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "commonGuildSectionUnavailableText",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "commonUnknownErrorText",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "commonConfirmLabel",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "commonCancelLabel",
        "storageKey": null
      },
      {
        "alias": null,
        "args": [
          {
            "kind": "Variable",
            "name": "slug",
            "variableName": "slug"
          }
        ],
        "concreteType": null,
        "kind": "LinkedField",
        "name": "guildAdmin",
        "plural": false,
        "selections": [
          (v1/*:: as any*/),
          {
            "kind": "InlineFragment",
            "selections": [
              (v2/*:: as any*/),
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminLockedTitle",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminLockedBody",
                "storageKey": null
              },
              (v3/*:: as any*/)
            ],
            "type": "GuildAdminLocked",
            "abstractKey": null
          },
          {
            "kind": "InlineFragment",
            "selections": [
              (v2/*:: as any*/),
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "avatarUrl",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminTitle",
                "storageKey": null
              },
              (v3/*:: as any*/),
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminProfileTitle",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminNameLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminSloganLabel",
                "storageKey": null
              },
              {
                "alias": "adminMasterLabel",
                "args": null,
                "kind": "ScalarField",
                "name": "adminMasterNameLabel",
                "storageKey": null
              },
              {
                "alias": "adminLogoLabel",
                "args": null,
                "kind": "ScalarField",
                "name": "adminLogoUrlLabel",
                "storageKey": null
              },
              {
                "alias": "adminBgLabel",
                "args": null,
                "kind": "ScalarField",
                "name": "adminBgImageUrlLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminSaveLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminSavedText",
                "storageKey": null
              },
              {
                "alias": "adminAvatarLabel",
                "args": null,
                "kind": "ScalarField",
                "name": "adminAvatarTitle",
                "storageKey": null
              },
              {
                "alias": "adminUploadAvatarLabel",
                "args": null,
                "kind": "ScalarField",
                "name": "adminAvatarUploadLabel",
                "storageKey": null
              },
              {
                "alias": "adminReplaceAvatarLabel",
                "args": null,
                "kind": "ScalarField",
                "name": "adminAvatarReplaceLabel",
                "storageKey": null
              },
              {
                "alias": "adminDeleteAvatarLabel",
                "args": null,
                "kind": "ScalarField",
                "name": "adminAvatarDeleteLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminAvatarNoneText",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminDiscordTitle",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminWebhookLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminWebhookSetText",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminWebhookUnsetText",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminWebhookClearLabel",
                "storageKey": null
              },
              {
                "alias": "adminDiscordIdLabel",
                "args": null,
                "kind": "ScalarField",
                "name": "adminGuildIdLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminGuildIdUnboundText",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminWebhookHint",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminReminderTitle",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminReminderOffsetsLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminReminderOffsetTemplate",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminReminderCustomTextLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminReminderCustomTextHint",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminVisibilityTitle",
                "storageKey": null
              },
              {
                "alias": "adminVisibilityLabel",
                "args": null,
                "kind": "ScalarField",
                "name": "adminDevOnlyLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminWhiteLabelTitle",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminHideBrandingLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminHideBrandingHint",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminOgAccentLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminOgTitleSuffixLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminOgTitleSuffixHint",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminCustomDomainTitle",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminCustomDomainHint",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminCustomDomainHostnameLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminCustomDomainHostnamePlaceholder",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminCustomDomainBindLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminCustomDomainRebindLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminCustomDomainVerifyLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminCustomDomainRemoveLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminCustomDomainDnsTitle",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminCustomDomainCnameLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminCustomDomainTxtLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminCustomDomainRecordNameLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminCustomDomainRecordValueLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminPremiumTitle",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminAddLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminEditLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminDeleteLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminEventsTitle",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminEventEmptyText",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminEventTitleLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminEventTypeLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminEventTimeLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminEventDungeonLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminEventSlotsLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminEventMeetLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminEventDescLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminEventStatusLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminStatusOpenText",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminStatusClosedText",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminStatusCompletedText",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminStatusDraftText",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminExportCsvLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminSignupsTitle",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminSignupEmptyText",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminRemoveSignupLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminResultsTitle",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminResultTeamLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminResultMembersLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminResultTimeLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminResultProofLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminResultNoteLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminGuidesTitle",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminGuidesHint",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminGuidePreviewLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminGuideInvalidText",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminGuideSchoolLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminGuideBuildLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminGuideAttrLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminGuideRateLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminGuideBisLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminGuideRotationLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminTypeActivityText",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminTypeTalentText",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminTypeRaceText",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminTypeTowerText",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminTypeExploreText",
                "storageKey": null
              },
              (v4/*:: as any*/),
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "slogan",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "masterName",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "logoUrl",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "bgImageUrl",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "discordGuildId",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "reminderWebhookSet",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "reminderWebhookId",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "reminderOffsets",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "reminderCustomText",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "whiteLabelHideBranding",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "ogAccent",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "ogTitleSuffix",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "concreteType": "GuildAdminOgAccentOption",
                "kind": "LinkedField",
                "name": "ogAccentOptions",
                "plural": true,
                "selections": [
                  (v5/*:: as any*/),
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "hex",
                    "storageKey": null
                  },
                  (v6/*:: as any*/)
                ],
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "devOnly",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "concreteType": null,
                "kind": "LinkedField",
                "name": "premium",
                "plural": false,
                "selections": [
                  (v1/*:: as any*/),
                  {
                    "kind": "InlineFragment",
                    "selections": [
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "premiumPlanLabel",
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "premiumSourceText",
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "premiumPeriodEndText",
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "premiumPastDueText",
                        "storageKey": null
                      }
                    ],
                    "type": "GuildAdminPremiumActive",
                    "abstractKey": null
                  },
                  {
                    "kind": "InlineFragment",
                    "selections": [
                      (v7/*:: as any*/),
                      (v8/*:: as any*/),
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "premiumPriceLabel",
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "premiumComingSoonText",
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "premiumCheckoutLabel",
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "concreteType": "GuildAdminPremiumTierPlan",
                        "kind": "LinkedField",
                        "name": "premiumTierPlans",
                        "plural": true,
                        "selections": [
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "tier",
                            "storageKey": null
                          },
                          (v4/*:: as any*/),
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "subtitle",
                            "storageKey": null
                          },
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "priceLabel",
                            "storageKey": null
                          }
                        ],
                        "storageKey": null
                      }
                    ],
                    "type": "GuildAdminPremiumLocked",
                    "abstractKey": null
                  }
                ],
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "concreteType": null,
                "kind": "LinkedField",
                "name": "customDomain",
                "plural": false,
                "selections": [
                  (v1/*:: as any*/),
                  {
                    "kind": "InlineFragment",
                    "selections": [
                      (v9/*:: as any*/),
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "hostname",
                        "storageKey": null
                      },
                      (v10/*:: as any*/),
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "guidanceText",
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "dnsCnameName",
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "dnsCnameValue",
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "dnsTxtName",
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "dnsTxtValue",
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "boundAtText",
                        "storageKey": null
                      }
                    ],
                    "type": "GuildAdminCustomDomain",
                    "abstractKey": null
                  },
                  {
                    "kind": "InlineFragment",
                    "selections": (v11/*:: as any*/),
                    "type": "GuildAdminCustomDomainLocked",
                    "abstractKey": null
                  }
                ],
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "viewerCapabilities",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminGroupMembersLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminGroupActivitiesLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminGroupDataLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminGroupSettingsLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminTabOfficerLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "concreteType": "GuildOfficerPage",
                "kind": "LinkedField",
                "name": "officer",
                "plural": false,
                "selections": [
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "memberSearchLabel",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "noMatchesText",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "notesTitle",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "notesHint",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "notesEmptyText",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "memberNoNotesText",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "goalsTitle",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "exportTitle",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "exportHint",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "exportLabel",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "concreteType": "GuildOfficerMember",
                    "kind": "LinkedField",
                    "name": "members",
                    "plural": true,
                    "selections": [
                      (v12/*:: as any*/),
                      (v13/*:: as any*/),
                      {
                        "alias": null,
                        "args": null,
                        "concreteType": "GuildMemberNote",
                        "kind": "LinkedField",
                        "name": "notes",
                        "plural": true,
                        "selections": [
                          (v14/*:: as any*/),
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "body",
                            "storageKey": null
                          },
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "authorText",
                            "storageKey": null
                          },
                          (v15/*:: as any*/)
                        ],
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "concreteType": "MemberSeasonGoal",
                        "kind": "LinkedField",
                        "name": "goals",
                        "plural": true,
                        "selections": [
                          (v14/*:: as any*/),
                          (v16/*:: as any*/),
                          (v17/*:: as any*/),
                          (v18/*:: as any*/),
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "dungeonName",
                            "storageKey": null
                          },
                          (v19/*:: as any*/),
                          (v15/*:: as any*/)
                        ],
                        "storageKey": null
                      }
                    ],
                    "storageKey": null
                  }
                ],
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminTabProfileLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminTabDiscordLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminTabEventsLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminTabGuidesLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "concreteType": "GuildAdminEvent",
                "kind": "LinkedField",
                "name": "events",
                "plural": true,
                "selections": [
                  (v14/*:: as any*/),
                  (v16/*:: as any*/),
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "type",
                    "storageKey": null
                  },
                  (v9/*:: as any*/),
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "origin",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "startsAtUtc",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "startsAtText",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "dungeon",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "maxSlots",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "meetInfo",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "description",
                    "storageKey": null
                  },
                  (v20/*:: as any*/),
                  {
                    "alias": null,
                    "args": null,
                    "concreteType": "GuildAdminSignup",
                    "kind": "LinkedField",
                    "name": "signups",
                    "plural": true,
                    "selections": [
                      (v14/*:: as any*/),
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "nickname",
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "uid",
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "role",
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "weapon",
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "contact",
                        "storageKey": null
                      },
                      (v21/*:: as any*/),
                      (v22/*:: as any*/),
                      (v17/*:: as any*/),
                      (v23/*:: as any*/)
                    ],
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "concreteType": "GuildAdminRaceResult",
                    "kind": "LinkedField",
                    "name": "results",
                    "plural": true,
                    "selections": [
                      (v14/*:: as any*/),
                      (v21/*:: as any*/),
                      (v22/*:: as any*/),
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "timeMs",
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "timeText",
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "proofUrl",
                        "storageKey": null
                      },
                      (v17/*:: as any*/)
                    ],
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "signupsCsv",
                    "storageKey": null
                  }
                ],
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "concreteType": "GuildAdminSchoolGuides",
                "kind": "LinkedField",
                "name": "schoolGuides",
                "plural": false,
                "selections": [
                  {
                    "alias": null,
                    "args": null,
                    "concreteType": "GuildAdminSchoolGuide",
                    "kind": "LinkedField",
                    "name": "schools",
                    "plural": true,
                    "selections": [
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "school",
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "concreteType": "GuildAdminSchoolBuild",
                        "kind": "LinkedField",
                        "name": "builds",
                        "plural": true,
                        "selections": [
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "build",
                            "storageKey": null
                          },
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "attr",
                            "storageKey": null
                          },
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "rate",
                            "storageKey": null
                          },
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "bisJson",
                            "storageKey": null
                          }
                        ],
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "rotationJson",
                        "storageKey": null
                      }
                    ],
                    "storageKey": null
                  }
                ],
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminTabToolsLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminLotteryTitle",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminLotteryHint",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminLotteryEmptyText",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminLotteryNameLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminLotteryPrizeLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminLotterySourceLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminLotterySourceGroupingText",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminLotterySourceMembersText",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminLotteryGroupingLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminLotteryWinnerCountLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminLotteryUniformWeightLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminLotteryWeightLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminLotteryEntriesLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminLotteryWinnersLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminLotteryCreateLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminLotteryDrawLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminLotteryStatusOpenText",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminLotteryStatusDrawnText",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "concreteType": "GuildAdminLottery",
                "kind": "LinkedField",
                "name": "lotteries",
                "plural": true,
                "selections": [
                  (v14/*:: as any*/),
                  (v16/*:: as any*/),
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "prize",
                    "storageKey": null
                  },
                  (v24/*:: as any*/),
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "sourceEventId",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "sourceEventTitle",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "winnerCount",
                    "storageKey": null
                  },
                  (v9/*:: as any*/),
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "entryCountText",
                    "storageKey": null
                  },
                  (v25/*:: as any*/),
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "drawnAtText",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "concreteType": "GuildAdminLotteryEntry",
                    "kind": "LinkedField",
                    "name": "entries",
                    "plural": true,
                    "selections": (v26/*:: as any*/),
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "concreteType": "GuildAdminLotteryEntry",
                    "kind": "LinkedField",
                    "name": "winners",
                    "plural": true,
                    "selections": (v26/*:: as any*/),
                    "storageKey": null
                  }
                ],
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "concreteType": "GuildAdminLotteryMember",
                "kind": "LinkedField",
                "name": "lotteryRoster",
                "plural": true,
                "selections": [
                  (v12/*:: as any*/),
                  (v13/*:: as any*/)
                ],
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminTabRecruitLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminRecruitApplicationsTitle",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminRecruitApplicationsEmptyText",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminRecruitApproveLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminRecruitRejectLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminRecruitNewcomersTitle",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminRecruitNewcomersEmptyText",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminRecruitOpenLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminRecruitOpenHint",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "recruitOpen",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminRecruitProfileLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminRecruitFirstRunLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "concreteType": "RecruitApplication",
                "kind": "LinkedField",
                "name": "recruitApplications",
                "plural": true,
                "selections": [
                  (v14/*:: as any*/),
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "applicantDiscordId",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "applicantName",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "message",
                    "storageKey": null
                  },
                  (v9/*:: as any*/),
                  (v18/*:: as any*/),
                  (v25/*:: as any*/),
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "reviewedByName",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "reviewedAtText",
                    "storageKey": null
                  }
                ],
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "concreteType": "NewcomerProgress",
                "kind": "LinkedField",
                "name": "newcomerProgress",
                "plural": true,
                "selections": [
                  (v12/*:: as any*/),
                  (v13/*:: as any*/),
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "profileDone",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "firstRunDone",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "progressText",
                    "storageKey": null
                  }
                ],
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminTabStatsLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminStatsTitle",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminStatsCurrentWeekLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminStatsCarsLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminStatsCompletedLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminStatsSeatsLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminStatsAttendanceHint",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminStatsChangeLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminStatsDetailsLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminStatsFillRateLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminStatsParticipantsLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminStatsPerCapitaLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminStatsMembersTitle",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminStatsLeadersTitle",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminStatsSeatCountLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminStatsCarCountLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminStatsEmptyText",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminStatsBoardEmptyText",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "concreteType": null,
                "kind": "LinkedField",
                "name": "stats",
                "plural": false,
                "selections": [
                  (v1/*:: as any*/),
                  {
                    "kind": "InlineFragment",
                    "selections": [
                      {
                        "alias": null,
                        "args": null,
                        "concreteType": "GuildAdminStatsWeek",
                        "kind": "LinkedField",
                        "name": "weeks",
                        "plural": true,
                        "selections": [
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "weekLabel",
                            "storageKey": null
                          },
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "isCurrent",
                            "storageKey": null
                          },
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "carsActivity",
                            "storageKey": null
                          },
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "carsTalent",
                            "storageKey": null
                          },
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "carsRace",
                            "storageKey": null
                          },
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "carsTower",
                            "storageKey": null
                          },
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "carsExplore",
                            "storageKey": null
                          },
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "carsTotal",
                            "storageKey": null
                          },
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "completedCount",
                            "storageKey": null
                          },
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "totalSeats",
                            "storageKey": null
                          },
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "filledSeats",
                            "storageKey": null
                          },
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "fillRate",
                            "storageKey": null
                          },
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "participantCount",
                            "storageKey": null
                          },
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "participationCount",
                            "storageKey": null
                          },
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "perCapita",
                            "storageKey": null
                          }
                        ],
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "concreteType": "GuildAdminStatsMember",
                        "kind": "LinkedField",
                        "name": "memberLeaders",
                        "plural": true,
                        "selections": [
                          (v12/*:: as any*/),
                          (v13/*:: as any*/),
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "seatCount",
                            "storageKey": null
                          }
                        ],
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "concreteType": "GuildAdminStatsLeader",
                        "kind": "LinkedField",
                        "name": "leaderLeaders",
                        "plural": true,
                        "selections": [
                          (v12/*:: as any*/),
                          (v13/*:: as any*/),
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "carCount",
                            "storageKey": null
                          }
                        ],
                        "storageKey": null
                      }
                    ],
                    "type": "GuildAdminStats",
                    "abstractKey": null
                  }
                ],
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminTabInsightsLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminInsightsReliabilityTitle",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminInsightsReliabilityHint",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminInsightsSignupsLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminInsightsAttendedLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminInsightsReliabilityEmptyText",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminInsightsHeatmapTitle",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminInsightsHeatmapHint",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminInsightsHeatmapEmptyText",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminInsightsGearTitle",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminInsightsGearHint",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminInsightsGearEmptyText",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminInsightsGearLabelLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminInsightsGearMinScoreLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminInsightsGearAddLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminInsightsGearScoreLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminInsightsGearGapLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminInsightsRaceTitle",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminInsightsRaceEmptyText",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminInsightsRaceTeamLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminInsightsRaceRunsLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminInsightsRaceWinsLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminInsightsRaceBestLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "concreteType": null,
                "kind": "LinkedField",
                "name": "reliability",
                "plural": false,
                "selections": [
                  (v1/*:: as any*/),
                  {
                    "kind": "InlineFragment",
                    "selections": [
                      {
                        "alias": null,
                        "args": null,
                        "concreteType": "ReliabilityEntry",
                        "kind": "LinkedField",
                        "name": "entries",
                        "plural": true,
                        "selections": [
                          (v12/*:: as any*/),
                          (v13/*:: as any*/),
                          (v20/*:: as any*/),
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "attendedCount",
                            "storageKey": null
                          }
                        ],
                        "storageKey": null
                      }
                    ],
                    "type": "GuildAdminReliability",
                    "abstractKey": null
                  },
                  (v27/*:: as any*/)
                ],
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "concreteType": null,
                "kind": "LinkedField",
                "name": "participationHeatmap",
                "plural": false,
                "selections": [
                  (v1/*:: as any*/),
                  {
                    "kind": "InlineFragment",
                    "selections": [
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "timezone",
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "totalAttended",
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "peakCount",
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "totalText",
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "weekdayLabels",
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "concreteType": "ParticipationHeatmapCell",
                        "kind": "LinkedField",
                        "name": "cells",
                        "plural": true,
                        "selections": [
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "weekday",
                            "storageKey": null
                          },
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "weekdayLabel",
                            "storageKey": null
                          },
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "hour",
                            "storageKey": null
                          },
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "count",
                            "storageKey": null
                          }
                        ],
                        "storageKey": null
                      }
                    ],
                    "type": "GuildAdminParticipationHeatmap",
                    "abstractKey": null
                  },
                  (v27/*:: as any*/)
                ],
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "concreteType": null,
                "kind": "LinkedField",
                "name": "gearBoard",
                "plural": false,
                "selections": [
                  (v1/*:: as any*/),
                  {
                    "kind": "InlineFragment",
                    "selections": [
                      {
                        "alias": null,
                        "args": null,
                        "concreteType": "GearBoardStandard",
                        "kind": "LinkedField",
                        "name": "standards",
                        "plural": true,
                        "selections": [
                          (v14/*:: as any*/),
                          (v6/*:: as any*/),
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "minScore",
                            "storageKey": null
                          },
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "metCount",
                            "storageKey": null
                          },
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "unmetCount",
                            "storageKey": null
                          },
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "noBuildCount",
                            "storageKey": null
                          },
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "summaryText",
                            "storageKey": null
                          },
                          {
                            "alias": null,
                            "args": null,
                            "concreteType": "GearBoardMember",
                            "kind": "LinkedField",
                            "name": "members",
                            "plural": true,
                            "selections": [
                              (v12/*:: as any*/),
                              (v13/*:: as any*/),
                              {
                                "alias": null,
                                "args": null,
                                "kind": "ScalarField",
                                "name": "hasBuild",
                                "storageKey": null
                              },
                              {
                                "alias": null,
                                "args": null,
                                "kind": "ScalarField",
                                "name": "bestScore",
                                "storageKey": null
                              },
                              {
                                "alias": null,
                                "args": null,
                                "kind": "ScalarField",
                                "name": "met",
                                "storageKey": null
                              },
                              {
                                "alias": null,
                                "args": null,
                                "kind": "ScalarField",
                                "name": "gap",
                                "storageKey": null
                              },
                              (v10/*:: as any*/)
                            ],
                            "storageKey": null
                          }
                        ],
                        "storageKey": null
                      }
                    ],
                    "type": "GuildAdminGearBoard",
                    "abstractKey": null
                  },
                  (v27/*:: as any*/)
                ],
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "concreteType": null,
                "kind": "LinkedField",
                "name": "raceSeasonBoard",
                "plural": false,
                "selections": [
                  (v1/*:: as any*/),
                  {
                    "kind": "InlineFragment",
                    "selections": [
                      {
                        "alias": null,
                        "args": null,
                        "concreteType": "RaceSeason",
                        "kind": "LinkedField",
                        "name": "seasons",
                        "plural": true,
                        "selections": [
                          {
                            "alias": null,
                            "args": null,
                            "kind": "ScalarField",
                            "name": "season",
                            "storageKey": null
                          },
                          (v19/*:: as any*/),
                          (v28/*:: as any*/),
                          {
                            "alias": null,
                            "args": null,
                            "concreteType": "RaceSeasonEntry",
                            "kind": "LinkedField",
                            "name": "entries",
                            "plural": true,
                            "selections": [
                              (v21/*:: as any*/),
                              (v22/*:: as any*/),
                              {
                                "alias": null,
                                "args": null,
                                "kind": "ScalarField",
                                "name": "runCount",
                                "storageKey": null
                              },
                              {
                                "alias": null,
                                "args": null,
                                "kind": "ScalarField",
                                "name": "winCount",
                                "storageKey": null
                              },
                              {
                                "alias": null,
                                "args": null,
                                "kind": "ScalarField",
                                "name": "bestTimeMs",
                                "storageKey": null
                              },
                              {
                                "alias": null,
                                "args": null,
                                "kind": "ScalarField",
                                "name": "bestTimeText",
                                "storageKey": null
                              }
                            ],
                            "storageKey": null
                          }
                        ],
                        "storageKey": null
                      }
                    ],
                    "type": "RaceSeasonBoard",
                    "abstractKey": null
                  },
                  (v27/*:: as any*/)
                ],
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "adminTabSeasonLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "concreteType": "GuildAdminSeasonRollover",
                "kind": "LinkedField",
                "name": "seasonRollover",
                "plural": false,
                "selections": [
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "canExecute",
                    "storageKey": null
                  },
                  (v16/*:: as any*/),
                  (v29/*:: as any*/),
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "executeLabel",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "concreteType": "OpsRollover",
                    "kind": "LinkedField",
                    "name": "rollover",
                    "plural": false,
                    "selections": [
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "pendingCount",
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "pendingNames",
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "previewText",
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "seasonText",
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "gearNoteText",
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "thresholdNoteText",
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "lastText",
                        "storageKey": null
                      }
                    ],
                    "storageKey": null
                  }
                ],
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "concreteType": "GuildSeasonChecklist",
                "kind": "LinkedField",
                "name": "seasonChecklist",
                "plural": false,
                "selections": [
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "seasonKey",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "versionLabel",
                    "storageKey": null
                  },
                  (v28/*:: as any*/),
                  (v16/*:: as any*/),
                  (v29/*:: as any*/),
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "progressTemplate",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "doneCount",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "totalCount",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "concreteType": "GuildSeasonChecklistItem",
                    "kind": "LinkedField",
                    "name": "items",
                    "plural": true,
                    "selections": [
                      (v5/*:: as any*/),
                      (v16/*:: as any*/),
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "detail",
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "checked",
                        "storageKey": null
                      },
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "checkedByName",
                        "storageKey": null
                      }
                    ],
                    "storageKey": null
                  }
                ],
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "concreteType": "GuildRoster",
                "kind": "LinkedField",
                "name": "roster",
                "plural": false,
                "selections": [
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "rosterTitle",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "rosterHint",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "rosterUploadLabel",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "rosterOcrRunningText",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "rosterPreviewTitle",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "rosterConfirmLabel",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "rosterEmptyText",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "rosterDeleteLabel",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "rosterSourceOcrLabel",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "rosterMatchedMemberLabel",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "concreteType": "GuildRosterEntry",
                    "kind": "LinkedField",
                    "name": "entries",
                    "plural": true,
                    "selections": [
                      (v14/*:: as any*/),
                      (v13/*:: as any*/),
                      (v24/*:: as any*/),
                      {
                        "alias": null,
                        "args": null,
                        "kind": "ScalarField",
                        "name": "matchedName",
                        "storageKey": null
                      },
                      (v23/*:: as any*/)
                    ],
                    "storageKey": null
                  }
                ],
                "storageKey": null
              }
            ],
            "type": "GuildAdmin",
            "abstractKey": null
          }
        ],
        "storageKey": null
      }
    ],
    "storageKey": null
  }
];
return {
  "fragment": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Fragment",
    "metadata": null,
    "name": "documentsGuildAdminQuery",
    "selections": (v30/*:: as any*/),
    "type": "Query",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Operation",
    "name": "documentsGuildAdminQuery",
    "selections": (v30/*:: as any*/)
  },
  "params": {
    "cacheID": "2cc542c367866dc9ab2b4a32ffc802e4",
    "id": null,
    "metadata": {},
    "name": "documentsGuildAdminQuery",
    "operationKind": "query",
    "text": "query documentsGuildAdminQuery(\n  $slug: String!\n) {\n  viewer {\n    commonGuildSectionUnavailableText\n    commonUnknownErrorText\n    commonConfirmLabel\n    commonCancelLabel\n    guildAdmin(slug: $slug) {\n      __typename\n      ... on GuildAdminLocked {\n        slug\n        adminLockedTitle\n        adminLockedBody\n        adminBackLinkLabel\n      }\n      ... on GuildAdmin {\n        slug\n        avatarUrl\n        adminTitle\n        adminBackLinkLabel\n        adminProfileTitle\n        adminNameLabel\n        adminSloganLabel\n        adminMasterLabel: adminMasterNameLabel\n        adminLogoLabel: adminLogoUrlLabel\n        adminBgLabel: adminBgImageUrlLabel\n        adminSaveLabel\n        adminSavedText\n        adminAvatarLabel: adminAvatarTitle\n        adminUploadAvatarLabel: adminAvatarUploadLabel\n        adminReplaceAvatarLabel: adminAvatarReplaceLabel\n        adminDeleteAvatarLabel: adminAvatarDeleteLabel\n        adminAvatarNoneText\n        adminDiscordTitle\n        adminWebhookLabel\n        adminWebhookSetText\n        adminWebhookUnsetText\n        adminWebhookClearLabel\n        adminDiscordIdLabel: adminGuildIdLabel\n        adminGuildIdUnboundText\n        adminWebhookHint\n        adminReminderTitle\n        adminReminderOffsetsLabel\n        adminReminderOffsetTemplate\n        adminReminderCustomTextLabel\n        adminReminderCustomTextHint\n        adminVisibilityTitle\n        adminVisibilityLabel: adminDevOnlyLabel\n        adminWhiteLabelTitle\n        adminHideBrandingLabel\n        adminHideBrandingHint\n        adminOgAccentLabel\n        adminOgTitleSuffixLabel\n        adminOgTitleSuffixHint\n        adminCustomDomainTitle\n        adminCustomDomainHint\n        adminCustomDomainHostnameLabel\n        adminCustomDomainHostnamePlaceholder\n        adminCustomDomainBindLabel\n        adminCustomDomainRebindLabel\n        adminCustomDomainVerifyLabel\n        adminCustomDomainRemoveLabel\n        adminCustomDomainDnsTitle\n        adminCustomDomainCnameLabel\n        adminCustomDomainTxtLabel\n        adminCustomDomainRecordNameLabel\n        adminCustomDomainRecordValueLabel\n        adminPremiumTitle\n        adminAddLabel\n        adminEditLabel\n        adminDeleteLabel\n        adminEventsTitle\n        adminEventEmptyText\n        adminEventTitleLabel\n        adminEventTypeLabel\n        adminEventTimeLabel\n        adminEventDungeonLabel\n        adminEventSlotsLabel\n        adminEventMeetLabel\n        adminEventDescLabel\n        adminEventStatusLabel\n        adminStatusOpenText\n        adminStatusClosedText\n        adminStatusCompletedText\n        adminStatusDraftText\n        adminExportCsvLabel\n        adminSignupsTitle\n        adminSignupEmptyText\n        adminRemoveSignupLabel\n        adminResultsTitle\n        adminResultTeamLabel\n        adminResultMembersLabel\n        adminResultTimeLabel\n        adminResultProofLabel\n        adminResultNoteLabel\n        adminGuidesTitle\n        adminGuidesHint\n        adminGuidePreviewLabel\n        adminGuideInvalidText\n        adminGuideSchoolLabel\n        adminGuideBuildLabel\n        adminGuideAttrLabel\n        adminGuideRateLabel\n        adminGuideBisLabel\n        adminGuideRotationLabel\n        adminTypeActivityText\n        adminTypeTalentText\n        adminTypeRaceText\n        adminTypeTowerText\n        adminTypeExploreText\n        name\n        slogan\n        masterName\n        logoUrl\n        bgImageUrl\n        discordGuildId\n        reminderWebhookSet\n        reminderWebhookId\n        reminderOffsets\n        reminderCustomText\n        whiteLabelHideBranding\n        ogAccent\n        ogTitleSuffix\n        ogAccentOptions {\n          key\n          hex\n          label\n        }\n        devOnly\n        premium {\n          __typename\n          ... on GuildAdminPremiumActive {\n            premiumPlanLabel\n            premiumSourceText\n            premiumPeriodEndText\n            premiumPastDueText\n          }\n          ... on GuildAdminPremiumLocked {\n            premiumTitle\n            premiumBody\n            premiumPriceLabel\n            premiumComingSoonText\n            premiumCheckoutLabel\n            premiumTierPlans {\n              tier\n              name\n              subtitle\n              priceLabel\n            }\n          }\n        }\n        customDomain {\n          __typename\n          ... on GuildAdminCustomDomain {\n            status\n            hostname\n            statusText\n            guidanceText\n            dnsCnameName\n            dnsCnameValue\n            dnsTxtName\n            dnsTxtValue\n            boundAtText\n          }\n          ... on GuildAdminCustomDomainLocked {\n            premiumTitle\n            premiumBody\n          }\n        }\n        viewerCapabilities\n        adminGroupMembersLabel\n        adminGroupActivitiesLabel\n        adminGroupDataLabel\n        adminGroupSettingsLabel\n        adminTabOfficerLabel\n        officer {\n          memberSearchLabel\n          noMatchesText\n          notesTitle\n          notesHint\n          notesEmptyText\n          memberNoNotesText\n          goalsTitle\n          exportTitle\n          exportHint\n          exportLabel\n          members {\n            discordId\n            displayName\n            notes {\n              id\n              body\n              authorText\n              updatedAtText\n            }\n            goals {\n              id\n              title\n              note\n              statusLabel\n              dungeonName\n              seasonName\n              updatedAtText\n            }\n          }\n        }\n        adminTabProfileLabel\n        adminTabDiscordLabel\n        adminTabEventsLabel\n        adminTabGuidesLabel\n        events {\n          id\n          title\n          type\n          status\n          origin\n          startsAtUtc\n          startsAtText\n          dungeon\n          maxSlots\n          meetInfo\n          description\n          signupCount\n          signups {\n            id\n            nickname\n            uid\n            role\n            weapon\n            contact\n            teamName\n            members\n            note\n            createdAt\n          }\n          results {\n            id\n            teamName\n            members\n            timeMs\n            timeText\n            proofUrl\n            note\n          }\n          signupsCsv\n        }\n        schoolGuides {\n          schools {\n            school\n            builds {\n              build\n              attr\n              rate\n              bisJson\n            }\n            rotationJson\n          }\n        }\n        adminTabToolsLabel\n        adminLotteryTitle\n        adminLotteryHint\n        adminLotteryEmptyText\n        adminLotteryNameLabel\n        adminLotteryPrizeLabel\n        adminLotterySourceLabel\n        adminLotterySourceGroupingText\n        adminLotterySourceMembersText\n        adminLotteryGroupingLabel\n        adminLotteryWinnerCountLabel\n        adminLotteryUniformWeightLabel\n        adminLotteryWeightLabel\n        adminLotteryEntriesLabel\n        adminLotteryWinnersLabel\n        adminLotteryCreateLabel\n        adminLotteryDrawLabel\n        adminLotteryStatusOpenText\n        adminLotteryStatusDrawnText\n        lotteries {\n          id\n          title\n          prize\n          source\n          sourceEventId\n          sourceEventTitle\n          winnerCount\n          status\n          entryCountText\n          createdAtText\n          drawnAtText\n          entries {\n            discordId\n            displayName\n            weight\n          }\n          winners {\n            discordId\n            displayName\n            weight\n          }\n        }\n        lotteryRoster {\n          discordId\n          displayName\n        }\n        adminTabRecruitLabel\n        adminRecruitApplicationsTitle\n        adminRecruitApplicationsEmptyText\n        adminRecruitApproveLabel\n        adminRecruitRejectLabel\n        adminRecruitNewcomersTitle\n        adminRecruitNewcomersEmptyText\n        adminRecruitOpenLabel\n        adminRecruitOpenHint\n        recruitOpen\n        adminRecruitProfileLabel\n        adminRecruitFirstRunLabel\n        recruitApplications {\n          id\n          applicantDiscordId\n          applicantName\n          message\n          status\n          statusLabel\n          createdAtText\n          reviewedByName\n          reviewedAtText\n        }\n        newcomerProgress {\n          discordId\n          displayName\n          profileDone\n          firstRunDone\n          progressText\n        }\n        adminTabStatsLabel\n        adminStatsTitle\n        adminStatsCurrentWeekLabel\n        adminStatsCarsLabel\n        adminStatsCompletedLabel\n        adminStatsSeatsLabel\n        adminStatsAttendanceHint\n        adminStatsChangeLabel\n        adminStatsDetailsLabel\n        adminStatsFillRateLabel\n        adminStatsParticipantsLabel\n        adminStatsPerCapitaLabel\n        adminStatsMembersTitle\n        adminStatsLeadersTitle\n        adminStatsSeatCountLabel\n        adminStatsCarCountLabel\n        adminStatsEmptyText\n        adminStatsBoardEmptyText\n        stats {\n          __typename\n          ... on GuildAdminStats {\n            weeks {\n              weekLabel\n              isCurrent\n              carsActivity\n              carsTalent\n              carsRace\n              carsTower\n              carsExplore\n              carsTotal\n              completedCount\n              totalSeats\n              filledSeats\n              fillRate\n              participantCount\n              participationCount\n              perCapita\n            }\n            memberLeaders {\n              discordId\n              displayName\n              seatCount\n            }\n            leaderLeaders {\n              discordId\n              displayName\n              carCount\n            }\n          }\n        }\n        adminTabInsightsLabel\n        adminInsightsReliabilityTitle\n        adminInsightsReliabilityHint\n        adminInsightsSignupsLabel\n        adminInsightsAttendedLabel\n        adminInsightsReliabilityEmptyText\n        adminInsightsHeatmapTitle\n        adminInsightsHeatmapHint\n        adminInsightsHeatmapEmptyText\n        adminInsightsGearTitle\n        adminInsightsGearHint\n        adminInsightsGearEmptyText\n        adminInsightsGearLabelLabel\n        adminInsightsGearMinScoreLabel\n        adminInsightsGearAddLabel\n        adminInsightsGearScoreLabel\n        adminInsightsGearGapLabel\n        adminInsightsRaceTitle\n        adminInsightsRaceEmptyText\n        adminInsightsRaceTeamLabel\n        adminInsightsRaceRunsLabel\n        adminInsightsRaceWinsLabel\n        adminInsightsRaceBestLabel\n        reliability {\n          __typename\n          ... on GuildAdminReliability {\n            entries {\n              discordId\n              displayName\n              signupCount\n              attendedCount\n            }\n          }\n          ... on GuildInsightsLocked {\n            premiumTitle\n            premiumBody\n          }\n        }\n        participationHeatmap {\n          __typename\n          ... on GuildAdminParticipationHeatmap {\n            timezone\n            totalAttended\n            peakCount\n            totalText\n            weekdayLabels\n            cells {\n              weekday\n              weekdayLabel\n              hour\n              count\n            }\n          }\n          ... on GuildInsightsLocked {\n            premiumTitle\n            premiumBody\n          }\n        }\n        gearBoard {\n          __typename\n          ... on GuildAdminGearBoard {\n            standards {\n              id\n              label\n              minScore\n              metCount\n              unmetCount\n              noBuildCount\n              summaryText\n              members {\n                discordId\n                displayName\n                hasBuild\n                bestScore\n                met\n                gap\n                statusText\n              }\n            }\n          }\n          ... on GuildInsightsLocked {\n            premiumTitle\n            premiumBody\n          }\n        }\n        raceSeasonBoard {\n          __typename\n          ... on RaceSeasonBoard {\n            seasons {\n              season\n              seasonName\n              seasonLabel\n              entries {\n                teamName\n                members\n                runCount\n                winCount\n                bestTimeMs\n                bestTimeText\n              }\n            }\n          }\n          ... on GuildInsightsLocked {\n            premiumTitle\n            premiumBody\n          }\n        }\n        adminTabSeasonLabel\n        seasonRollover {\n          canExecute\n          title\n          hint\n          executeLabel\n          rollover {\n            pendingCount\n            pendingNames\n            previewText\n            seasonText\n            gearNoteText\n            thresholdNoteText\n            lastText\n          }\n        }\n        seasonChecklist {\n          seasonKey\n          versionLabel\n          seasonLabel\n          title\n          hint\n          progressTemplate\n          doneCount\n          totalCount\n          items {\n            key\n            title\n            detail\n            checked\n            checkedByName\n          }\n        }\n        roster {\n          rosterTitle\n          rosterHint\n          rosterUploadLabel\n          rosterOcrRunningText\n          rosterPreviewTitle\n          rosterConfirmLabel\n          rosterEmptyText\n          rosterDeleteLabel\n          rosterSourceOcrLabel\n          rosterMatchedMemberLabel\n          entries {\n            id\n            displayName\n            source\n            matchedName\n            createdAt\n          }\n        }\n      }\n    }\n  }\n}\n"
  }
};
})();

(node as any).hash = "4de100b3eba4b421518000df9aed3859";

export default node;
