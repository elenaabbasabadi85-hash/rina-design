import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { branchOf, isComplete, isValidAnswer, workTypeOf, type Answers } from '../config/questions';
import { useRateTable } from '../config/rateStore';
import { estimateForAnswers } from '../estimate/forAnswers';
import { totalRange } from '../estimate/format';
import { answerRows, type AnswerRow } from '../flow/answerText';
import { currentQuestion, resumeTarget } from '../flow/store';
import { formatNumber } from '../i18n/format';
import { returnFromEdit, startEdit } from './editSession';
import { flowStore, openProject, startAnotherProject, useFlow } from './flow';
import { earlyContactStore, useEarlyContact } from '../lead/earlyContact';
import { projectsStore, useProjects, isEmpty, type Project } from './projects';
import { useUi } from './uiStore';

/**
 * Editing answers and the projects of this visit (Elena, Aban 1405): the question navigation
 * (Back · Next · Continue where I left off), «ویرایش پاسخ‌ها», «پروژه‌های من» and the short notice.
 * Same peach-gold glass as the rest of the space (src/index.css «3D space»).
 */

const btn = 'min-h-11 rounded-full px-4 text-sm focus-visible:outline-2';
const btnPrimary = `${btn} lq-primary`;
const btnGhost = `${btn} lq-btn`;

// ------------------------------------------------------------------ question navigation

/** Questions answered by tapping a card (they move on by themselves, so they get a «بعدی» once answered) */
const TAP_TYPES = new Set(['single', 'pair', 'location']);

export function QuestionNav() {
  const { t } = useTranslation();
  const stage = useFlow((s) => s.stage);
  const answers = useFlow((s) => s.answers);
  const step = useFlow((s) => s.step);
  const furthest = useFlow((s) => s.furthest);
  const view = useUi((s) => s.view);
  const editReturn = useUi((s) => s.editReturn);
  if (stage !== 'questions' || view !== 'questions') return null;
  const q = currentQuestion({ stage, answers, step });
  if (!q) return null;
  const answered = answers[q.id] !== undefined && isValidAnswer(q, answers[q.id]);
  const target = resumeTarget({ stage, answers, step, furthest });
  const canReturn = !!editReturn && isComplete(answers);
  const clear = () => useUi.getState().set({ locationKind: null, draft: '' });

  return (
    <>
      {step > 0 && (
        <button
          type="button"
          data-testid="question-back"
          onClick={() => {
            clear();
            flowStore.getState().back();
          }}
          className={`lq ${btn} fixed top-16 z-10 ltr:left-4 rtl:right-4`}
        >
          <span aria-hidden="true" className="inline-block rtl:-scale-x-100">
            ‹
          </span>{' '}
          {t('flow.back')}
        </button>
      )}
      <div className="fixed top-16 z-10 flex gap-2 ltr:right-4 rtl:left-4">
        {canReturn ? (
          <button type="button" onClick={() => returnFromEdit(flowStore)} className={btnPrimary}>
            {t('flow.backToSummary')}
          </button>
        ) : (
          target !== null && (
            <button
              type="button"
              data-testid="question-resume"
              onClick={() => {
                clear();
                flowStore.getState().resume();
              }}
              className={`lq ${btn}`}
            >
              {t('flow.resume')}
            </button>
          )
        )}
        {answered && TAP_TYPES.has(q.type) && (
          <button
            type="button"
            data-testid="question-next"
            onClick={() => {
              clear();
              flowStore.getState().next();
            }}
            className={btnPrimary}
          >
            {t('flow.next')}{' '}
            <span aria-hidden="true" className="inline-block rtl:-scale-x-100">
              ›
            </span>
          </button>
        )}
      </div>
    </>
  );
}

