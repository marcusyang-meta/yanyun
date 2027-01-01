/**
 * @generated SignedSource<<f3fe598c965456befbdc21b0c747aef8>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type LobbyAction = "CANCEL" | "JOIN" | "LEAVE" | "PUBLISH" | "%future added value";
export type LobbyRideType = "EXPLORE" | "RACE" | "TALENT" | "%future added value";
export type LobbyRequest = {
  action: LobbyAction;
  capacity?: number | null | undefined;
  code?: string | null | undefined;
  confirmWeekDuplicate?: boolean | null | undefined;
  departure?: number | null | undefined;
  dungeonId?: string | null | undefined;
  nickname?: string | null | undefined;
  rideType?: LobbyRideType | null | undefined;
  title?: string | null | undefined;
};
export type documentsLobbyMutation$variables = {
  input: LobbyRequest;
};
export type documentsLobbyMutation$data = {
  readonly updateLobby: {
    readonly code: string | null | undefined;
    readonly conflict: string | null | undefined;
    readonly errorCode: string | null | undefined;
    readonly ok: boolean;
  };
};
export type documentsLobbyMutation = {
  response: documentsLobbyMutation$data;
  variables: documentsLobbyMutation$variables;
};

const node: ConcreteRequest = (function(){
var v0 = [
  {
    "defaultValue": null,
    "kind": "LocalArgument",
    "name": "input"
  }
],
v1 = [
  {
    "alias": null,
    "args": [
      {
        "kind": "Variable",
        "name": "input",
        "variableName": "input"
      }
    ],
    "concreteType": "LobbyResult",
    "kind": "LinkedField",
    "name": "updateLobby",
    "plural": false,
    "selections": [
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "ok",
        "storageKey": null
      },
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
        "name": "errorCode",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "conflict",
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
    "name": "documentsLobbyMutation",
    "selections": (v1/*:: as any*/),
    "type": "Mutation",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Operation",
    "name": "documentsLobbyMutation",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "cfebfb2d212628a9a23a72c81ad8a17d",
    "id": null,
    "metadata": {},
    "name": "documentsLobbyMutation",
    "operationKind": "mutation",
    "text": "mutation documentsLobbyMutation(\n  $input: LobbyRequest!\n) {\n  updateLobby(input: $input) {\n    ok\n    code\n    errorCode\n    conflict\n  }\n}\n"
  }
};
})();

(node as any).hash = "8986a5a1873a82f6cfa0dd0eaee2f081";

export default node;
