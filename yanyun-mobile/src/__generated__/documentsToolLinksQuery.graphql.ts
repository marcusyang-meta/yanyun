/**
 * @generated SignedSource<<53e0c46c067dd2966da493db506e95d1>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type documentsToolLinksQuery$variables = Record<PropertyKey, never>;
export type documentsToolLinksQuery$data = {
  readonly gradPage: {
    readonly gearQuickTitle: string;
  };
  readonly sectPage: {
    readonly sects: ReadonlyArray<{
      readonly name: string;
      readonly slug: string;
    }>;
  };
};
export type documentsToolLinksQuery = {
  response: documentsToolLinksQuery$data;
  variables: documentsToolLinksQuery$variables;
};

const node: ConcreteRequest = (function(){
var v0 = [
  {
    "alias": null,
    "args": null,
    "concreteType": "GradPage",
    "kind": "LinkedField",
    "name": "gradPage",
    "plural": false,
    "selections": [
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "gearQuickTitle",
        "storageKey": null
      }
    ],
    "storageKey": null
  },
  {
    "alias": null,
    "args": null,
    "concreteType": "SectPage",
    "kind": "LinkedField",
    "name": "sectPage",
    "plural": false,
    "selections": [
      {
        "alias": null,
        "args": null,
        "concreteType": "Sect",
        "kind": "LinkedField",
        "name": "sects",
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
    "name": "documentsToolLinksQuery",
    "selections": (v0/*:: as any*/),
    "type": "Query",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [],
    "kind": "Operation",
    "name": "documentsToolLinksQuery",
    "selections": (v0/*:: as any*/)
  },
  "params": {
    "cacheID": "61b3ace5191de3dbb21edd184ed7198f",
    "id": null,
    "metadata": {},
    "name": "documentsToolLinksQuery",
    "operationKind": "query",
    "text": "query documentsToolLinksQuery {\n  gradPage {\n    gearQuickTitle\n  }\n  sectPage {\n    sects {\n      slug\n      name\n    }\n  }\n}\n"
  }
};
})();

(node as any).hash = "e72cce97655abb27c0365c4ce091ba3b";

export default node;
