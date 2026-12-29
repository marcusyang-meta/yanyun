// App-infra framework (mobile rewrite Phase 0): exactly three
// classes -- ScreenQuery, ComponentQuery, AsyncController -- plus
// the dialog host model, form engine, and blocks telemetry counter
// that support them. Old hand-written surfaces and new SDUI surfaces
// coexist; surfaces migrate route by route in later phases.
export { ScreenQuery, useScreenQuery, registeredScreenQueries } from './ScreenQuery';
export {
  ComponentQuery, useComponentQuery, registeredComponentQueries,
  componentQueryKey, registerComponentRefetch, refetchComponentQueries,
  setComponentQueryFrozen, isComponentQueryFrozen,
  type RefetchReport,
} from './ComponentQuery';
export {
  AsyncController,
  type AsyncControllerDefinition, type AsyncControllerOptions, type AsyncConfirmFn,
} from './AsyncController';
export {
  openDialogPage, openDialogById, popDialogPage, closeDialog,
  registerDialogPage, hasDialogPage, dialogStack, subscribeDialog,
  type DialogPage, type DialogParams,
} from './dialog';
export { FormEngine, type FormDefinition, type FormField, type FormFieldRule, type FormValue } from './form';
export {
  countFallbackHit, countUnknownHit, blocksTelemetrySnapshot,
  type BlocksTelemetrySnapshot,
} from './blocksTelemetry';
