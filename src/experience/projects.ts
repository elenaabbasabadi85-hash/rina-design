import { useSyncExternalStore } from 'react';
import type { TextAnalysis } from '../analysis/contract';
import type { QualityTier } from '../config/personas';
import type { Answers } from '../config/questions';
import type { EstimateResult } from '../estimate/engine';
import type { Stage } from '../flow/store';

/**
 * Several projects in one visit (Elena, Aban 1405).
 *
 * The questionnaire store (src/flow/store.ts) always holds the project being worked on; this keeps
 * every project of the visit — the current one mirrored continuously, the others as saved
 * snapshots — so starting another project never loses a half-finished one (it stays a draft).
 * Each submitted project is its own request in the LeadStore. Contact details given once are
 * remembered and offered for the next project.
 *
 * Kept in sessionStorage («this visit»), every access wrapped in try/catch; if the browser refuses
 * storage the list lives in memory until the tab closes.
 */

export const PROJECTS_KEY = 'rina.projects.v1';

export interface FlowSnapshot {
  stage: Stage;
  answers: Answers;
  step: number;
  tier: QualityTier | undefined;
  analysis: TextAnalysis | undefined;
  furthest: number;
}

export interface Project {
  id: string;
  createdAt: string;
  status: 'draft' | 'submitted';
  snapshot: FlowSnapshot;
  /** Submitted: the request it became, and the estimate the client saw */
  leadId?: string;
  submittedAt?: string;
  estimate?: EstimateResult | null;
}

export interface ContactDraft {
  name: string;
  mobile: string;
  email: string;
  bestTime: string;
}

export interface ProjectsState {
  projects: Project[];
  currentId: string | null;
  contact: ContactDraft | null;
}

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;

const EMPTY: ProjectsState = { projects: [], currentId: null, contact: null };

export const freshSnapshot = (): FlowSnapshot => ({ stage: 'welcome', answers: {}, step: 0, tier: undefined, analysis: undefined, furthest: 0 });

/** A project that has nothing in it yet (no answer, still at the welcome) */
export const isEmpty = (p: Project) => p.snapshot.stage === 'welcome' && Object.keys(p.snapshot.answers).length === 0;

function newId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }
}

function defaultStorage(): Storage | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null;
  }
}

function parse(raw: string | null): ProjectsState {
  if (!raw) return EMPTY;
  try {
    const v = JSON.parse(raw) as Partial<ProjectsState> | null;
    if (!v || !Array.isArray(v.projects)) return EMPTY;
    const projects = v.projects.filter(
      (p): p is Project => !!p && typeof p.id === 'string' && (p.status === 'draft' || p.status === 'submitted') && !!p.snapshot && typeof p.snapshot === 'object' && typeof p.snapshot.stage === 'string',
    );
    const c = v.contact;
    const contact =
      c && typeof c === 'object' && typeof c.name === 'string' && typeof c.mobile === 'string'
        ? { name: c.name, mobile: c.mobile, email: typeof c.email === 'string' ? c.email : '', bestTime: typeof c.bestTime === 'string' ? c.bestTime : 'any' }
        : null;
    const currentId = typeof v.currentId === 'string' && projects.some((p) => p.id === v.currentId) ? v.currentId : null;
    return { projects, currentId, contact };
  } catch {
    return EMPTY;
  }
}

export interface ProjectsStore {
  get(): ProjectsState;
  subscribe(fn: () => void): () => void;
  /** Mirrors the questionnaire into the current project (creating it the first time). */
  sync(snapshot: FlowSnapshot, now?: Date): void;
  /**
   * Keeps the current project (a draft unless it was submitted) and makes a new, empty one current.
   * Returns the snapshot to load into the questionnaire.
   */
  startNew(current: FlowSnapshot, now?: Date): FlowSnapshot;
  /** Keeps the current project and makes draft `id` current; returns its snapshot (or null). */
  open(id: string, current: FlowSnapshot): FlowSnapshot | null;
  /** The current project became a request */
  markSubmitted(leadId: string, estimate: EstimateResult | null, snapshot: FlowSnapshot, now?: Date): void;
  setContact(c: ContactDraft): void;
}

export function createProjectsStore(storage: Storage | null = defaultStorage()): ProjectsStore {
  let memory: string | null = null;
  const read = () => {
    try {
      return storage ? storage.getItem(PROJECTS_KEY) : memory;
    } catch {
      return memory;
    }
  };
  let state = parse(read());
  const listeners = new Set<() => void>();
  const commit = (next: ProjectsState) => {
    state = next;
    const raw = JSON.stringify(next);
    memory = raw;
    try {
      storage?.setItem(PROJECTS_KEY, raw);
    } catch {
      /* private mode, quota: kept in memory for this visit */
    }
    listeners.forEach((fn) => fn());
  };

  const withCurrent = (s: ProjectsState, snapshot: FlowSnapshot, now: Date): ProjectsState => {
    if (s.currentId && s.projects.some((p) => p.id === s.currentId)) {
      return {
        ...s,
        projects: s.projects.map((p) => (p.id === s.currentId ? { ...p, snapshot, status: p.status === 'submitted' || snapshot.stage === 'done' ? 'submitted' : 'draft' } : p)),
      };
    }
    const p: Project = { id: newId(), createdAt: now.toISOString(), status: snapshot.stage === 'done' ? 'submitted' : 'draft', snapshot };
    return { ...s, projects: [...s.projects, p], currentId: p.id };
  };

  return {
    get: () => state,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    sync(snapshot, now = new Date()) {
      commit(withCurrent(state, snapshot, now));
    },
    startNew(current, now = new Date()) {
      const s = withCurrent(state, current, now);
      const fresh = freshSnapshot();
      // an untouched project is reused rather than piling up empty drafts
      const cur = s.projects.find((p) => p.id === s.currentId)!;
      if (isEmpty(cur)) {
        commit(s);
        return fresh;
      }
      const p: Project = { id: newId(), createdAt: now.toISOString(), status: 'draft', snapshot: fresh };
      commit({ ...s, projects: [...s.projects, p], currentId: p.id });
      return fresh;
    },
    open(id, current) {
      const target = state.projects.find((p) => p.id === id);
      if (!target || target.status !== 'draft') return null;
      const s = withCurrent(state, current, new Date());
      // leaving an empty project behind: drop it
      const projects = s.projects.filter((p) => p.id === id || p.id !== s.currentId || !isEmpty(p));
      commit({ ...s, projects, currentId: id });
      return target.snapshot;
    },
    markSubmitted(leadId, estimate, snapshot, now = new Date()) {
      const s = withCurrent(state, snapshot, now);
      commit({
        ...s,
        projects: s.projects.map((p) => (p.id === s.currentId ? { ...p, status: 'submitted', leadId, estimate, submittedAt: now.toISOString() } : p)),
      });
    },
    setContact(c) {
      commit({ ...state, contact: { name: c.name, mobile: c.mobile, email: c.email, bestTime: c.bestTime } });
    },
  };
}

export const projectsStore: ProjectsStore = createProjectsStore();

export function useProjects(): ProjectsState {
  return useSyncExternalStore(projectsStore.subscribe, projectsStore.get, projectsStore.get);
}
