import { graphql } from 'react-relay';

// Bloks-lite contract (decided: must be typed GraphQL objects, never a
// JSON blob): a Block interface + one concrete type and one data
// fragment per block; same for Action.
//
// Rendering dispatch = Relay server 3D (decided; replaces the old inline
// fragments + __typename runtime dispatch): each layer is a match
// fragment on the Block interface and each concrete type is an @module
// arm -- the server returns the matched component name
// (__module_component_*) and split operation name (__module_operation_*)
// via Block.js fields, and the client lazily loads renderers by reference
// with MatchContainer + loader instead of a built-in dispatch table.
// When the server adds a type the client has no arm for, that node gets
// no module match -> MatchContainer falls back (host Unknown placeholder)
// and siblings render as usual.
//
// Container recursion uses layered matches (GraphQL forbids cyclic
// fragments): Node1 (page root) -> SectionBlock arm's children via Node2
// -> the next level via Leaf. Real server trees are at most 3 levels, so
// three layers suffice; a deeper SectionBlock has no arm at the Leaf
// layer -> fallback placeholder, never a crash.

export const BlockActionFragment = graphql`
  fragment fragments_BlockAction on Action {
    __typename
    ... on NavigateAction {
      slug
      groupingId
      name
      nick
    }
    ... on JoinAction {
      groupingId
      seatIndex
      defaultWeapon
    }
    ... on ProxyJoinAction {
      groupingId
      seatIndex
    }
    ... on LeaveAction {
      groupingId
      uid
      confirmTitle
      confirmMessage
      okLabel
      cancelLabel
    }
    ... on DisbandAction {
      groupingId
      confirmTitle
      confirmMessage
      okLabel
      cancelLabel
    }
    ... on EditAction {
      groupingId
    }
    ... on CompleteAction {
      groupingId
      confirmTitle
      confirmMessage
      okLabel
      cancelLabel
    }
    ... on UncompleteAction {
      groupingId
    }
    ... on NavigateRouteAction {
      route
      routeSlug: slug
      id
    }
    ... on OpenDialogAction {
      dialogId
      title
    }
    ... on CloseDialogAction {
      actionType
    }
    ... on ShareAction {
      text
      url
    }
    ... on CopyTextAction {
      text
    }
    ... on LocalStateAction {
      key
      value
    }
    ... on ShareImageAction {
      imageUrl
      linkUrl
      title
    }
    ... on ApplyTemplateAction {
      templateId
    }
  }
`;

export const TextBlockFragment = graphql`
  fragment fragments_TextBlock on TextBlock {
    text
    variant
  }
`;

export const BannerBlockFragment = graphql`
  fragment fragments_BannerBlock on BannerBlock {
    text
  }
`;

export const SectionHeaderBlockFragment = graphql`
  fragment fragments_SectionHeaderBlock on SectionHeaderBlock {
    text
  }
`;

export const ChipRowBlockFragment = graphql`
  fragment fragments_ChipRowBlock on ChipRowBlock {
    chips
  }
`;

export const EmptyStateBlockFragment = graphql`
  fragment fragments_EmptyStateBlock on EmptyStateBlock {
    text
  }
`;

export const SpacerBlockFragment = graphql`
  fragment fragments_SpacerBlock on SpacerBlock {
    size
  }
`;

export const FallbackBlockFragment = graphql`
  fragment fragments_FallbackBlock on FallbackBlock {
    text
  }
`;

export const GroupingCardBlockFragment = graphql`
  fragment fragments_GroupingCardBlock on GroupingCardBlock {
    groupingId
    cardTitle: title
    badgeText
    timeText
    dungeonName
    peopleText
    statusText
    occupiedCount
    maxSlots
    weekdayText
    clockText
    dateText
    undatedText
    leaderText
    seatedNicknames
    seatsLeftText
    joinLabel
    proxyLabel
    leaveLabel
    fullLabel
    action {
      ...fragments_BlockAction
    }
    joinAction {
      ...fragments_BlockAction
    }
    leaveAction {
      ...fragments_BlockAction
    }
    proxyAction {
      ...fragments_BlockAction
    }
  }
`;

