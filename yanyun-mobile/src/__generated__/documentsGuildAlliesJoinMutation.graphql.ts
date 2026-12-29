/**
 * @generated SignedSource<<eb64cdea35b06b876e5934b2929ab790>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type documentsGuildAlliesJoinMutation$variables = {
  groupingId: string;
  slug: string;
  weapon: string;
};
export type documentsGuildAlliesJoinMutation$data = {
  readonly joinAllyGrouping: {
    readonly error: string | null | undefined;
    readonly errorCode: string | null | undefined;
    readonly ok: boolean;
  };
};
export type documentsGuildAlliesJoinMutation = {
  response: documentsGuildAlliesJoinMutation$data;
  variables: documentsGuildAlliesJoinMutation$variables;
};

const node: ConcreteRequest = (function(){
var v0 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "groupingId"
},
v1 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "slug"
},
v2 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "weapon"
},
v3 = [
  {
    "alias": null,
    "args": [
      {
        "kind": "Variable",
        "name": "groupingId",
        "variableName": "groupingId"
      },
      {
        "kind": "Variable",
        "name": "slug",
        "variableName": "slug"
      },
      {
        "kind": "Variable",
        "name": "weapon",
        "variableName": "weapon"
      }
    ],
    "concreteType": "NetworkOkPayload",
    "kind": "LinkedField",
    "name": "joinAllyGrouping",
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
    "argumentDefinitions": [
      (v0/*:: as any*/),
      (v1/*:: as any*/),
      (v2/*:: as any*/)
    ],
    "kind": "Fragment",
    "metadata": null,
    "name": "documentsGuildAlliesJoinMutation",
    "selections": (v3/*:: as any*/),
    "type": "Mutation",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [
      (v1/*:: as any*/),
      (v0/*:: as any*/),
      (v2/*:: as any*/)
    ],
    "kind": "Operation",
    "name": "documentsGuildAlliesJoinMutation",
    "selections": (v3/*:: as any*/)
  },
  "params": {
    "cacheID": "28bc96e7600aebc0ed4df631a594cd15",
    "id": null,
    "metadata": {},
    "name": "documentsGuildAlliesJoinMutation",
    "operationKind": "mutation",
    "text": "mutation documentsGuildAlliesJoinMutation(\n  $slug: String!\n  $groupingId: ID!\n  $weapon: String!\n) {\n  joinAllyGrouping(slug: $slug, groupingId: $groupingId, weapon: $weapon) {\n    ok\n    error\n    errorCode\n  }\n}\n"
  }
};
})();

(node as any).hash = "8cc166da70b0a03440f30f885a4e99ee";

export default node;
