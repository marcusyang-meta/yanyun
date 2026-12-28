/**
 * @generated SignedSource<<a5f6d018553b9bd9b33025843246d935>>
 * @lightSyntaxTransform
 */

/* tslint:disable */
/* eslint-disable */
// @ts-nocheck

import { NormalizationSplitOperation } from 'relay-runtime';


const node: NormalizationSplitOperation = (function(){
var v0 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "fieldKey",
  "storageKey": null
},
v1 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "initialValue",
  "storageKey": null
},
v2 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "required",
  "storageKey": null
},
v3 = {
  "alias": null,
  "args": null,
  "kind": "ScalarField",
  "name": "requiredMessage",
  "storageKey": null
};
return {
  "kind": "SplitOperation",
  "metadata": {},
  "name": "fragments_FormNode2$normalization",
  "selections": [
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "formId",
      "storageKey": null
    },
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
      "name": "submitLabel",
      "storageKey": null
    },
    {
      "alias": null,
      "args": null,
      "kind": "ScalarField",
      "name": "cancelLabel",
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
            },
            (v0/*:: as any*/),
            (v1/*:: as any*/),
            (v2/*:: as any*/),
            (v3/*:: as any*/)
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
            },
            (v0/*:: as any*/),
            (v1/*:: as any*/)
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
            },
            (v0/*:: as any*/),
            (v1/*:: as any*/),
            (v2/*:: as any*/),
            (v3/*:: as any*/)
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
            },
            (v0/*:: as any*/),
            {
              "alias": null,
              "args": null,
              "kind": "ScalarField",
              "name": "initialOn",
              "storageKey": null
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
            },
            (v0/*:: as any*/),
            {
              "alias": null,
              "args": null,
              "kind": "ScalarField",
              "name": "kind",
              "storageKey": null
            },
            (v1/*:: as any*/)
          ],
          "type": "WheelPickerBlock",
          "abstractKey": null
        }
      ],
      "storageKey": null
    }
  ]
};
})();

(node as any).hash = "dd9cd45b3b5e0ad9005ad32ee7ebdf24";

export default node;
