/**
 * @generated SignedSource<<fa91f31e0d7e8c3404f6ec2c52991aac>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ReaderFragment } from 'relay-runtime';
import { FragmentRefs } from "relay-runtime";
export type fragments_KeyValueBlock$data = {
  readonly label: string;
  readonly value: string;
  readonly " $fragmentType": "fragments_KeyValueBlock";
};
export type fragments_KeyValueBlock$key = {
  readonly " $data"?: fragments_KeyValueBlock$data;
  readonly " $fragmentSpreads": FragmentRefs<"fragments_KeyValueBlock">;
};

const node: ReaderFragment = {
  "argumentDefinitions": [],
  "kind": "Fragment",
  "metadata": null,
  "name": "fragments_KeyValueBlock",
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
      "kind": "ScalarField",
      "name": "value",
      "storageKey": null
    }
  ],
  "type": "KeyValueBlock",
  "abstractKey": null
};

(node as any).hash = "c09e3c0c9805e8ed460fa46030eee103";

export default node;
