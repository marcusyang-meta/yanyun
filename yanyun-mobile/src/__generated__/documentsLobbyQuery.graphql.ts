/**
 * @generated SignedSource<<0f91f3cd253f4add4e47290bbbb14e79>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type LobbyRideType = "EXPLORE" | "RACE" | "TALENT" | "%future added value";
export type documentsLobbyQuery$variables = {
  after?: string | null | undefined;
  mine: boolean;
};
export type documentsLobbyQuery$data = {
  readonly lobbyRides: ReadonlyArray<{
    readonly capacity: number;
    readonly code: string;
    readonly departure: number;
    readonly dungeonId: string | null | undefined;
    readonly guestNames: ReadonlyArray<string>;
    readonly host: string;
    readonly hosting: boolean;
    readonly joined: boolean;
    readonly next: string | null | undefined;
    readonly occupied: number;
    readonly rideType: LobbyRideType | null | undefined;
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
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "rideType",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "dungeonId",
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
    "cacheID": "adeab27fadc703f43ddd5922330c601e",
    "id": null,
    "metadata": {},
    "name": "documentsLobbyQuery",
    "operationKind": "query",
    "text": "query documentsLobbyQuery(\n  $mine: Boolean!\n  $after: String\n) {\n  lobbyRides(mine: $mine, after: $after) {\n    code\n    title\n    host\n    departure\n    capacity\n    occupied\n    joined\n    hosting\n    guestNames\n    next\n    rideType\n    dungeonId\n  }\n}\n"
  }
};
})();

(node as any).hash = "84c1474c06374517e1fd5286cce75ab9";

export default node;
