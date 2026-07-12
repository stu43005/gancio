// slugify's strict mode drops every character outside its Latin charmap, so
// CJK (and other non-Latin scripts) collapse to '' — breaking tag matching and
// producing empty event/page URLs. This helper keeps those characters while
// still transliterating common Latin diacritics and ligatures.

// Ligatures that NFKD does NOT decompose but slugify used to transliterate.
const LIGATURES: Record<string, string> = {
  ß: 'ss', ẞ: 'ss',
  æ: 'ae', Æ: 'ae',
  œ: 'oe', Œ: 'oe',
  ø: 'o', Ø: 'o',
  đ: 'd', Đ: 'd',
  ł: 'l', Ł: 'l'
}

export interface CjkSlugifyOptions {
  /** lowercase the result */
  lower?: boolean
  /** what to put in place of runs of non letter/number characters (default '-') */
  replacement?: string
  /** locale used for lowercasing */
  locale?: string
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Slugify that preserves CJK / unicode letters instead of dropping them, while
 * transliterating Latin diacritics (café -> cafe) and ligatures (Straße -> strasse).
 */
export function cjkSlugify(input: string, options: CjkSlugifyOptions = {}): string {
  const { lower = false, replacement = '-', locale } = options

  let s = input.trim()
  // transliterate ligatures NFKD misses
  s = s.replace(/[ßẞæÆœŒøØđĐłŁ]/g, ch => LIGATURES[ch] ?? ch)
  // decompose and strip combining diacritical marks (café -> cafe)
  s = s.normalize('NFKD').replace(/[̀-ͯ]/g, '')
  if (lower) s = locale ? s.toLocaleLowerCase(locale) : s.toLowerCase()
  // collapse runs of anything that is not a unicode letter/number
  s = s.replace(/[^\p{L}\p{N}]+/gu, replacement)
  // trim the replacement from both ends (only meaningful when non-empty)
  if (replacement) {
    const re = new RegExp(`^(?:${escapeRegExp(replacement)})+|(?:${escapeRegExp(replacement)})+$`, 'g')
    s = s.replace(re, '')
  }
  return s
}