export const SeatGridBlockFragment = graphql`
  fragment fragments_SeatGridBlock on SeatGridBlock {
    emptyJoinLabel
    emptyLabel
    emptyInviteTemplate
    leaderLabel
    seats {
      index
      occupied
      nickname
      weapon
      role
      healer
      isLeader
      action {
        __typename
        ...fragments_BlockAction
      }
    }
  }
`;

export const ActionButtonBlockFragment = graphql`
  fragment fragments_ActionButtonBlock on ActionButtonBlock {
    label
    style
    action {
      ...fragments_BlockAction
    }
  }
`;

// Vocabulary v5 generic leaves (mobile rewrite Phase 0). Layout
// fields are semantic tier tokens; hosts map tiers to their theme.
export const DividerBlockFragment = graphql`
  fragment fragments_DividerBlock on DividerBlock {
    __typename
  }
`;

export const KeyValueBlockFragment = graphql`
  fragment fragments_KeyValueBlock on KeyValueBlock {
    label
    value
  }
`;

export const ImageBlockFragment = graphql`
  fragment fragments_ImageBlock on ImageBlock {
    url
    alt
    aspect
  }
`;

export const AvatarBlockFragment = graphql`
  fragment fragments_AvatarBlock on AvatarBlock {
    avatarUrl: url
    name
    avatarSize: size
  }
`;

export const ListRowBlockFragment = graphql`
  fragment fragments_ListRowBlock on ListRowBlock {
    rowTitle: title
    subtitle
    rowValue: value
    action {
      ...fragments_BlockAction
    }
  }
`;

// Section arm fragments (two layers): own fields + children via the next
// layer's match. fragmentPropName is SectionNode1 / SectionNode2 -- the
// matched component receives this fragment's reference under the same
// prop name (MatchContainer contract).
export const SectionNode2Fragment = graphql`
  fragment fragments_SectionNode2 on SectionBlock {
    title
    children {
      ...fragments_BlockLeafMatch
    }
  }
`;

export const SectionNode1Fragment = graphql`
  fragment fragments_SectionNode1 on SectionBlock {
    title
    children {
      ...fragments_BlockNode2Match
    }
  }
`;

// Vocabulary v5 containers follow the Section layering exactly:
// Node1 arms take children via Node2, Node2 arms via Leaf, and no
// container has a Leaf arm (depth cap 3, deeper containers fall back
// to the Unknown placeholder instead of crashing).
export const CardNode2Fragment = graphql`
  fragment fragments_CardNode2 on CardBlock {
    title
    variant
    children {
      ...fragments_BlockLeafMatch
    }
  }
`;

export const CardNode1Fragment = graphql`
  fragment fragments_CardNode1 on CardBlock {
    title
    variant
    children {
      ...fragments_BlockNode2Match
    }
  }
`;

export const RowNode2Fragment = graphql`
  fragment fragments_RowNode2 on RowBlock {
    align
    gap
    children {
      ...fragments_BlockLeafMatch
    }
  }
`;

export const RowNode1Fragment = graphql`
  fragment fragments_RowNode1 on RowBlock {
    align
    gap
    children {
      ...fragments_BlockNode2Match
    }
  }
`;

export const ColumnNode2Fragment = graphql`
  fragment fragments_ColumnNode2 on ColumnBlock {
    gap
    children {
      ...fragments_BlockLeafMatch
    }
  }
`;

export const ColumnNode1Fragment = graphql`
  fragment fragments_ColumnNode1 on ColumnBlock {
    gap
    children {
      ...fragments_BlockNode2Match
    }
  }
`;

// Vocabulary v8 overflow menu containers (children are the
// collapsed secondary action buttons, Leaf layer).
export const MenuNode2Fragment = graphql`
  fragment fragments_MenuNode2 on MenuBlock {
    label
    children {
      ...fragments_BlockLeafMatch
    }
  }
`;
export const MenuNode1Fragment = graphql`
  fragment fragments_MenuNode1 on MenuBlock {
    label
    children {
      ...fragments_BlockNode2Match
    }
  }
`;

