/**
 * @generated SignedSource<<7b9c78891436daaaef15f519454c9bc9>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { NormalizationSplitOperation } from 'relay-runtime';


const node: NormalizationSplitOperation = {
  "kind": "SplitOperation",
  "metadata": {},
  "name": "fragments_AvatarBlock$normalization",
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
  ]
};

(node as any).hash = "b0a2ebcf36f42f1c4016522d729feba7";

export default node;
