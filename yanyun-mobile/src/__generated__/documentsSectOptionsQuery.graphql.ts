/**
 * @generated SignedSource<<eb522d4d8a506649693b765835e770b2>>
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
  readonly sectPage: {
    readonly sectRotGreydustLabel: string;
    readonly sectRotInnerSkillsLabel: string;
    readonly sectRotKeyPointsLabel: string;
    readonly sectRotLoopLabel: string;
    readonly sectRotOpenerLabel: string;
    readonly sectRotVideoLabel: string;
    readonly sectTabRotationLabel: string;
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
    "concreteType": "SectPage",
    "kind": "LinkedField",
    "name": "sectPage",
    "plural": false,
    "selections": [
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "sectTabRotationLabel",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "sectRotGreydustLabel",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "sectRotOpenerLabel",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "sectRotLoopLabel",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "sectRotKeyPointsLabel",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "sectRotInnerSkillsLabel",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "sectRotVideoLabel",
        "storageKey": null
      }
    ],
    "storageKey": null
  },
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
    "cacheID": "88798281f7081d98ba78527d7f4d68f1",
    "id": null,
    "metadata": {},
    "name": "documentsSectOptionsQuery",
    "operationKind": "query",
    "text": "query documentsSectOptionsQuery {\n  sectPage {\n    sectTabRotationLabel\n    sectRotGreydustLabel\n    sectRotOpenerLabel\n    sectRotLoopLabel\n    sectRotKeyPointsLabel\n    sectRotInnerSkillsLabel\n    sectRotVideoLabel\n  }\n  dexPage {\n    sectOptions {\n      slug\n      name\n    }\n  }\n}\n"
  }
};
})();

(node as any).hash = "beb1a7dce6b7511117a81955590d297a";

export default node;
