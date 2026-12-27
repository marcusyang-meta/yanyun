/**
 * @generated SignedSource<<5a634c44bad99d7e796b756d7c6f7907>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { NormalizationSplitOperation } from 'relay-runtime';


const node: NormalizationSplitOperation = {
  "kind": "SplitOperation",
  "metadata": {},
  "name": "fragments_CardNode1$normalization",
  "selections": [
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
      "name": "variant",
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
          "alias": null,
          "args": null,
          "kind": "ScalarField",
          "name": "__typename",
          "storageKey": null
        },
        {
          "kind": "TypeDiscriminator",
          "abstractKey": "__isBlock"
        },
        {
          "kind": "InlineFragment",
          "selections": [
            {
              "args": null,
              "documentName": "fragments_BlockNode2Match",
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
              "documentName": "fragments_BlockNode2Match",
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
              "documentName": "fragments_BlockNode2Match",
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
              "documentName": "fragments_BlockNode2Match",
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
              "documentName": "fragments_BlockNode2Match",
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
              "documentName": "fragments_BlockNode2Match",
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
              "documentName": "fragments_BlockNode2Match",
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
              "documentName": "fragments_BlockNode2Match",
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
              "documentName": "fragments_BlockNode2Match",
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
              "documentName": "fragments_BlockNode2Match",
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
              "documentName": "fragments_BlockNode2Match",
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
              "documentName": "fragments_BlockNode2Match",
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
              "documentName": "fragments_BlockNode2Match",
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
              "documentName": "fragments_BlockNode2Match",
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
              "documentName": "fragments_BlockNode2Match",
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
              "documentName": "fragments_BlockNode2Match",
              "fragmentName": "fragments_SectionNode2",
              "fragmentPropName": "SectionNode2",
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
              "documentName": "fragments_BlockNode2Match",
              "fragmentName": "fragments_CardNode2",
              "fragmentPropName": "CardNode2",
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
              "documentName": "fragments_BlockNode2Match",
              "fragmentName": "fragments_RowNode2",
              "fragmentPropName": "RowNode2",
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
              "documentName": "fragments_BlockNode2Match",
              "fragmentName": "fragments_ColumnNode2",
              "fragmentPropName": "ColumnNode2",
              "kind": "ModuleImport"
            }
          ],
          "type": "ColumnBlock",
          "abstractKey": null
        }
      ],
      "storageKey": null
    }
  ]
};

(node as any).hash = "0fbd3ea6222bdea161d1dda1b75145e5";

export default node;
