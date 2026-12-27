/**
 * @generated SignedSource<<994bf1ced290b1efeff2e34238bbd6e4>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ReaderFragment } from 'relay-runtime';
import { FragmentRefs } from "relay-runtime";
export type fragments_GroupingCardBlock$data = {
  readonly action: {
    readonly " $fragmentSpreads": FragmentRefs<"fragments_BlockAction">;
  } | null | undefined;
  readonly badgeText: string;
  readonly cardTitle: string;
  readonly dungeonName: string | null | undefined;
  readonly groupingId: string;
  readonly joinAction: {
    readonly " $fragmentSpreads": FragmentRefs<"fragments_BlockAction">;
  } | null | undefined;
  readonly leaveAction: {
    readonly " $fragmentSpreads": FragmentRefs<"fragments_BlockAction">;
  } | null | undefined;
  readonly maxSlots: number;
  readonly occupiedCount: number;
  readonly peopleText: string;
  readonly proxyAction: {
    readonly " $fragmentSpreads": FragmentRefs<"fragments_BlockAction">;
  } | null | undefined;
  readonly statusText: string;
  readonly timeText: string;
  readonly " $fragmentType": "fragments_GroupingCardBlock";
};
export type fragments_GroupingCardBlock$key = {
  readonly " $data"?: fragments_GroupingCardBlock$data;
  readonly " $fragmentSpreads": FragmentRefs<"fragments_GroupingCardBlock">;
};

const node: ReaderFragment = (function(){
var v0 = [
  {
    "args": null,
    "kind": "FragmentSpread",
    "name": "fragments_BlockAction"
  }
];
return {
  "argumentDefinitions": [],
  "kind": "Fragment",
  "metadata": null,
  "name": "fragments_GroupingCardBlock",
  "selections": [
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "groupingId",
      "storageKey": null
    },
    {
      "alias": "cardTitle",
      "args": null,
      "kind": "ScalarField",
      "name": "title",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "badgeText",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "timeText",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "dungeonName",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "peopleText",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "statusText",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "occupiedCount",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "maxSlots",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "concreteType": null,
      "kind": "LinkedField",
      "name": "action",
      "plural": false,
      "selections": (v0/*:: as any*/),
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "concreteType": null,
      "kind": "LinkedField",
      "name": "joinAction",
      "plural": false,
      "selections": (v0/*:: as any*/),
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "concreteType": null,
      "kind": "LinkedField",
      "name": "leaveAction",
      "plural": false,
      "selections": (v0/*:: as any*/),
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "concreteType": null,
      "kind": "LinkedField",
      "name": "proxyAction",
      "plural": false,
      "selections": (v0/*:: as any*/),
      "storageKey": null
    }
  ],
  "type": "GroupingCardBlock",
  "abstractKey": null
};
})();

(node as any).hash = "53aae874e562e92de2cb0d094b6f07d6";

export default node;
