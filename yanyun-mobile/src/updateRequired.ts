// Force-update contract with the server (backend
// domains/platform/force-update.ts): when this client's document no
// longer matches the schema, or its declared blocks version falls
// below the supported floor, the server answers a single GraphQL
// error with extensions.code UPDATE_REQUIRED and catalog copy as the
// message. relay.ts turns that payload into UpdateRequiredError so
// AsyncBoundary can render the update screen instead of the raw
// error state; the button checks expo-updates for the new OTA,
// applies it, and reloads.

export const UPDATE_REQUIRED_CODE = 'UPDATE_REQUIRED';

export class UpdateRequiredError extends Error {
  readonly code = UPDATE_REQUIRED_CODE;
  constructor(message: string) {
    super(message);
    this.name = 'UpdateRequiredError';
  }
}

export function isUpdateRequiredError(error: unknown): error is UpdateRequiredError {
  if (error instanceof UpdateRequiredError) return true;
  // Structural fallback: a duplicated module instance (Metro HMR,
  // split bundles) breaks instanceof but keeps name + code.
  if (!error || typeof error !== 'object') return false;
  const e = error as { name?: unknown; code?: unknown };
  return e.name === 'UpdateRequiredError' && e.code === UPDATE_REQUIRED_CODE;
}

/* Extract the UPDATE_REQUIRED error from a GraphQL response payload
 * (single object; mobile never batches), or null when the payload
 * carries no such error. The message is server catalog copy in the
 * negotiated locale and is shown as-is. */
export function updateRequiredErrorFromPayload(payload: unknown): UpdateRequiredError | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const errors = (payload as { errors?: unknown }).errors;
  if (!Array.isArray(errors)) return null;
  for (const entry of errors) {
    if (!entry || typeof entry !== 'object') continue;
    const e = entry as { message?: unknown; extensions?: { code?: unknown } };
    if (e.extensions?.code === UPDATE_REQUIRED_CODE) {
      return new UpdateRequiredError(
        typeof e.message === 'string' && e.message ? e.message : UPDATE_REQUIRED_CODE,
      );
    }
  }
  return null;
}

/* The slice of expo-updates the update button needs, injected so the
 * flow is unit-testable without the native module. */
export interface UpdatesLike {
  isEnabled: boolean;
  checkForUpdateAsync(): Promise<{ isAvailable: boolean }>;
  fetchUpdateAsync(): Promise<{ isNew: boolean }>;
  reloadAsync(): Promise<void>;
}

export type UpdateCheckOutcome = 'reloading' | 'unavailable';

/* Check for an OTA update, download it, and reload into it. Every
 * dead end — updates disabled (dev / Expo Go), none published yet,
 * a fetch that turns out not to be new, any thrown error — resolves
 * to 'unavailable' so the screen can show the restart hint instead
 * of failing silently. 'reloading' means reloadAsync was invoked;
 * the app restarts from there. */
export async function checkAndApplyUpdate(updates: UpdatesLike): Promise<UpdateCheckOutcome> {
  if (!updates.isEnabled) return 'unavailable';
  try {
    const check = await updates.checkForUpdateAsync();
    if (!check.isAvailable) return 'unavailable';
    const fetched = await updates.fetchUpdateAsync();
    if (!fetched.isNew) return 'unavailable';
    await updates.reloadAsync();
    return 'reloading';
  } catch {
    return 'unavailable';
  }
}
