/**
 * @generated SignedSource<<57bd52421361f0789a3412afbe136dfe>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ReaderFragment } from 'relay-runtime';
import { FragmentRefs } from "relay-runtime";
export type fragments_CardNode1$data = {
  readonly children: ReadonlyArray<{
    readonly " $fragmentSpreads": FragmentRefs<"fragments_BlockNode2Match">;
  }>;
  readonly title: string | null | undefined;
  readonly variant: string;
  readonly " $fragmentType": "fragments_CardNode1";
};
export type fragments_CardNode1$key = {
  readonly " $data"?: fragments_CardNode1$data;
  readonly " $fragmentSpreads": FragmentRefs<"fragments_CardNode1">;
};

const node: ReaderFragment = {
  "argumentDefinitions": [],
  "kind": "Fragment",
  "metadata": null,
  "name": "fragments_CardNode1",
  "selections": [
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
      "name": "variant",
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
  "type": "CardBlock",
  "abstractKey": null
};

(node as any).hash = "0fbd3ea6222bdea161d1dda1b75145e5";

export default node;
