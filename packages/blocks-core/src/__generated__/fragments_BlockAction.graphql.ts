/**
 * @generated SignedSource<<73aaabe35080f851f251421719154057>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ReaderFragment } from 'relay-runtime';
import { FragmentRefs } from "relay-runtime";
export type fragments_BlockAction$data = {
  readonly __typename: "ApplyTemplateAction";
  readonly templateId: string;
  readonly " $fragmentType": "fragments_BlockAction";
} | {
  readonly __typename: "CloseDialogAction";
  readonly actionType: string;
  readonly " $fragmentType": "fragments_BlockAction";
} | {
  readonly __typename: "CompleteAction";
  readonly cancelLabel: string;
  readonly confirmMessage: string;
  readonly confirmTitle: string;
  readonly groupingId: string;
  readonly okLabel: string;
  readonly " $fragmentType": "fragments_BlockAction";
} | {
  readonly __typename: "CopyTextAction";
  readonly text: string;
  readonly " $fragmentType": "fragments_BlockAction";
} | {
  readonly __typename: "DisbandAction";
  readonly cancelLabel: string;
  readonly confirmMessage: string;
  readonly confirmTitle: string;
  readonly groupingId: string;
  readonly okLabel: string;
  readonly " $fragmentType": "fragments_BlockAction";
} | {
  readonly __typename: "EditAction";
  readonly groupingId: string;
  readonly " $fragmentType": "fragments_BlockAction";
} | {
  readonly __typename: "JoinAction";
  readonly defaultWeapon: string | null | undefined;
  readonly groupingId: string;
  readonly seatIndex: number;
  readonly " $fragmentType": "fragments_BlockAction";
} | {
  readonly __typename: "LeaveAction";
  readonly cancelLabel: string;
  readonly confirmMessage: string;
  readonly confirmTitle: string;
  readonly groupingId: string;
  readonly okLabel: string;
  readonly uid: string;
  readonly " $fragmentType": "fragments_BlockAction";
} | {
  readonly __typename: "LocalStateAction";
  readonly key: string;
  readonly value: string;
  readonly " $fragmentType": "fragments_BlockAction";
} | {
  readonly __typename: "NavigateAction";
  readonly groupingId: string;
  readonly name: string;
  readonly nick: string;
  readonly slug: string;
  readonly " $fragmentType": "fragments_BlockAction";
} | {
  readonly __typename: "NavigateRouteAction";
  readonly id: string | null | undefined;
  readonly route: string;
  readonly routeSlug: string | null | undefined;
  readonly " $fragmentType": "fragments_BlockAction";
} | {
  readonly __typename: "OpenDialogAction";
  readonly dialogId: string;
  readonly title: string | null | undefined;
  readonly " $fragmentType": "fragments_BlockAction";
} | {
  readonly __typename: "ProxyJoinAction";
  readonly groupingId: string;
  readonly seatIndex: number;
  readonly " $fragmentType": "fragments_BlockAction";
} | {
  readonly __typename: "ShareAction";
  readonly text: string;
  readonly url: string | null | undefined;
  readonly " $fragmentType": "fragments_BlockAction";
} | {
  readonly __typename: "ShareImageAction";
  readonly imageUrl: string;
  readonly linkUrl: string | null | undefined;
  readonly title: string | null | undefined;
  readonly " $fragmentType": "fragments_BlockAction";
} | {
  readonly __typename: "UncompleteAction";
  readonly groupingId: string;
  readonly " $fragmentType": "fragments_BlockAction";
} | {
  // This will never be '%other', but we need some
  // value in case none of the concrete values match.
  readonly __typename: "%other";
  readonly " $fragmentType": "fragments_BlockAction";
};
export type fragments_BlockAction$key = {
  readonly " $data"?: fragments_BlockAction$data;
  readonly " $fragmentSpreads": FragmentRefs<"fragments_BlockAction">;
};

const node: ReaderFragment = (function(){
var v0 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "groupingId",
  "storageKey": null
},
v1 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "seatIndex",
  "storageKey": null
},
v2 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "confirmTitle",
  "storageKey": null
},
v3 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "confirmMessage",
  "storageKey": null
},
v4 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "okLabel",
  "storageKey": null
},
v5 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "cancelLabel",
  "storageKey": null
},
v6 = [
  (v0/*:: as any*/),
  (v2/*:: as any*/),
  (v3/*:: as any*/),
  (v4/*:: as any*/),
  (v5/*:: as any*/)
],
v7 = [
  (v0/*:: as any*/)
],
v8 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "title",
  "storageKey": null
},
v9 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "text",
  "storageKey": null
};
return {
  "argumentDefinitions": [],
  "kind": "Fragment",
  "metadata": null,
  "name": "fragments_BlockAction",
  "selections": [
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "__typename",
      "storageKey": null
    },
    {
      "kind": "InlineFragment",
      "selections": [
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "slug",
          "storageKey": null
        },
        (v0/*:: as any*/),
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "name",
          "storageKey": null
        },
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "nick",
          "storageKey": null
        }
      ],
      "type": "NavigateAction",
      "abstractKey": null
    },
    {
      "kind": "InlineFragment",
      "selections": [
        (v0/*:: as any*/),
        (v1/*:: as any*/),
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "defaultWeapon",
          "storageKey": null
        }
      ],
      "type": "JoinAction",
      "abstractKey": null
    },
    {
      "kind": "InlineFragment",
      "selections": [
        (v0/*:: as any*/),
        (v1/*:: as any*/)
      ],
      "type": "ProxyJoinAction",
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
          "name": "uid",
          "storageKey": null
        },
        (v2/*:: as any*/),
        (v3/*:: as any*/),
        (v4/*:: as any*/),
        (v5/*:: as any*/)
      ],
      "type": "LeaveAction",
      "abstractKey": null
    },
    {
      "kind": "InlineFragment",
      "selections": (v6/*:: as any*/),
      "type": "DisbandAction",
      "abstractKey": null
    },
    {
      "kind": "InlineFragment",
      "selections": (v7/*:: as any*/),
      "type": "EditAction",
      "abstractKey": null
    },
    {
      "kind": "InlineFragment",
      "selections": (v6/*:: as any*/),
      "type": "CompleteAction",
      "abstractKey": null
    },
    {
      "kind": "InlineFragment",
      "selections": (v7/*:: as any*/),
      "type": "UncompleteAction",
      "abstractKey": null
    },
    {
      "kind": "InlineFragment",
      "selections": [
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "route",
          "storageKey": null
        },
        {
          "alias": "routeSlug",
          "args": null,
          "kind": "ScalarField",
          "name": "slug",
          "storageKey": null
        },
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "id",
          "storageKey": null
        }
      ],
      "type": "NavigateRouteAction",
      "abstractKey": null
    },
    {
      "kind": "InlineFragment",
      "selections": [
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "dialogId",
          "storageKey": null
        },
        (v8/*:: as any*/)
      ],
      "type": "OpenDialogAction",
      "abstractKey": null
    },
    {
      "kind": "InlineFragment",
      "selections": [
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "actionType",
          "storageKey": null
        }
      ],
      "type": "CloseDialogAction",
      "abstractKey": null
    },
    {
      "kind": "InlineFragment",
      "selections": [
        (v9/*:: as any*/),
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "url",
          "storageKey": null
        }
      ],
      "type": "ShareAction",
      "abstractKey": null
    },
    {
      "kind": "InlineFragment",
      "selections": [
        (v9/*:: as any*/)
      ],
      "type": "CopyTextAction",
      "abstractKey": null
    },
    {
      "kind": "InlineFragment",
      "selections": [
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "key",
          "storageKey": null
        },
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "value",
          "storageKey": null
        }
      ],
      "type": "LocalStateAction",
      "abstractKey": null
    },
    {
      "kind": "InlineFragment",
      "selections": [
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "imageUrl",
          "storageKey": null
        },
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "linkUrl",
          "storageKey": null
        },
        (v8/*:: as any*/)
      ],
      "type": "ShareImageAction",
      "abstractKey": null
    },
    {
      "kind": "InlineFragment",
      "selections": [
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "templateId",
          "storageKey": null
        }
      ],
      "type": "ApplyTemplateAction",
      "abstractKey": null
    }
  ],
  "type": "Action",
  "abstractKey": "__isAction"
};
})();

(node as any).hash = "12c6db82686893760b18b8f21bd51d8f";

export default node;
