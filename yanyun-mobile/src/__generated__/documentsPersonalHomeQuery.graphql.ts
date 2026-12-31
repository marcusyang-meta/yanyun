/**
 * @generated SignedSource<<a8cf7169077c166ff1f1c7a367046fc1>>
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
      readonly myCarsEmptyText: string;
      readonly myCarsSubtitle: string;
      readonly myCarsTitle: string;
      readonly page: {
        readonly allDays: string;
        readonly allGuilds: string;
        readonly clearFilters: string;
        readonly confirmCancelLabel: string;
        readonly confirmOkLabel: string;
        readonly conflict: string;
        readonly dungeonSearch: string;
        readonly findNow: string;
        readonly joinAgain: string;
        readonly joinGuild: string;
        readonly joinLabel: string;
        readonly keepSeat: string;
        readonly leaveLabel: string;
        readonly leaveSeat: string;
        readonly nextPage: string;
        readonly previousPage: string;
        readonly retryHome: string;
        readonly seatToastJoined: string;
        readonly stale: string;
        readonly thisWeek: string;
        readonly today: string;
        readonly tomorrow: string;
        readonly twoSeats: string;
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
  "name": "mine"
},
v6 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "reserved"
},
v7 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "seriesOnly"
},
v8 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "until"
},
v9 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "title",
  "storageKey": null
},
v10 = {
  "kind": "Variable",
  "name": "guildSlug",
  "variableName": "guild"
},
v11 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "guildSlug",
  "storageKey": null
},
v12 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "guildName",
  "storageKey": null
},
v13 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "metaText",
  "storageKey": null
},
v14 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "seatsText",
  "storageKey": null
},
v15 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "nextCursor",
  "storageKey": null
},
v16 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "dungeonText",
  "storageKey": null
},
v17 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "autoEnrolled",
  "storageKey": null
},
v18 = {
  "alias": null,
  "args": null,
  "concreteType": "Grouping",
  "kind": "LinkedField",
  "name": "grouping",
  "plural": false,
  "selections": [
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "id",
      "storageKey": null
    },
    (v9/*:: as any*/),
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "startsAt",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "startClockText",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "startWeekdayText",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "startDateText",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "occupiedCount",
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
      "name": "status",
      "storageKey": null
    },
    {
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
    {
      "alias": null,
      "args": null,
      "concreteType": "GroupingLeaveAction",
      "kind": "LinkedField",
      "name": "leaveAction",
      "plural": false,
      "selections": [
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
          "name": "nickname",
          "storageKey": null
        }
      ],
      "storageKey": null
    }
  ],
  "storageKey": null
},
v19 = [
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
          (v9/*:: as any*/),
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
                  (v10/*:: as any*/),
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
                  (v11/*:: as any*/),
                  (v12/*:: as any*/),
                  (v13/*:: as any*/),
                  (v14/*:: as any*/),
                  (v15/*:: as any*/),
                  (v16/*:: as any*/),
                  (v17/*:: as any*/),
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "conflictTitle",
                    "storageKey": null
                  },
                  (v18/*:: as any*/)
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
                  (v11/*:: as any*/),
                  (v12/*:: as any*/),
                  (v13/*:: as any*/),
                  (v14/*:: as any*/),
                  (v15/*:: as any*/),
                  (v16/*:: as any*/),
                  (v17/*:: as any*/),
                  (v18/*:: as any*/)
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
                  (v11/*:: as any*/),
                  (v12/*:: as any*/),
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
                  (v13/*:: as any*/),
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
                  (v10/*:: as any*/)
                ],
                "concreteType": "PersonalHomeCar",
                "kind": "LinkedField",
                "name": "reservedCars",
                "plural": true,
                "selections": [
                  (v11/*:: as any*/),
                  (v12/*:: as any*/),
                  (v13/*:: as any*/),
                  (v14/*:: as any*/),
                  (v15/*:: as any*/),
                  (v16/*:: as any*/),
                  (v17/*:: as any*/),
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
                  (v18/*:: as any*/)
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
      (v8/*:: as any*/)
    ],
    "kind": "Fragment",
    "metadata": null,
    "name": "documentsPersonalHomeQuery",
    "selections": (v19/*:: as any*/),
    "type": "Query",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [
      (v5/*:: as any*/),
      (v1/*:: as any*/),
      (v6/*:: as any*/),
      (v4/*:: as any*/),
      (v3/*:: as any*/),
      (v8/*:: as any*/),
      (v0/*:: as any*/),
      (v2/*:: as any*/),
      (v7/*:: as any*/)
    ],
    "kind": "Operation",
    "name": "documentsPersonalHomeQuery",
    "selections": (v19/*:: as any*/)
  },
  "params": {
    "cacheID": "9476205f0e5e582d8bbcf69564416b1e",
    "id": null,
    "metadata": {},
    "name": "documentsPersonalHomeQuery",
    "operationKind": "query",
    "text": "query documentsPersonalHomeQuery(\n  $mine: String\n  $find: String\n  $reserved: String\n  $guild: String\n  $from: Int\n  $until: Int\n  $dungeon: String\n  $free: Int\n  $seriesOnly: Boolean!\n) {\n  viewer {\n    commonUnknownErrorText\n    personalHome {\n      title\n      subtitle\n      findTitle\n      findSubtitle\n      findEmptyText\n      myCarsTitle\n      myCarsSubtitle\n      myCarsEmptyText\n      reservedTitle\n      reservedSubtitle\n      reservedEmptyText\n      logsTitle\n      logsSubtitle\n      logsEmptyText\n      guildsTitle\n      guildsSubtitle\n      viewCarLabel\n      gearLabel\n      dexLabel\n      page {\n        conflict\n        allDays\n        today\n        tomorrow\n        thisWeek\n        allGuilds\n        twoSeats\n        dungeonSearch\n        clearFilters\n        previousPage\n        nextPage\n        stale\n        leaveSeat\n        keepSeat\n        joinAgain\n        verifySeat\n        retryHome\n        findNow\n        joinGuild\n        seatToastJoined\n        joinLabel\n        leaveLabel\n        confirmOkLabel\n        confirmCancelLabel\n      }\n      findCars(after: $find, guildSlug: $guild, fromUtc: $from, untilUtc: $until, dungeon: $dungeon, minFree: $free) @skip(if: $seriesOnly) {\n        guildSlug\n        guildName\n        metaText\n        seatsText\n        nextCursor\n        dungeonText\n        autoEnrolled\n        conflictTitle\n        grouping {\n          id\n          title\n          startsAt\n          startClockText\n          startWeekdayText\n          startDateText\n          occupiedCount\n          maxSlots\n          status\n          joinAction {\n            seatIndex\n            defaultWeapon\n          }\n          leaveAction {\n            uid\n            nickname\n          }\n        }\n      }\n      myCars(after: $mine) @skip(if: $seriesOnly) {\n        guildSlug\n        guildName\n        metaText\n        seatsText\n        nextCursor\n        dungeonText\n        autoEnrolled\n        grouping {\n          id\n          title\n          startsAt\n          startClockText\n          startWeekdayText\n          startDateText\n          occupiedCount\n          maxSlots\n          status\n          joinAction {\n            seatIndex\n            defaultWeapon\n          }\n          leaveAction {\n            uid\n            nickname\n          }\n        }\n      }\n      pastLogs @skip(if: $seriesOnly) {\n        encounterId\n        groupingId\n        guildSlug\n        guildName\n        guildAvatarUrl\n        bossName\n        metaText\n        startedAtText\n        durationText\n        resultText\n      }\n      reservedCars(after: $reserved, guildSlug: $guild) @include(if: $seriesOnly) {\n        guildSlug\n        guildName\n        metaText\n        seatsText\n        nextCursor\n        dungeonText\n        autoEnrolled\n        seriesStateText\n        cancelReservedKind\n        cancelReservedLabel\n        cancelReservedHint\n        grouping {\n          id\n          title\n          startsAt\n          startClockText\n          startWeekdayText\n          startDateText\n          occupiedCount\n          maxSlots\n          status\n          joinAction {\n            seatIndex\n            defaultWeapon\n          }\n          leaveAction {\n            uid\n            nickname\n          }\n        }\n      }\n    }\n  }\n}\n"
  }
};
})();

(node as any).hash = "cfbcf6e4c05e26291f687dce75b4a506";

export default node;
