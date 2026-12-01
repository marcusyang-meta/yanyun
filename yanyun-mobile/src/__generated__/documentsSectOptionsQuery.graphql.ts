/**
 * @generated SignedSource<<a4772a5754a94ce62eea182d392a33ca>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type documentsSectOptionsQuery$variables = Record<PropertyKey, never>;
export type documentsSectOptionsQuery$data = {
  readonly dexPage: {
    readonly sectOptions: ReadonlyArray<{
      readonly name: string;
      readonly slug: string;
    }>;
  };
};
export type documentsSectOptionsQuery = {
  response: documentsSectOptionsQuery$data;
  variables: documentsSectOptionsQuery$variables;
};

const node: ConcreteRequest = (function(){
var v0 = [
  {
    "alias": null,
    "args": null,
    "concreteType": "DexPage",
    "kind": "LinkedField",
    "name": "dexPage",
    "plural": false,
    "selections": [
      {
        "alias": null,
        "args": null,
        "concreteType": "SectOption",
        "kind": "LinkedField",
        "name": "sectOptions",
        "plural": true,
        "selections": [
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "slug",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "name",
            "storageKey": null
          }
        ],
        "storageKey": null
      }
    ],
    "storageKey": null
  }
];
return {
  "fragment": {
    "argumentDefinitions": [],
    "kind": "Fragment",
    "metadata": null,
    "name": "documentsSectOptionsQuery",
    "selections": (v0/*:: as any*/),
    "type": "Query",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [],
    "kind": "Operation",
    "name": "documentsSectOptionsQuery",
    "selections": (v0/*:: as any*/)
  },
  "params": {
    "cacheID": "10c64d3b59bd559fb1a52913d1a2f2e3",
    "id": null,
    "metadata": {},
    "name": "documentsSectOptionsQuery",
    "operationKind": "query",
    "text": "query documentsSectOptionsQuery {\n  dexPage {\n    sectOptions {\n      slug\n      name\n    }\n  }\n}\n"
  }
};
})();

(node as any).hash = "a2be3755a73d85daa445d9a7a9cf9e1c";

export default node;
