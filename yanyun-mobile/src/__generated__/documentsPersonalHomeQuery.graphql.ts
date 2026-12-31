/**
 * @generated SignedSource<<dc318abe4c523291e55badeffd12b55b>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type documentsPersonalHomeQuery$variables = {
  find?: string | null | undefined;
  guild?: string | null | undefined;
  mine?: string | null | undefined;
  reserved?: string | null | undefined;
  seriesOnly: boolean;
};
export type documentsPersonalHomeQuery$data = {
  readonly viewer: {
    readonly commonUnknownErrorText: string;
    readonly personalHome: {
      readonly dexLabel: string;
      readonly findCars?: ReadonlyArray<{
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
          readonly status: string;
          readonly title: string;
        };
        readonly guildAvatarUrl: string | null | undefined;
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
          readonly status: string;
          readonly title: string;
        };
        readonly guildAvatarUrl: string | null | undefined;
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
        readonly confirmCancelLabel: string;
        readonly confirmOkLabel: string;
        readonly findNow: string;
        readonly joinLabel: string;
        readonly leaveLabel: string;
        readonly nextPage: string;
        readonly previousPage: string;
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
        readonly cancelReservedHint: string | null | undefined;
        readonly cancelReservedKind: string | null | undefined;
        readonly cancelReservedLabel: string | null | undefined;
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
          readonly status: string;
          readonly title: string;
        };
        readonly guildAvatarUrl: string | null | undefined;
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
  "name": "find"
},
v1 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "guild"
},
v2 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "mine"
},
v3 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "reserved"
},
v4 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "seriesOnly"
},
v5 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "title",
  "storageKey": null
},
v6 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "nextCursor",
  "storageKey": null
},
v7 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "guildSlug",
  "storageKey": null
},
v8 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "guildName",
  "storageKey": null
},
v9 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "guildAvatarUrl",
  "storageKey": null
},
v10 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "metaText",
  "storageKey": null
},
v11 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "seatsText",
  "storageKey": null
},
v12 = {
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
    (v5/*:: as any*/),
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
v13 = [
  (v6/*:: as any*/),
  (v7/*:: as any*/),
  (v8/*:: as any*/),
  (v9/*:: as any*/),
  (v10/*:: as any*/),
  (v11/*:: as any*/),
  (v12/*:: as any*/)
],
v14 = [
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
          (v5/*:: as any*/),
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
                "name": "confirmCancelLabel",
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
                "name": "findNow",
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
                  }
                ],
                "concreteType": "PersonalHomeCar",
                "kind": "LinkedField",
                "name": "findCars",
                "plural": true,
                "selections": (v13/*:: as any*/),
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
                "selections": (v13/*:: as any*/),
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
                  (v7/*:: as any*/),
                  (v8/*:: as any*/),
                  (v9/*:: as any*/),
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "bossName",
                    "storageKey": null
                  },
                  (v10/*:: as any*/),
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
                  {
                    "kind": "Variable",
                    "name": "guildSlug",
                    "variableName": "guild"
                  }
                ],
                "concreteType": "PersonalHomeCar",
                "kind": "LinkedField",
                "name": "reservedCars",
                "plural": true,
                "selections": [
                  (v6/*:: as any*/),
                  (v7/*:: as any*/),
                  (v8/*:: as any*/),
                  (v9/*:: as any*/),
                  (v10/*:: as any*/),
                  (v11/*:: as any*/),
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
                    "name": "cancelReservedHint",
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
                  (v12/*:: as any*/)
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
      (v4/*:: as any*/)
    ],
    "kind": "Fragment",
    "metadata": null,
    "name": "documentsPersonalHomeQuery",
    "selections": (v14/*:: as any*/),
    "type": "Query",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [
      (v2/*:: as any*/),
      (v0/*:: as any*/),
      (v3/*:: as any*/),
      (v1/*:: as any*/),
      (v4/*:: as any*/)
    ],
    "kind": "Operation",
    "name": "documentsPersonalHomeQuery",
    "selections": (v14/*:: as any*/)
  },
  "params": {
    "cacheID": "e609a5ab5033f15f04fc385b9cea7382",
    "id": null,
    "metadata": {},
    "name": "documentsPersonalHomeQuery",
    "operationKind": "query",
    "text": "query documentsPersonalHomeQuery(\n  $mine: String\n  $find: String\n  $reserved: String\n  $guild: String\n  $seriesOnly: Boolean!\n) {\n  viewer {\n    commonUnknownErrorText\n    personalHome {\n      title\n      subtitle\n      findTitle\n      findSubtitle\n      findEmptyText\n      myCarsTitle\n      myCarsSubtitle\n      myCarsEmptyText\n      reservedTitle\n      reservedSubtitle\n      reservedEmptyText\n      logsTitle\n      logsSubtitle\n      logsEmptyText\n      guildsTitle\n      guildsSubtitle\n      viewCarLabel\n      gearLabel\n      dexLabel\n      page {\n        joinLabel\n        leaveLabel\n        confirmCancelLabel\n        confirmOkLabel\n        previousPage\n        nextPage\n        findNow\n      }\n      findCars(after: $find) @skip(if: $seriesOnly) {\n        nextCursor\n        guildSlug\n        guildName\n        guildAvatarUrl\n        metaText\n        seatsText\n        grouping {\n          id\n          title\n          startClockText\n          startWeekdayText\n          startDateText\n          occupiedCount\n          maxSlots\n          status\n          joinAction {\n            seatIndex\n            defaultWeapon\n          }\n          leaveAction {\n            uid\n            nickname\n          }\n        }\n      }\n      myCars(after: $mine) @skip(if: $seriesOnly) {\n        nextCursor\n        guildSlug\n        guildName\n        guildAvatarUrl\n        metaText\n        seatsText\n        grouping {\n          id\n          title\n          startClockText\n          startWeekdayText\n          startDateText\n          occupiedCount\n          maxSlots\n          status\n          joinAction {\n            seatIndex\n            defaultWeapon\n          }\n          leaveAction {\n            uid\n            nickname\n          }\n        }\n      }\n      pastLogs @skip(if: $seriesOnly) {\n        encounterId\n        groupingId\n        guildSlug\n        guildName\n        guildAvatarUrl\n        bossName\n        metaText\n        startedAtText\n        durationText\n        resultText\n      }\n      reservedCars(after: $reserved, guildSlug: $guild) @include(if: $seriesOnly) {\n        nextCursor\n        guildSlug\n        guildName\n        guildAvatarUrl\n        metaText\n        seatsText\n        seriesStateText\n        cancelReservedHint\n        cancelReservedKind\n        cancelReservedLabel\n        grouping {\n          id\n          title\n          startClockText\n          startWeekdayText\n          startDateText\n          occupiedCount\n          maxSlots\n          status\n          joinAction {\n            seatIndex\n            defaultWeapon\n          }\n          leaveAction {\n            uid\n            nickname\n          }\n        }\n      }\n    }\n  }\n}\n"
  }
};
})();

(node as any).hash = "043755f7a9e815f763c7699a1bb33918";

export default node;
