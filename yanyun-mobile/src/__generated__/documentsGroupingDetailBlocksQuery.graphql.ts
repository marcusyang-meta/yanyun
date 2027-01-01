/**
 * @generated SignedSource<<63efcc58c4df1479bd1b0d60f8d9d37b>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { ConcreteRequest } from 'relay-runtime';
import { FragmentRefs } from "relay-runtime";
export type documentsGroupingDetailBlocksQuery$variables = {
  blocksVersion?: number | null | undefined;
  id: string;
  slug: string;
};
export type documentsGroupingDetailBlocksQuery$data = {
  readonly viewer: {
    readonly guild: {
      readonly grouping: {
        readonly blocks: ReadonlyArray<{
          readonly " $fragmentSpreads": FragmentRefs<"fragments_BlockNode1Match">;
        }>;
        readonly chromeBlocks: ReadonlyArray<{
          readonly " $fragmentSpreads": FragmentRefs<"fragments_BlockNode1Match">;
        }>;
        readonly combatReport: {
          readonly __typename: "GroupingCombatReportEmpty";
          readonly body: string;
          readonly failedHint: string | null | undefined;
          readonly title: string;
        } | {
          readonly __typename: "GroupingCombatReportLocked";
          readonly body: string;
          readonly title: string;
        } | {
          readonly __typename: "GroupingCombatReportReady";
          readonly encounters: ReadonlyArray<{
            readonly bossName: string;
            readonly deleteAction: {
              readonly confirmMessageTemplate: string;
              readonly confirmTitle: string;
              readonly deleteLabel: string;
              readonly toastDeleteFailedTemplate: string;
              readonly toastDeleted: string;
            } | null | undefined;
            readonly durationText: string;
            readonly id: string;
            readonly resultText: string;
            readonly sourceText: string;
            readonly startedAtText: string;
            readonly teamDpsText: string;
            readonly uploaderText: string;
          }>;
          readonly encountersTitle: string;
          readonly failedHint: string | null | undefined;
          readonly title: string;
        } | {
          // This will never be '%other', but we need some
          // value in case none of the concrete values match.
          readonly __typename: "%other";
        } | null | undefined;
        readonly confirmCancelLabel: string;
        readonly confirmOkLabel: string;
        readonly recap: {
          readonly __typename: "GroupingRecapEmpty";
          readonly actions: {
            readonly confirmMessageTemplate: string;
            readonly confirmTitle: string;
            readonly generateLabel: string;
            readonly generatingLabel: string;
            readonly toastFailedTemplate: string;
            readonly toastGenerated: string;
          } | null | undefined;
          readonly body: string;
          readonly failedHint: string | null | undefined;
          readonly title: string;
        } | {
          readonly __typename: "GroupingRecapLocked";
          readonly body: string;
          readonly title: string;
        } | {
          readonly __typename: "GroupingRecapNotEnabled";
          readonly body: string;
          readonly title: string;
        } | {
          readonly __typename: "GroupingRecapReady";
          readonly actions: {
            readonly confirmMessageTemplate: string;
            readonly confirmTitle: string;
            readonly generatingLabel: string;
            readonly regenerateLabel: string;
            readonly toastFailedTemplate: string;
            readonly toastGenerated: string;
          } | null | undefined;
          readonly failedHint: string | null | undefined;
          readonly generatedAtText: string;
          readonly paragraphs: ReadonlyArray<string>;
          readonly providerText: string;
          readonly summaryLines: ReadonlyArray<string>;
          readonly title: string;
          readonly versionText: string;
        } | {
          // This will never be '%other', but we need some
          // value in case none of the concrete values match.
          readonly __typename: "%other";
        } | null | undefined;
      } | null | undefined;
    } | null | undefined;
  };
};
export type documentsGroupingDetailBlocksQuery = {
  response: documentsGroupingDetailBlocksQuery$data;
  variables: documentsGroupingDetailBlocksQuery$variables;
};

const node: ConcreteRequest = (function(){
var v0 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "blocksVersion"
},
v1 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "id"
},
v2 = {
  "defaultValue": null,
  "kind": "LocalArgument",
  "name": "slug"
},
v3 = [
  {
    "kind": "Variable",
    "name": "slug",
    "variableName": "slug"
  }
],
v4 = [
  {
    "kind": "Variable",
    "name": "id",
    "variableName": "id"
  }
],
v5 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "confirmOkLabel",
  "storageKey": null
},
v6 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "confirmCancelLabel",
  "storageKey": null
},
v7 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "__typename",
  "storageKey": null
},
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
  "name": "body",
  "storageKey": null
},
v10 = [
  (v8/*:: as any*/),
  (v9/*:: as any*/)
],
v11 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "failedHint",
  "storageKey": null
},
v12 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "generatingLabel",
  "storageKey": null
},
v13 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "confirmTitle",
  "storageKey": null
},
v14 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "confirmMessageTemplate",
  "storageKey": null
},
v15 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "toastGenerated",
  "storageKey": null
},
v16 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "toastFailedTemplate",
  "storageKey": null
},
v17 = {
  "alias": null,
  "args": null,
  "concreteType": null,
  "kind": "LinkedField",
  "name": "recap",
  "plural": false,
  "selections": [
    (v7/*:: as any*/),
    {
      "kind": "InlineFragment",
      "selections": (v10/*:: as any*/),
      "type": "GroupingRecapLocked",
      "abstractKey": null
    },
    {
      "kind": "InlineFragment",
      "selections": (v10/*:: as any*/),
      "type": "GroupingRecapNotEnabled",
      "abstractKey": null
    },
    {
      "kind": "InlineFragment",
      "selections": [
        (v8/*:: as any*/),
        (v9/*:: as any*/),
        (v11/*:: as any*/),
        {
          "alias": null,
          "args": null,
          "concreteType": "GroupingRecapActions",
          "kind": "LinkedField",
          "name": "actions",
          "plural": false,
          "selections": [
            {
              "alias": null,
              "args": null,
              "kind": "ScalarField",
              "name": "generateLabel",
              "storageKey": null
            },
            (v12/*:: as any*/),
            (v13/*:: as any*/),
            (v14/*:: as any*/),
            (v15/*:: as any*/),
            (v16/*:: as any*/)
          ],
          "storageKey": null
        }
      ],
      "type": "GroupingRecapEmpty",
      "abstractKey": null
    },
    {
      "kind": "InlineFragment",
      "selections": [
        (v8/*:: as any*/),
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "paragraphs",
          "storageKey": null
        },
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "summaryLines",
          "storageKey": null
        },
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "generatedAtText",
          "storageKey": null
        },
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "providerText",
          "storageKey": null
        },
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "versionText",
          "storageKey": null
        },
        (v11/*:: as any*/),
        {
          "alias": null,
          "args": null,
          "concreteType": "GroupingRecapActions",
          "kind": "LinkedField",
          "name": "actions",
          "plural": false,
          "selections": [
            {
              "alias": null,
              "args": null,
              "kind": "ScalarField",
              "name": "regenerateLabel",
              "storageKey": null
            },
            (v12/*:: as any*/),
            (v13/*:: as any*/),
            (v14/*:: as any*/),
            (v15/*:: as any*/),
            (v16/*:: as any*/)
          ],
          "storageKey": null
        }
      ],
      "type": "GroupingRecapReady",
      "abstractKey": null
    }
  ],
  "storageKey": null
},
v18 = {
  "alias": null,
  "args": null,
  "concreteType": null,
  "kind": "LinkedField",
  "name": "combatReport",
  "plural": false,
  "selections": [
    (v7/*:: as any*/),
    {
      "kind": "InlineFragment",
      "selections": (v10/*:: as any*/),
      "type": "GroupingCombatReportLocked",
      "abstractKey": null
    },
    {
      "kind": "InlineFragment",
      "selections": [
        (v8/*:: as any*/),
        (v9/*:: as any*/),
        (v11/*:: as any*/)
      ],
      "type": "GroupingCombatReportEmpty",
      "abstractKey": null
    },
    {
      "kind": "InlineFragment",
      "selections": [
        (v8/*:: as any*/),
        {
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "encountersTitle",
          "storageKey": null
        },
        (v11/*:: as any*/),
        {
          "alias": null,
          "args": null,
          "concreteType": "CombatEncounterSummary",
          "kind": "LinkedField",
          "name": "encounters",
          "plural": true,
          "selections": [
            {
              "alias": null,
              "args": null,
              "kind": "ScalarField",
              "name": "id",
              "storageKey": null
            },
            {
              "alias": null,
              "args": null,
              "kind": "ScalarField",
              "name": "bossName",
              "storageKey": null
            },
            {
              "alias": null,
              "args": null,
              "kind": "ScalarField",
              "name": "startedAtText",
              "storageKey": null
            },
            {
              "alias": null,
              "args": null,
              "kind": "ScalarField",
              "name": "durationText",
              "storageKey": null
            },
            {
              "alias": null,
              "args": null,
              "kind": "ScalarField",
              "name": "resultText",
              "storageKey": null
            },
            {
              "alias": null,
              "args": null,
              "kind": "ScalarField",
              "name": "teamDpsText",
              "storageKey": null
            },
            {
              "alias": null,
              "args": null,
              "kind": "ScalarField",
              "name": "uploaderText",
              "storageKey": null
            },
            {
              "alias": null,
              "args": null,
              "kind": "ScalarField",
              "name": "sourceText",
              "storageKey": null
            },
            {
              "alias": null,
              "args": null,
              "concreteType": "CombatEncounterDeleteAction",
              "kind": "LinkedField",
              "name": "deleteAction",
              "plural": false,
              "selections": [
                {
                  "alias": null,
                  "args": null,
                  "kind": "ScalarField",
                  "name": "deleteLabel",
                  "storageKey": null
                },
                (v13/*:: as any*/),
                (v14/*:: as any*/),
                {
                  "alias": null,
                  "args": null,
                  "kind": "ScalarField",
                  "name": "toastDeleted",
                  "storageKey": null
                },
                {
                  "alias": null,
                  "args": null,
                  "kind": "ScalarField",
                  "name": "toastDeleteFailedTemplate",
                  "storageKey": null
                }
              ],
              "storageKey": null
            }
          ],
          "storageKey": null
        }
      ],
      "type": "GroupingCombatReportReady",
      "abstractKey": null
    }
  ],
  "storageKey": null
},
v19 = [
  {
    "kind": "Variable",
    "name": "blocksVersion",
    "variableName": "blocksVersion"
  }
],
v20 = [
  {
    "args": null,
    "kind": "FragmentSpread",
    "name": "fragments_BlockNode1Match"
  }
],
v21 = [
  (v7/*:: as any*/),
  {
    "kind": "TypeDiscriminator",
    "abstractKey": "__isBlock"
  },
  {
    "kind": "InlineFragment",
    "selections": [
      {
        "args": null,
        "documentName": "fragments_BlockNode1Match",
        "fragmentName": "fragments_TextBlock",
        "fragmentPropName": "TextBlock",
        "kind": "ModuleImport"
      }
    ],
    "type": "TextBlock",
    "abstractKey": null
  },
  {
    "kind": "InlineFragment",
    "selections": [
      {
        "args": null,
        "documentName": "fragments_BlockNode1Match",
        "fragmentName": "fragments_BannerBlock",
        "fragmentPropName": "BannerBlock",
        "kind": "ModuleImport"
      }
    ],
    "type": "BannerBlock",
    "abstractKey": null
  },
  {
    "kind": "InlineFragment",
    "selections": [
      {
        "args": null,
        "documentName": "fragments_BlockNode1Match",
        "fragmentName": "fragments_SectionHeaderBlock",
        "fragmentPropName": "SectionHeaderBlock",
        "kind": "ModuleImport"
      }
    ],
    "type": "SectionHeaderBlock",
    "abstractKey": null
  },
  {
    "kind": "InlineFragment",
    "selections": [
      {
        "args": null,
        "documentName": "fragments_BlockNode1Match",
        "fragmentName": "fragments_ChipRowBlock",
        "fragmentPropName": "ChipRowBlock",
        "kind": "ModuleImport"
      }
    ],
    "type": "ChipRowBlock",
    "abstractKey": null
  },
  {
    "kind": "InlineFragment",
    "selections": [
      {
        "args": null,
        "documentName": "fragments_BlockNode1Match",
        "fragmentName": "fragments_GroupingCardBlock",
        "fragmentPropName": "GroupingCardBlock",
        "kind": "ModuleImport"
      }
    ],
    "type": "GroupingCardBlock",
    "abstractKey": null
  },
  {
    "kind": "InlineFragment",
    "selections": [
      {
        "args": null,
        "documentName": "fragments_BlockNode1Match",
        "fragmentName": "fragments_SeatGridBlock",
        "fragmentPropName": "SeatGridBlock",
        "kind": "ModuleImport"
      }
    ],
    "type": "SeatGridBlock",
    "abstractKey": null
  },
  {
    "kind": "InlineFragment",
    "selections": [
      {
        "args": null,
        "documentName": "fragments_BlockNode1Match",
        "fragmentName": "fragments_ActionButtonBlock",
        "fragmentPropName": "ActionButtonBlock",
        "kind": "ModuleImport"
      }
    ],
    "type": "ActionButtonBlock",
    "abstractKey": null
  },
  {
    "kind": "InlineFragment",
    "selections": [
      {
        "args": null,
        "documentName": "fragments_BlockNode1Match",
        "fragmentName": "fragments_EmptyStateBlock",
        "fragmentPropName": "EmptyStateBlock",
        "kind": "ModuleImport"
      }
    ],
    "type": "EmptyStateBlock",
    "abstractKey": null
  },
  {
    "kind": "InlineFragment",
    "selections": [
      {
        "args": null,
        "documentName": "fragments_BlockNode1Match",
        "fragmentName": "fragments_SpacerBlock",
        "fragmentPropName": "SpacerBlock",
        "kind": "ModuleImport"
      }
    ],
    "type": "SpacerBlock",
    "abstractKey": null
  },
  {
    "kind": "InlineFragment",
    "selections": [
      {
        "args": null,
        "documentName": "fragments_BlockNode1Match",
        "fragmentName": "fragments_FallbackBlock",
        "fragmentPropName": "FallbackBlock",
        "kind": "ModuleImport"
      }
    ],
    "type": "FallbackBlock",
    "abstractKey": null
  },
  {
    "kind": "InlineFragment",
    "selections": [
      {
        "args": null,
        "documentName": "fragments_BlockNode1Match",
        "fragmentName": "fragments_DividerBlock",
        "fragmentPropName": "DividerBlock",
        "kind": "ModuleImport"
      }
    ],
    "type": "DividerBlock",
    "abstractKey": null
  },
  {
    "kind": "InlineFragment",
    "selections": [
      {
        "args": null,
        "documentName": "fragments_BlockNode1Match",
        "fragmentName": "fragments_KeyValueBlock",
        "fragmentPropName": "KeyValueBlock",
        "kind": "ModuleImport"
      }
    ],
    "type": "KeyValueBlock",
    "abstractKey": null
  },
  {
    "kind": "InlineFragment",
    "selections": [
      {
        "args": null,
        "documentName": "fragments_BlockNode1Match",
        "fragmentName": "fragments_ImageBlock",
        "fragmentPropName": "ImageBlock",
        "kind": "ModuleImport"
      }
    ],
    "type": "ImageBlock",
    "abstractKey": null
  },
  {
    "kind": "InlineFragment",
    "selections": [
      {
        "args": null,
        "documentName": "fragments_BlockNode1Match",
        "fragmentName": "fragments_AvatarBlock",
        "fragmentPropName": "AvatarBlock",
        "kind": "ModuleImport"
      }
    ],
    "type": "AvatarBlock",
    "abstractKey": null
  },
  {
    "kind": "InlineFragment",
    "selections": [
      {
        "args": null,
        "documentName": "fragments_BlockNode1Match",
        "fragmentName": "fragments_ListRowBlock",
        "fragmentPropName": "ListRowBlock",
        "kind": "ModuleImport"
      }
    ],
    "type": "ListRowBlock",
    "abstractKey": null
  },
  {
    "kind": "InlineFragment",
    "selections": [
      {
        "args": null,
        "documentName": "fragments_BlockNode1Match",
        "fragmentName": "fragments_SectionNode1",
        "fragmentPropName": "SectionNode1",
        "kind": "ModuleImport"
      }
    ],
    "type": "SectionBlock",
    "abstractKey": null
  },
  {
    "kind": "InlineFragment",
    "selections": [
      {
        "args": null,
        "documentName": "fragments_BlockNode1Match",
        "fragmentName": "fragments_CardNode1",
        "fragmentPropName": "CardNode1",
        "kind": "ModuleImport"
      }
    ],
    "type": "CardBlock",
    "abstractKey": null
  },
  {
    "kind": "InlineFragment",
    "selections": [
      {
        "args": null,
        "documentName": "fragments_BlockNode1Match",
        "fragmentName": "fragments_RowNode1",
        "fragmentPropName": "RowNode1",
        "kind": "ModuleImport"
      }
    ],
    "type": "RowBlock",
    "abstractKey": null
  },
  {
    "kind": "InlineFragment",
    "selections": [
      {
        "args": null,
        "documentName": "fragments_BlockNode1Match",
        "fragmentName": "fragments_ColumnNode1",
        "fragmentPropName": "ColumnNode1",
        "kind": "ModuleImport"
      }
    ],
    "type": "ColumnBlock",
    "abstractKey": null
  },
  {
    "kind": "InlineFragment",
    "selections": [
      {
        "args": null,
        "documentName": "fragments_BlockNode1Match",
        "fragmentName": "fragments_TextInputBlock",
        "fragmentPropName": "TextInputBlock",
        "kind": "ModuleImport"
      }
    ],
    "type": "TextInputBlock",
    "abstractKey": null
  },
  {
    "kind": "InlineFragment",
    "selections": [
      {
        "args": null,
        "documentName": "fragments_BlockNode1Match",
        "fragmentName": "fragments_SegmentedBlock",
        "fragmentPropName": "SegmentedBlock",
        "kind": "ModuleImport"
      }
    ],
    "type": "SegmentedBlock",
    "abstractKey": null
  },
  {
    "kind": "InlineFragment",
    "selections": [
      {
        "args": null,
        "documentName": "fragments_BlockNode1Match",
        "fragmentName": "fragments_SelectBlock",
        "fragmentPropName": "SelectBlock",
        "kind": "ModuleImport"
      }
    ],
    "type": "SelectBlock",
    "abstractKey": null
  },
  {
    "kind": "InlineFragment",
    "selections": [
      {
        "args": null,
        "documentName": "fragments_BlockNode1Match",
        "fragmentName": "fragments_ToggleBlock",
        "fragmentPropName": "ToggleBlock",
        "kind": "ModuleImport"
      }
    ],
    "type": "ToggleBlock",
    "abstractKey": null
  },
  {
    "kind": "InlineFragment",
    "selections": [
      {
        "args": null,
        "documentName": "fragments_BlockNode1Match",
        "fragmentName": "fragments_WheelPickerBlock",
        "fragmentPropName": "WheelPickerBlock",
        "kind": "ModuleImport"
      }
    ],
    "type": "WheelPickerBlock",
    "abstractKey": null
  },
  {
    "kind": "InlineFragment",
    "selections": [
      {
        "args": null,
        "documentName": "fragments_BlockNode1Match",
        "fragmentName": "fragments_FormNode1",
        "fragmentPropName": "FormNode1",
        "kind": "ModuleImport"
      }
    ],
    "type": "FormBlock",
    "abstractKey": null
  },
  {
    "kind": "InlineFragment",
    "selections": [
      {
        "args": null,
        "documentName": "fragments_BlockNode1Match",
        "fragmentName": "fragments_MenuNode1",
        "fragmentPropName": "MenuNode1",
        "kind": "ModuleImport"
      }
    ],
    "type": "MenuBlock",
    "abstractKey": null
  }
];
return {
  "fragment": {
    "argumentDefinitions": [
      (v0/*:: as any*/),
      (v1/*:: as any*/),
      (v2/*:: as any*/)
    ],
    "kind": "Fragment",
    "metadata": null,
    "name": "documentsGroupingDetailBlocksQuery",
    "selections": [
      {
        "alias": null,
        "args": null,
        "concreteType": "Viewer",
        "kind": "LinkedField",
        "name": "viewer",
        "plural": false,
        "selections": [
          {
            "alias": null,
            "args": (v3/*:: as any*/),
            "concreteType": "Guild",
            "kind": "LinkedField",
            "name": "guild",
            "plural": false,
            "selections": [
              {
                "alias": null,
                "args": (v4/*:: as any*/),
                "concreteType": "GroupingDetailPage",
                "kind": "LinkedField",
                "name": "grouping",
                "plural": false,
                "selections": [
                  (v5/*:: as any*/),
                  (v6/*:: as any*/),
                  (v17/*:: as any*/),
                  (v18/*:: as any*/),
                  {
                    "alias": null,
                    "args": (v19/*:: as any*/),
                    "concreteType": null,
                    "kind": "LinkedField",
                    "name": "blocks",
                    "plural": true,
                    "selections": (v20/*:: as any*/),
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": (v19/*:: as any*/),
                    "concreteType": null,
                    "kind": "LinkedField",
                    "name": "chromeBlocks",
                    "plural": true,
                    "selections": (v20/*:: as any*/),
                    "storageKey": null
                  }
                ],
                "storageKey": null
              }
            ],
            "storageKey": null
          }
        ],
        "storageKey": null
      }
    ],
    "type": "Query",
    "abstractKey": null
  },
  "kind": "Request",
  "operation": {
    "argumentDefinitions": [
      (v2/*:: as any*/),
      (v1/*:: as any*/),
      (v0/*:: as any*/)
    ],
    "kind": "Operation",
    "name": "documentsGroupingDetailBlocksQuery",
    "selections": [
      {
        "alias": null,
        "args": null,
        "concreteType": "Viewer",
        "kind": "LinkedField",
        "name": "viewer",
        "plural": false,
        "selections": [
          {
            "alias": null,
            "args": (v3/*:: as any*/),
            "concreteType": "Guild",
            "kind": "LinkedField",
            "name": "guild",
            "plural": false,
            "selections": [
              {
                "alias": null,
                "args": (v4/*:: as any*/),
                "concreteType": "GroupingDetailPage",
                "kind": "LinkedField",
                "name": "grouping",
                "plural": false,
                "selections": [
                  (v5/*:: as any*/),
                  (v6/*:: as any*/),
                  (v17/*:: as any*/),
                  (v18/*:: as any*/),
                  {
                    "alias": null,
                    "args": (v19/*:: as any*/),
                    "concreteType": null,
                    "kind": "LinkedField",
                    "name": "blocks",
                    "plural": true,
                    "selections": (v21/*:: as any*/),
                    "storageKey": null
                  },
                  {
                    "alias": null,
                    "args": (v19/*:: as any*/),
                    "concreteType": null,
                    "kind": "LinkedField",
                    "name": "chromeBlocks",
                    "plural": true,
                    "selections": (v21/*:: as any*/),
                    "storageKey": null
                  }
                ],
                "storageKey": null
              }
            ],
            "storageKey": null
          }
        ],
        "storageKey": null
      }
    ]
  },
  "params": {
    "cacheID": "dc8f95db763756fa89f1153da48b433d",
    "id": null,
    "metadata": {},
    "name": "documentsGroupingDetailBlocksQuery",
    "operationKind": "query",
    "text": "query documentsGroupingDetailBlocksQuery(\n  $slug: String!\n  $id: ID!\n  $blocksVersion: Int\n) {\n  viewer {\n    guild(slug: $slug) {\n      grouping(id: $id) {\n        confirmOkLabel\n        confirmCancelLabel\n        recap {\n          __typename\n          ... on GroupingRecapLocked {\n            title\n            body\n          }\n          ... on GroupingRecapNotEnabled {\n            title\n            body\n          }\n          ... on GroupingRecapEmpty {\n            title\n            body\n            failedHint\n            actions {\n              generateLabel\n              generatingLabel\n              confirmTitle\n              confirmMessageTemplate\n              toastGenerated\n              toastFailedTemplate\n            }\n          }\n          ... on GroupingRecapReady {\n            title\n            paragraphs\n            summaryLines\n            generatedAtText\n            providerText\n            versionText\n            failedHint\n            actions {\n              regenerateLabel\n              generatingLabel\n              confirmTitle\n              confirmMessageTemplate\n              toastGenerated\n              toastFailedTemplate\n            }\n          }\n        }\n        combatReport {\n          __typename\n          ... on GroupingCombatReportLocked {\n            title\n            body\n          }\n          ... on GroupingCombatReportEmpty {\n            title\n            body\n            failedHint\n          }\n          ... on GroupingCombatReportReady {\n            title\n            encountersTitle\n            failedHint\n            encounters {\n              id\n              bossName\n              startedAtText\n              durationText\n              resultText\n              teamDpsText\n              uploaderText\n              sourceText\n              deleteAction {\n                deleteLabel\n                confirmTitle\n                confirmMessageTemplate\n                toastDeleted\n                toastDeleteFailedTemplate\n              }\n            }\n          }\n        }\n        blocks(blocksVersion: $blocksVersion) {\n          __typename\n          ...fragments_BlockNode1Match\n        }\n        chromeBlocks(blocksVersion: $blocksVersion) {\n          __typename\n          ...fragments_BlockNode1Match\n        }\n      }\n    }\n  }\n}\n\nfragment fragments_ActionButtonBlock on ActionButtonBlock {\n  label\n  style\n  action {\n    __typename\n    ...fragments_BlockAction\n    ... on NavigateRouteAction {\n      id\n    }\n  }\n}\n\nfragment fragments_AvatarBlock on AvatarBlock {\n  avatarUrl: url\n  name\n  avatarSize: size\n}\n\nfragment fragments_BannerBlock on BannerBlock {\n  text\n}\n\nfragment fragments_BlockAction on Action {\n  __isAction: __typename\n  __typename\n  ... on NavigateAction {\n    slug\n    groupingId\n    name\n    nick\n  }\n  ... on JoinAction {\n    groupingId\n    seatIndex\n    defaultWeapon\n  }\n  ... on ProxyJoinAction {\n    groupingId\n    seatIndex\n  }\n  ... on LeaveAction {\n    groupingId\n    uid\n    confirmTitle\n    confirmMessage\n    okLabel\n    cancelLabel\n  }\n  ... on DisbandAction {\n    groupingId\n    confirmTitle\n    confirmMessage\n    okLabel\n    cancelLabel\n  }\n  ... on EditAction {\n    groupingId\n  }\n  ... on CompleteAction {\n    groupingId\n    confirmTitle\n    confirmMessage\n    okLabel\n    cancelLabel\n  }\n  ... on UncompleteAction {\n    groupingId\n  }\n  ... on NavigateRouteAction {\n    route\n    routeSlug: slug\n    id\n  }\n  ... on OpenDialogAction {\n    dialogId\n    title\n  }\n  ... on CloseDialogAction {\n    actionType\n  }\n  ... on ShareAction {\n    text\n    url\n  }\n  ... on CopyTextAction {\n    text\n  }\n  ... on LocalStateAction {\n    key\n    value\n  }\n  ... on ShareImageAction {\n    imageUrl\n    linkUrl\n    title\n  }\n  ... on ApplyTemplateAction {\n    templateId\n  }\n}\n\nfragment fragments_BlockLeafMatch on Block {\n  __isBlock: __typename\n  ... on TextBlock {\n    ...fragments_TextBlock\n    __module_operation_fragments_BlockLeafMatch: js(module: \"fragments_TextBlock$normalization.graphql\", id: \"fragments_BlockLeafMatch\")\n    __module_component_fragments_BlockLeafMatch: js(module: \"TextBlock\", id: \"fragments_BlockLeafMatch\")\n  }\n  ... on BannerBlock {\n    ...fragments_BannerBlock\n    __module_operation_fragments_BlockLeafMatch: js(module: \"fragments_BannerBlock$normalization.graphql\", id: \"fragments_BlockLeafMatch\")\n    __module_component_fragments_BlockLeafMatch: js(module: \"BannerBlock\", id: \"fragments_BlockLeafMatch\")\n  }\n  ... on SectionHeaderBlock {\n    ...fragments_SectionHeaderBlock\n    __module_operation_fragments_BlockLeafMatch: js(module: \"fragments_SectionHeaderBlock$normalization.graphql\", id: \"fragments_BlockLeafMatch\")\n    __module_component_fragments_BlockLeafMatch: js(module: \"SectionHeaderBlock\", id: \"fragments_BlockLeafMatch\")\n  }\n  ... on ChipRowBlock {\n    ...fragments_ChipRowBlock\n    __module_operation_fragments_BlockLeafMatch: js(module: \"fragments_ChipRowBlock$normalization.graphql\", id: \"fragments_BlockLeafMatch\")\n    __module_component_fragments_BlockLeafMatch: js(module: \"ChipRowBlock\", id: \"fragments_BlockLeafMatch\")\n  }\n  ... on GroupingCardBlock {\n    ...fragments_GroupingCardBlock\n    __module_operation_fragments_BlockLeafMatch: js(module: \"fragments_GroupingCardBlock$normalization.graphql\", id: \"fragments_BlockLeafMatch\")\n    __module_component_fragments_BlockLeafMatch: js(module: \"GroupingCardBlock\", id: \"fragments_BlockLeafMatch\")\n  }\n  ... on SeatGridBlock {\n    ...fragments_SeatGridBlock\n    __module_operation_fragments_BlockLeafMatch: js(module: \"fragments_SeatGridBlock$normalization.graphql\", id: \"fragments_BlockLeafMatch\")\n    __module_component_fragments_BlockLeafMatch: js(module: \"SeatGridBlock\", id: \"fragments_BlockLeafMatch\")\n  }\n  ... on ActionButtonBlock {\n    ...fragments_ActionButtonBlock\n    __module_operation_fragments_BlockLeafMatch: js(module: \"fragments_ActionButtonBlock$normalization.graphql\", id: \"fragments_BlockLeafMatch\")\n    __module_component_fragments_BlockLeafMatch: js(module: \"ActionButtonBlock\", id: \"fragments_BlockLeafMatch\")\n  }\n  ... on EmptyStateBlock {\n    ...fragments_EmptyStateBlock\n    __module_operation_fragments_BlockLeafMatch: js(module: \"fragments_EmptyStateBlock$normalization.graphql\", id: \"fragments_BlockLeafMatch\")\n    __module_component_fragments_BlockLeafMatch: js(module: \"EmptyStateBlock\", id: \"fragments_BlockLeafMatch\")\n  }\n  ... on SpacerBlock {\n    ...fragments_SpacerBlock\n    __module_operation_fragments_BlockLeafMatch: js(module: \"fragments_SpacerBlock$normalization.graphql\", id: \"fragments_BlockLeafMatch\")\n    __module_component_fragments_BlockLeafMatch: js(module: \"SpacerBlock\", id: \"fragments_BlockLeafMatch\")\n  }\n  ... on FallbackBlock {\n    ...fragments_FallbackBlock\n    __module_operation_fragments_BlockLeafMatch: js(module: \"fragments_FallbackBlock$normalization.graphql\", id: \"fragments_BlockLeafMatch\")\n    __module_component_fragments_BlockLeafMatch: js(module: \"FallbackBlock\", id: \"fragments_BlockLeafMatch\")\n  }\n  ... on DividerBlock {\n    ...fragments_DividerBlock\n    __module_operation_fragments_BlockLeafMatch: js(module: \"fragments_DividerBlock$normalization.graphql\", id: \"fragments_BlockLeafMatch\")\n    __module_component_fragments_BlockLeafMatch: js(module: \"DividerBlock\", id: \"fragments_BlockLeafMatch\")\n  }\n  ... on KeyValueBlock {\n    ...fragments_KeyValueBlock\n    __module_operation_fragments_BlockLeafMatch: js(module: \"fragments_KeyValueBlock$normalization.graphql\", id: \"fragments_BlockLeafMatch\")\n    __module_component_fragments_BlockLeafMatch: js(module: \"KeyValueBlock\", id: \"fragments_BlockLeafMatch\")\n  }\n  ... on ImageBlock {\n    ...fragments_ImageBlock\n    __module_operation_fragments_BlockLeafMatch: js(module: \"fragments_ImageBlock$normalization.graphql\", id: \"fragments_BlockLeafMatch\")\n    __module_component_fragments_BlockLeafMatch: js(module: \"ImageBlock\", id: \"fragments_BlockLeafMatch\")\n  }\n  ... on AvatarBlock {\n    ...fragments_AvatarBlock\n    __module_operation_fragments_BlockLeafMatch: js(module: \"fragments_AvatarBlock$normalization.graphql\", id: \"fragments_BlockLeafMatch\")\n    __module_component_fragments_BlockLeafMatch: js(module: \"AvatarBlock\", id: \"fragments_BlockLeafMatch\")\n  }\n  ... on ListRowBlock {\n    ...fragments_ListRowBlock\n    __module_operation_fragments_BlockLeafMatch: js(module: \"fragments_ListRowBlock$normalization.graphql\", id: \"fragments_BlockLeafMatch\")\n    __module_component_fragments_BlockLeafMatch: js(module: \"ListRowBlock\", id: \"fragments_BlockLeafMatch\")\n  }\n  ... on TextInputBlock {\n    ...fragments_TextInputBlock\n    __module_operation_fragments_BlockLeafMatch: js(module: \"fragments_TextInputBlock$normalization.graphql\", id: \"fragments_BlockLeafMatch\")\n    __module_component_fragments_BlockLeafMatch: js(module: \"TextInputBlock\", id: \"fragments_BlockLeafMatch\")\n  }\n  ... on SegmentedBlock {\n    ...fragments_SegmentedBlock\n    __module_operation_fragments_BlockLeafMatch: js(module: \"fragments_SegmentedBlock$normalization.graphql\", id: \"fragments_BlockLeafMatch\")\n    __module_component_fragments_BlockLeafMatch: js(module: \"SegmentedBlock\", id: \"fragments_BlockLeafMatch\")\n  }\n  ... on SelectBlock {\n    ...fragments_SelectBlock\n    __module_operation_fragments_BlockLeafMatch: js(module: \"fragments_SelectBlock$normalization.graphql\", id: \"fragments_BlockLeafMatch\")\n    __module_component_fragments_BlockLeafMatch: js(module: \"SelectBlock\", id: \"fragments_BlockLeafMatch\")\n  }\n  ... on ToggleBlock {\n    ...fragments_ToggleBlock\n    __module_operation_fragments_BlockLeafMatch: js(module: \"fragments_ToggleBlock$normalization.graphql\", id: \"fragments_BlockLeafMatch\")\n    __module_component_fragments_BlockLeafMatch: js(module: \"ToggleBlock\", id: \"fragments_BlockLeafMatch\")\n  }\n  ... on WheelPickerBlock {\n    ...fragments_WheelPickerBlock\n    __module_operation_fragments_BlockLeafMatch: js(module: \"fragments_WheelPickerBlock$normalization.graphql\", id: \"fragments_BlockLeafMatch\")\n    __module_component_fragments_BlockLeafMatch: js(module: \"WheelPickerBlock\", id: \"fragments_BlockLeafMatch\")\n  }\n}\n\nfragment fragments_BlockNode1Match on Block {\n  __isBlock: __typename\n  ... on TextBlock {\n    ...fragments_TextBlock\n    __module_operation_fragments_BlockNode1Match: js(module: \"fragments_TextBlock$normalization.graphql\", id: \"fragments_BlockNode1Match\")\n    __module_component_fragments_BlockNode1Match: js(module: \"TextBlock\", id: \"fragments_BlockNode1Match\")\n  }\n  ... on BannerBlock {\n    ...fragments_BannerBlock\n    __module_operation_fragments_BlockNode1Match: js(module: \"fragments_BannerBlock$normalization.graphql\", id: \"fragments_BlockNode1Match\")\n    __module_component_fragments_BlockNode1Match: js(module: \"BannerBlock\", id: \"fragments_BlockNode1Match\")\n  }\n  ... on SectionHeaderBlock {\n    ...fragments_SectionHeaderBlock\n    __module_operation_fragments_BlockNode1Match: js(module: \"fragments_SectionHeaderBlock$normalization.graphql\", id: \"fragments_BlockNode1Match\")\n    __module_component_fragments_BlockNode1Match: js(module: \"SectionHeaderBlock\", id: \"fragments_BlockNode1Match\")\n  }\n  ... on ChipRowBlock {\n    ...fragments_ChipRowBlock\n    __module_operation_fragments_BlockNode1Match: js(module: \"fragments_ChipRowBlock$normalization.graphql\", id: \"fragments_BlockNode1Match\")\n    __module_component_fragments_BlockNode1Match: js(module: \"ChipRowBlock\", id: \"fragments_BlockNode1Match\")\n  }\n  ... on GroupingCardBlock {\n    ...fragments_GroupingCardBlock\n    __module_operation_fragments_BlockNode1Match: js(module: \"fragments_GroupingCardBlock$normalization.graphql\", id: \"fragments_BlockNode1Match\")\n    __module_component_fragments_BlockNode1Match: js(module: \"GroupingCardBlock\", id: \"fragments_BlockNode1Match\")\n  }\n  ... on SeatGridBlock {\n    ...fragments_SeatGridBlock\n    __module_operation_fragments_BlockNode1Match: js(module: \"fragments_SeatGridBlock$normalization.graphql\", id: \"fragments_BlockNode1Match\")\n    __module_component_fragments_BlockNode1Match: js(module: \"SeatGridBlock\", id: \"fragments_BlockNode1Match\")\n  }\n  ... on ActionButtonBlock {\n    ...fragments_ActionButtonBlock\n    __module_operation_fragments_BlockNode1Match: js(module: \"fragments_ActionButtonBlock$normalization.graphql\", id: \"fragments_BlockNode1Match\")\n    __module_component_fragments_BlockNode1Match: js(module: \"ActionButtonBlock\", id: \"fragments_BlockNode1Match\")\n  }\n  ... on EmptyStateBlock {\n    ...fragments_EmptyStateBlock\n    __module_operation_fragments_BlockNode1Match: js(module: \"fragments_EmptyStateBlock$normalization.graphql\", id: \"fragments_BlockNode1Match\")\n    __module_component_fragments_BlockNode1Match: js(module: \"EmptyStateBlock\", id: \"fragments_BlockNode1Match\")\n  }\n  ... on SpacerBlock {\n    ...fragments_SpacerBlock\n    __module_operation_fragments_BlockNode1Match: js(module: \"fragments_SpacerBlock$normalization.graphql\", id: \"fragments_BlockNode1Match\")\n    __module_component_fragments_BlockNode1Match: js(module: \"SpacerBlock\", id: \"fragments_BlockNode1Match\")\n  }\n  ... on FallbackBlock {\n    ...fragments_FallbackBlock\n    __module_operation_fragments_BlockNode1Match: js(module: \"fragments_FallbackBlock$normalization.graphql\", id: \"fragments_BlockNode1Match\")\n    __module_component_fragments_BlockNode1Match: js(module: \"FallbackBlock\", id: \"fragments_BlockNode1Match\")\n  }\n  ... on DividerBlock {\n    ...fragments_DividerBlock\n    __module_operation_fragments_BlockNode1Match: js(module: \"fragments_DividerBlock$normalization.graphql\", id: \"fragments_BlockNode1Match\")\n    __module_component_fragments_BlockNode1Match: js(module: \"DividerBlock\", id: \"fragments_BlockNode1Match\")\n  }\n  ... on KeyValueBlock {\n    ...fragments_KeyValueBlock\n    __module_operation_fragments_BlockNode1Match: js(module: \"fragments_KeyValueBlock$normalization.graphql\", id: \"fragments_BlockNode1Match\")\n    __module_component_fragments_BlockNode1Match: js(module: \"KeyValueBlock\", id: \"fragments_BlockNode1Match\")\n  }\n  ... on ImageBlock {\n    ...fragments_ImageBlock\n    __module_operation_fragments_BlockNode1Match: js(module: \"fragments_ImageBlock$normalization.graphql\", id: \"fragments_BlockNode1Match\")\n    __module_component_fragments_BlockNode1Match: js(module: \"ImageBlock\", id: \"fragments_BlockNode1Match\")\n  }\n  ... on AvatarBlock {\n    ...fragments_AvatarBlock\n    __module_operation_fragments_BlockNode1Match: js(module: \"fragments_AvatarBlock$normalization.graphql\", id: \"fragments_BlockNode1Match\")\n    __module_component_fragments_BlockNode1Match: js(module: \"AvatarBlock\", id: \"fragments_BlockNode1Match\")\n  }\n  ... on ListRowBlock {\n    ...fragments_ListRowBlock\n    __module_operation_fragments_BlockNode1Match: js(module: \"fragments_ListRowBlock$normalization.graphql\", id: \"fragments_BlockNode1Match\")\n    __module_component_fragments_BlockNode1Match: js(module: \"ListRowBlock\", id: \"fragments_BlockNode1Match\")\n  }\n  ... on SectionBlock {\n    ...fragments_SectionNode1\n    __module_operation_fragments_BlockNode1Match: js(module: \"fragments_SectionNode1$normalization.graphql\", id: \"fragments_BlockNode1Match\")\n    __module_component_fragments_BlockNode1Match: js(module: \"SectionNode1\", id: \"fragments_BlockNode1Match\")\n  }\n  ... on CardBlock {\n    ...fragments_CardNode1\n    __module_operation_fragments_BlockNode1Match: js(module: \"fragments_CardNode1$normalization.graphql\", id: \"fragments_BlockNode1Match\")\n    __module_component_fragments_BlockNode1Match: js(module: \"CardNode1\", id: \"fragments_BlockNode1Match\")\n  }\n  ... on RowBlock {\n    ...fragments_RowNode1\n    __module_operation_fragments_BlockNode1Match: js(module: \"fragments_RowNode1$normalization.graphql\", id: \"fragments_BlockNode1Match\")\n    __module_component_fragments_BlockNode1Match: js(module: \"RowNode1\", id: \"fragments_BlockNode1Match\")\n  }\n  ... on ColumnBlock {\n    ...fragments_ColumnNode1\n    __module_operation_fragments_BlockNode1Match: js(module: \"fragments_ColumnNode1$normalization.graphql\", id: \"fragments_BlockNode1Match\")\n    __module_component_fragments_BlockNode1Match: js(module: \"ColumnNode1\", id: \"fragments_BlockNode1Match\")\n  }\n  ... on TextInputBlock {\n    ...fragments_TextInputBlock\n    __module_operation_fragments_BlockNode1Match: js(module: \"fragments_TextInputBlock$normalization.graphql\", id: \"fragments_BlockNode1Match\")\n    __module_component_fragments_BlockNode1Match: js(module: \"TextInputBlock\", id: \"fragments_BlockNode1Match\")\n  }\n  ... on SegmentedBlock {\n    ...fragments_SegmentedBlock\n    __module_operation_fragments_BlockNode1Match: js(module: \"fragments_SegmentedBlock$normalization.graphql\", id: \"fragments_BlockNode1Match\")\n    __module_component_fragments_BlockNode1Match: js(module: \"SegmentedBlock\", id: \"fragments_BlockNode1Match\")\n  }\n  ... on SelectBlock {\n    ...fragments_SelectBlock\n    __module_operation_fragments_BlockNode1Match: js(module: \"fragments_SelectBlock$normalization.graphql\", id: \"fragments_BlockNode1Match\")\n    __module_component_fragments_BlockNode1Match: js(module: \"SelectBlock\", id: \"fragments_BlockNode1Match\")\n  }\n  ... on ToggleBlock {\n    ...fragments_ToggleBlock\n    __module_operation_fragments_BlockNode1Match: js(module: \"fragments_ToggleBlock$normalization.graphql\", id: \"fragments_BlockNode1Match\")\n    __module_component_fragments_BlockNode1Match: js(module: \"ToggleBlock\", id: \"fragments_BlockNode1Match\")\n  }\n  ... on WheelPickerBlock {\n    ...fragments_WheelPickerBlock\n    __module_operation_fragments_BlockNode1Match: js(module: \"fragments_WheelPickerBlock$normalization.graphql\", id: \"fragments_BlockNode1Match\")\n    __module_component_fragments_BlockNode1Match: js(module: \"WheelPickerBlock\", id: \"fragments_BlockNode1Match\")\n  }\n  ... on FormBlock {\n    ...fragments_FormNode1\n    __module_operation_fragments_BlockNode1Match: js(module: \"fragments_FormNode1$normalization.graphql\", id: \"fragments_BlockNode1Match\")\n    __module_component_fragments_BlockNode1Match: js(module: \"FormNode1\", id: \"fragments_BlockNode1Match\")\n  }\n  ... on MenuBlock {\n    ...fragments_MenuNode1\n    __module_operation_fragments_BlockNode1Match: js(module: \"fragments_MenuNode1$normalization.graphql\", id: \"fragments_BlockNode1Match\")\n    __module_component_fragments_BlockNode1Match: js(module: \"MenuNode1\", id: \"fragments_BlockNode1Match\")\n  }\n}\n\nfragment fragments_BlockNode2Match on Block {\n  __isBlock: __typename\n  ... on TextBlock {\n    ...fragments_TextBlock\n    __module_operation_fragments_BlockNode2Match: js(module: \"fragments_TextBlock$normalization.graphql\", id: \"fragments_BlockNode2Match\")\n    __module_component_fragments_BlockNode2Match: js(module: \"TextBlock\", id: \"fragments_BlockNode2Match\")\n  }\n  ... on BannerBlock {\n    ...fragments_BannerBlock\n    __module_operation_fragments_BlockNode2Match: js(module: \"fragments_BannerBlock$normalization.graphql\", id: \"fragments_BlockNode2Match\")\n    __module_component_fragments_BlockNode2Match: js(module: \"BannerBlock\", id: \"fragments_BlockNode2Match\")\n  }\n  ... on SectionHeaderBlock {\n    ...fragments_SectionHeaderBlock\n    __module_operation_fragments_BlockNode2Match: js(module: \"fragments_SectionHeaderBlock$normalization.graphql\", id: \"fragments_BlockNode2Match\")\n    __module_component_fragments_BlockNode2Match: js(module: \"SectionHeaderBlock\", id: \"fragments_BlockNode2Match\")\n  }\n  ... on ChipRowBlock {\n    ...fragments_ChipRowBlock\n    __module_operation_fragments_BlockNode2Match: js(module: \"fragments_ChipRowBlock$normalization.graphql\", id: \"fragments_BlockNode2Match\")\n    __module_component_fragments_BlockNode2Match: js(module: \"ChipRowBlock\", id: \"fragments_BlockNode2Match\")\n  }\n  ... on GroupingCardBlock {\n    ...fragments_GroupingCardBlock\n    __module_operation_fragments_BlockNode2Match: js(module: \"fragments_GroupingCardBlock$normalization.graphql\", id: \"fragments_BlockNode2Match\")\n    __module_component_fragments_BlockNode2Match: js(module: \"GroupingCardBlock\", id: \"fragments_BlockNode2Match\")\n  }\n  ... on SeatGridBlock {\n    ...fragments_SeatGridBlock\n    __module_operation_fragments_BlockNode2Match: js(module: \"fragments_SeatGridBlock$normalization.graphql\", id: \"fragments_BlockNode2Match\")\n    __module_component_fragments_BlockNode2Match: js(module: \"SeatGridBlock\", id: \"fragments_BlockNode2Match\")\n  }\n  ... on ActionButtonBlock {\n    ...fragments_ActionButtonBlock\n    __module_operation_fragments_BlockNode2Match: js(module: \"fragments_ActionButtonBlock$normalization.graphql\", id: \"fragments_BlockNode2Match\")\n    __module_component_fragments_BlockNode2Match: js(module: \"ActionButtonBlock\", id: \"fragments_BlockNode2Match\")\n  }\n  ... on EmptyStateBlock {\n    ...fragments_EmptyStateBlock\n    __module_operation_fragments_BlockNode2Match: js(module: \"fragments_EmptyStateBlock$normalization.graphql\", id: \"fragments_BlockNode2Match\")\n    __module_component_fragments_BlockNode2Match: js(module: \"EmptyStateBlock\", id: \"fragments_BlockNode2Match\")\n  }\n  ... on SpacerBlock {\n    ...fragments_SpacerBlock\n    __module_operation_fragments_BlockNode2Match: js(module: \"fragments_SpacerBlock$normalization.graphql\", id: \"fragments_BlockNode2Match\")\n    __module_component_fragments_BlockNode2Match: js(module: \"SpacerBlock\", id: \"fragments_BlockNode2Match\")\n  }\n  ... on FallbackBlock {\n    ...fragments_FallbackBlock\n    __module_operation_fragments_BlockNode2Match: js(module: \"fragments_FallbackBlock$normalization.graphql\", id: \"fragments_BlockNode2Match\")\n    __module_component_fragments_BlockNode2Match: js(module: \"FallbackBlock\", id: \"fragments_BlockNode2Match\")\n  }\n  ... on DividerBlock {\n    ...fragments_DividerBlock\n    __module_operation_fragments_BlockNode2Match: js(module: \"fragments_DividerBlock$normalization.graphql\", id: \"fragments_BlockNode2Match\")\n    __module_component_fragments_BlockNode2Match: js(module: \"DividerBlock\", id: \"fragments_BlockNode2Match\")\n  }\n  ... on KeyValueBlock {\n    ...fragments_KeyValueBlock\n    __module_operation_fragments_BlockNode2Match: js(module: \"fragments_KeyValueBlock$normalization.graphql\", id: \"fragments_BlockNode2Match\")\n    __module_component_fragments_BlockNode2Match: js(module: \"KeyValueBlock\", id: \"fragments_BlockNode2Match\")\n  }\n  ... on ImageBlock {\n    ...fragments_ImageBlock\n    __module_operation_fragments_BlockNode2Match: js(module: \"fragments_ImageBlock$normalization.graphql\", id: \"fragments_BlockNode2Match\")\n    __module_component_fragments_BlockNode2Match: js(module: \"ImageBlock\", id: \"fragments_BlockNode2Match\")\n  }\n  ... on AvatarBlock {\n    ...fragments_AvatarBlock\n    __module_operation_fragments_BlockNode2Match: js(module: \"fragments_AvatarBlock$normalization.graphql\", id: \"fragments_BlockNode2Match\")\n    __module_component_fragments_BlockNode2Match: js(module: \"AvatarBlock\", id: \"fragments_BlockNode2Match\")\n  }\n  ... on ListRowBlock {\n    ...fragments_ListRowBlock\n    __module_operation_fragments_BlockNode2Match: js(module: \"fragments_ListRowBlock$normalization.graphql\", id: \"fragments_BlockNode2Match\")\n    __module_component_fragments_BlockNode2Match: js(module: \"ListRowBlock\", id: \"fragments_BlockNode2Match\")\n  }\n  ... on SectionBlock {\n    ...fragments_SectionNode2\n    __module_operation_fragments_BlockNode2Match: js(module: \"fragments_SectionNode2$normalization.graphql\", id: \"fragments_BlockNode2Match\")\n    __module_component_fragments_BlockNode2Match: js(module: \"SectionNode2\", id: \"fragments_BlockNode2Match\")\n  }\n  ... on CardBlock {\n    ...fragments_CardNode2\n    __module_operation_fragments_BlockNode2Match: js(module: \"fragments_CardNode2$normalization.graphql\", id: \"fragments_BlockNode2Match\")\n    __module_component_fragments_BlockNode2Match: js(module: \"CardNode2\", id: \"fragments_BlockNode2Match\")\n  }\n  ... on RowBlock {\n    ...fragments_RowNode2\n    __module_operation_fragments_BlockNode2Match: js(module: \"fragments_RowNode2$normalization.graphql\", id: \"fragments_BlockNode2Match\")\n    __module_component_fragments_BlockNode2Match: js(module: \"RowNode2\", id: \"fragments_BlockNode2Match\")\n  }\n  ... on ColumnBlock {\n    ...fragments_ColumnNode2\n    __module_operation_fragments_BlockNode2Match: js(module: \"fragments_ColumnNode2$normalization.graphql\", id: \"fragments_BlockNode2Match\")\n    __module_component_fragments_BlockNode2Match: js(module: \"ColumnNode2\", id: \"fragments_BlockNode2Match\")\n  }\n  ... on TextInputBlock {\n    ...fragments_TextInputBlock\n    __module_operation_fragments_BlockNode2Match: js(module: \"fragments_TextInputBlock$normalization.graphql\", id: \"fragments_BlockNode2Match\")\n    __module_component_fragments_BlockNode2Match: js(module: \"TextInputBlock\", id: \"fragments_BlockNode2Match\")\n  }\n  ... on SegmentedBlock {\n    ...fragments_SegmentedBlock\n    __module_operation_fragments_BlockNode2Match: js(module: \"fragments_SegmentedBlock$normalization.graphql\", id: \"fragments_BlockNode2Match\")\n    __module_component_fragments_BlockNode2Match: js(module: \"SegmentedBlock\", id: \"fragments_BlockNode2Match\")\n  }\n  ... on SelectBlock {\n    ...fragments_SelectBlock\n    __module_operation_fragments_BlockNode2Match: js(module: \"fragments_SelectBlock$normalization.graphql\", id: \"fragments_BlockNode2Match\")\n    __module_component_fragments_BlockNode2Match: js(module: \"SelectBlock\", id: \"fragments_BlockNode2Match\")\n  }\n  ... on ToggleBlock {\n    ...fragments_ToggleBlock\n    __module_operation_fragments_BlockNode2Match: js(module: \"fragments_ToggleBlock$normalization.graphql\", id: \"fragments_BlockNode2Match\")\n    __module_component_fragments_BlockNode2Match: js(module: \"ToggleBlock\", id: \"fragments_BlockNode2Match\")\n  }\n  ... on WheelPickerBlock {\n    ...fragments_WheelPickerBlock\n    __module_operation_fragments_BlockNode2Match: js(module: \"fragments_WheelPickerBlock$normalization.graphql\", id: \"fragments_BlockNode2Match\")\n    __module_component_fragments_BlockNode2Match: js(module: \"WheelPickerBlock\", id: \"fragments_BlockNode2Match\")\n  }\n  ... on FormBlock {\n    ...fragments_FormNode2\n    __module_operation_fragments_BlockNode2Match: js(module: \"fragments_FormNode2$normalization.graphql\", id: \"fragments_BlockNode2Match\")\n    __module_component_fragments_BlockNode2Match: js(module: \"FormNode2\", id: \"fragments_BlockNode2Match\")\n  }\n  ... on MenuBlock {\n    ...fragments_MenuNode2\n    __module_operation_fragments_BlockNode2Match: js(module: \"fragments_MenuNode2$normalization.graphql\", id: \"fragments_BlockNode2Match\")\n    __module_component_fragments_BlockNode2Match: js(module: \"MenuNode2\", id: \"fragments_BlockNode2Match\")\n  }\n}\n\nfragment fragments_CardNode1 on CardBlock {\n  title\n  variant\n  children {\n    __typename\n    ...fragments_BlockNode2Match\n  }\n}\n\nfragment fragments_CardNode2 on CardBlock {\n  title\n  variant\n  children {\n    __typename\n    ...fragments_BlockLeafMatch\n  }\n}\n\nfragment fragments_ChipRowBlock on ChipRowBlock {\n  chips\n}\n\nfragment fragments_ColumnNode1 on ColumnBlock {\n  gap\n  children {\n    __typename\n    ...fragments_BlockNode2Match\n  }\n}\n\nfragment fragments_ColumnNode2 on ColumnBlock {\n  gap\n  children {\n    __typename\n    ...fragments_BlockLeafMatch\n  }\n}\n\nfragment fragments_DividerBlock on DividerBlock {\n  __typename\n}\n\nfragment fragments_EmptyStateBlock on EmptyStateBlock {\n  text\n}\n\nfragment fragments_FallbackBlock on FallbackBlock {\n  text\n}\n\nfragment fragments_FormNode1 on FormBlock {\n  formId\n  title\n  submitLabel\n  cancelLabel\n  children {\n    __typename\n    ...fragments_BlockNode2Match\n    ... on TextInputBlock {\n      fieldKey\n      initialValue\n      required\n      requiredMessage\n    }\n    ... on SegmentedBlock {\n      fieldKey\n      initialValue\n    }\n    ... on SelectBlock {\n      fieldKey\n      initialValue\n      required\n      requiredMessage\n    }\n    ... on ToggleBlock {\n      fieldKey\n      initialOn\n    }\n    ... on WheelPickerBlock {\n      fieldKey\n      kind\n      initialValue\n    }\n  }\n}\n\nfragment fragments_FormNode2 on FormBlock {\n  formId\n  title\n  submitLabel\n  cancelLabel\n  children {\n    __typename\n    ...fragments_BlockLeafMatch\n    ... on TextInputBlock {\n      fieldKey\n      initialValue\n      required\n      requiredMessage\n    }\n    ... on SegmentedBlock {\n      fieldKey\n      initialValue\n    }\n    ... on SelectBlock {\n      fieldKey\n      initialValue\n      required\n      requiredMessage\n    }\n    ... on ToggleBlock {\n      fieldKey\n      initialOn\n    }\n    ... on WheelPickerBlock {\n      fieldKey\n      kind\n      initialValue\n    }\n  }\n}\n\nfragment fragments_GroupingCardBlock on GroupingCardBlock {\n  groupingId\n  cardTitle: title\n  badgeText\n  timeText\n  dungeonName\n  peopleText\n  statusText\n  occupiedCount\n  maxSlots\n  weekdayText\n  clockText\n  dateText\n  undatedText\n  leaderText\n  seatedNicknames\n  seatsLeftText\n  joinLabel\n  proxyLabel\n  leaveLabel\n  fullLabel\n  action {\n    __typename\n    ...fragments_BlockAction\n    ... on NavigateRouteAction {\n      id\n    }\n  }\n  joinAction {\n    __typename\n    ...fragments_BlockAction\n    ... on NavigateRouteAction {\n      id\n    }\n  }\n  leaveAction {\n    __typename\n    ...fragments_BlockAction\n    ... on NavigateRouteAction {\n      id\n    }\n  }\n  proxyAction {\n    __typename\n    ...fragments_BlockAction\n    ... on NavigateRouteAction {\n      id\n    }\n  }\n}\n\nfragment fragments_ImageBlock on ImageBlock {\n  url\n  alt\n  aspect\n}\n\nfragment fragments_KeyValueBlock on KeyValueBlock {\n  label\n  value\n}\n\nfragment fragments_ListRowBlock on ListRowBlock {\n  rowTitle: title\n  subtitle\n  rowValue: value\n  action {\n    __typename\n    ...fragments_BlockAction\n    ... on NavigateRouteAction {\n      id\n    }\n  }\n}\n\nfragment fragments_MenuNode1 on MenuBlock {\n  label\n  children {\n    __typename\n    ...fragments_BlockNode2Match\n  }\n}\n\nfragment fragments_MenuNode2 on MenuBlock {\n  label\n  children {\n    __typename\n    ...fragments_BlockLeafMatch\n  }\n}\n\nfragment fragments_RowNode1 on RowBlock {\n  align\n  gap\n  children {\n    __typename\n    ...fragments_BlockNode2Match\n  }\n}\n\nfragment fragments_RowNode2 on RowBlock {\n  align\n  gap\n  children {\n    __typename\n    ...fragments_BlockLeafMatch\n  }\n}\n\nfragment fragments_SeatGridBlock on SeatGridBlock {\n  emptyJoinLabel\n  emptyLabel\n  emptyInviteTemplate\n  leaderLabel\n  seats {\n    index\n    occupied\n    nickname\n    weapon\n    role\n    healer\n    isLeader\n    action {\n      __typename\n      ...fragments_BlockAction\n      ... on NavigateRouteAction {\n        id\n      }\n    }\n  }\n}\n\nfragment fragments_SectionHeaderBlock on SectionHeaderBlock {\n  text\n}\n\nfragment fragments_SectionNode1 on SectionBlock {\n  title\n  children {\n    __typename\n    ...fragments_BlockNode2Match\n  }\n}\n\nfragment fragments_SectionNode2 on SectionBlock {\n  title\n  children {\n    __typename\n    ...fragments_BlockLeafMatch\n  }\n}\n\nfragment fragments_SegmentedBlock on SegmentedBlock {\n  fieldKey\n  label\n  options {\n    value\n    label\n  }\n  initialValue\n  visibleWhenField\n  visibleWhenValues\n}\n\nfragment fragments_SelectBlock on SelectBlock {\n  fieldKey\n  label\n  options {\n    value\n    label\n  }\n  initialValue\n  required\n  requiredMessage\n  visibleWhenField\n  visibleWhenValues\n}\n\nfragment fragments_SpacerBlock on SpacerBlock {\n  size\n}\n\nfragment fragments_TextBlock on TextBlock {\n  text\n  variant\n}\n\nfragment fragments_TextInputBlock on TextInputBlock {\n  fieldKey\n  label\n  placeholder\n  initialValue\n  required\n  requiredMessage\n  visibleWhenField\n  visibleWhenValues\n}\n\nfragment fragments_ToggleBlock on ToggleBlock {\n  fieldKey\n  label\n  hint\n  initialOn\n  visibleWhenField\n  visibleWhenValues\n}\n\nfragment fragments_WheelPickerBlock on WheelPickerBlock {\n  fieldKey\n  label\n  kind\n  initialValue\n  visibleWhenField\n  visibleWhenValues\n}\n"
  }
};
})();

(node as any).hash = "db9703bfcf07d9d784db5d9797a0a8c6";

export default node;
