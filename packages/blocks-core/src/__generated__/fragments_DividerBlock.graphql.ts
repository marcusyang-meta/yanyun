/**
 * @generated SignedSource<<98840325d9e878fb4384f98c264f5192>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ReaderFragment } from 'relay-runtime';
import { FragmentRefs } from "relay-runtime";
export type fragments_DividerBlock$data = {
  readonly __typename: "DividerBlock";
  readonly " $fragmentType": "fragments_DividerBlock";
};
export type fragments_DividerBlock$key = {
  readonly " $data"?: fragments_DividerBlock$data;
  readonly " $fragmentSpreads": FragmentRefs<"fragments_DividerBlock">;
};

const node: ReaderFragment = {
  "argumentDefinitions": [],
  "kind": "Fragment",
  "metadata": null,
  "name": "fragments_DividerBlock",
  "selections": [
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "__typename",
      "storageKey": null
    }
  ],
  "type": "DividerBlock",
  "abstractKey": null
};

(node as any).hash = "0a9c9a09b7c3433fa9ac4585c4146919";

export default node;
