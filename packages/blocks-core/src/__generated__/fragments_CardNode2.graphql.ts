/**
 * @generated SignedSource<<ca24a8e27416777f97dcfcf87f167bc3>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ReaderFragment } from 'relay-runtime';
import { FragmentRefs } from "relay-runtime";
export type fragments_CardNode2$data = {
  readonly children: ReadonlyArray<{
    readonly " $fragmentSpreads": FragmentRefs<"fragments_BlockLeafMatch">;
  }>;
  readonly title: string | null | undefined;
  readonly variant: string;
  readonly " $fragmentType": "fragments_CardNode2";
};
export type fragments_CardNode2$key = {
  readonly " $data"?: fragments_CardNode2$data;
  readonly " $fragmentSpreads": FragmentRefs<"fragments_CardNode2">;
};

const node: ReaderFragment = {
  "argumentDefinitions": [],
  "kind": "Fragment",
  "metadata": null,
  "name": "fragments_CardNode2",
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
          "name": "fragments_BlockLeafMatch"
        }
      ],
      "storageKey": null
    }
  ],
  "type": "CardBlock",
  "abstractKey": null
};

(node as any).hash = "cb66af4343732c4bee646f4c996c5e55";

export default node;
