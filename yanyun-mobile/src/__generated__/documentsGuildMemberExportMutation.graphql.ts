/**
 * @generated SignedSource<<7bc485e0f0289c285a9b40658f0610ec>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type documentsGuildMemberExportMutation$variables = {
  slug: string;
};
export type documentsGuildMemberExportMutation$data = {
  readonly exportGuildDataPackage: {
    readonly error: string | null | undefined;
    readonly errorCode: string | null | undefined;
    readonly filename: string | null | undefined;
    readonly json: string | null | undefined;
    readonly ok: boolean;
  };
};
export type documentsGuildMemberExportMutation = {
  response: documentsGuildMemberExportMutation$data;
  variables: documentsGuildMemberExportMutation$variables;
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
    "concreteType": "GuildExportPayload",
    "kind": "LinkedField",
    "name": "exportGuildDataPackage",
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
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "json",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "filename",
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
    "name": "documentsGuildMemberExportMutation",
    "selections": (v1/*:: as any*/),
    "type": "Mutation",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Operation",
    "name": "documentsGuildMemberExportMutation",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "c41ef2cb95a04a72443e5ddfefc38dc0",
    "id": null,
    "metadata": {},
    "name": "documentsGuildMemberExportMutation",
    "operationKind": "mutation",
    "text": "mutation documentsGuildMemberExportMutation(\n  $slug: String!\n) {\n  exportGuildDataPackage(slug: $slug) {\n    ok\n    error\n    errorCode\n    json\n    filename\n  }\n}\n"
  }
};
})();

(node as any).hash = "1a413dec8172d66f2b6c9e167dbae583";

export default node;
