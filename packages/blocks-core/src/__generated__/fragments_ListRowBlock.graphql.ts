/**
 * @generated SignedSource<<5c22005f40aae5b85720553526be89de>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ReaderFragment } from 'relay-runtime';
import { FragmentRefs } from "relay-runtime";
export type fragments_ListRowBlock$data = {
  readonly action: {
    readonly " $fragmentSpreads": FragmentRefs<"fragments_BlockAction">;
  } | null | undefined;
  readonly rowTitle: string;
  readonly rowValue: string | null | undefined;
  readonly subtitle: string | null | undefined;
  readonly " $fragmentType": "fragments_ListRowBlock";
};
export type fragments_ListRowBlock$key = {
  readonly " $data"?: fragments_ListRowBlock$data;
  readonly " $fragmentSpreads": FragmentRefs<"fragments_ListRowBlock">;
};

const node: ReaderFragment = {
  "argumentDefinitions": [],
  "kind": "Fragment",
  "metadata": null,
  "name": "fragments_ListRowBlock",
  "selections": [
    {
      "alias": "rowTitle",
      "args": null,
      "kind": "ScalarField",
      "name": "title",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "subtitle",
      "storageKey": null
    },
    {
      "alias": "rowValue",
      "args": null,
      "kind": "ScalarField",
      "name": "value",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "concreteType": null,
      "kind": "LinkedField",
      "name": "action",
      "plural": false,
      "selections": [
        {
          "args": null,
          "kind": "FragmentSpread",
          "name": "fragments_BlockAction"
        }
      ],
      "storageKey": null
    }
  ],
  "type": "ListRowBlock",
  "abstractKey": null
};

(node as any).hash = "fbc24a3e2c33b4f8e8e3ff6056bec6f9";

export default node;
