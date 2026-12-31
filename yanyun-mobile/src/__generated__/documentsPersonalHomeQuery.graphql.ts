/**
 * @generated SignedSource<<a41576acd068be277e68bc9fa6e6672f>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type documentsPersonalHomeQuery$variables = Record<PropertyKey, never>;
export type documentsPersonalHomeQuery$data = {
  readonly viewer: {
    readonly commonUnknownErrorText: string;
    readonly personalHome: {
      readonly dexLabel: string;
      readonly findCars: ReadonlyArray<{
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
      readonly myCars: ReadonlyArray<{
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
        readonly seatsText: string;
      }>;
      readonly myCarsEmptyText: string;
      readonly myCarsSubtitle: string;
      readonly myCarsTitle: string;
      readonly page: {
        readonly confirmCancelLabel: string;
        readonly confirmOkLabel: string;
        readonly joinLabel: string;
        readonly leaveLabel: string;
      };
      readonly pastLogs: ReadonlyArray<{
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
      readonly reservedCars: ReadonlyArray<{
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
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "title",
  "storageKey": null
},
v1 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "guildSlug",
  "storageKey": null
},
v2 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "guildName",
  "storageKey": null
},
v3 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "guildAvatarUrl",
  "storageKey": null
},
v4 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "metaText",
  "storageKey": null
},
v5 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "seatsText",
  "storageKey": null
},
v6 = {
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
    (v0/*:: as any*/),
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
v7 = [
  (v1/*:: as any*/),
  (v2/*:: as any*/),
  (v3/*:: as any*/),
  (v4/*:: as any*/),
  (v5/*:: as any*/),
  (v6/*:: as any*/)
],
v8 = [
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
          (v0/*:: as any*/),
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
              }
            ],
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "concreteType": "PersonalHomeCar",
            "kind": "LinkedField",
            "name": "findCars",
            "plural": true,
            "selections": (v7/*:: as any*/),
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "concreteType": "PersonalHomeCar",
            "kind": "LinkedField",
            "name": "myCars",
            "plural": true,
            "selections": (v7/*:: as any*/),
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "concreteType": "PersonalHomeCar",
            "kind": "LinkedField",
            "name": "reservedCars",
            "plural": true,
            "selections": [
              (v1/*:: as any*/),
              (v2/*:: as any*/),
              (v3/*:: as any*/),
              (v4/*:: as any*/),
              (v5/*:: as any*/),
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
              (v6/*:: as any*/)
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
              (v1/*:: as any*/),
              (v2/*:: as any*/),
              (v3/*:: as any*/),
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "bossName",
                "storageKey": null
              },
              (v4/*:: as any*/),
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
        ],
        "storageKey": null
      }
    ],
    "storageKey": null
  }
];
return {
  "fragment": {
    "argumentDefinitions": [],
    "kind": "Fragment",
    "metadata": null,
    "name": "documentsPersonalHomeQuery",
    "selections": (v8/*:: as any*/),
    "type": "Query",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [],
    "kind": "Operation",
    "name": "documentsPersonalHomeQuery",
    "selections": (v8/*:: as any*/)
  },
  "params": {
    "cacheID": "4c3e50fc794c3a435327fb499b83a554",
    "id": null,
    "metadata": {},
    "name": "documentsPersonalHomeQuery",
    "operationKind": "query",
    "text": "query documentsPersonalHomeQuery {\n  viewer {\n    commonUnknownErrorText\n    personalHome {\n      title\n      subtitle\n      findTitle\n      findSubtitle\n      findEmptyText\n      myCarsTitle\n      myCarsSubtitle\n      myCarsEmptyText\n      reservedTitle\n      reservedSubtitle\n      reservedEmptyText\n      logsTitle\n      logsSubtitle\n      logsEmptyText\n      guildsTitle\n      guildsSubtitle\n      viewCarLabel\n      gearLabel\n      dexLabel\n      page {\n        joinLabel\n        leaveLabel\n        confirmCancelLabel\n        confirmOkLabel\n      }\n      findCars {\n        guildSlug\n        guildName\n        guildAvatarUrl\n        metaText\n        seatsText\n        grouping {\n          id\n          title\n          startClockText\n          startWeekdayText\n          startDateText\n          occupiedCount\n          maxSlots\n          status\n          joinAction {\n            seatIndex\n            defaultWeapon\n          }\n          leaveAction {\n            uid\n            nickname\n          }\n        }\n      }\n      myCars {\n        guildSlug\n        guildName\n        guildAvatarUrl\n        metaText\n        seatsText\n        grouping {\n          id\n          title\n          startClockText\n          startWeekdayText\n          startDateText\n          occupiedCount\n          maxSlots\n          status\n          joinAction {\n            seatIndex\n            defaultWeapon\n          }\n          leaveAction {\n            uid\n            nickname\n          }\n        }\n      }\n      reservedCars {\n        guildSlug\n        guildName\n        guildAvatarUrl\n        metaText\n        seatsText\n        seriesStateText\n        cancelReservedHint\n        cancelReservedKind\n        cancelReservedLabel\n        grouping {\n          id\n          title\n          startClockText\n          startWeekdayText\n          startDateText\n          occupiedCount\n          maxSlots\n          status\n          joinAction {\n            seatIndex\n            defaultWeapon\n          }\n          leaveAction {\n            uid\n            nickname\n          }\n        }\n      }\n      pastLogs {\n        encounterId\n        groupingId\n        guildSlug\n        guildName\n        guildAvatarUrl\n        bossName\n        metaText\n        startedAtText\n        durationText\n        resultText\n      }\n    }\n  }\n}\n"
  }
};
})();

(node as any).hash = "a9eea81cef527f954bc43c517925715e";

export default node;