/** «ویرایش پاسخ‌ها» at the brief and the estimate (before the request is sent) */
export function EditAnswersButton() {
  const { t } = useTranslation();
  const stage = useFlow((s) => s.stage);
  const zoom = useUi((s) => s.zoom);
  const formOpen = useUi((s) => s.formOpen);
  if ((stage !== 'brief' && stage !== 'estimate') || zoom || formOpen) return null;
  return (
    <button type="button" data-testid="edit-answers" onClick={() => useUi.getState().set({ summaryOpen: true })} className={`lq ${btn} fixed top-16 z-10 ltr:left-4 rtl:right-4`}>
      <span aria-hidden="true">✎</span> {t('summary.open')}
    </button>
  );
}

/**
 * Optional «name and phone» box before the estimate. Never required, never validated: empty is fine,
 * and whatever is typed is only stored (session) and offered again in the request form.
 */
export function EarlyContactBox() {
  const { t } = useTranslation();
  const stage = useFlow((s) => s.stage);
  const zoom = useUi((s) => s.zoom);
  const formOpen = useUi((s) => s.formOpen);
  const saved = useEarlyContact();
  if ((stage !== 'brief' && stage !== 'estimate') || zoom || formOpen) return null;
  return (
    <details data-testid="early-contact" className="lq fixed top-28 z-10 w-[min(15rem,70vw)] rounded-2xl px-3 py-2 text-sm ltr:left-4 rtl:right-4">
      <summary className="min-h-8 cursor-pointer select-none">{t('experience.early.title')}</summary>
      <p className="mt-1 text-xs text-[var(--sp-ink-soft)]">{t('experience.early.hint')}</p>
      <label className="mt-2 block text-xs" htmlFor="early-name">
        {t('experience.early.name')}
      </label>
      <input id="early-name" autoComplete="name" className="lq-field" value={saved?.name ?? ''} onChange={(e) => earlyContactStore.set({ ...saved, name: e.target.value })} />
      <label className="mt-2 block text-xs" htmlFor="early-phone">
        {t('experience.early.phone')}
      </label>
      <input id="early-phone" inputMode="tel" autoComplete="tel" dir="ltr" className="lq-field rtl:text-right" value={saved?.phone ?? ''} onChange={(e) => earlyContactStore.set({ ...saved, phone: e.target.value })} />
    </details>
  );
}

// ------------------------------------------------------------------ dialogs

