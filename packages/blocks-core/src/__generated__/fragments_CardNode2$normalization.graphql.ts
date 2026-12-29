/**
 * @generated SignedSource<<7ea13aff01aff37b477bae93571d8482>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { NormalizationSplitOperation } from 'relay-runtime';


const node: NormalizationSplitOperation = {
  "kind": "SplitOperation",
  "metadata": {},
  "name": "fragments_CardNode2$normalization",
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
              "documentName": "fragments_BlockLeafMatch",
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
              "documentName": "fragments_BlockLeafMatch",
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
              "documentName": "fragments_BlockLeafMatch",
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
              "documentName": "fragments_BlockLeafMatch",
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
              "documentName": "fragments_BlockLeafMatch",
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
              "documentName": "fragments_BlockLeafMatch",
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
              "documentName": "fragments_BlockLeafMatch",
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
              "documentName": "fragments_BlockLeafMatch",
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
              "documentName": "fragments_BlockLeafMatch",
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
              "documentName": "fragments_BlockLeafMatch",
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
              "documentName": "fragments_BlockLeafMatch",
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
              "documentName": "fragments_BlockLeafMatch",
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
              "documentName": "fragments_BlockLeafMatch",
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
              "documentName": "fragments_BlockLeafMatch",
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
              "documentName": "fragments_BlockLeafMatch",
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
              "documentName": "fragments_BlockLeafMatch",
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
              "documentName": "fragments_BlockLeafMatch",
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
              "documentName": "fragments_BlockLeafMatch",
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
              "documentName": "fragments_BlockLeafMatch",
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
              "documentName": "fragments_BlockLeafMatch",
              "fragmentName": "fragments_WheelPickerBlock",
              "fragmentPropName": "WheelPickerBlock",
              "kind": "ModuleImport"
            }
          ],
          "type": "WheelPickerBlock",
          "abstractKey": null
        }
      ],
      "storageKey": null
    }
  ]
};

(node as any).hash = "cb66af4343732c4bee646f4c996c5e55";

export default node;