// Vocabulary v6 form fields (mobile rewrite Phase 1). Each field
// declares its key, label, options/initial value, and visibility
// rule; the host form engine holds values (mechanism), the tree
// holds everything user-visible.
export const TextInputBlockFragment = graphql`
  fragment fragments_TextInputBlock on TextInputBlock {
    fieldKey
    label
    placeholder
    initialValue
    required
    requiredMessage
    visibleWhenField
    visibleWhenValues
  }
`;
export const SegmentedBlockFragment = graphql`
  fragment fragments_SegmentedBlock on SegmentedBlock {
    fieldKey
    label
    options { value label }
    initialValue
    visibleWhenField
    visibleWhenValues
  }
`;
export const SelectBlockFragment = graphql`
  fragment fragments_SelectBlock on SelectBlock {
    fieldKey
    label
    options { value label }
    initialValue
    required
    requiredMessage
    visibleWhenField
    visibleWhenValues
  }
`;
export const ToggleBlockFragment = graphql`
  fragment fragments_ToggleBlock on ToggleBlock {
    fieldKey
    label
    hint
    initialOn
    visibleWhenField
    visibleWhenValues
  }
`;
export const WheelPickerBlockFragment = graphql`
  fragment fragments_WheelPickerBlock on WheelPickerBlock {
    fieldKey
    label
    kind
    initialValue
    visibleWhenField
    visibleWhenValues
  }
`;

// FormBlock containers follow the Section layering. The inline field
// descriptors let the host build its form engine (keys, initials,
// required rules) without unmasking child fragments; children still
// render through the next layer's match.
export const FormNode2Fragment = graphql`
  fragment fragments_FormNode2 on FormBlock {
    formId
    title
    submitLabel
    cancelLabel
    children {
      ...fragments_BlockLeafMatch
      ... on TextInputBlock { fieldKey initialValue required requiredMessage }
      ... on SegmentedBlock { fieldKey initialValue }
      ... on SelectBlock { fieldKey initialValue required requiredMessage }
      ... on ToggleBlock { fieldKey initialOn }
      ... on WheelPickerBlock { fieldKey kind initialValue }
    }
  }
`;
export const FormNode1Fragment = graphql`
  fragment fragments_FormNode1 on FormBlock {
    formId
    title
    submitLabel
    cancelLabel
    children {
      ...fragments_BlockNode2Match
      ... on TextInputBlock { fieldKey initialValue required requiredMessage }
      ... on SegmentedBlock { fieldKey initialValue }
      ... on SelectBlock { fieldKey initialValue required requiredMessage }
      ... on ToggleBlock { fieldKey initialOn }
      ... on WheelPickerBlock { fieldKey kind initialValue }
    }
  }
`;

// Leaf-layer match: every leaf type gets an @module arm; containers have none here.
// @module(name:) is the component reference the server returns, matching the host loader registry keys.
export const BlockLeafMatchFragment = graphql`
  fragment fragments_BlockLeafMatch on Block {
    ...fragments_TextBlock @module(name: "TextBlock")
    ...fragments_BannerBlock @module(name: "BannerBlock")
    ...fragments_SectionHeaderBlock @module(name: "SectionHeaderBlock")
    ...fragments_ChipRowBlock @module(name: "ChipRowBlock")
    ...fragments_GroupingCardBlock @module(name: "GroupingCardBlock")
    ...fragments_SeatGridBlock @module(name: "SeatGridBlock")
    ...fragments_ActionButtonBlock @module(name: "ActionButtonBlock")
    ...fragments_EmptyStateBlock @module(name: "EmptyStateBlock")
    ...fragments_SpacerBlock @module(name: "SpacerBlock")
    ...fragments_FallbackBlock @module(name: "FallbackBlock")
    ...fragments_DividerBlock @module(name: "DividerBlock")
    ...fragments_KeyValueBlock @module(name: "KeyValueBlock")
    ...fragments_ImageBlock @module(name: "ImageBlock")
    ...fragments_AvatarBlock @module(name: "AvatarBlock")
    ...fragments_ListRowBlock @module(name: "ListRowBlock")
    ...fragments_TextInputBlock @module(name: "TextInputBlock")
    ...fragments_SegmentedBlock @module(name: "SegmentedBlock")
    ...fragments_SelectBlock @module(name: "SelectBlock")
    ...fragments_ToggleBlock @module(name: "ToggleBlock")
    ...fragments_WheelPickerBlock @module(name: "WheelPickerBlock")
  }
`;

