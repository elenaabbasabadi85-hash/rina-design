import type { TextAnalysis } from '../analysis/contract';
import type { QualityTier } from '../config/personas';
import type { Answers } from '../config/questions';
import type { EstimateResult } from '../estimate/engine';
import type { EarlyContact } from './earlyContact';
import type { Lead } from './validate';

/**
 * Where consultation requests go (RINA-PLAN-v3 §2, phase 3).
 * This period: NO database and NO email service — requests stay in this browser's localStorage.
 * After the presentation only the implementation changes (a separate Supabase project, never elena ai);
 * the interface is async so that swap does not touch the callers.
 */
export interface StoredLead {
  id: string;
  /** ISO time the request was saved */
  createdAt: string;
  lang: 'fa' | 'en';
  contact: Lead;
  /** Optional name / phone the visitor left before the estimate (may differ from `contact`) */
  early?: EarlyContact;
  /** Full questionnaire answers: brief and estimate can be rebuilt from them (deterministic) */
  answers: Answers;
  tier: QualityTier | undefined;
  /** Estimate as the client saw it (kept even if the office later edits the rates) */
  estimate: EstimateResult | null;
  /** Free-text analysis as the client left it: source, chips, and which ones they removed (the office's trace) */
  analysis?: TextAnalysis;
  /** Always true in this period: nothing was sent anywhere */
  demo: true;
}

export type NewLead = Omit<StoredLead, 'id' | 'createdAt' | 'demo'>;

export interface SaveResult {
  lead: StoredLead;
  /** false if the browser refused storage (private mode, quota…): kept in memory for this visit only */
  persisted: boolean;
}

export interface LeadStore {
  save(lead: NewLead): Promise<SaveResult>;
  /** Newest first */
  list(): Promise<StoredLead[]>;
  get(id: string): Promise<StoredLead | undefined>;
  /** "Clear demo data" (admin, phase 5) */
  clear(): Promise<void>;
}

export const LEADS_KEY = 'rina.leads';
/** Keeps the demo well under the ~5 MB localStorage quota */
export const MAX_LEADS = 50;

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem' | 'removeItem'>;

function defaultStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null; // e.g. blocked site data
  }
}

const isLead = (v: unknown): v is StoredLead =>
  !!v && typeof v === 'object' && typeof (v as StoredLead).id === 'string' && typeof (v as StoredLead).contact?.name === 'string';

const newId = () => {
  try {
    return crypto.randomUUID();
  } catch {
    return `lead-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }
};

/** localStorage implementation. Every read/write is wrapped: a broken or blocked storage never breaks the flow. */
export function createLocalLeadStore(storage: Storage | null = defaultStorage(), now: () => Date = () => new Date()): LeadStore {
  let memory: StoredLead[] = [];

  const read = (): StoredLead[] => {
    try {
      const raw = storage?.getItem(LEADS_KEY);
      if (!raw) return memory;
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter(isLead) : memory;
    } catch {
      return memory; // unreadable or corrupt → fall back to this visit's requests
    }
  };

  const write = (leads: StoredLead[]): boolean => {
    memory = leads;
    try {
      if (!storage) return false;
      storage.setItem(LEADS_KEY, JSON.stringify(leads));
      return true;
    } catch {
      return false;
    }
  };

  return {
    async save(input) {
      const lead: StoredLead = { ...input, id: newId(), createdAt: now().toISOString(), demo: true };
      const persisted = write([lead, ...read()].slice(0, MAX_LEADS));
      return { lead, persisted };
    },
    async list() {
      return read();
    },
    async get(id) {
      return read().find((l) => l.id === id);
    },
    async clear() {
      memory = [];
      try {
        storage?.removeItem(LEADS_KEY);
      } catch {
        /* nothing to clear */
      }
    },
  };
}

/** The store the app uses in this period. */
export const leadStore: LeadStore = createLocalLeadStore();
