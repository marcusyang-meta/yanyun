/**
 * @generated SignedSource<<72219cd481b1ed65a6e257a10c635b6a>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
export type documentsTiaolvTextQuery$variables = Record<PropertyKey, never>;
export type documentsTiaolvTextQuery$data = {
  readonly tiaolvPage: {
    readonly innerSkills: ReadonlyArray<string>;
    readonly suits: ReadonlyArray<string>;
    readonly tlBowLabel: string;
    readonly tlCalcLabel: string;
    readonly tlCalculatingLabel: string;
    readonly tlColAttrLabel: string;
    readonly tlColBaseLabel: string;
    readonly tlColFinalLabel: string;
    readonly tlColPanelLabel: string;
    readonly tlInnerSkillPlaceholder: string;
    readonly tlInnerSkillTemplate: string;
    readonly tlIntroText: string;
    readonly tlNoneLabel: string;
    readonly tlSectWuxue: ReadonlyArray<{
      readonly sectSlug: string;
      readonly wuxue: string;
    }>;
    readonly tlSuitLabel: string;
    readonly tlSuitOptions: ReadonlyArray<{
      readonly id: string;
      readonly isDefault: boolean;
      readonly label: string;
    }>;
    readonly tlToastFailedText: string;
    readonly tlToastFailedWithTemplate: string;
    readonly tlTuneAreaLabel: string;
    readonly tlWukuCommonLabel: string;
    readonly tlWukuLabel: string;
    readonly tlWukuSelfLabel: string;
    readonly tlWuxueLabel: string;
  };
};
export type documentsTiaolvTextQuery = {
  response: documentsTiaolvTextQuery$data;
  variables: documentsTiaolvTextQuery$variables;
};

const node: ConcreteRequest = (function(){
var v0 = [
  {
    "alias": null,
    "args": null,
    "concreteType": "TiaolvPage",
    "kind": "LinkedField",
    "name": "tiaolvPage",
    "plural": false,
    "selections": [
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "tlIntroText",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "tlInnerSkillTemplate",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "tlInnerSkillPlaceholder",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "tlWuxueLabel",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "tlWukuLabel",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "tlWukuSelfLabel",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "tlWukuCommonLabel",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "tlSuitLabel",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "tlBowLabel",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "tlNoneLabel",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "tlTuneAreaLabel",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "tlCalcLabel",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "tlCalculatingLabel",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "tlToastFailedText",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "tlToastFailedWithTemplate",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "tlColAttrLabel",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "tlColBaseLabel",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "tlColPanelLabel",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "tlColFinalLabel",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "concreteType": "TiaolvVocabOption",
        "kind": "LinkedField",
        "name": "tlSuitOptions",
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
            "name": "label",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "isDefault",
            "storageKey": null
          }
        ],
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "concreteType": "TiaolvSectWuxue",
        "kind": "LinkedField",
        "name": "tlSectWuxue",
        "plural": true,
        "selections": [
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "sectSlug",
            "storageKey": null
          },
          {
            "alias": null,
            "args": null,
            "kind": "ScalarField",
            "name": "wuxue",
            "storageKey": null
          }
        ],
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "suits",
        "storageKey": null
      },
      {
        "alias": null,
        "args": null,
        "kind": "ScalarField",
        "name": "innerSkills",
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
    "name": "documentsTiaolvTextQuery",
    "selections": (v0/*:: as any*/),
    "type": "Query",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [],
    "kind": "Operation",
    "name": "documentsTiaolvTextQuery",
    "selections": (v0/*:: as any*/)
  },
  "params": {
    "cacheID": "91d90714876135d8019794ee08bb0bc8",
    "id": null,
    "metadata": {},
    "name": "documentsTiaolvTextQuery",
    "operationKind": "query",
    "text": "query documentsTiaolvTextQuery {\n  tiaolvPage {\n    tlIntroText\n    tlInnerSkillTemplate\n    tlInnerSkillPlaceholder\n    tlWuxueLabel\n    tlWukuLabel\n    tlWukuSelfLabel\n    tlWukuCommonLabel\n    tlSuitLabel\n    tlBowLabel\n    tlNoneLabel\n    tlTuneAreaLabel\n    tlCalcLabel\n    tlCalculatingLabel\n    tlToastFailedText\n    tlToastFailedWithTemplate\n    tlColAttrLabel\n    tlColBaseLabel\n    tlColPanelLabel\n    tlColFinalLabel\n    tlSuitOptions {\n      id\n      label\n      isDefault\n    }\n    tlSectWuxue {\n      sectSlug\n      wuxue\n    }\n    suits\n    innerSkills\n  }\n}\n"
  }
};
})();

(node as any).hash = "b9eeb53a0d49d8d80bb88c217654ae20";

export default node;
