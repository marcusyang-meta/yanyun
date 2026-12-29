/**
 * @generated SignedSource<<fae9c4f77519f14ba702af8e1358c37f>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type documentsGuildAlliesInviteMutation$variables = {
  slug: string;
  targetSlug: string;
};
export type documentsGuildAlliesInviteMutation$data = {
  readonly inviteAlliance: {
    readonly error: string | null | undefined;
    readonly errorCode: string | null | undefined;
    readonly ok: boolean;
  };
};
export type documentsGuildAlliesInviteMutation = {
  response: documentsGuildAlliesInviteMutation$data;
  variables: documentsGuildAlliesInviteMutation$variables;
};

const node: ConcreteRequest = (function(){
var v0 = [
  {
    "defaultValue": null,
    "kind": "LocalArgument",
    "name": "slug"
  },
  {
    "defaultValue": null,
    "kind": "LocalArgument",
    "name": "targetSlug"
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
      },
      {
        "kind": "Variable",
        "name": "targetSlug",
        "variableName": "targetSlug"
      }
    ],
    "concreteType": "AlliancePayload",
    "kind": "LinkedField",
    "name": "inviteAlliance",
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
    "name": "documentsGuildAlliesInviteMutation",
    "selections": (v1/*:: as any*/),
    "type": "Mutation",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Operation",
    "name": "documentsGuildAlliesInviteMutation",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "19489872d7f7679c18c8eed0ae88d630",
    "id": null,
    "metadata": {},
    "name": "documentsGuildAlliesInviteMutation",
    "operationKind": "mutation",
    "text": "mutation documentsGuildAlliesInviteMutation(\n  $slug: String!\n  $targetSlug: String!\n) {\n  inviteAlliance(slug: $slug, targetSlug: $targetSlug) {\n    ok\n    error\n    errorCode\n  }\n}\n"
  }
};
})();

(node as any).hash = "b0be5d7170319066cb2d9d6ebf260ce1";

export default node;
