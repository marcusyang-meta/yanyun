/* eslint-disable @typescript-eslint/no-require-imports --
   Lazy loading itself: render modules must be evaluated lazily by name
   via require thunks; a static import would load every leaf at startup,
   contradicting @module semantics. */
import type { ComponentType } from 'react';
import UnknownBlockView from './modules/UnknownBlockView';

// Server-3D component resolution (the RN/Expo form of JSResource): the
// __module_component reference returned via Block.js is the @module(name:)
// name (e.g. "TextBlock"). Only when MatchContainer's loader receives it
// does this code require() and cache the render module -- registrations
// are lazy thunks, so no leaf loads at app startup; references this client
// lacks (new server types) resolve to the Unknown placeholder. Metro
// bundles static require paths normally, and the path is identical on
// Expo Go / native / Web (require is synchronous, which natively
// satisfies MatchContainer's synchronous loader contract).
const MODULE_LOADERS: Record<string, () => ComponentType<any>> = {
  TextBlock: () => require('./modules/TextBlockView').default,
  BannerBlock: () => require('./modules/BannerBlockView').default,
  SectionHeaderBlock: () => require('./modules/SectionHeaderBlockView').default,
  ChipRowBlock: () => require('./modules/ChipRowBlockView').default,
  GroupingCardBlock: () => require('./modules/GroupingCardBlockView').default,
  SeatGridBlock: () => require('./modules/SeatGridBlockView').default,
  ActionButtonBlock: () => require('./modules/ActionButtonBlockView').default,
  EmptyStateBlock: () => require('./modules/EmptyStateBlockView').default,
  SpacerBlock: () => require('./modules/SpacerBlockView').default,
  FallbackBlock: () => require('./modules/FallbackBlockView').default,
  SectionNode1: () => require('./modules/SectionNode1View').default,
  SectionNode2: () => require('./modules/SectionNode2View').default,
  // Vocabulary v5 generic leaves and containers.
  DividerBlock: () => require('./modules/DividerBlockView').default,
  KeyValueBlock: () => require('./modules/KeyValueBlockView').default,
  ImageBlock: () => require('./modules/ImageBlockView').default,
  AvatarBlock: () => require('./modules/AvatarBlockView').default,
  ListRowBlock: () => require('./modules/ListRowBlockView').default,
  CardNode1: () => require('./modules/CardNode1View').default,
  CardNode2: () => require('./modules/CardNode2View').default,
  RowNode1: () => require('./modules/RowNode1View').default,
  RowNode2: () => require('./modules/RowNode2View').default,
  ColumnNode1: () => require('./modules/ColumnNode1View').default,
  ColumnNode2: () => require('./modules/ColumnNode2View').default,
  // Vocabulary v6 form container and field leaves (Phase 1).
  FormNode1: () => require('./modules/FormBlockView').FormNode1View,
  FormNode2: () => require('./modules/FormBlockView').FormNode2View,
  TextInputBlock: () => require('./modules/FormFieldViews').TextInputBlockView,
  SegmentedBlock: () => require('./modules/FormFieldViews').SegmentedBlockView,
  SelectBlock: () => require('./modules/FormFieldViews').SelectBlockView,
  ToggleBlock: () => require('./modules/FormFieldViews').ToggleBlockView,
  WheelPickerBlock: () => require('./modules/FormFieldViews').WheelPickerBlockView,
  // Vocabulary v8 overflow menu.
  MenuNode1: () => require('./modules/MenuBlockView').MenuNode1View,
  MenuNode2: () => require('./modules/MenuBlockView').MenuNode2View,
};

const moduleCache = new Map<string, ComponentType<any>>();

export function blockModuleLoader(moduleRef: unknown): ComponentType<any> {
  const name = typeof moduleRef === 'string' ? moduleRef : '';
  const cached = moduleCache.get(name);
  if (cached) return cached;
  const load = MODULE_LOADERS[name];
  const component = load ? load() : UnknownBlockView;
  moduleCache.set(name, component);
  return component;
}
