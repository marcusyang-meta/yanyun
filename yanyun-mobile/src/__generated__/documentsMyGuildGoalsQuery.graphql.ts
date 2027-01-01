/**
 * @generated SignedSource<<6a0ffc48e55680b6b187b2f46190063d>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type documentsMyGuildGoalsQuery$variables = Record<PropertyKey, never>;
export type documentsMyGuildGoalsQuery$data = {
  readonly settingsPage: {
    readonly seasonGoals: {
      readonly emptyText: string;
      readonly entryLabel: string;
      readonly goals: ReadonlyArray<{
        readonly dungeonName: string | null | undefined;
        readonly guildName: string;
        readonly guildSlug: string;
        readonly id: string;
        readonly note: string;
        readonly statusLabel: string;
        readonly title: string;
      }>;
      readonly hint: string;
    };
  };
};
export type documentsMyGuildGoalsQuery = {
  response: documentsMyGuildGoalsQuery$data;
  variables: documentsMyGuildGoalsQuery$variables;
};

const node: ConcreteRequest = (function(){
var v0 = [
  {
    "alias": null,
    "args": null,
    "concreteType": "SettingsPage",
    "kind": "LinkedField",
    "name": "settingsPage",
    "plural": false,
    "selections": [
      {
        "alias": null,
        "args": null,
        "concreteType": "MySeasonGoalPage",
        "kind": "LinkedField",
        "name": "seasonGoals",
        "plural": false,
        "selections": [
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "entryLabel",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "hint",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "emptyText",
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
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "id",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "title",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "guildSlug",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "guildName",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "statusLabel",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "note",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "dungeonName",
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
    "name": "documentsMyGuildGoalsQuery",
    "selections": (v0/*:: as any*/),
    "type": "Query",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [],
    "kind": "Operation",
    "name": "documentsMyGuildGoalsQuery",
    "selections": (v0/*:: as any*/)
  },
  "params": {
    "cacheID": "007b659ec0f47428d5c7ef662181bcda",
    "id": null,
    "metadata": {},
    "name": "documentsMyGuildGoalsQuery",
    "operationKind": "query",
    "text": "query documentsMyGuildGoalsQuery {\n  settingsPage {\n    seasonGoals {\n      entryLabel\n      hint\n      emptyText\n      goals {\n        id\n        title\n        guildSlug\n        guildName\n        statusLabel\n        note\n        dungeonName\n      }\n    }\n  }\n}\n"
  }
};
})();

(node as any).hash = "b8c141d22f503ff7c47724c3e73d6ad4";

export default node;
