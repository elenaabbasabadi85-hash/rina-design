import { describe, expect, it } from 'vitest';
import { groupByContact } from '../src/admin/group';
import { createProjectsStore, freshSnapshot, PROJECTS_KEY, type FlowSnapshot } from '../src/experience/projects';
import type { StoredLead } from '../src/lead/leadStore';

function memoryStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), map: m };
}
const draft = (answers: FlowSnapshot['answers'], step = 3): FlowSnapshot => ({ ...freshSnapshot(), stage: 'questions', answers, step, furthest: step });
const done = (answers: FlowSnapshot['answers']): FlowSnapshot => ({ ...freshSnapshot(), stage: 'done', answers, step: 0, furthest: 30 });

describe('several projects in one visit', () => {
  it('the current questionnaire is mirrored as a draft', () => {
    const p = createProjectsStore(memoryStorage());
    p.sync(draft({ A1: 'interior_renovation', A4: 80 }));
    const s = p.get();
    expect(s.projects).toHaveLength(1);
    expect(s.projects[0]).toMatchObject({ status: 'draft', snapshot: { answers: { A4: 80 } } });
    expect(s.currentId).toBe(s.projects[0]!.id);
  });

  it('starting another project keeps the half-finished one as a draft', () => {
    const p = createProjectsStore(memoryStorage());
    p.sync(draft({ A1: 'interior_renovation' }));
    const first = p.get().currentId!;
    const fresh = p.startNew(draft({ A1: 'interior_renovation', A2: 'apartment' }));
    expect(fresh).toEqual(freshSnapshot());
    const s = p.get();
    expect(s.projects).toHaveLength(2);
    expect(s.currentId).not.toBe(first);
    expect(s.projects.find((x) => x.id === first)).toMatchObject({ status: 'draft', snapshot: { answers: { A2: 'apartment' } } });
  });

  it('an untouched project is reused, not piled up', () => {
    const p = createProjectsStore(memoryStorage());
    p.sync(freshSnapshot());
    p.startNew(freshSnapshot());
    p.startNew(freshSnapshot());
    expect(p.get().projects).toHaveLength(1);
  });

  it('a draft can be opened again, exactly where it was', () => {
    const p = createProjectsStore(memoryStorage());
    p.sync(draft({ A1: 'facade_design' }, 5));
    const first = p.get().currentId!;
    p.startNew(draft({ A1: 'facade_design' }, 5));
    p.sync(draft({ A1: 'interior_design' }, 2));
    const snap = p.open(first, draft({ A1: 'interior_design' }, 2));
    expect(snap).toMatchObject({ step: 5, answers: { A1: 'facade_design' } });
    expect(p.get().currentId).toBe(first);
    // the one left behind is kept as a draft
    expect(p.get().projects.filter((x) => x.status === 'draft')).toHaveLength(2);
  });

  it('each submitted project keeps its request id and estimate; a submitted one cannot be reopened for editing', () => {
    const p = createProjectsStore(memoryStorage());
    p.sync(draft({ A1: 'interior_design' }));
    const est = { status: 'unavailable', reason: 'no_rate' } as const;
    p.markSubmitted('lead-1', est, done({ A1: 'interior_design' }));
    const first = p.get().projects[0]!;
    expect(first).toMatchObject({ status: 'submitted', leadId: 'lead-1', estimate: est });
    p.startNew(done({ A1: 'interior_design' }));
    expect(p.open(first.id, freshSnapshot())).toBeNull();
    // syncing a later state never turns a submitted project back into a draft
    expect(p.get().projects[0]!.status).toBe('submitted');
  });

  it('contact details are remembered for the next project', () => {
    const storage = memoryStorage();
    const p = createProjectsStore(storage);
    p.setContact({ name: 'الینا', mobile: '09121234567', email: 'a@b.co', bestTime: 'evening' });
    // a reloaded tab reads them back
    expect(createProjectsStore(storage).get().contact).toEqual({ name: 'الینا', mobile: '09121234567', email: 'a@b.co', bestTime: 'evening' });
  });

  it('survives storage that throws and ignores corrupt data', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('quota');
      },
    };
    const p = createProjectsStore(broken);
    p.sync(draft({ A1: 'interior_design' }));
    expect(p.get().projects).toHaveLength(1);
    const bad = memoryStorage();
    bad.map.set(PROJECTS_KEY, '{"projects":[{"id":3},"x",null],"currentId":"nope"}');
    expect(createProjectsStore(bad).get()).toEqual({ projects: [], currentId: null, contact: null });
    bad.map.set(PROJECTS_KEY, 'not json');
    expect(createProjectsStore(bad).get().projects).toEqual([]);
  });
});

describe('admin: requests from the same contact are shown together', () => {
  const lead = (id: string, mobile: string, name = 'x'): StoredLead =>
    ({ id, createdAt: '', lang: 'fa', contact: { name, mobile, bestTime: 'any', notes: '', consent: true }, answers: {}, tier: undefined, estimate: null, demo: true }) as StoredLead;
  it('groups by mobile, keeping newest-first order', () => {
    const g = groupByContact([lead('c', '09121111111', 'Elena'), lead('b', '09122222222'), lead('a', '09121111111', 'Elena')]);
    expect(g.map((x) => x.leads.map((l) => l.id))).toEqual([['c', 'a'], ['b']]);
  });
});
