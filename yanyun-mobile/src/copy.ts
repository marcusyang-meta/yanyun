import { effectiveLocaleTag } from './locale';
import fallback from './startup.json';

// Built-in recovery labels remain available even when the server rejects a stale document.
export function copy(key: keyof typeof fallback) {
  return effectiveLocaleTag().startsWith('zh') ? fallback[key] : key;
}
