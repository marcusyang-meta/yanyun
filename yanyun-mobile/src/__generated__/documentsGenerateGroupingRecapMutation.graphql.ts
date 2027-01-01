/**
 * @generated SignedSource<<b21b678ee6ef261c26bf02f0c673dcaa>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type documentsGenerateGroupingRecapMutation$variables = {
  id: string;
};
export type documentsGenerateGroupingRecapMutation$data = {
  readonly generateGroupingRecap: {
    readonly error: string | null | undefined;
    readonly ok: boolean;
  };
};
export type documentsGenerateGroupingRecapMutation = {
  response: documentsGenerateGroupingRecapMutation$data;
  variables: documentsGenerateGroupingRecapMutation$variables;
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
    "concreteType": "RecapPayload",
    "kind": "LinkedField",
    "name": "generateGroupingRecap",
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
    "name": "documentsGenerateGroupingRecapMutation",
    "selections": (v1/*:: as any*/),
    "type": "Mutation",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Operation",
    "name": "documentsGenerateGroupingRecapMutation",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "036e21f440087789c19c9d65bb173a5e",
    "id": null,
    "metadata": {},
    "name": "documentsGenerateGroupingRecapMutation",
    "operationKind": "mutation",
    "text": "mutation documentsGenerateGroupingRecapMutation(\n  $id: ID!\n) {\n  generateGroupingRecap(id: $id) {\n    ok\n    error\n  }\n}\n"
  }
};
})();

(node as any).hash = "44e8b5a27e359fbd04aa7a422f27f535";

export default node;
