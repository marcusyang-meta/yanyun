/**
 * @generated SignedSource<<eb22de818f78c10c9ff27eea7474656c>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ReaderFragment } from 'relay-runtime';
import { FragmentRefs } from "relay-runtime";
export type fragments_ToggleBlock$data = {
  readonly fieldKey: string;
  readonly hint: string | null | undefined;
  readonly initialOn: boolean;
  readonly label: string;
  readonly visibleWhenField: string | null | undefined;
  readonly visibleWhenValues: ReadonlyArray<string>;
  readonly " $fragmentType": "fragments_ToggleBlock";
};
export type fragments_ToggleBlock$key = {
  readonly " $data"?: fragments_ToggleBlock$data;
  readonly " $fragmentSpreads": FragmentRefs<"fragments_ToggleBlock">;
};

const node: ReaderFragment = {
  "argumentDefinitions": [],
  "kind": "Fragment",
  "metadata": null,
  "name": "fragments_ToggleBlock",
  "selections": [
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "fieldKey",
      "storageKey": null
    },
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
      "name": "hint",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "initialOn",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "visibleWhenField",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "visibleWhenValues",
      "storageKey": null
    }
  ],
  "type": "ToggleBlock",
  "abstractKey": null
};

(node as any).hash = "123081fdd3f58ef6507e789128fc5256";

export default node;
