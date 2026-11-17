import { useSyncExternalStore } from 'react';
import type { QualityTier } from './personas';
import type { RateKey } from '../estimate/engine';
import type { RateTable, ZoneGroup } from '../estimate/engine';
import { SAMPLE_RATE_TABLE } from './rates';

/**
 * Rates and zone coefficients edited in the demo admin panel (RINA-PLAN-v3 phase 5).
 * No database in this period: edits live in this browser's localStorage (`rina.rates`) and are
 * laid over the sample table from rates.ts. Every rate stays is_sample=true — the office's
 * worksheet is still empty, so the "rates are samples" label keeps showing.
 * Corrupt or out-of-range stored values are ignored, never shown to a client.
 */

export const RATES_KEY = 'rina.rates';

/** Sanity limits for the editor (Toman per unit, and zone multiplier) */
export const RATE_LIMITS = { min: 100_000, max: 100_000_000_000 } as const;
export const ZONE_LIMITS = { min: 0.3, max: 3 } as const;

export interface RateEdit {
  workType: RateKey;
  tier: QualityTier;
  min: number;
  max: number;
}

export interface RateOverrides {
  rates: RateEdit[];
  zones: Partial<Record<ZoneGroup, number>>;
  updatedAt: string;
}

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem' | 'removeItem'>;

function defaultStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
export const validRate = (min: unknown, max: unknown) => finite(min) && finite(max) && min >= RATE_LIMITS.min && max <= RATE_LIMITS.max && min <= max;
export const validZone = (v: unknown) => finite(v) && v >= ZONE_LIMITS.min && v <= ZONE_LIMITS.max;

/** Lays the valid parts of `o` over the sample table. */
export function applyOverrides(o: RateOverrides | null, base: RateTable = SAMPLE_RATE_TABLE): RateTable {
  if (!o) return base;
  const edits = new Map(o.rates.filter((r) => validRate(r.min, r.max)).map((r) => [`${r.workType}/${r.tier}`, r]));
  const zones = { ...base.zones };
  for (const z of Object.keys(zones) as ZoneGroup[]) if (validZone(o.zones[z])) zones[z] = o.zones[z]!;
  return {
    rates: base.rates.map((row) => {
      const e = edits.get(`${row.workType}/${row.tier}`);
      return e ? { ...row, min: Math.round(e.min), max: Math.round(e.max) } : row;
    }),
    zones,
    durations: base.durations,
  };
}

/** Only what differs from the sample table is stored. */
export function diffFromSample(table: RateTable, now: Date = new Date()): RateOverrides | null {
  const rates = table.rates
    .filter((r) => {
      const s = SAMPLE_RATE_TABLE.rates.find((x) => x.workType === r.workType && x.tier === r.tier);
      return !s || s.min !== r.min || s.max !== r.max;
    })
    .map(({ workType, tier, min, max }) => ({ workType, tier, min, max }));
  const zones: Partial<Record<ZoneGroup, number>> = {};
  for (const z of Object.keys(table.zones) as ZoneGroup[]) if (table.zones[z] !== SAMPLE_RATE_TABLE.zones[z]) zones[z] = table.zones[z];
  return rates.length || Object.keys(zones).length ? { rates, zones, updatedAt: now.toISOString() } : null;
}

function parse(raw: string | null): RateOverrides | null {
  if (!raw) return null;
  try {
    const v: unknown = JSON.parse(raw);
    if (!v || typeof v !== 'object') return null;
    const o = v as Partial<RateOverrides>;
    return {
      rates: Array.isArray(o.rates) ? o.rates.filter((r): r is RateEdit => !!r && typeof r === 'object' && typeof r.workType === 'string' && typeof r.tier === 'string') : [],
      zones: o.zones && typeof o.zones === 'object' ? o.zones : {},
      updatedAt: typeof o.updatedAt === 'string' ? o.updatedAt : '',
    };
  } catch {
    return null;
  }
}

export interface RateStore {
  /** The table every estimate uses (sample + this browser's edits) */
  table(): RateTable;
  overrides(): RateOverrides | null;
  /** false if the browser refused storage */
  save(table: RateTable): boolean;
  reset(): void;
  subscribe(fn: () => void): () => void;
}

export function createRateStore(storage: Storage | null = defaultStorage()): RateStore {
  const listeners = new Set<() => void>();
  let memory: string | null = null;
  let cacheRaw: string | null | undefined;
  let cache: RateTable = SAMPLE_RATE_TABLE;

  const raw = () => {
    try {
      return storage ? storage.getItem(RATES_KEY) : memory;
    } catch {
      return memory;
    }
  };
  const emit = () => listeners.forEach((fn) => fn());

  const store: RateStore = {
    table() {
      const r = raw();
      if (r !== cacheRaw) {
        cacheRaw = r;
        cache = applyOverrides(parse(r));
      }
      return cache; // stable identity while nothing changed (useSyncExternalStore)
    },
    overrides: () => parse(raw()),
    save(table) {
      const o = diffFromSample(table);
      const value = o ? JSON.stringify(o) : null;
      memory = value;
      let ok = true;
      try {
        if (!storage) ok = false;
        else if (value) storage.setItem(RATES_KEY, value);
        else storage.removeItem(RATES_KEY);
      } catch {
        ok = false;
      }
      emit();
      return ok;
    },
    reset() {
      memory = null;
      try {
        storage?.removeItem(RATES_KEY);
      } catch {
        /* nothing stored */
      }
      emit();
    },
    subscribe(fn) {
      listeners.add(fn);
      // the admin panel may be open in another tab of the same browser
      const onStorage = (e: StorageEvent) => e.key === RATES_KEY && fn();
      if (typeof window !== 'undefined') window.addEventListener('storage', onStorage);
      return () => {
        listeners.delete(fn);
        if (typeof window !== 'undefined') window.removeEventListener('storage', onStorage);
      };
    },
  };
  return store;
}

export const rateStore: RateStore = createRateStore();

/** The current rate table; re-renders when the admin saves or resets (this tab or another). */
export function useRateTable(): RateTable {
  return useSyncExternalStore(rateStore.subscribe, rateStore.table, rateStore.table);
}
