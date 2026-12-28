/* White-label+ (P21 de-branding at T3, P22 OG customization at
 * T2 — DESIGN §8): per-guild branding and share-card
 * customization, stored as tenant settings keys (the settings
 * entity — no new table, so the backup manifest already covers
 * it). Three settings:
 *
 *   whitelabel_hide_branding  '1' hides the platform brand on this
 *     guild's pages: member-facing shells compose their chrome copy
 *     (back label / footer disclaimer) from these settings, so the
 *     clients never branch on a flag — they render what the server
 *     sends, exactly like the admin-entry label rule.
 *   og_accent                 one of OG_ACCENT_PALETTE keys; the OG
 *     card channel exposes the resolved hex, never a raw user value.
 *   og_title_suffix           free text appended to the share-card
 *     title (one line, capped); '' = no suffix.
 *
 * Defaults are the status quo: branding shown, gold accent, no
 * suffix — an untouched guild renders byte-identically everywhere,
 * OG cards included. */
import { getSettingValue, setSettingValue } from './settings.ts';
import { getGuildIdBySlug } from './tenants.ts';
import { legacyTierGateLocked } from '../platform/billing-service.ts';

/** DESIGN §8 tiers of the two white-label halves: hiding the
 *  platform brand (P21) is T3, OG share-card customization (P22)
 *  is T2. The write mutation and the presentation read both
 *  resolve through these, never through a shared binary-premium
 *  verdict. */
export const WHITELABEL_HIDE_BRANDING_TIER = 3 as const;
export const WHITELABEL_OG_TIER = 2 as const;

export const WHITELABEL_HIDE_BRANDING_KEY = 'whitelabel_hide_branding';
export const OG_ACCENT_KEY = 'og_accent';
export const OG_TITLE_SUFFIX_KEY = 'og_title_suffix';

export interface OgAccentOption {
  key: string;
  hex: string;
  /* fbtee field under guildAdmin for the option's display label. */
  labelField: string;
}

/* The palette is deliberately small and theme-bound (ink-paper gold
 * family + four muted complements). Admins pick a key; the hex lives
 * only here (and in the OG worker's fallback literal for gold). */
export const OG_ACCENT_PALETTE: OgAccentOption[] = [
  { key: 'gold', hex: '#c9a35c', labelField: 'ogAccentGold' },
  { key: 'jade', hex: '#3fa37c', labelField: 'ogAccentJade' },
  { key: 'azure', hex: '#4a6fa5', labelField: 'ogAccentAzure' },
  { key: 'cinnabar', hex: '#c1442e', labelField: 'ogAccentCinnabar' },
  { key: 'violet', hex: '#7d5ba6', labelField: 'ogAccentViolet' },
];
export const OG_ACCENT_DEFAULT_KEY = 'gold';

export function ogAccentOption(key: unknown): OgAccentOption | null {
  const k = String(key ?? '').trim();
  return OG_ACCENT_PALETTE.find((o) => o.key === k) || null;
}

/* Hex for a stored key; '' when unset or invalid (callers fall back
 * to the default rendering, which for gold is the same hex). */
export function ogAccentHex(key: unknown): string {
  const opt = ogAccentOption(key);
  return opt ? opt.hex : '';
}

export const OG_TITLE_SUFFIX_MAX = 30;

/* One line of plain text, capped by code points (mirrors
 * sanitizeReminderCustomText's shape). */
export function sanitizeOgTitleSuffix(raw: unknown): string {
  const oneLine = String(raw ?? '').replace(/[\r\n]+/g, ' ').trim();
  return [...oneLine].slice(0, OG_TITLE_SUFFIX_MAX).join('');
}

export interface WhiteLabelSettings {
  hideBranding: boolean;
  ogAccent: string;
  ogTitleSuffix: string;
}

export async function getWhiteLabelSettings(
  d1: D1Database,
  slug: string,
): Promise<WhiteLabelSettings> {
  const guildId = await getGuildIdBySlug(d1, slug).catch(() => null);
  if (guildId == null) return { ...WHITELABEL_DEFAULTS };
  const [hide, accent, suffix] = await Promise.all([
    getSettingValue(d1, guildId, WHITELABEL_HIDE_BRANDING_KEY),
    getSettingValue(d1, guildId, OG_ACCENT_KEY),
    getSettingValue(d1, guildId, OG_TITLE_SUFFIX_KEY),
  ]);
  return {
    hideBranding: hide === '1',
    ogAccent: ogAccentOption(accent) ? String(accent).trim() : '',
    ogTitleSuffix: sanitizeOgTitleSuffix(suffix),
  };
}

export const WHITELABEL_DEFAULTS: WhiteLabelSettings = {
  hideBranding: false,
  ogAccent: '',
  ogTitleSuffix: '',
};

/* Presentation read (tier gates): member-facing chrome and the
 * OG cards compose from THIS variant. The two halves fall back
 * independently — while the paygate is ON, a guild below T3
 * shows the platform brand again and a guild below T2 renders
 * the default gold accent with no suffix, exactly the
 * pre-Premium rendering for that half; a T2 guild keeps its OG
 * customization while its branding returns. Stored settings stay
 * untouched in the data layer either way (freeze, not delete),
 * and while the paygate is OFF both halves honor the stored
 * settings as today. Admin reads keep using
 * getWhiteLabelSettings (raw) so an admin always sees their
 * stored configuration. */
export async function getEffectiveWhiteLabelSettings(
  d1: D1Database,
  slug: string,
): Promise<WhiteLabelSettings> {
  const guildId = await getGuildIdBySlug(d1, slug).catch(() => null);
  if (guildId == null) return { ...WHITELABEL_DEFAULTS };
  const [stored, hideLocked, ogLocked] = await Promise.all([
    getWhiteLabelSettings(d1, slug),
    legacyTierGateLocked(d1, guildId, WHITELABEL_HIDE_BRANDING_TIER),
    legacyTierGateLocked(d1, guildId, WHITELABEL_OG_TIER),
  ]);
  return {
    hideBranding: hideLocked ? WHITELABEL_DEFAULTS.hideBranding : stored.hideBranding,
    ogAccent: ogLocked ? WHITELABEL_DEFAULTS.ogAccent : stored.ogAccent,
    ogTitleSuffix: ogLocked ? WHITELABEL_DEFAULTS.ogTitleSuffix : stored.ogTitleSuffix,
  };
}

export async function setWhiteLabelSettings(
  d1: D1Database,
  slug: string,
  next: WhiteLabelSettings,
): Promise<void> {
  const guildId = await getGuildIdBySlug(d1, slug).catch(() => null);
  if (guildId == null) return;
  await setSettingValue(d1, guildId, WHITELABEL_HIDE_BRANDING_KEY, next.hideBranding ? '1' : '0');
  await setSettingValue(d1, guildId, OG_ACCENT_KEY, next.ogAccent);
  await setSettingValue(d1, guildId, OG_TITLE_SUFFIX_KEY, next.ogTitleSuffix);
}
