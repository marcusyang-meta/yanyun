/**
 * @generated SignedSource<<72cca90acb9182fbef4a0fc598009ec2>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ReaderFragment } from 'relay-runtime';
import { FragmentRefs } from "relay-runtime";
export type fragments_MenuNode2$data = {
  readonly children: ReadonlyArray<{
    readonly " $fragmentSpreads": FragmentRefs<"fragments_BlockLeafMatch">;
  }>;
  readonly label: string;
  readonly " $fragmentType": "fragments_MenuNode2";
};
export type fragments_MenuNode2$key = {
  readonly " $data"?: fragments_MenuNode2$data;
  readonly " $fragmentSpreads": FragmentRefs<"fragments_MenuNode2">;
};

const node: ReaderFragment = {
  "argumentDefinitions": [],
  "kind": "Fragment",
  "metadata": null,
  "name": "fragments_MenuNode2",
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
          "name": "fragments_BlockLeafMatch"
        }
      ],
      "storageKey": null
    }
  ],
  "type": "MenuBlock",
  "abstractKey": null
};

(node as any).hash = "3de0ed8573617ab8e4374a8308660138";

export default node;
