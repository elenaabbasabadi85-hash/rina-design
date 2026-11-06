/** Converts Persian (۰–۹) and Arabic-Indic (٠–٩) digits to Latin and drops thousands separators. */
export function normalizeDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[٬,\s]/g, '')
    .replace(/٫/g, '.');
}

/** Parses a user-typed number (any digit script). Returns null for anything that is not a plain number. */
export function parseLocalizedNumber(input: string): number | null {
  const s = normalizeDigits(input.trim());
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  return Number(s);
}
