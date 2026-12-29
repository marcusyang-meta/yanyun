/**
 * @generated SignedSource<<ec8d5475046d4eb95529e2a3c6919443>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ReaderFragment } from 'relay-runtime';
import { FragmentRefs } from "relay-runtime";
export type fragments_WheelPickerBlock$data = {
  readonly fieldKey: string;
  readonly initialValue: string | null | undefined;
  readonly kind: string;
  readonly label: string;
  readonly visibleWhenField: string | null | undefined;
  readonly visibleWhenValues: ReadonlyArray<string>;
  readonly " $fragmentType": "fragments_WheelPickerBlock";
};
export type fragments_WheelPickerBlock$key = {
  readonly " $data"?: fragments_WheelPickerBlock$data;
  readonly " $fragmentSpreads": FragmentRefs<"fragments_WheelPickerBlock">;
};

const node: ReaderFragment = {
  "argumentDefinitions": [],
  "kind": "Fragment",
  "metadata": null,
  "name": "fragments_WheelPickerBlock",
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
      "name": "kind",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "initialValue",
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
  "type": "WheelPickerBlock",
  "abstractKey": null
};

(node as any).hash = "b2f03328ab5867afa3d7dc293a14356c";

export default node;
