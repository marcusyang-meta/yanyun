/**
 * @generated SignedSource<<b8a48db14e531127d4ef3a1e0ede50ca>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type documentsSeasonRolloverMutation$variables = {
  slug: string;
};
export type documentsSeasonRolloverMutation$data = {
  readonly executeSeasonRollover: {
    readonly error: string | null | undefined;
    readonly ok: boolean;
  };
};
export type documentsSeasonRolloverMutation = {
  response: documentsSeasonRolloverMutation$data;
  variables: documentsSeasonRolloverMutation$variables;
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
    "args": [
      {
        "kind": "Variable",
        "name": "slug",
        "variableName": "slug"
      }
    ],
    "concreteType": "OpsPayload",
    "kind": "LinkedField",
    "name": "executeSeasonRollover",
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
    "name": "documentsSeasonRolloverMutation",
    "selections": (v1/*:: as any*/),
    "type": "Mutation",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Operation",
    "name": "documentsSeasonRolloverMutation",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "cba77413d3eff12a2163b9562424f203",
    "id": null,
    "metadata": {},
    "name": "documentsSeasonRolloverMutation",
    "operationKind": "mutation",
    "text": "mutation documentsSeasonRolloverMutation(\n  $slug: String!\n) {\n  executeSeasonRollover(slug: $slug) {\n    ok\n    error\n  }\n}\n"
  }
};
})();

(node as any).hash = "03fa8468e823f2aa991d1c617acd9306";

export default node;
