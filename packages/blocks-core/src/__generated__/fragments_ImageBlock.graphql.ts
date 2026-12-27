/**
 * @generated SignedSource<<0423acf9a72161a41bc4be329787c98c>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ReaderFragment } from 'relay-runtime';
import { FragmentRefs } from "relay-runtime";
export type fragments_ImageBlock$data = {
  readonly alt: string | null | undefined;
  readonly aspect: string;
  readonly url: string;
  readonly " $fragmentType": "fragments_ImageBlock";
};
export type fragments_ImageBlock$key = {
  readonly " $data"?: fragments_ImageBlock$data;
  readonly " $fragmentSpreads": FragmentRefs<"fragments_ImageBlock">;
};

const node: ReaderFragment = {
  "argumentDefinitions": [],
  "kind": "Fragment",
  "metadata": null,
  "name": "fragments_ImageBlock",
  "selections": [
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "url",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "alt",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "aspect",
      "storageKey": null
    }
  ],
  "type": "ImageBlock",
  "abstractKey": null
};

(node as any).hash = "51a393f5d72021f2926e885db2c36178";

export default node;
