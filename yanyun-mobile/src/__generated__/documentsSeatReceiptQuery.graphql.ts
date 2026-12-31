/**
 * @generated SignedSource<<7e2f3f292125c750ed59509acc7c0105>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type documentsSeatReceiptQuery$variables = {
  id: string;
  slug: string;
};
export type documentsSeatReceiptQuery$data = {
  readonly viewer: {
    readonly guild: {
      readonly grouping: {
        readonly grouping: {
          readonly id: string;
          readonly startClockText: string;
          readonly startDateText: string;
          readonly title: string;
          readonly viewerSeated: boolean;
        };
        readonly seatToastJoined: string;
      } | null | undefined;
    } | null | undefined;
  };
};
export type documentsSeatReceiptQuery = {
  response: documentsSeatReceiptQuery$data;
  variables: documentsSeatReceiptQuery$variables;
};

const node: ConcreteRequest = (function(){
var v0 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "id"
},
v1 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "slug"
},
v2 = [
  {
    "alias": null,
    "args": null,
    "concreteType": "Viewer",
    "kind": "LinkedField",
    "name": "viewer",
    "plural": false,
    "selections": [
      {
        "alias": null,
        "args": [
          {
            "kind": "Variable",
            "name": "slug",
            "variableName": "slug"
          }
        ],
        "concreteType": "Guild",
        "kind": "LinkedField",
        "name": "guild",
        "plural": false,
        "selections": [
          {
            "alias": null,
            "args": [
              {
                "kind": "Variable",
                "name": "id",
                "variableName": "id"
              }
            ],
            "concreteType": "GroupingDetailPage",
            "kind": "LinkedField",
            "name": "grouping",
            "plural": false,
            "selections": [
              {
                "alias": null,
                "args": null,
                "kind": "ScalarField",
                "name": "seatToastJoined",
                "storageKey": null
              },
              {
                "alias": null,
                "args": null,
                "concreteType": "Grouping",
                "kind": "LinkedField",
                "name": "grouping",
                "plural": false,
                "selections": [
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "id",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "title",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "viewerSeated",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "startDateText",
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": null,
                    "kind": "ScalarField",
                    "name": "startClockText",
                    "storageKey": null
                  }
                ],
                "storageKey": null
              }
            ],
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
    "argumentDefinitions": [
      (v0/*:: as any*/),
      (v1/*:: as any*/)
    ],
    "kind": "Fragment",
    "metadata": null,
    "name": "documentsSeatReceiptQuery",
    "selections": (v2/*:: as any*/),
    "type": "Query",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [
      (v1/*:: as any*/),
      (v0/*:: as any*/)
    ],
    "kind": "Operation",
    "name": "documentsSeatReceiptQuery",
    "selections": (v2/*:: as any*/)
  },
  "params": {
    "cacheID": "484835dcc4d41c447010eb2ad46659c6",
    "id": null,
    "metadata": {},
    "name": "documentsSeatReceiptQuery",
    "operationKind": "query",
    "text": "query documentsSeatReceiptQuery(\n  $slug: String!\n  $id: ID!\n) {\n  viewer {\n    guild(slug: $slug) {\n      grouping(id: $id) {\n        seatToastJoined\n        grouping {\n          id\n          title\n          viewerSeated\n          startDateText\n          startClockText\n        }\n      }\n    }\n  }\n}\n"
  }
};
})();

(node as any).hash = "b49525adce820f768d43b61cfbfe3a73";

export default node;
