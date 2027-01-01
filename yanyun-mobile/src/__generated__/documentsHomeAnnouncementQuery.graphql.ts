/**
 * @generated SignedSource<<2fa56021485a6013db10361c9e73bfa1>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type documentsHomeAnnouncementQuery$variables = Record<PropertyKey, never>;
export type documentsHomeAnnouncementQuery$data = {
  readonly platformAnnouncements: {
    readonly items: ReadonlyArray<{
      readonly body: string;
      readonly id: string;
      readonly title: string;
      readonly updatedAt: number;
    }>;
  };
};
export type documentsHomeAnnouncementQuery = {
  response: documentsHomeAnnouncementQuery$data;
  variables: documentsHomeAnnouncementQuery$variables;
};

const node: ConcreteRequest = (function(){
var v0 = [
  {
    "alias": null,
    "args": null,
    "concreteType": "PlatformAnnouncementFeed",
    "kind": "LinkedField",
    "name": "platformAnnouncements",
    "plural": false,
    "selections": [
      {
        "alias": null,
        "args": null,
        "concreteType": "PlatformAnnouncement",
        "kind": "LinkedField",
        "name": "items",
        "plural": true,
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
            "name": "body",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "updatedAt",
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
    "name": "documentsHomeAnnouncementQuery",
    "selections": (v0/*:: as any*/),
    "type": "Query",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [],
    "kind": "Operation",
    "name": "documentsHomeAnnouncementQuery",
    "selections": (v0/*:: as any*/)
  },
  "params": {
    "cacheID": "0f3bbef50ea5f882acd423ce2942ba1d",
    "id": null,
    "metadata": {},
    "name": "documentsHomeAnnouncementQuery",
    "operationKind": "query",
    "text": "query documentsHomeAnnouncementQuery {\n  platformAnnouncements {\n    items {\n      id\n      title\n      body\n      updatedAt\n    }\n  }\n}\n"
  }
};
})();

(node as any).hash = "534d5744f4cd1181555d410da7b5fd89";

export default node;
