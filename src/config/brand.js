import { assetUrl } from '../utils/helpers.js';

/**
 * Default branding for the attendance register (preview + PDF).
 * The admin can override the institute name and logo from Settings -> Branding;
 * `withBranding()` merges those saved values over these defaults.
 *
 * - logoUrl: any image served from /public (square or circular works best)
 * - namePrimary / nameSecondary: rendered navy + gold on the same line
 * - tagline: use "•" to split into "LEFT • RIGHT" with a dot between
 */
export const REGISTER_BRAND = {
  namePrimary: 'JBS',
  nameSecondary: 'EDUCATION',
  tagline: 'LEARN TODAY • LEAD TOMORROW',
  logoUrl: '/brand/jbs-logo.jpg',
  reportTitle: 'STUDENT ATTENDANCE REGISTER',
  colors: {
    navy: '#192B50',
    gold: '#D2962D',
    metaBg: '#F4F7FB',
    metaBorder: '#D5DEE9',
  },
};

/** "JBS Education" -> { namePrimary: 'JBS', nameSecondary: 'EDUCATION' } (first word navy, the rest gold). */
export function splitInstituteName(name) {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return null;
  return {
    namePrimary: words[0].toUpperCase(),
    nameSecondary: words.slice(1).join(' ').toUpperCase(),
  };
}

/** Merge the admin-saved branding ({ instituteName, logoUrl }) over the defaults. */
export function withBranding(branding, base = REGISTER_BRAND) {
  const names = splitInstituteName(branding?.instituteName);
  return {
    ...base,
    ...(names || {}),
    ...(branding?.logoUrl ? { logoUrl: assetUrl(branding.logoUrl) } : {}),
  };
}
