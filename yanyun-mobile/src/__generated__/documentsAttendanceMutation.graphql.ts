/**
 * @generated SignedSource<<684f31536fe737ea16ec5cc286b26945>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type documentsAttendanceMutation$variables = {
  confirmed: boolean;
  groupingId: string;
  uid: string;
};
export type documentsAttendanceMutation$data = {
  readonly confirmAttendance: {
    readonly error: string | null | undefined;
    readonly errorCode: string | null | undefined;
    readonly ok: boolean;
  };
};
export type documentsAttendanceMutation = {
  response: documentsAttendanceMutation$data;
  variables: documentsAttendanceMutation$variables;
};

const node: ConcreteRequest = (function(){
var v0 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "confirmed"
},
v1 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "groupingId"
},
v2 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "uid"
},
v3 = [
  {
    "alias": null,
    "args": [
      {
        "kind": "Variable",
        "name": "confirmed",
        "variableName": "confirmed"
      },
      {
        "kind": "Variable",
        "name": "groupingId",
        "variableName": "groupingId"
      },
      {
        "kind": "Variable",
        "name": "uid",
        "variableName": "uid"
      }
    ],
    "concreteType": "SeatPayload",
    "kind": "LinkedField",
    "name": "confirmAttendance",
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
    "name": "documentsAttendanceMutation",
    "selections": (v3/*:: as any*/),
    "type": "Mutation",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [
      (v1/*:: as any*/),
      (v2/*:: as any*/),
      (v0/*:: as any*/)
    ],
    "kind": "Operation",
    "name": "documentsAttendanceMutation",
    "selections": (v3/*:: as any*/)
  },
  "params": {
    "cacheID": "f5a715b3c7686778d6abaf79a374d296",
    "id": null,
    "metadata": {},
    "name": "documentsAttendanceMutation",
    "operationKind": "mutation",
    "text": "mutation documentsAttendanceMutation(\n  $groupingId: ID!\n  $uid: String!\n  $confirmed: Boolean!\n) {\n  confirmAttendance(groupingId: $groupingId, uid: $uid, confirmed: $confirmed) {\n    ok\n    error\n    errorCode\n  }\n}\n"
  }
};
})();

(node as any).hash = "08f80f690abf433df50812040603d1b5";

export default node;