// Layer-2 match: leaf arms + SectionBlock arm (children via the Leaf layer).
export const BlockNode2MatchFragment = graphql`
  fragment fragments_BlockNode2Match on Block {
    ...fragments_TextBlock @module(name: "TextBlock")
    ...fragments_BannerBlock @module(name: "BannerBlock")
    ...fragments_SectionHeaderBlock @module(name: "SectionHeaderBlock")
    ...fragments_ChipRowBlock @module(name: "ChipRowBlock")
    ...fragments_GroupingCardBlock @module(name: "GroupingCardBlock")
    ...fragments_SeatGridBlock @module(name: "SeatGridBlock")
    ...fragments_ActionButtonBlock @module(name: "ActionButtonBlock")
    ...fragments_EmptyStateBlock @module(name: "EmptyStateBlock")
    ...fragments_SpacerBlock @module(name: "SpacerBlock")
    ...fragments_FallbackBlock @module(name: "FallbackBlock")
    ...fragments_DividerBlock @module(name: "DividerBlock")
    ...fragments_KeyValueBlock @module(name: "KeyValueBlock")
    ...fragments_ImageBlock @module(name: "ImageBlock")
    ...fragments_AvatarBlock @module(name: "AvatarBlock")
    ...fragments_ListRowBlock @module(name: "ListRowBlock")
    ...fragments_SectionNode2 @module(name: "SectionNode2")
    ...fragments_CardNode2 @module(name: "CardNode2")
    ...fragments_RowNode2 @module(name: "RowNode2")
    ...fragments_ColumnNode2 @module(name: "ColumnNode2")
    ...fragments_TextInputBlock @module(name: "TextInputBlock")
    ...fragments_SegmentedBlock @module(name: "SegmentedBlock")
    ...fragments_SelectBlock @module(name: "SelectBlock")
    ...fragments_ToggleBlock @module(name: "ToggleBlock")
    ...fragments_WheelPickerBlock @module(name: "WheelPickerBlock")
    ...fragments_FormNode2 @module(name: "FormNode2")
    ...fragments_MenuNode2 @module(name: "MenuNode2")
  }
`;

// Layer-1 (root) match: leaf arms + SectionBlock arm (children via the Node2 layer).
export const BlockNode1MatchFragment = graphql`
  fragment fragments_BlockNode1Match on Block {
    ...fragments_TextBlock @module(name: "TextBlock")
    ...fragments_BannerBlock @module(name: "BannerBlock")
    ...fragments_SectionHeaderBlock @module(name: "SectionHeaderBlock")
    ...fragments_ChipRowBlock @module(name: "ChipRowBlock")
    ...fragments_GroupingCardBlock @module(name: "GroupingCardBlock")
    ...fragments_SeatGridBlock @module(name: "SeatGridBlock")
    ...fragments_ActionButtonBlock @module(name: "ActionButtonBlock")
    ...fragments_EmptyStateBlock @module(name: "EmptyStateBlock")
    ...fragments_SpacerBlock @module(name: "SpacerBlock")
    ...fragments_FallbackBlock @module(name: "FallbackBlock")
    ...fragments_DividerBlock @module(name: "DividerBlock")
    ...fragments_KeyValueBlock @module(name: "KeyValueBlock")
    ...fragments_ImageBlock @module(name: "ImageBlock")
    ...fragments_AvatarBlock @module(name: "AvatarBlock")
    ...fragments_ListRowBlock @module(name: "ListRowBlock")
    ...fragments_SectionNode1 @module(name: "SectionNode1")
    ...fragments_CardNode1 @module(name: "CardNode1")
    ...fragments_RowNode1 @module(name: "RowNode1")
    ...fragments_ColumnNode1 @module(name: "ColumnNode1")
    ...fragments_TextInputBlock @module(name: "TextInputBlock")
    ...fragments_SegmentedBlock @module(name: "SegmentedBlock")
    ...fragments_SelectBlock @module(name: "SelectBlock")
    ...fragments_ToggleBlock @module(name: "ToggleBlock")
    ...fragments_WheelPickerBlock @module(name: "WheelPickerBlock")
    ...fragments_FormNode1 @module(name: "FormNode1")
    ...fragments_MenuNode1 @module(name: "MenuNode1")
  }
`;
