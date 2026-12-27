/**
 * @generated SignedSource<<48fe2844999619997653dfb26213fe15>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ReaderFragment } from 'relay-runtime';
import { FragmentRefs } from "relay-runtime";
export type fragments_AvatarBlock$data = {
  readonly avatarSize: string;
  readonly avatarUrl: string | null | undefined;
  readonly name: string;
  readonly " $fragmentType": "fragments_AvatarBlock";
};
export type fragments_AvatarBlock$key = {
  readonly " $data"?: fragments_AvatarBlock$data;
  readonly " $fragmentSpreads": FragmentRefs<"fragments_AvatarBlock">;
};

const node: ReaderFragment = {
  "argumentDefinitions": [],
  "kind": "Fragment",
  "metadata": null,
  "name": "fragments_AvatarBlock",
  "selections": [
    {
      "alias": "avatarUrl",
      "args": null,
      "kind": "ScalarField",
      "name": "url",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "name",
      "storageKey": null
    },
    {
      "alias": "avatarSize",
      "args": null,
      "kind": "ScalarField",
      "name": "size",
      "storageKey": null
    }
  ],
  "type": "AvatarBlock",
  "abstractKey": null
};

(node as any).hash = "b0a2ebcf36f42f1c4016522d729feba7";

export default node;
