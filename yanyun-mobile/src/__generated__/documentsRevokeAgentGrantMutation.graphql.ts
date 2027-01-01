/**
 * @generated SignedSource<<7b879bd88fa53fb34e397f2f03bdd06b>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type documentsRevokeAgentGrantMutation$variables = {
  id: string;
};
export type documentsRevokeAgentGrantMutation$data = {
  readonly revokeAgentGrant: {
    readonly error: string | null | undefined;
    readonly errorCode: string | null | undefined;
    readonly ok: boolean;
  };
};
export type documentsRevokeAgentGrantMutation = {
  response: documentsRevokeAgentGrantMutation$data;
  variables: documentsRevokeAgentGrantMutation$variables;
};

const node: ConcreteRequest = (function(){
var v0 = [
  {
    "defaultValue": null,
    "kind": "LocalArgument",
    "name": "id"
  }
],
v1 = [
  {
    "alias": null,
    "args": [
      {
        "kind": "Variable",
        "name": "id",
        "variableName": "id"
      }
    ],
    "concreteType": "RevokeAgentGrantPayload",
    "kind": "LinkedField",
    "name": "revokeAgentGrant",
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
        "name": "error",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "errorCode",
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
    "name": "documentsRevokeAgentGrantMutation",
    "selections": (v1/*:: as any*/),
    "type": "Mutation",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Operation",
    "name": "documentsRevokeAgentGrantMutation",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "3703c28789af41aa4b72a5df8b300ea9",
    "id": null,
    "metadata": {},
    "name": "documentsRevokeAgentGrantMutation",
    "operationKind": "mutation",
    "text": "mutation documentsRevokeAgentGrantMutation(\n  $id: ID!\n) {\n  revokeAgentGrant(id: $id) {\n    ok\n    error\n    errorCode\n  }\n}\n"
  }
};
})();

(node as any).hash = "66f77ec220c24b3852c0b6f31d86fa76";

export default node;
