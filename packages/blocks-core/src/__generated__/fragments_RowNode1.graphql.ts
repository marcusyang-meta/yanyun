/**
 * @generated SignedSource<<77d795e177665a221e7fb0cac2d2c7aa>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ReaderFragment } from 'relay-runtime';
import { FragmentRefs } from "relay-runtime";
export type fragments_RowNode1$data = {
  readonly align: string;
  readonly children: ReadonlyArray<{
    readonly " $fragmentSpreads": FragmentRefs<"fragments_BlockNode2Match">;
  }>;
  readonly gap: string;
  readonly " $fragmentType": "fragments_RowNode1";
};
export type fragments_RowNode1$key = {
  readonly " $data"?: fragments_RowNode1$data;
  readonly " $fragmentSpreads": FragmentRefs<"fragments_RowNode1">;
};

const node: ReaderFragment = {
  "argumentDefinitions": [],
  "kind": "Fragment",
  "metadata": null,
  "name": "fragments_RowNode1",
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
          "name": "fragments_BlockNode2Match"
        }
      ],
      "storageKey": null
    }
  ],
  "type": "RowBlock",
  "abstractKey": null
};

(node as any).hash = "2c976af90082931644e6d9b7461596e7";

export default node;
