import { useSyncExternalStore } from 'react';
import { normalizeDigits } from '../lib/digits';

/**
 * Optional «name and phone» box shown before the estimate. Nothing here is required or validated:
 * empty means nothing is stored, and a phone that is not an Iranian mobile is simply kept as typed.
 * Kept in sessionStorage («this visit», every access in try/catch); falls back to memory.
 */

export interface EarlyContact {
  name?: string;
  phone?: string;
}

export const EARLY_CONTACT_KEY = 'rina.earlyContact.v1';

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Trims, caps the length, normalizes digits in the phone; returns undefined when both are empty */
export function cleanEarlyContact(input: EarlyContact | null | undefined): EarlyContact | undefined {
  const name = (input?.name ?? '').trim().slice(0, 80);
  const phone = normalizeDigits(input?.phone ?? '').trim().slice(0, 30);
  if (!name && !phone) return undefined;
  return { ...(name ? { name } : {}), ...(phone ? { phone } : {}) };
}

export function createEarlyContactStore(storage: Storage | null = defaultStorage()) {
  let value: EarlyContact | undefined;
  const listeners = new Set<() => void>();
  try {
    const raw = storage?.getItem(EARLY_CONTACT_KEY);
    if (raw) value = cleanEarlyContact(JSON.parse(raw) as EarlyContact);
  } catch {
    /* unreadable → start empty */
  }
  return {
    get: () => value,
    set(next: EarlyContact) {
      value = cleanEarlyContact(next);
      try {
        if (value) storage?.setItem(EARLY_CONTACT_KEY, JSON.stringify(value));
        else storage?.removeItem(EARLY_CONTACT_KEY);
      } catch {
        /* kept in memory for this visit */
      }
      listeners.forEach((l) => l());
    },
    subscribe(l: () => void) {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
  };
}

function defaultStorage(): Storage | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null;
  }
}

export const earlyContactStore = createEarlyContactStore();

export const useEarlyContact = () => useSyncExternalStore(earlyContactStore.subscribe, earlyContactStore.get, earlyContactStore.get);
