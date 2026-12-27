/**
 * @generated SignedSource<<5d0714884145b986bae46c29fc54be8d>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ReaderFragment } from 'relay-runtime';
import { FragmentRefs } from "relay-runtime";
export type fragments_RowNode2$data = {
  readonly align: string;
  readonly children: ReadonlyArray<{
    readonly " $fragmentSpreads": FragmentRefs<"fragments_BlockLeafMatch">;
  }>;
  readonly gap: string;
  readonly " $fragmentType": "fragments_RowNode2";
};
export type fragments_RowNode2$key = {
  readonly " $data"?: fragments_RowNode2$data;
  readonly " $fragmentSpreads": FragmentRefs<"fragments_RowNode2">;
};

const node: ReaderFragment = {
  "argumentDefinitions": [],
  "kind": "Fragment",
  "metadata": null,
  "name": "fragments_RowNode2",
  "selections": [
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "align",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "gap",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "concreteType": null,
      "kind": "LinkedField",
      "name": "children",
      "plural": true,
      "selections": [
        {
          "args": null,
          "kind": "FragmentSpread",
          "name": "fragments_BlockLeafMatch"
        }
      ],
      "storageKey": null
    }
  ],
  "type": "RowBlock",
  "abstractKey": null
};

(node as any).hash = "68b445034038dccce23f7c7d1dc58f54";

export default node;
