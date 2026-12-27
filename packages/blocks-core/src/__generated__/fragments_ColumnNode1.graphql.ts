/**
 * @generated SignedSource<<3c89016294cfaa70916fe164793f1c69>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ReaderFragment } from 'relay-runtime';
import { FragmentRefs } from "relay-runtime";
export type fragments_ColumnNode1$data = {
  readonly children: ReadonlyArray<{
    readonly " $fragmentSpreads": FragmentRefs<"fragments_BlockNode2Match">;
  }>;
  readonly gap: string;
  readonly " $fragmentType": "fragments_ColumnNode1";
};
export type fragments_ColumnNode1$key = {
  readonly " $data"?: fragments_ColumnNode1$data;
  readonly " $fragmentSpreads": FragmentRefs<"fragments_ColumnNode1">;
};

const node: ReaderFragment = {
  "argumentDefinitions": [],
  "kind": "Fragment",
  "metadata": null,
  "name": "fragments_ColumnNode1",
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
          "name": "fragments_BlockNode2Match"
        }
      ],
      "storageKey": null
    }
  ],
  "type": "ColumnBlock",
  "abstractKey": null
};

(node as any).hash = "9056bdeb512a9d2b2a6b2b040a931eb4";

export default node;
