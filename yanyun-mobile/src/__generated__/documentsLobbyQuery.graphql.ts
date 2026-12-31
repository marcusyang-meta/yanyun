/**
 * @generated SignedSource<<fd3218aa77a5eaf6f04c33b2f74fd496>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type documentsLobbyQuery$variables = {
  after?: string | null | undefined;
  mine: boolean;
};
export type documentsLobbyQuery$data = {
  readonly lobbyRides: ReadonlyArray<{
    readonly capacity: number;
    readonly code: string;
    readonly departure: number;
    readonly guestNames: ReadonlyArray<string>;
    readonly host: string;
    readonly hosting: boolean;
    readonly joined: boolean;
    readonly next: string | null | undefined;
    readonly occupied: number;
    readonly title: string;
  }>;
};
export type documentsLobbyQuery = {
  response: documentsLobbyQuery$data;
  variables: documentsLobbyQuery$variables;
};

const node: ConcreteRequest = (function(){
var v0 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "after"
},
v1 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "mine"
},
v2 = [
  {
    "alias": null,
    "args": [
      {
        "kind": "Variable",
        "name": "after",
        "variableName": "after"
      },
      {
        "kind": "Variable",
        "name": "mine",
        "variableName": "mine"
      }
    ],
    "concreteType": "LobbyRide",
    "kind": "LinkedField",
    "name": "lobbyRides",
    "plural": true,
    "selections": [
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "code",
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
        "name": "host",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "departure",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "capacity",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "occupied",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "joined",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "hosting",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "guestNames",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "next",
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
      (v1/*:: as any*/)
    ],
    "kind": "Fragment",
    "metadata": null,
    "name": "documentsLobbyQuery",
    "selections": (v2/*:: as any*/),
    "type": "Query",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [
      (v1/*:: as any*/),
      (v0/*:: as any*/)
    ],
    "kind": "Operation",
    "name": "documentsLobbyQuery",
    "selections": (v2/*:: as any*/)
  },
  "params": {
    "cacheID": "b3960ce50a9e78d5954f624d6758c42d",
    "id": null,
    "metadata": {},
    "name": "documentsLobbyQuery",
    "operationKind": "query",
    "text": "query documentsLobbyQuery(\n  $mine: Boolean!\n  $after: String\n) {\n  lobbyRides(mine: $mine, after: $after) {\n    code\n    title\n    host\n    departure\n    capacity\n    occupied\n    joined\n    hosting\n    guestNames\n    next\n  }\n}\n"
  }
};
})();

(node as any).hash = "52435c956e6be914aee0b3295388a908";

export default node;
