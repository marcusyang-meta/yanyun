/**
 * @generated SignedSource<<91f50080c907c3eae4cbbbfe706f3fea>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type documentsGuildAlliesEndMutation$variables = {
  allianceId: string;
  slug: string;
};
export type documentsGuildAlliesEndMutation$data = {
  readonly endAlliance: {
    readonly error: string | null | undefined;
    readonly errorCode: string | null | undefined;
    readonly ok: boolean;
  };
};
export type documentsGuildAlliesEndMutation = {
  response: documentsGuildAlliesEndMutation$data;
  variables: documentsGuildAlliesEndMutation$variables;
};

const node: ConcreteRequest = (function(){
var v0 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "allianceId"
},
v1 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "slug"
},
v2 = [
  {
    "alias": null,
    "args": [
      {
        "kind": "Variable",
        "name": "allianceId",
        "variableName": "allianceId"
      },
      {
        "kind": "Variable",
        "name": "slug",
        "variableName": "slug"
      }
    ],
    "concreteType": "AlliancePayload",
    "kind": "LinkedField",
    "name": "endAlliance",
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
      (v1/*:: as any*/)
    ],
    "kind": "Fragment",
    "metadata": null,
    "name": "documentsGuildAlliesEndMutation",
    "selections": (v2/*:: as any*/),
    "type": "Mutation",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [
      (v1/*:: as any*/),
      (v0/*:: as any*/)
    ],
    "kind": "Operation",
    "name": "documentsGuildAlliesEndMutation",
    "selections": (v2/*:: as any*/)
  },
  "params": {
    "cacheID": "c829bca532075a191ed5661d6f16fd94",
    "id": null,
    "metadata": {},
    "name": "documentsGuildAlliesEndMutation",
    "operationKind": "mutation",
    "text": "mutation documentsGuildAlliesEndMutation(\n  $slug: String!\n  $allianceId: ID!\n) {\n  endAlliance(slug: $slug, allianceId: $allianceId) {\n    ok\n    error\n    errorCode\n  }\n}\n"
  }
};
})();

(node as any).hash = "0a90e50a441320219894169533c2a867";

export default node;