function Dialog({ title, onClose, children, testId }: { title: string; onClose: () => void; children: ReactNode; testId: string }) {
  const { t } = useTranslation();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[rgba(70,44,22,0.3)] p-3" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby={`${testId}-title`} data-testid={testId} className="lq lq-dense flex max-h-[90vh] w-[min(560px,94vw)] flex-col rounded-[2rem] p-5 sm:p-6">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id={`${testId}-title`} ref={heading} tabIndex={-1} className="text-lg font-bold outline-none">
            {title}
          </h2>
          <button type="button" onClick={onClose} aria-label={t('summary.close')} className={`${btnGhost} w-11 px-0 text-base`}>
            <span aria-hidden="true">✕</span>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function AnswerList({ rows, answers, onEdit }: { rows: AnswerRow[]; answers: Answers; onEdit?: (index: number) => void }) {
  const { t } = useTranslation();
  const sectionName = (s: AnswerRow['section']) => t(s === 'B' && branchOf(answers) === 'facade' ? 'sections.BF' : `sections.${s}`);
  return (
    <div className="-mx-1 min-h-0 overflow-auto px-1">
      {(['A', 'B', 'C', 'D'] as const).map((section) => {
        const list = rows.filter((r) => r.section === section);
        if (!list.length) return null;
        return (
          <section key={section} className="mb-3">
            <h3 className="mb-1 text-xs font-bold tracking-wide text-[var(--sp-bronze-deep)]">{sectionName(section)}</h3>
            <ul className="divide-y divide-[rgba(217,165,95,0.3)] rounded-2xl border border-white/90 bg-white/55">
              {list.map((r) => (
                <li key={r.id} className="flex items-center gap-3 px-4 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-[var(--sp-ink-soft)]">{r.title}</p>
                    <p className="text-sm font-medium break-words">{r.answer || <span className="text-[var(--sp-ink-soft)]">{t('summary.skipped')}</span>}</p>
                  </div>
                  {onEdit && (
                    <button type="button" data-edit={r.id} onClick={() => onEdit(r.index)} aria-label={`${t('summary.edit')}: ${r.title}`} className={`${btnGhost} shrink-0`}>
                      {t('summary.edit')}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/** «ویرایش پاسخ‌ها»: every answer, each with «ویرایش» (jumps to the question, then back here) */
export function AnswersDialog() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'fa';
  const open = useUi((s) => s.summaryOpen);
  const stage = useFlow((s) => s.stage);
  const answers = useFlow((s) => s.answers);
  const rows = useMemo(() => answerRows(answers, t, lang), [answers, t, lang]);
  if (!open || (stage !== 'brief' && stage !== 'estimate')) return null;
  const close = () => useUi.getState().set({ summaryOpen: false });
  return (
    <Dialog title={t('summary.title')} onClose={close} testId="answers">
      <p className="mb-3 text-sm text-[var(--sp-ink-soft)]">{t('summary.intro')}</p>
      <AnswerList rows={rows} answers={answers} onEdit={(index) => startEdit(flowStore, index)} />
      <div className="mt-3 flex justify-end">
        <button type="button" onClick={close} className={btnPrimary}>
          {t('summary.done')}
        </button>
      </div>
    </Dialog>
  );
}

// ------------------------------------------------------------------ projects

/** «بازسازی داخلی — ۸۰ متر مربع», or «پروژه‌ی جدید» before the work type is known */
export function projectTitle(answers: Answers, t: (k: string, o?: Record<string, unknown>) => string, lang: 'fa' | 'en'): string {
  const work = workTypeOf(answers);
  if (!work) return t('projects.untitled');
  const qty = (answers.A4 ?? answers.A4L ?? answers.A4F) as number | undefined;
  const unit = answers.A4F !== undefined && answers.A4 === undefined && answers.A4L === undefined ? 'floor' : 'm2';
  const name = t(`questions.A1.options.${work}`);
  return typeof qty === 'number' ? t('projects.titleFmt', { work: name, qty: `${formatNumber(qty, lang)} ${t(`units.${unit}`)}` }) : name;
}

function useProjectEstimate(p: Project): string {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'fa';
  const rates = useRateTable();
  const n = (v: number) => formatNumber(v, lang);
  if (p.status === 'submitted' && p.estimate?.status === 'ok') return totalRange(p.estimate, t, n);
  const a = p.snapshot.answers;
  if (!isComplete(a)) return t('projects.noEstimate');
  const r = estimateForAnswers(a, p.snapshot.tier, rates).result;
  return r.status === 'ok' ? totalRange(r, t, n) : t('estimate.unavailable');
}

function ProjectRow({ p, current }: { p: Project; current: boolean }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'fa';
  const estimate = useProjectEstimate(p);
  const title = projectTitle(p.snapshot.answers, t, lang);
  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3" data-project={p.id}>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 font-bold">
          <span className="break-words">{title}</span>
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${p.status === 'submitted' ? 'bg-[rgba(255,126,51,0.16)] text-[#B4501A]' : 'bg-white/80 text-[var(--sp-bronze-deep)]'}`}>
            {t(`projects.status.${p.status}`)}
          </span>
          {current && <span className="text-[11px] text-[var(--sp-ink-soft)]">· {t('projects.current')}</span>}
        </p>
        <p className="mt-0.5 text-[13px] text-[var(--sp-ink-soft)]">{estimate}</p>
      </div>
      {p.status === 'submitted' ? (
        <button type="button" onClick={() => useUi.getState().set({ viewProject: p.id, projectsOpen: false })} className={btnGhost} aria-label={`${t('projects.view')}: ${title}`}>
          {t('projects.view')}
        </button>
      ) : (
        !current && (
          <button type="button" onClick={() => openProject(p.id)} className={btnPrimary} aria-label={`${t('projects.open')}: ${title}`}>
            {t('projects.open')}
          </button>
        )
      )}
    </li>
  );
}

/** «پروژه‌های من»: the projects of this visit */
export function ProjectsDialog() {
  const { t } = useTranslation();
  const open = useUi((s) => s.projectsOpen);
  const { projects, currentId } = useProjects();
  if (!open) return null;
  const list = projects.filter((p) => p.id === currentId || !isEmpty(p));
  const close = () => useUi.getState().set({ projectsOpen: false });
  return (
    <Dialog title={t('projects.title')} onClose={close} testId="projects">
      <ul className="min-h-0 divide-y divide-[rgba(217,165,95,0.3)] overflow-auto rounded-2xl border border-white/90 bg-white/55">
        {list.map((p) => (
          <ProjectRow key={p.id} p={p} current={p.id === currentId} />
        ))}
      </ul>
      <p className="mt-3 text-xs text-[var(--sp-ink-soft)]">{t('projects.note')}</p>
      <div className="mt-3 flex justify-end">
        <button type="button" data-testid="start-another" onClick={startAnotherProject} className={btnPrimary}>
          + {t('projects.new')}
        </button>
      </div>
    </Dialog>
  );
}

/** A submitted project, read-only: its answers and the estimate it was sent with */
export function ProjectView() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'fa';
  const id = useUi((s) => s.viewProject);
  const { projects } = useProjects();
  const p = projects.find((x) => x.id === id);
  const rows = useMemo(() => (p ? answerRows(p.snapshot.answers, t, lang) : []), [p, t, lang]);
  if (!p) return null;
  const close = () => useUi.getState().set({ viewProject: null, projectsOpen: true });
  return (
    <Dialog title={projectTitle(p.snapshot.answers, t, lang)} onClose={close} testId="project-view">
      <ProjectViewEstimate p={p} />
      <AnswerList rows={rows} answers={p.snapshot.answers} />
    </Dialog>
  );
}

function ProjectViewEstimate({ p }: { p: Project }) {
  const { t } = useTranslation();
  const estimate = useProjectEstimate(p);
  return (
    <p className="mb-3 rounded-2xl border border-white/90 bg-white/55 px-4 py-3 text-sm">
      <span className="text-[var(--sp-ink-soft)]">{t('projects.status.submitted')} · </span>
      <strong className="text-[#B4501A]">{estimate}</strong>
    </p>
  );
}

/** «پروژه‌های من» in the bottom menu */
export function ProjectsButton() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'fa';
  const { projects, currentId } = useProjects();
  const count = projects.filter((p) => p.id === currentId || !isEmpty(p)).length;
  return (
    <button type="button" data-testid="my-projects" onClick={() => useUi.getState().set({ projectsOpen: true })} className="stage-item">
      <span aria-hidden="true" className="stage-num">
        {formatNumber(Math.max(count, 1), lang)}
      </span>
      {t('projects.title')}
    </button>
  );
}

/** The short notice (e.g. «با تغییر این پاسخ، چند سؤال بعدی تغییر کرد») */
export function Notice() {
  const { t } = useTranslation();
  const notice = useUi((s) => s.notice);
  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(() => useUi.getState().set({ notice: null }), 5000);
    return () => window.clearTimeout(id);
  }, [notice]);
  return (
    <div aria-live="polite" className="pointer-events-none fixed top-28 left-1/2 z-20 -translate-x-1/2">
      {notice && (
        <p data-testid="notice" className="lq rounded-full px-5 py-2 text-sm font-medium">
          <span aria-hidden="true" className="me-2 inline-block size-2 rounded-full bg-[var(--sp-orange)] align-middle" />
          {t(notice)}
        </p>
      )}
    </div>
  );
}

export { projectsStore };
