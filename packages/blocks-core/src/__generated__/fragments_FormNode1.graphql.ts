/**
 * @generated SignedSource<<4a2e8614650ed36a928473ec83463b81>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ReaderFragment } from 'relay-runtime';
import { FragmentRefs } from "relay-runtime";
export type fragments_FormNode1$data = {
  readonly cancelLabel: string;
  readonly children: ReadonlyArray<{
    readonly fieldKey?: string;
    readonly initialOn?: boolean;
    readonly initialValue?: string | null | undefined;
    readonly kind?: string;
    readonly required?: boolean;
    readonly requiredMessage?: string | null | undefined;
    readonly " $fragmentSpreads": FragmentRefs<"fragments_BlockNode2Match">;
  }>;
  readonly formId: string;
  readonly submitLabel: string;
  readonly title: string | null | undefined;
  readonly " $fragmentType": "fragments_FormNode1";
};
export type fragments_FormNode1$key = {
  readonly " $data"?: fragments_FormNode1$data;
  readonly " $fragmentSpreads": FragmentRefs<"fragments_FormNode1">;
};

const node: ReaderFragment = (function(){
var v0 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "fieldKey",
  "storageKey": null
},
v1 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "initialValue",
  "storageKey": null
},
v2 = [
  (v0/*:: as any*/),
  (v1/*:: as any*/),
  {
    "alias": null,
    "args": null,
    "kind": "ScalarField",
    "name": "required",
    "storageKey": null
  },
  {
    "alias": null,
    "args": null,
    "kind": "ScalarField",
    "name": "requiredMessage",
    "storageKey": null
  }
];
return {
  "argumentDefinitions": [],
  "kind": "Fragment",
  "metadata": null,
  "name": "fragments_FormNode1",
  "selections": [
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "formId",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "title",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "submitLabel",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "cancelLabel",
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
        },
        {
          "kind": "InlineFragment",
          "selections": (v2/*:: as any*/),
          "type": "TextInputBlock",
          "abstractKey": null
        },
        {
          "kind": "InlineFragment",
          "selections": [
            (v0/*:: as any*/),
            (v1/*:: as any*/)
          ],
          "type": "SegmentedBlock",
          "abstractKey": null
        },
        {
          "kind": "InlineFragment",
          "selections": (v2/*:: as any*/),
          "type": "SelectBlock",
          "abstractKey": null
        },
        {
          "kind": "InlineFragment",
          "selections": [
            (v0/*:: as any*/),
            {
              "alias": null,
              "args": null,
              "kind": "ScalarField",
              "name": "initialOn",
              "storageKey": null
            }
          ],
          "type": "ToggleBlock",
          "abstractKey": null
        },
        {
          "kind": "InlineFragment",
          "selections": [
            (v0/*:: as any*/),
            {
              "alias": null,
              "args": null,
              "kind": "ScalarField",
              "name": "kind",
              "storageKey": null
            },
            (v1/*:: as any*/)
          ],
          "type": "WheelPickerBlock",
          "abstractKey": null
        }
      ],
      "storageKey": null
    }
  ],
  "type": "FormBlock",
  "abstractKey": null
};
})();

(node as any).hash = "cd64bc5fa9538c231aeaae08669bc39e";

export default node;
