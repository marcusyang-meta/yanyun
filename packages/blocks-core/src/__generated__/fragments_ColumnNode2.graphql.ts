/**
 * @generated SignedSource<<2085cd5b8f115431a23c6a17769ac2e2>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ReaderFragment } from 'relay-runtime';
import { FragmentRefs } from "relay-runtime";
export type fragments_ColumnNode2$data = {
  readonly children: ReadonlyArray<{
    readonly " $fragmentSpreads": FragmentRefs<"fragments_BlockLeafMatch">;
  }>;
  readonly gap: string;
  readonly " $fragmentType": "fragments_ColumnNode2";
};
export type fragments_ColumnNode2$key = {
  readonly " $data"?: fragments_ColumnNode2$data;
  readonly " $fragmentSpreads": FragmentRefs<"fragments_ColumnNode2">;
};

const node: ReaderFragment = {
  "argumentDefinitions": [],
  "kind": "Fragment",
  "metadata": null,
  "name": "fragments_ColumnNode2",
  "selections": [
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
  "type": "ColumnBlock",
  "abstractKey": null
};

(node as any).hash = "5c69840c9da1b61df19821b231e77fb0";

export default node;
