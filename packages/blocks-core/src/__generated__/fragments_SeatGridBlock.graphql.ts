/**
 * @generated SignedSource<<d42c53be02f2524f0fbdba3b447e6803>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ReaderFragment } from 'relay-runtime';
import { FragmentRefs } from "relay-runtime";
export type fragments_SeatGridBlock$data = {
  readonly emptyInviteTemplate: string | null | undefined;
  readonly emptyJoinLabel: string | null | undefined;
  readonly emptyLabel: string | null | undefined;
  readonly leaderLabel: string | null | undefined;
  readonly seats: ReadonlyArray<{
    readonly action: {
      readonly " $fragmentSpreads": FragmentRefs<"fragments_BlockAction">;
    } | null | undefined;
    readonly healer: boolean;
    readonly index: number;
    readonly isLeader: boolean;
    readonly nickname: string | null | undefined;
    readonly occupied: boolean;
    readonly role: string | null | undefined;
    readonly weapon: string | null | undefined;
  }>;
  readonly " $fragmentType": "fragments_SeatGridBlock";
};
export type fragments_SeatGridBlock$key = {
  readonly " $data"?: fragments_SeatGridBlock$data;
  readonly " $fragmentSpreads": FragmentRefs<"fragments_SeatGridBlock">;
};

const node: ReaderFragment = {
  "argumentDefinitions": [],
  "kind": "Fragment",
  "metadata": null,
  "name": "fragments_SeatGridBlock",
  "selections": [
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "emptyJoinLabel",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "emptyLabel",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "emptyInviteTemplate",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "leaderLabel",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "concreteType": "SeatEntry",
      "kind": "LinkedField",
      "name": "seats",
      "plural": true,
      "selections": [
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "index",
          "storageKey": null
        },
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "occupied",
          "storageKey": null
        },
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "nickname",
          "storageKey": null
        },
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "weapon",
          "storageKey": null
        },
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "role",
          "storageKey": null
        },
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "healer",
          "storageKey": null
        },
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "isLeader",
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
      "storageKey": null
    }
  ],
  "type": "SeatGridBlock",
  "abstractKey": null
};

(node as any).hash = "59c911bb4516c8da77ec5514b64df9be";

export default node;
