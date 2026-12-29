/**
 * @generated SignedSource<<9adf78e03b9e81897749678d1f4b9c9f>>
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
  readonly clockText: string;
  readonly dateText: string;
  readonly dungeonName: string | null | undefined;
  readonly fullLabel: string | null | undefined;
  readonly groupingId: string;
  readonly joinAction: {
    readonly " $fragmentSpreads": FragmentRefs<"fragments_BlockAction">;
  } | null | undefined;
  readonly joinLabel: string | null | undefined;
  readonly leaderText: string | null | undefined;
  readonly leaveAction: {
    readonly " $fragmentSpreads": FragmentRefs<"fragments_BlockAction">;
  } | null | undefined;
  readonly leaveLabel: string | null | undefined;
  readonly maxSlots: number;
  readonly occupiedCount: number;
  readonly peopleText: string;
  readonly proxyAction: {
    readonly " $fragmentSpreads": FragmentRefs<"fragments_BlockAction">;
  } | null | undefined;
  readonly proxyLabel: string | null | undefined;
  readonly seatedNicknames: ReadonlyArray<string>;
  readonly seatsLeftText: string;
  readonly statusText: string;
  readonly timeText: string;
  readonly undatedText: string;
  readonly weekdayText: string;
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
      "kind": "ScalarField",
      "name": "weekdayText",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "clockText",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "dateText",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "undatedText",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "leaderText",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "seatedNicknames",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "seatsLeftText",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "joinLabel",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "proxyLabel",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "leaveLabel",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "fullLabel",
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

(node as any).hash = "2ef7d9e827b01fd2de8515c6e3c6fbef";

export default node;
