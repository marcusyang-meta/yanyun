/**
 * @generated SignedSource<<222a5e77b777b77a14295163b272a128>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type documentsLobbyCatalogQuery$variables = Record<PropertyKey, never>;
export type documentsLobbyCatalogQuery$data = {
  readonly dexPage: {
    readonly current: ReadonlyArray<{
      readonly id: string;
      readonly name: string;
      readonly size: number;
    }>;
    readonly past: ReadonlyArray<{
      readonly id: string;
      readonly name: string;
      readonly size: number;
    }>;
  };
  readonly lobbyForm: {
    readonly formCancelLabel: string;
    readonly formCapacityTemplate: string;
    readonly formDungeonLabel: string;
    readonly formDungeonNoneLabel: string;
    readonly formHintDungeonTemplate: string;
    readonly formHintExplore: string;
    readonly formHintRace: string;
    readonly formHintTalent: string;
    readonly formSizeLabel: string;
    readonly formSizeOptionTemplate: string;
    readonly formTitleTemplate: string;
    readonly formTypeExploreLabel: string;
    readonly formTypeLabel: string;
    readonly formTypeRaceLabel: string;
    readonly formTypeTalentLabel: string;
    readonly typeShortCoopExplore: string;
    readonly typeShortRace: string;
    readonly typeShortTalent: string;
  };
};
export type documentsLobbyCatalogQuery = {
  response: documentsLobbyCatalogQuery$data;
  variables: documentsLobbyCatalogQuery$variables;
};

const node: ConcreteRequest = (function(){
var v0 = [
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
    "name": "name",
    "storageKey": null
  },
  {
    "alias": null,
    "args": null,
    "kind": "ScalarField",
    "name": "size",
    "storageKey": null
  }
],
v1 = [
  {
    "alias": null,
    "args": null,
    "concreteType": "LobbyForm",
    "kind": "LinkedField",
    "name": "lobbyForm",
    "plural": false,
    "selections": [
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "formTypeLabel",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "formTypeTalentLabel",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "formTypeRaceLabel",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "formTypeExploreLabel",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "formDungeonLabel",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "formDungeonNoneLabel",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "formSizeLabel",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "formSizeOptionTemplate",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "formCapacityTemplate",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "formCancelLabel",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "formTitleTemplate",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "typeShortTalent",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "typeShortRace",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "typeShortCoopExplore",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "formHintTalent",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "formHintRace",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "formHintExplore",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "formHintDungeonTemplate",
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
        "concreteType": "Dungeon",
        "kind": "LinkedField",
        "name": "current",
        "plural": true,
        "selections": (v0/*:: as any*/),
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "concreteType": "Dungeon",
        "kind": "LinkedField",
        "name": "past",
        "plural": true,
        "selections": (v0/*:: as any*/),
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
    "name": "documentsLobbyCatalogQuery",
    "selections": (v1/*:: as any*/),
    "type": "Query",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [],
    "kind": "Operation",
    "name": "documentsLobbyCatalogQuery",
    "selections": (v1/*:: as any*/)
  },
  "params": {
    "cacheID": "3b2f71daee8fbb7388c85d98194cbbc5",
    "id": null,
    "metadata": {},
    "name": "documentsLobbyCatalogQuery",
    "operationKind": "query",
    "text": "query documentsLobbyCatalogQuery {\n  lobbyForm {\n    formTypeLabel\n    formTypeTalentLabel\n    formTypeRaceLabel\n    formTypeExploreLabel\n    formDungeonLabel\n    formDungeonNoneLabel\n    formSizeLabel\n    formSizeOptionTemplate\n    formCapacityTemplate\n    formCancelLabel\n    formTitleTemplate\n    typeShortTalent\n    typeShortRace\n    typeShortCoopExplore\n    formHintTalent\n    formHintRace\n    formHintExplore\n    formHintDungeonTemplate\n  }\n  dexPage {\n    current {\n      id\n      name\n      size\n    }\n    past {\n      id\n      name\n      size\n    }\n  }\n}\n"
  }
};
})();

(node as any).hash = "dd7e6691b505c93cce789874a4c9adaa";

export default node;
