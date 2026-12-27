/**
 * @generated SignedSource<<2f697e5dab884bb671fa51676f766042>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type SetGroupingAutoSignupInput = {
  enabled: boolean;
  groupingId: string;
};
export type documentsSetAutoSignupMutation$variables = {
  input: SetGroupingAutoSignupInput;
};
export type documentsSetAutoSignupMutation$data = {
  readonly setGroupingAutoSignup: {
    readonly error: string | null | undefined;
    readonly errorCode: string | null | undefined;
    readonly ok: boolean;
  };
};
export type documentsSetAutoSignupMutation = {
  response: documentsSetAutoSignupMutation$data;
  variables: documentsSetAutoSignupMutation$variables;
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
    "concreteType": "GroupingPayload",
    "kind": "LinkedField",
    "name": "setGroupingAutoSignup",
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
    "name": "documentsSetAutoSignupMutation",
    "selections": (v1/*:: as any*/),
    "type": "Mutation",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Operation",
    "name": "documentsSetAutoSignupMutation",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "8c4f98f719fe34831fb422117c32e5b3",
    "id": null,
    "metadata": {},
    "name": "documentsSetAutoSignupMutation",
    "operationKind": "mutation",
    "text": "mutation documentsSetAutoSignupMutation(\n  $input: SetGroupingAutoSignupInput!\n) {\n  setGroupingAutoSignup(input: $input) {\n    ok\n    error\n    errorCode\n  }\n}\n"
  }
};
})();

(node as any).hash = "f7b19437d349a408f3dd8fe24c9c29c7";

export default node;
