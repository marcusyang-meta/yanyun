/**
 * @generated SignedSource<<38fa6bd78a7036f0970b6b07185fa42d>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type documentsPersonalHomeQuery$variables = {
  dungeon?: string | null | undefined;
  find?: string | null | undefined;
  free?: number | null | undefined;
  from?: number | null | undefined;
  guild?: string | null | undefined;
  leading?: string | null | undefined;
  mine?: string | null | undefined;
  reserved?: string | null | undefined;
  seriesOnly: boolean;
  until?: number | null | undefined;
};
export type documentsPersonalHomeQuery$data = {
  readonly viewer: {
    readonly commonUnknownErrorText: string;
    readonly personalHome: {
      readonly dexLabel: string;
      readonly findCars?: ReadonlyArray<{
        readonly autoEnrolled: boolean;
        readonly conflictTitle: string | null | undefined;
        readonly dungeonText: string | null | undefined;
        readonly grouping: {
          readonly id: string;
          readonly joinAction: {
            readonly defaultWeapon: string | null | undefined;
            readonly seatIndex: number;
          } | null | undefined;
          readonly leaveAction: {
            readonly nickname: string;
            readonly uid: string;
          } | null | undefined;
          readonly maxSlots: number;
          readonly occupiedCount: number;
          readonly startClockText: string;
          readonly startDateText: string;
          readonly startWeekdayText: string;
          readonly startsAt: string;
          readonly status: string;
          readonly title: string;
        };
        readonly guildName: string;
        readonly guildSlug: string;
        readonly metaText: string;
        readonly nextCursor: string | null | undefined;
        readonly seatsText: string;
      }>;
      readonly findEmptyText: string;
      readonly findSubtitle: string;
      readonly findTitle: string;
      readonly gearLabel: string;
      readonly guildsSubtitle: string;
      readonly guildsTitle: string;
      readonly leadingCars?: ReadonlyArray<{
        readonly autoEnrolled: boolean;
        readonly dungeonText: string | null | undefined;
        readonly grouping: {
          readonly id: string;
          readonly joinAction: {
            readonly defaultWeapon: string | null | undefined;
            readonly seatIndex: number;
          } | null | undefined;
          readonly leaveAction: {
            readonly nickname: string;
            readonly uid: string;
          } | null | undefined;
          readonly maxSlots: number;
          readonly occupiedCount: number;
          readonly seats: ReadonlyArray<{
            readonly confirmed: boolean | null | undefined;
            readonly healer: boolean;
            readonly mine: boolean;
            readonly nickname: string | null | undefined;
            readonly occupied: boolean;
            readonly role: string | null | undefined;
            readonly uid: string | null | undefined;
            readonly weapon: string | null | undefined;
          }>;
          readonly startClockText: string;
          readonly startDateText: string;
          readonly startWeekdayText: string;
          readonly startsAt: string;
          readonly status: string;
          readonly title: string;
        };
        readonly guildName: string;
        readonly guildSlug: string;
        readonly metaText: string;
        readonly nextCursor: string | null | undefined;
        readonly seatsText: string;
      }>;
      readonly logsEmptyText: string;
      readonly logsSubtitle: string;
      readonly logsTitle: string;
      readonly myCars?: ReadonlyArray<{
        readonly autoEnrolled: boolean;
        readonly dungeonText: string | null | undefined;
        readonly grouping: {
          readonly id: string;
          readonly joinAction: {
            readonly defaultWeapon: string | null | undefined;
            readonly seatIndex: number;
          } | null | undefined;
          readonly leaveAction: {
            readonly nickname: string;
            readonly uid: string;
          } | null | undefined;
          readonly maxSlots: number;
          readonly occupiedCount: number;
          readonly seats: ReadonlyArray<{
            readonly confirmed: boolean | null | undefined;
            readonly healer: boolean;
            readonly mine: boolean;
            readonly nickname: string | null | undefined;
            readonly occupied: boolean;
            readonly role: string | null | undefined;
            readonly uid: string | null | undefined;
            readonly weapon: string | null | undefined;
          }>;
          readonly startClockText: string;
          readonly startDateText: string;
          readonly startWeekdayText: string;
          readonly startsAt: string;
          readonly status: string;
          readonly title: string;
        };
        readonly guildName: string;
        readonly guildSlug: string;
        readonly metaText: string;
        readonly nextCursor: string | null | undefined;
        readonly reminderMinutes: number | null | undefined;
        readonly seatsText: string;
      }>;
      readonly myCarsEmptyText: string;
      readonly myCarsSubtitle: string;
      readonly myCarsTitle: string;
      readonly page: {
        readonly allDays: string;
        readonly allGuilds: string;
        readonly attendRequest: string;
        readonly calendar: string;
        readonly clearFilters: string;
        readonly confirmCancelLabel: string;
        readonly confirmOkLabel: string;
        readonly confirmSeat: string;
        readonly confirmed: string;
        readonly conflict: string;
        readonly departed: string;
        readonly dungeonSearch: string;
        readonly editSeat: string;
        readonly findNow: string;
        readonly inMinutes: string;
        readonly joinAgain: string;
        readonly joinGuild: string;
        readonly joinLabel: string;
        readonly keepSeat: string;
        readonly leading: string;
        readonly leaveLabel: string;
        readonly leaveSeat: string;
        readonly needHealer: string;
        readonly nextPage: string;
        readonly noPending: string;
        readonly noReminder: string;
        readonly openSeats: string;
        readonly pending: string;
        readonly planned: string;
        readonly previousPage: string;
        readonly pushOff: string;
        readonly pushOn: string;
        readonly pushRetry: string;
        readonly recruit: string;
        readonly remind: string;
        readonly reservedNext: string;
        readonly retryHome: string;
        readonly seatToastJoined: string;
        readonly stale: string;
        readonly thisWeek: string;
        readonly today: string;
        readonly tomorrow: string;
        readonly twoSeats: string;
        readonly undoSeat: string;
        readonly upcoming: string;
        readonly verifySeat: string;
      };
      readonly pastLogs?: ReadonlyArray<{
        readonly bossName: string;
        readonly durationText: string;
        readonly encounterId: string;
        readonly groupingId: string;
        readonly guildAvatarUrl: string | null | undefined;
        readonly guildName: string;
        readonly guildSlug: string;
        readonly metaText: string;
        readonly resultText: string;
        readonly startedAtText: string;
      }>;
      readonly reservedCars?: ReadonlyArray<{
        readonly autoEnrolled: boolean;
        readonly cancelReservedHint: string | null | undefined;
        readonly cancelReservedKind: string | null | undefined;
        readonly cancelReservedLabel: string | null | undefined;
        readonly dungeonText: string | null | undefined;
        readonly grouping: {
          readonly id: string;
          readonly joinAction: {
            readonly defaultWeapon: string | null | undefined;
            readonly seatIndex: number;
          } | null | undefined;
          readonly leaveAction: {
            readonly nickname: string;
            readonly uid: string;
          } | null | undefined;
          readonly maxSlots: number;
          readonly occupiedCount: number;
          readonly startClockText: string;
          readonly startDateText: string;
          readonly startWeekdayText: string;
          readonly startsAt: string;
          readonly status: string;
          readonly title: string;
        };
        readonly guildName: string;
        readonly guildSlug: string;
        readonly metaText: string;
        readonly nextCursor: string | null | undefined;
        readonly seatsText: string;
        readonly seriesStateText: string | null | undefined;
      }>;
      readonly reservedEmptyText: string;
      readonly reservedSubtitle: string;
      readonly reservedTitle: string;
      readonly subtitle: string;
      readonly title: string;
      readonly viewCarLabel: string;
    } | null | undefined;
  };
};
export type documentsPersonalHomeQuery = {
  response: documentsPersonalHomeQuery$data;
  variables: documentsPersonalHomeQuery$variables;
};

const node: ConcreteRequest = (function(){
var v0 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "dungeon"
},
v1 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "find"
},
v2 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "free"
},
v3 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "from"
},
v4 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "guild"
},
v5 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "leading"
},
v6 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "mine"
},
v7 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "reserved"
},
v8 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "seriesOnly"
},
v9 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "until"
},
v10 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "title",
  "storageKey": null
},
v11 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "confirmed",
  "storageKey": null
},
v12 = {
  "kind": "Variable",
  "name": "guildSlug",
  "variableName": "guild"
},
v13 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "guildSlug",
  "storageKey": null
},
v14 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "guildName",
  "storageKey": null
},
v15 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "metaText",
  "storageKey": null
},
v16 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "seatsText",
  "storageKey": null
},
v17 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "nextCursor",
  "storageKey": null
},
v18 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "dungeonText",
  "storageKey": null
},
v19 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "autoEnrolled",
  "storageKey": null
},
v20 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "id",
  "storageKey": null
},
v21 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "startsAt",
  "storageKey": null
},
v22 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "startClockText",
  "storageKey": null
},
v23 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "startWeekdayText",
  "storageKey": null
},
v24 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "startDateText",
  "storageKey": null
},
v25 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "occupiedCount",
  "storageKey": null
},
v26 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "maxSlots",
  "storageKey": null
},
v27 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "status",
  "storageKey": null
},
v28 = {
  "alias": null,
  "args": null,
  "concreteType": "GroupingJoinAction",
  "kind": "LinkedField",
  "name": "joinAction",
  "plural": false,
  "selections": [
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "seatIndex",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "defaultWeapon",
      "storageKey": null
    }
  ],
  "storageKey": null
},
v29 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "uid",
  "storageKey": null
},
v30 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "nickname",
  "storageKey": null
},
v31 = {
  "alias": null,
  "args": null,
  "concreteType": "GroupingLeaveAction",
  "kind": "LinkedField",
  "name": "leaveAction",
  "plural": false,
  "selections": [
    (v29/*:: as any*/),
    (v30/*:: as any*/)
  ],
  "storageKey": null
},
v32 = {
  "alias": null,
  "args": null,
  "concreteType": "Grouping",
  "kind": "LinkedField",
  "name": "grouping",
  "plural": false,
  "selections": [
    (v20/*:: as any*/),
    (v10/*:: as any*/),
    (v21/*:: as any*/),
    (v22/*:: as any*/),
    (v23/*:: as any*/),
    (v24/*:: as any*/),
    (v25/*:: as any*/),
    (v26/*:: as any*/),
    (v27/*:: as any*/),
    (v28/*:: as any*/),
    (v31/*:: as any*/)
  ],
  "storageKey": null
},
v33 = {
  "alias": null,
  "args": null,
  "concreteType": "Grouping",
  "kind": "LinkedField",
  "name": "grouping",
  "plural": false,
  "selections": [
    (v20/*:: as any*/),
    (v10/*:: as any*/),
    (v21/*:: as any*/),
    (v22/*:: as any*/),
    (v23/*:: as any*/),
    (v24/*:: as any*/),
    (v25/*:: as any*/),
    (v26/*:: as any*/),
    (v27/*:: as any*/),
    (v28/*:: as any*/),
    (v31/*:: as any*/),
    {
      "alias": null,
      "args": null,
      "concreteType": "Seat",
      "kind": "LinkedField",
      "name": "seats",
      "plural": true,
      "selections": [
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "mine",
          "storageKey": null
        },
        (v30/*:: as any*/),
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
          "name": "role",
          "storageKey": null
        },
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "occupied",
          "storageKey": null
        },
        (v11/*:: as any*/),
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "healer",
          "storageKey": null
        },
        (v29/*:: as any*/)
      ],
      "storageKey": null
    }
  ],
  "storageKey": null
},
v34 = [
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
        "name": "commonUnknownErrorText",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "concreteType": "PersonalHome",
        "kind": "LinkedField",
        "name": "personalHome",
        "plural": false,
        "selections": [
          (v10/*:: as any*/),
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
            "name": "findTitle",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "findSubtitle",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "findEmptyText",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "myCarsTitle",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "myCarsSubtitle",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "myCarsEmptyText",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "reservedTitle",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "reservedSubtitle",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "reservedEmptyText",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "logsTitle",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "logsSubtitle",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "logsEmptyText",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "guildsTitle",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "guildsSubtitle",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "viewCarLabel",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "gearLabel",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "dexLabel",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "concreteType": "PersonalHomePageCopy",
            "kind": "LinkedField",
            "name": "page",
            "plural": false,
            "selections": [
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "upcoming",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "departed",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "inMinutes",
                "storageKey": null
              },
              (v11/*:: as any*/),
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "confirmSeat",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "undoSeat",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "pending",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "leading",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "needHealer",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "recruit",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "remind",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "attendRequest",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "reservedNext",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "planned",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "noReminder",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "pushOff",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "pushRetry",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "pushOn",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "calendar",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "conflict",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "allDays",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "today",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "tomorrow",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "thisWeek",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "allGuilds",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "twoSeats",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "dungeonSearch",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "clearFilters",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "previousPage",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "nextPage",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "stale",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "leaveSeat",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "keepSeat",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "joinAgain",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "verifySeat",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "retryHome",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "findNow",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "joinGuild",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "editSeat",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "noPending",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "openSeats",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "seatToastJoined",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "joinLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "leaveLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "confirmOkLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "confirmCancelLabel",
                "storageKey": null
              }
            ],
            "storageKey": null
          },
          {
            "condition": "seriesOnly",
            "kind": "Condition",
            "passingValue": false,
            "selections": [
              {
                "alias": null,
                "args": [
                  {
                    "kind": "Variable",
                    "name": "after",
                    "variableName": "find"
                  },
                  {
                    "kind": "Variable",
                    "name": "dungeon",
                    "variableName": "dungeon"
                  },
                  {
                    "kind": "Variable",
                    "name": "fromUtc",
                    "variableName": "from"
                  },
                  (v12/*:: as any*/),
                  {
                    "kind": "Variable",
                    "name": "minFree",
                    "variableName": "free"
                  },
                  {
                    "kind": "Variable",
                    "name": "untilUtc",
                    "variableName": "until"
                  }
                ],
                "concreteType": "PersonalHomeCar",
                "kind": "LinkedField",
                "name": "findCars",
                "plural": true,
                "selections": [
                  (v13/*:: as any*/),
                  (v14/*:: as any*/),
                  (v15/*:: as any*/),
                  (v16/*:: as any*/),
                  (v17/*:: as any*/),
                  (v18/*:: as any*/),
                  (v19/*:: as any*/),
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "conflictTitle",
                    "storageKey": null
                  },
                  (v32/*:: as any*/)
                ],
                "storageKey": null
              },
              {
                "alias": null,
                "args": [
                  {
                    "kind": "Variable",
                    "name": "after",
                    "variableName": "mine"
                  }
                ],
                "concreteType": "PersonalHomeCar",
                "kind": "LinkedField",
                "name": "myCars",
                "plural": true,
                "selections": [
                  (v13/*:: as any*/),
                  (v14/*:: as any*/),
                  (v15/*:: as any*/),
                  (v16/*:: as any*/),
                  (v17/*:: as any*/),
                  (v18/*:: as any*/),
                  (v19/*:: as any*/),
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "reminderMinutes",
                    "storageKey": null
                  },
                  (v33/*:: as any*/)
                ],
                "storageKey": null
              },
              {
                "alias": null,
                "args": [
                  {
                    "kind": "Variable",
                    "name": "after",
                    "variableName": "leading"
                  }
                ],
                "concreteType": "PersonalHomeCar",
                "kind": "LinkedField",
                "name": "leadingCars",
                "plural": true,
                "selections": [
                  (v13/*:: as any*/),
                  (v14/*:: as any*/),
                  (v15/*:: as any*/),
                  (v16/*:: as any*/),
                  (v17/*:: as any*/),
                  (v18/*:: as any*/),
                  (v19/*:: as any*/),
                  (v33/*:: as any*/)
                ],
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "concreteType": "PersonalHomeLog",
                "kind": "LinkedField",
                "name": "pastLogs",
                "plural": true,
                "selections": [
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "encounterId",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "groupingId",
                    "storageKey": null
                  },
                  (v13/*:: as any*/),
                  (v14/*:: as any*/),
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "guildAvatarUrl",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "bossName",
                    "storageKey": null
                  },
                  (v15/*:: as any*/),
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "startedAtText",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "durationText",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "resultText",
                    "storageKey": null
                  }
                ],
                "storageKey": null
              }
            ]
          },
          {
            "condition": "seriesOnly",
            "kind": "Condition",
            "passingValue": true,
            "selections": [
              {
                "alias": null,
                "args": [
                  {
                    "kind": "Variable",
                    "name": "after",
                    "variableName": "reserved"
                  },
                  (v12/*:: as any*/)
                ],
                "concreteType": "PersonalHomeCar",
                "kind": "LinkedField",
                "name": "reservedCars",
                "plural": true,
                "selections": [
                  (v13/*:: as any*/),
                  (v14/*:: as any*/),
                  (v15/*:: as any*/),
                  (v16/*:: as any*/),
                  (v17/*:: as any*/),
                  (v18/*:: as any*/),
                  (v19/*:: as any*/),
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "seriesStateText",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "cancelReservedKind",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "cancelReservedLabel",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "cancelReservedHint",
                    "storageKey": null
                  },
                  (v32/*:: as any*/)
                ],
                "storageKey": null
              }
            ]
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
    "argumentDefinitions": [
      (v0/*:: as any*/),
      (v1/*:: as any*/),
      (v2/*:: as any*/),
      (v3/*:: as any*/),
      (v4/*:: as any*/),
      (v5/*:: as any*/),
      (v6/*:: as any*/),
      (v7/*:: as any*/),
      (v8/*:: as any*/),
      (v9/*:: as any*/)
    ],
    "kind": "Fragment",
    "metadata": null,
    "name": "documentsPersonalHomeQuery",
    "selections": (v34/*:: as any*/),
    "type": "Query",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [
      (v6/*:: as any*/),
      (v1/*:: as any*/),
      (v7/*:: as any*/),
      (v5/*:: as any*/),
      (v4/*:: as any*/),
      (v3/*:: as any*/),
      (v9/*:: as any*/),
      (v0/*:: as any*/),
      (v2/*:: as any*/),
      (v8/*:: as any*/)
    ],
    "kind": "Operation",
    "name": "documentsPersonalHomeQuery",
    "selections": (v34/*:: as any*/)
  },
  "params": {
    "cacheID": "be9b3bf0c104084df33e4939d53ded2d",
    "id": null,
    "metadata": {},
    "name": "documentsPersonalHomeQuery",
    "operationKind": "query",
    "text": "query documentsPersonalHomeQuery(\n  $mine: String\n  $find: String\n  $reserved: String\n  $leading: String\n  $guild: String\n  $from: Int\n  $until: Int\n  $dungeon: String\n  $free: Int\n  $seriesOnly: Boolean!\n) {\n  viewer {\n    commonUnknownErrorText\n    personalHome {\n      title\n      subtitle\n      findTitle\n      findSubtitle\n      findEmptyText\n      myCarsTitle\n      myCarsSubtitle\n      myCarsEmptyText\n      reservedTitle\n      reservedSubtitle\n      reservedEmptyText\n      logsTitle\n      logsSubtitle\n      logsEmptyText\n      guildsTitle\n      guildsSubtitle\n      viewCarLabel\n      gearLabel\n      dexLabel\n      page {\n        upcoming\n        departed\n        inMinutes\n        confirmed\n        confirmSeat\n        undoSeat\n        pending\n        leading\n        needHealer\n        recruit\n        remind\n        attendRequest\n        reservedNext\n        planned\n        noReminder\n        pushOff\n        pushRetry\n        pushOn\n        calendar\n        conflict\n        allDays\n        today\n        tomorrow\n        thisWeek\n        allGuilds\n        twoSeats\n        dungeonSearch\n        clearFilters\n        previousPage\n        nextPage\n        stale\n        leaveSeat\n        keepSeat\n        joinAgain\n        verifySeat\n        retryHome\n        findNow\n        joinGuild\n        editSeat\n        noPending\n        openSeats\n        seatToastJoined\n        joinLabel\n        leaveLabel\n        confirmOkLabel\n        confirmCancelLabel\n      }\n      findCars(after: $find, guildSlug: $guild, fromUtc: $from, untilUtc: $until, dungeon: $dungeon, minFree: $free) @skip(if: $seriesOnly) {\n        guildSlug\n        guildName\n        metaText\n        seatsText\n        nextCursor\n        dungeonText\n        autoEnrolled\n        conflictTitle\n        grouping {\n          id\n          title\n          startsAt\n          startClockText\n          startWeekdayText\n          startDateText\n          occupiedCount\n          maxSlots\n          status\n          joinAction {\n            seatIndex\n            defaultWeapon\n          }\n          leaveAction {\n            uid\n            nickname\n          }\n        }\n      }\n      myCars(after: $mine) @skip(if: $seriesOnly) {\n        guildSlug\n        guildName\n        metaText\n        seatsText\n        nextCursor\n        dungeonText\n        autoEnrolled\n        reminderMinutes\n        grouping {\n          id\n          title\n          startsAt\n          startClockText\n          startWeekdayText\n          startDateText\n          occupiedCount\n          maxSlots\n          status\n          joinAction {\n            seatIndex\n            defaultWeapon\n          }\n          leaveAction {\n            uid\n            nickname\n          }\n          seats {\n            mine\n            nickname\n            weapon\n            role\n            occupied\n            confirmed\n            healer\n            uid\n          }\n        }\n      }\n      leadingCars(after: $leading) @skip(if: $seriesOnly) {\n        guildSlug\n        guildName\n        metaText\n        seatsText\n        nextCursor\n        dungeonText\n        autoEnrolled\n        grouping {\n          id\n          title\n          startsAt\n          startClockText\n          startWeekdayText\n          startDateText\n          occupiedCount\n          maxSlots\n          status\n          joinAction {\n            seatIndex\n            defaultWeapon\n          }\n          leaveAction {\n            uid\n            nickname\n          }\n          seats {\n            mine\n            nickname\n            weapon\n            role\n            occupied\n            confirmed\n            healer\n            uid\n          }\n        }\n      }\n      pastLogs @skip(if: $seriesOnly) {\n        encounterId\n        groupingId\n        guildSlug\n        guildName\n        guildAvatarUrl\n        bossName\n        metaText\n        startedAtText\n        durationText\n        resultText\n      }\n      reservedCars(after: $reserved, guildSlug: $guild) @include(if: $seriesOnly) {\n        guildSlug\n        guildName\n        metaText\n        seatsText\n        nextCursor\n        dungeonText\n        autoEnrolled\n        seriesStateText\n        cancelReservedKind\n        cancelReservedLabel\n        cancelReservedHint\n        grouping {\n          id\n          title\n          startsAt\n          startClockText\n          startWeekdayText\n          startDateText\n          occupiedCount\n          maxSlots\n          status\n          joinAction {\n            seatIndex\n            defaultWeapon\n          }\n          leaveAction {\n            uid\n            nickname\n          }\n        }\n      }\n    }\n  }\n}\n"
  }
};
})();

(node as any).hash = "8c7439c07dd7063a506690fe14d58f92";

export default node;
