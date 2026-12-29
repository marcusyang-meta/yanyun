/**
 * @generated SignedSource<<2b8cf9768f7d6daea916007b863bfd0e>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type documentsGuildAlliesRespondMutation$variables = {
  accept: boolean;
  allianceId: string;
  slug: string;
};
export type documentsGuildAlliesRespondMutation$data = {
  readonly respondAlliance: {
    readonly error: string | null | undefined;
    readonly errorCode: string | null | undefined;
    readonly ok: boolean;
  };
};
export type documentsGuildAlliesRespondMutation = {
  response: documentsGuildAlliesRespondMutation$data;
  variables: documentsGuildAlliesRespondMutation$variables;
};

const node: ConcreteRequest = (function(){
var v0 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "accept"
},
v1 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "allianceId"
},
v2 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "slug"
},
v3 = [
  {
    "alias": null,
    "args": [
      {
        "kind": "Variable",
        "name": "accept",
        "variableName": "accept"
      },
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
    "name": "respondAlliance",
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
    "name": "documentsGuildAlliesRespondMutation",
    "selections": (v3/*:: as any*/),
    "type": "Mutation",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [
      (v2/*:: as any*/),
      (v1/*:: as any*/),
      (v0/*:: as any*/)
    ],
    "kind": "Operation",
    "name": "documentsGuildAlliesRespondMutation",
    "selections": (v3/*:: as any*/)
  },
  "params": {
    "cacheID": "b25010a1bf07270352d6076d9b2cde68",
    "id": null,
    "metadata": {},
    "name": "documentsGuildAlliesRespondMutation",
    "operationKind": "mutation",
    "text": "mutation documentsGuildAlliesRespondMutation(\n  $slug: String!\n  $allianceId: ID!\n  $accept: Boolean!\n) {\n  respondAlliance(slug: $slug, allianceId: $allianceId, accept: $accept) {\n    ok\n    error\n    errorCode\n  }\n}\n"
  }
};
})();

(node as any).hash = "dc5d8caddbbba856f2e4b50053bdc10c";

export default node;
