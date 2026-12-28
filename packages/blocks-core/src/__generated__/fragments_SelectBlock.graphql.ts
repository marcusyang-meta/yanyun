/**
 * @generated SignedSource<<b39a0d79ebc21173a423671a11ec161c>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ReaderFragment } from 'relay-runtime';
import { FragmentRefs } from "relay-runtime";
export type fragments_SelectBlock$data = {
  readonly fieldKey: string;
  readonly initialValue: string | null | undefined;
  readonly label: string;
  readonly options: ReadonlyArray<{
    readonly label: string;
    readonly value: string;
  }>;
  readonly required: boolean;
  readonly requiredMessage: string | null | undefined;
  readonly visibleWhenField: string | null | undefined;
  readonly visibleWhenValues: ReadonlyArray<string>;
  readonly " $fragmentType": "fragments_SelectBlock";
};
export type fragments_SelectBlock$key = {
  readonly " $data"?: fragments_SelectBlock$data;
  readonly " $fragmentSpreads": FragmentRefs<"fragments_SelectBlock">;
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
  "name": "fragments_SelectBlock",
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
      "name": "required",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "requiredMessage",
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
  "type": "SelectBlock",
  "abstractKey": null
};
})();

(node as any).hash = "62d06d6fcbd896ccf11b986292eb8897";

export default node;
