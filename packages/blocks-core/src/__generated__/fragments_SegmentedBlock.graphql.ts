/**
 * @generated SignedSource<<b17b0331fc234a7490beb10f3725e1e9>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ReaderFragment } from 'relay-runtime';
import { FragmentRefs } from "relay-runtime";
export type fragments_SegmentedBlock$data = {
  readonly fieldKey: string;
  readonly initialValue: string | null | undefined;
  readonly label: string;
  readonly options: ReadonlyArray<{
    readonly label: string;
    readonly value: string;
  }>;
  readonly visibleWhenField: string | null | undefined;
  readonly visibleWhenValues: ReadonlyArray<string>;
  readonly " $fragmentType": "fragments_SegmentedBlock";
};
export type fragments_SegmentedBlock$key = {
  readonly " $data"?: fragments_SegmentedBlock$data;
  readonly " $fragmentSpreads": FragmentRefs<"fragments_SegmentedBlock">;
};

const node: ReaderFragment = (function(){
var v0 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "label",
  "storageKey": null
};
return {
  "argumentDefinitions": [],
  "kind": "Fragment",
  "metadata": null,
  "name": "fragments_SegmentedBlock",
  "selections": [
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "fieldKey",
      "storageKey": null
    },
    (v0/*:: as any*/),
    {
      "alias": null,
      "args": null,
      "concreteType": "FormOption",
      "kind": "LinkedField",
      "name": "options",
      "plural": true,
      "selections": [
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "value",
          "storageKey": null
        },
        (v0/*:: as any*/)
      ],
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
  "type": "SegmentedBlock",
  "abstractKey": null
};
})();

(node as any).hash = "09c425a520233476b0164605ab5139c5";

export default node;
