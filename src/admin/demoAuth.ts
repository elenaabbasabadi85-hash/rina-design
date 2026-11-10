import { normalizeDigits } from '../lib/digits';

/**
 * Demo admin login (RINA-PLAN-v3 phase 5) — FOR THE PRESENTATION ONLY, NOT SECURITY.
 * The password ships inside the site's JavaScript and the data it "protects" is this
 * browser's own localStorage, so anyone with the page can read both. The login screen says so.
 * Real admin login (server side, httpOnly cookie, attempt limits — PRD FR-10) comes after the
 * presentation, together with the separate Supabase project.
 */
export const DEMO_PASSWORD = 'rina1405';

const SESSION_KEY = 'rina.admin';

/** Accepts Persian/Arabic digits, surrounding spaces and any letter case. */
export function checkDemoPassword(input: string): boolean {
  return normalizeDigits(input).toLowerCase() === DEMO_PASSWORD;
}

/** "Logged in" lasts for this tab only (sessionStorage); blocked storage just means logging in again. */
export function isDemoSession(): boolean {
  try {
    return sessionStorage.getItem(SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export function setDemoSession(on: boolean): void {
  try {
    if (on) sessionStorage.setItem(SESSION_KEY, '1');
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* storage blocked: the session lives in React state only */
  }
}
