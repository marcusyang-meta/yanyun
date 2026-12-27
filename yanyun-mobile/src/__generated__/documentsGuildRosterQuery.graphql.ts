/**
 * @generated SignedSource<<39cf891e8a45b51b2ff731062bce8203>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type documentsGuildRosterQuery$variables = {
  slug: string;
};
export type documentsGuildRosterQuery$data = {
  readonly viewer: {
    readonly guild: {
      readonly memberRoster: ReadonlyArray<{
        readonly avatarUrl: string | null | undefined;
        readonly discordId: string;
        readonly displayName: string;
        readonly globalName: string | null | undefined;
        readonly lastWeapon: string | null | undefined;
        readonly signupCount: number;
      }>;
    } | null | undefined;
  };
};
export type documentsGuildRosterQuery = {
  response: documentsGuildRosterQuery$data;
  variables: documentsGuildRosterQuery$variables;
};

const node: ConcreteRequest = (function(){
var v0 = [
  {
    "defaultValue": null,
    "kind": "LocalArgument",
    "name": "slug"
  }
],
v1 = [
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
        "args": [
          {
            "kind": "Variable",
            "name": "slug",
            "variableName": "slug"
          }
        ],
        "concreteType": "Guild",
        "kind": "LinkedField",
        "name": "guild",
        "plural": false,
        "selections": [
          {
            "alias": null,
            "args": null,
            "concreteType": "GuildRosterMember",
            "kind": "LinkedField",
            "name": "memberRoster",
            "plural": true,
            "selections": [
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "discordId",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "displayName",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "globalName",
                "storageKey": null
              },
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
                "name": "lastWeapon",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "signupCount",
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
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Fragment",
    "metadata": null,
    "name": "documentsGuildRosterQuery",
    "selections": (v1/*:: as any*/),
    "type": "Query",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Operation",
    "name": "documentsGuildRosterQuery",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "242b9cea18ea0a676878699546a41b79",
    "id": null,
    "metadata": {},
    "name": "documentsGuildRosterQuery",
    "operationKind": "query",
    "text": "query documentsGuildRosterQuery(\n  $slug: String!\n) {\n  viewer {\n    guild(slug: $slug) {\n      memberRoster {\n        discordId\n        displayName\n        globalName\n        avatarUrl\n        lastWeapon\n        signupCount\n      }\n    }\n  }\n}\n"
  }
};
})();

(node as any).hash = "616922ad625a0b7ca5ecbe708acd6548";

export default node;
