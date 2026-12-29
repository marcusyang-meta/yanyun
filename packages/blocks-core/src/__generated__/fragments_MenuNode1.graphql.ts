/**
 * @generated SignedSource<<7c82428707a300fc3717e286363f6527>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ReaderFragment } from 'relay-runtime';
import { FragmentRefs } from "relay-runtime";
export type fragments_MenuNode1$data = {
  readonly children: ReadonlyArray<{
    readonly " $fragmentSpreads": FragmentRefs<"fragments_BlockNode2Match">;
  }>;
  readonly label: string;
  readonly " $fragmentType": "fragments_MenuNode1";
};
export type fragments_MenuNode1$key = {
  readonly " $data"?: fragments_MenuNode1$data;
  readonly " $fragmentSpreads": FragmentRefs<"fragments_MenuNode1">;
};

const node: ReaderFragment = {
  "argumentDefinitions": [],
  "kind": "Fragment",
  "metadata": null,
  "name": "fragments_MenuNode1",
  "selections": [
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
  "type": "MenuBlock",
  "abstractKey": null
};

(node as any).hash = "6f56d4de7bebb82863ea79ad1382ca38";

export default node;
