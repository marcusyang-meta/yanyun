/**
 * @generated SignedSource<<890bb2ab7054da1d3164567b6dc8c5c6>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ReaderFragment } from 'relay-runtime';
import { FragmentRefs } from "relay-runtime";
export type fragments_TextInputBlock$data = {
  readonly fieldKey: string;
  readonly initialValue: string | null | undefined;
  readonly label: string;
  readonly placeholder: string | null | undefined;
  readonly required: boolean;
  readonly requiredMessage: string | null | undefined;
  readonly visibleWhenField: string | null | undefined;
  readonly visibleWhenValues: ReadonlyArray<string>;
  readonly " $fragmentType": "fragments_TextInputBlock";
};
export type fragments_TextInputBlock$key = {
  readonly " $data"?: fragments_TextInputBlock$data;
  readonly " $fragmentSpreads": FragmentRefs<"fragments_TextInputBlock">;
};

const node: ReaderFragment = {
  "argumentDefinitions": [],
  "kind": "Fragment",
  "metadata": null,
  "name": "fragments_TextInputBlock",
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
      "name": "placeholder",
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
  "type": "TextInputBlock",
  "abstractKey": null
};

(node as any).hash = "1ffd95d09e7bc3cec97ba690288df0fe";

export default node;
