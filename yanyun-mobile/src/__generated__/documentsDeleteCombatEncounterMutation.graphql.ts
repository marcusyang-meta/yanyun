/**
 * @generated SignedSource<<9fdef21ea4fea85df5032a44fa7a676c>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type documentsDeleteCombatEncounterMutation$variables = {
  id: string;
};
export type documentsDeleteCombatEncounterMutation$data = {
  readonly deleteCombatEncounter: {
    readonly error: string | null | undefined;
    readonly ok: boolean;
  };
};
export type documentsDeleteCombatEncounterMutation = {
  response: documentsDeleteCombatEncounterMutation$data;
  variables: documentsDeleteCombatEncounterMutation$variables;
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
    "concreteType": "CombatReportPayload",
    "kind": "LinkedField",
    "name": "deleteCombatEncounter",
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
    "name": "documentsDeleteCombatEncounterMutation",
    "selections": (v1/*:: as any*/),
    "type": "Mutation",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": (v0/*:: as any*/),
    "kind": "Operation",
    "name": "documentsDeleteCombatEncounterMutation",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "b053b6a1fd5b3450703444532b063237",
    "id": null,
    "metadata": {},
    "name": "documentsDeleteCombatEncounterMutation",
    "operationKind": "mutation",
    "text": "mutation documentsDeleteCombatEncounterMutation(\n  $id: ID!\n) {\n  deleteCombatEncounter(id: $id) {\n    ok\n    error\n  }\n}\n"
  }
};
})();

(node as any).hash = "4490ba9e7d4c555d58945b7dc99264c7";

export default node;
