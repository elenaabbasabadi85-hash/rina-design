import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { analysisFor, sanitizeText, toInsights } from '../analysis/contract';
import { isValidAnswer, visibleQuestions, type LocationValue, type NumberQuestion, type Question } from '../config/questions';
import { analysisOf, currentQuestion } from '../flow/store';
import { totalRange } from '../estimate/format';
import { formatNumber } from '../i18n/format';
import { EmailPreview } from '../email/EmailPreview';
import { buildManagerEmail, type ManagerEmail } from '../email/managerEmail';
import { earlyContactStore } from '../lead/earlyContact';
import { leadStore } from '../lead/leadStore';
import { faDigits, insightText, summarizeLead } from '../lead/leadSummary';
import { buildNotifyText, notifyOffice } from '../lead/notifyOffice';
import { normalizeMobile, validateLead, type Lead, type LeadField } from '../lead/validate';
import { parseLocalizedNumber } from '../lib/digits';
import { SECTION_STOP, STOPS } from '../scene/atrium/stops';
import { useBrief } from '../scene/stations/BriefStation';
import { useEstimate } from '../scene/stations/EstimateStation';
import { useAnalysisStatus } from './analysis';
import { music } from './audio';
import { MascotGuide } from './MascotGuide';
import { flowStore, snapshotOf, startAnotherProject, useFlow } from './flow';
import { questionStopOf, useTargetStop } from './atrium';
import { AnswersDialog, EarlyContactBox, EditAnswersButton, Notice, ProjectsButton, ProjectsDialog, ProjectView, QuestionNav } from './Panels';
import { projectsStore } from './projects';
import { openQuestion } from './stageCards';
import { StageFolder, useFolder } from './StageFolder';
import { clampZoom, ROOM, useUi, writeMuted, type View } from './uiStore';

// Peach-gold liquid glass (src/index.css, «3D space»): cream glass surfaces, gradient primary, glass secondary
const glass = 'lq';
const btn = 'min-h-11 rounded-full px-4 text-sm focus-visible:outline-2';
const btnPrimary = `${btn} lq-primary`;
const btnGhost = `${btn} lq-btn`;

/** "01" / "۰۱": the small number of a stage in the bottom menu */
const stageNum = (n: number, lang: 'fa' | 'en') => formatNumber(n, lang).padStart(2, formatNumber(0, lang));


export function Overlays({ onExit }: { onExit: () => void }) {
  return (
    <>
      <TopBar onExit={onExit} />
      {ROOM === 'classic' ? <Nav /> : <AtriumNav />}
      {ROOM === 'atrium' && <StageFolder />}
      <QuestionNav />
      <EditAnswersButton />
      <EarlyContactBox />
      <InputBar />
      <InsightChips />
      <ZoomControls />
      <FormDialog />
      <AnswersDialog />
      <ProjectsDialog />
      <ProjectView />
      <Notice />
      <MascotGuide />
      <Loader />
      <FpsMeter />
    </>
  );
}

// ------------------------------------------------------------------ top bar

function TopBar({ onExit }: { onExit: () => void }) {
  const { t } = useTranslation();
  const muted = useUi((s) => s.muted);
  const toggleMute = () => {
    const m = !muted;
    useUi.getState().set({ muted: m });
    writeMuted(m);
    music.setMuted(m);
  };
  return (
    <>
      <div className="pointer-events-none fixed top-4 z-10 font-en text-[13px] font-bold tracking-[0.35em] text-white/85 ltr:left-5 rtl:right-5">
        RINA DESIGN
      </div>
      <div className="fixed top-3 z-10 flex gap-2 ltr:right-4 rtl:left-4">
        <button type="button" onClick={toggleMute} aria-pressed={muted} className={`${glass} ${btn}`}>
          <span aria-hidden="true">{muted ? '🔇' : '🔊'}</span> {muted ? t('experience.unmute') : t('experience.mute')}
        </button>
        <button type="button" onClick={onExit} className={`${glass} ${btn}`}>
          {t('experience.exit')}
        </button>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ free-text chips on the brief

/**
 * «برداشت من از متن شما» (RINA-PLAN-v3 §4 item 4, PRD FR-11): what was understood from the free
 * text D2, as chips above the brief. Each chip is a quote of the client's own words; removing one
 * takes its effect out of the brief at once. HTML rather than a 3D panel, so every chip is a real
 * button (keyboard, screen reader, touch) in both rooms.
 */
function InsightChips() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'fa';
  const view = useUi((s) => s.view);
  const stage = useFlow((s) => s.stage);
  const d2 = useFlow((s) => s.answers.D2);
  const stored = useFlow((s) => s.analysis);
  const pending = useAnalysisStatus((s) => s.pending);
  const analysis = useMemo(() => analysisFor(d2, stored), [d2, stored]);
  const box = useRef<HTMLElement>(null);

  if (view !== 'brief' || stage === 'welcome' || stage === 'questions') return null;
  const all = analysis ? toInsights(analysis.result) : [];
  const reading = !analysis && pending && !!sanitizeText(d2);
  if (!all.length && !reading) return null;
  const shown = all.filter((i) => !analysis!.removed.includes(i.id));
  const removed = all.length - shown.length;
  const flow = flowStore.getState();

  return (
    <section
      ref={box}
      tabIndex={-1}
      aria-label={t('insights.title')}
      data-testid="insights"
      className={`${glass} fixed top-28 left-1/2 z-10 max-h-[30vh] w-[min(820px,94vw)] -translate-x-1/2 overflow-auto rounded-3xl px-4 py-3 outline-none xl:top-16`}
    >
      <div className="mb-2 flex flex-wrap items-baseline gap-x-3">
        <h2 className="text-sm font-bold text-[var(--sp-bronze-deep)]">{t('insights.title')}</h2>
        {!reading && shown.length > 0 && <p className="text-xs text-[var(--sp-ink-soft)]">{t('insights.hint')}</p>}
        {removed > 0 && (
          // in the header row, not under the chips: the box must not grow down over the brief's title
          <button type="button" onClick={() => flow.restoreInsights()} className="ms-auto min-h-6 text-xs font-medium text-[var(--sp-bronze-deep)] underline-offset-4 hover:underline">
            {t('insights.restore', { n: formatNumber(removed, lang) })}
          </button>
        )}
      </div>
      {reading ? (
        <p role="status" className="text-sm text-[var(--sp-ink-soft)]">
          {t('insights.loading')}
        </p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {shown.map((i) => {
            const text = insightText(i, t);
            return (
              <li key={i.id} className="inline-flex items-center rounded-full border border-[rgba(217,165,95,0.6)] bg-white/70 py-0.5 ps-3 pe-0.5 text-[13px]">
                <span>{text}</span>
                <button
                  type="button"
                  aria-label={t('insights.remove', { text })}
                  onClick={() => {
                    flow.removeInsight(i.id);
                    box.current?.focus(); // the chip is gone: keep keyboard focus in the group
                  }}
                  className="ms-1 flex size-9 items-center justify-center rounded-full text-base text-[var(--sp-ink-soft)] hover:bg-[rgba(255,126,51,0.14)] hover:text-[var(--sp-ink)]"
                >
                  <span aria-hidden="true">✕</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

// ------------------------------------------------------------------ station nav

const VIEWS: View[] = ['welcome', 'questions', 'brief', 'estimate'];

/** One stage of the bottom menu: small number, name, and a glowing gold dot when it is the active one. */
function StageButton({ n, label, on, locked = false, onClick }: { n: number; label: string; on: boolean; locked?: boolean; onClick: () => void }) {
  const lang = useUi((s) => s.lang);
  const ref = useRef<HTMLButtonElement>(null);
  // the menu scrolls sideways on phones: keep the active stage in view
  useEffect(() => {
    if (on) ref.current?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [on]);
  return (
    <button ref={ref} type="button" aria-current={on ? 'true' : undefined} aria-disabled={locked || undefined} onClick={onClick} className={`stage-item ${on ? 'is-on' : ''} ${locked ? 'is-locked' : ''}`}>
      {on && <i aria-hidden="true" className="stage-dot" />}
      <span aria-hidden="true" className="stage-num">
        {stageNum(n, lang)}
      </span>
      {label}
    </button>
  );
}

function LookUpButton({ label }: { label: string }) {
  const lookUp = useUi((s) => s.lookUp);
  return (
    <button type="button" aria-pressed={lookUp} onClick={() => useUi.getState().set({ lookUp: !lookUp, zoom: null })} className={`stage-item ${lookUp ? 'is-on' : ''}`}>
      <span aria-hidden="true" className="stage-num">
        ↑
      </span>
      {label}
    </button>
  );
}

const stageBar = `${glass} stage-bar no-scrollbar fixed left-1/2 z-10 flex max-w-[96vw] -translate-x-1/2 gap-1 overflow-x-auto rounded-full p-1.5`;

function Nav() {
  const { t } = useTranslation();
  const view = useUi((s) => s.view);
  const lookUp = useUi((s) => s.lookUp);
  const zoom = useUi((s) => s.zoom);
  if (zoom) return null;
  return (
    <nav aria-label={t('experience.nav.label')} className={stageBar}>
      {VIEWS.map((v, i) => (
        <StageButton key={v} n={i + 1} label={t(`experience.nav.${v}`)} on={(view === v || (v === 'brief' && view === 'portfolio')) && !lookUp} onClick={() => useUi.getState().goView(v)} />
      ))}
      <LookUpButton label={t('experience.nav.ceiling')} />
      <ProjectsButton />
    </nav>
  );
}

/**
 * Atrium station bar (RINA-PLAN-v3 §7): the six stops of the ramp + look up (oculus and tree).
 * Section stops (s2–s4): the current section, or back to an earlier one; later sections open once reached.
 */
function goStop(i: number) {
  const ui = useUi.getState();
  const flow = flowStore.getState();
  if (i === 0) return ui.goView('welcome');
  if (i === 4) return ui.goView('brief');
  if (i === 5) return ui.goView('estimate');
  if (flow.stage === 'welcome' && i === 1) {
    music.start(ui.muted);
    return flow.start();
  }
  if (flow.stage === 'brief' || flow.stage === 'estimate') {
    // change answers after the brief: the first question of that stage (answers are kept)
    const first = visibleQuestions(flow.answers).findIndex((q) => SECTION_STOP[q.section] === i);
    ui.set({ locationKind: null, draft: '' });
    if (first >= 0 && openQuestion(flowStore, first)) return ui.goView('questions');
  }
  if (flow.stage !== 'questions') return ui.goView('questions', i);
  const here = questionStopOf(flow, null);
  if (i < here) {
    const first = visibleQuestions(flow.answers).findIndex((q) => SECTION_STOP[q.section] === i);
    ui.set({ locationKind: null, draft: '' });
    if (first >= 0) flow.jumpBack(first);
  }
  if (i <= here) ui.goView('questions');
}

function AtriumNav() {
  const { t } = useTranslation();
  const stop = useTargetStop();
  const lookUp = useUi((s) => s.lookUp);
  const zoom = useUi((s) => s.zoom);
  const stage = useFlow((s) => s.stage);
  const answers = useFlow((s) => s.answers);
  const step = useFlow((s) => s.step);
  if (zoom) return null;
  const here = stage === 'questions' ? questionStopOf({ stage, answers, step }, null) : null;
  return (
    <nav data-stage-nav aria-label={t('experience.nav.label')} className={stageBar}>
      {STOPS.map((s, i) => {
        const on = stop === i && !lookUp;
        const locked = here !== null && i >= 1 && i <= 3 && i > here; // a later section, not reached yet
        return (
          <StageButton
            key={s.id}
            n={i + 1}
            label={t(`experience.nav.stops.${s.id}`)}
            on={on}
            locked={locked}
            onClick={() => {
              // a section that is not reached yet does not move the visitor (goStop ignores it);
              // the folder still shows its first questions, locked
              goStop(i);
              useFolder.getState().show(i);
            }}
          />
        );
      })}
      <LookUpButton label={t('experience.nav.up')} />
      <ProjectsButton />
    </nav>
  );
}

// ------------------------------------------------------------------ typed answers

const EXAMPLES: Record<string, number> = { A4: 120, A4L: 400, A4F: 4, A4W: 12, B1CN: 20 };

function InputBar() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'fa';
  const stage = useFlow((s) => s.stage);
  const answers = useFlow((s) => s.answers);
  const step = useFlow((s) => s.step);
  const view = useUi((s) => s.view);
  const locationKind = useUi((s) => s.locationKind);
  const q = currentQuestion({ stage, answers, step });
  const mode: 'number' | 'text' | 'province' | null =
    !q || view !== 'questions'
      ? null
      : q.type === 'number'
        ? 'number'
        : q.type === 'text'
          ? 'text'
          : q.type === 'location' && (locationKind ?? (answers.A5 as LocationValue | undefined)?.kind) === 'province'
            ? 'province'
            : null;

  const [value, setValue] = useState('');
  const [province, setProvince] = useState('');
  const [city, setCity] = useState('');
  const [error, setError] = useState('');
  const first = useRef<HTMLInputElement>(null);

  // prefill from the stored answer whenever the question changes
  useEffect(() => {
    setError('');
    if (!q || !mode) return;
    const stored = answers[q.id];
    if (mode === 'province') {
      const l = stored as LocationValue | undefined;
      setProvince(l?.kind === 'province' ? l.province : '');
      setCity(l?.kind === 'province' ? l.city : '');
      useUi.getState().set({ draft: l?.kind === 'province' ? `${l.province}، ${l.city}` : '' });
    } else {
      const v = typeof stored === 'number' ? formatNumber(stored, lang).replace(/[٬,]/g, '') : typeof stored === 'string' ? stored : '';
      setValue(v);
      useUi.getState().set({ draft: v });
    }
    const id = window.setTimeout(() => first.current?.focus(), 60);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q?.id, mode]);

  if (!q || !mode) return null;

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    const flow = flowStore.getState();
    if (mode === 'province') {
      const v: LocationValue = { kind: 'province', province: province.trim(), city: city.trim() };
      if (!isValidAnswer(q, v)) return setError(t('experience.input.required'));
      flow.answer(q.id, v);
      flow.next();
      return;
    }
    if (mode === 'number') {
      const nq = q as NumberQuestion;
      if (!value.trim() && q.optional) return void flow.skip();
      const n = parseLocalizedNumber(value);
      if (n === null || !isValidAnswer(q, n))
        return setError(t('experience.input.range', { min: formatNumber(nq.min, lang), max: formatNumber(nq.max, lang) }));
      flow.answer(q.id, n);
      flow.next();
      return;
    }
    // text
    if (!value.trim()) return q.optional ? void flow.skip() : setError(t('experience.input.required'));
    if (!flow.answer(q.id, value.trim())) return setError(t('experience.input.required'));
    flow.next();
  };

  const maxLength = q.type === 'text' ? (q as Extract<Question, { type: 'text' }>).maxLength : undefined;
  const field = 'min-w-0 flex-1 bg-transparent px-4 py-2 text-[var(--sp-ink)] outline-none placeholder:text-[rgba(42,36,30,0.42)]';

  return (
    <form onSubmit={submit} className={`input-bar fixed left-1/2 z-10 w-[min(600px,94vw)] -translate-x-1/2 ${ROOM === 'atrium' ? 'over-folder' : ''}`}>
      {error && (
        <p role="alert" className="mb-2 text-center text-sm">
          <span className={`${glass} inline-block rounded-full px-4 py-1 font-medium !text-[var(--sp-alert)]`}>{error}</span>
        </p>
      )}
      <div className={`${glass} flex items-center gap-2 rounded-full p-1.5`}>
        {mode === 'province' ? (
          <>
            <input
              ref={first}
              aria-label={t('experience.location.provincePlaceholder')}
              placeholder={t('experience.location.provincePlaceholder')}
              value={province}
              maxLength={60}
              onChange={(e) => {
                setProvince(e.target.value);
                useUi.getState().set({ draft: `${e.target.value}، ${city}` });
              }}
              className={field}
            />
            <input
              aria-label={t('experience.location.cityPlaceholder')}
              placeholder={t('experience.location.cityPlaceholder')}
              value={city}
              maxLength={60}
              onChange={(e) => {
                setCity(e.target.value);
                useUi.getState().set({ draft: `${province}، ${e.target.value}` });
              }}
              className={field}
            />
          </>
        ) : (
          <input
            ref={first}
            aria-label={t('experience.input.label')}
            inputMode={mode === 'number' ? 'decimal' : 'text'}
            placeholder={
              mode === 'number'
                ? t('experience.input.numberPlaceholder', { example: formatNumber(EXAMPLES[q.id] ?? 10, lang) })
                : t(`questions.${q.id}.hint`, { defaultValue: t('experience.input.textPlaceholder') })
            }
            value={value}
            maxLength={maxLength}
            onChange={(e) => {
              setValue(e.target.value);
              setError('');
              useUi.getState().set({ draft: e.target.value });
            }}
            className={field}
          />
        )}
        <button type="submit" className={btnPrimary}>
          {t('flow.continue')}
        </button>
        {q.optional && (
          <button type="button" onClick={() => flowStore.getState().skip()} className={btnGhost}>
            {t('flow.skip')}
          </button>
        )}
      </div>
    </form>
  );
}

// ------------------------------------------------------------------ zoom (portfolio only)

function ZoomControls() {
  const { t } = useTranslation();
  const zoom = useUi((s) => s.zoom);
  if (!zoom) return null;
  const set = (level: number) => useUi.getState().setZoom({ ...zoom, level: clampZoom(level) });
  return (
    <div className={`${glass} fixed bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full p-1.5`}>
      <button type="button" aria-label={t('experience.portfolio.zoomIn')} onClick={() => set(zoom.level * 1.25)} className={`${btnGhost} w-11 text-lg`}>
        +
      </button>
      <button type="button" aria-label={t('experience.portfolio.zoomOut')} onClick={() => set(zoom.level / 1.25)} className={`${btnGhost} w-11 text-lg`}>
        −
      </button>
      <span className="px-2 text-xs text-[var(--sp-ink-soft)]">{t('experience.portfolio.zoomHint')}</span>
      <button type="button" onClick={() => useUi.getState().setZoom(null)} className={btnPrimary}>
        {t('experience.portfolio.close')}
      </button>
    </div>
  );
}

// ------------------------------------------------------------------ consultation form (FR-7)

function FormDialog() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'fa';
  const open = useUi((s) => s.formOpen);
  const stage = useFlow((s) => s.stage);
  const answers = useFlow((s) => s.answers);
  const brief = useBrief();
  const est = useEstimate();
  const [f, setF] = useState({ name: '', mobile: '', email: '', bestTime: 'any', notes: '', consent: false });
  // contact details given for an earlier project of this visit are offered again (editable)
  useEffect(() => {
    if (!open || flowStore.getState().stage === 'done') return;
    const c = projectsStore.get().contact;
    const early = earlyContactStore.get();
    // the optional early box only fills what is still empty (the phone only if it is a usable mobile)
    const fromEarly = { name: early?.name ?? '', mobile: early?.phone && normalizeMobile(early.phone) ? early.phone : '' };
    setF((prev) => (c ? { ...prev, ...c, notes: '', consent: false } : { ...prev, ...fromEarly, notes: '', consent: false }));
    setErrors({});
  }, [open]);
  const [errors, setErrors] = useState<Partial<Record<LeadField, true>>>({});
  // what the "next steps" on the done screen need: who, which number, when to call, the request code
  const [sentTo, setSentTo] = useState({ name: '', mobile: '', bestTime: 'any', code: '' });
  // phase 3 (no database, no email service): the saved request and the email the manager would get
  const [sent, setSent] = useState<{ email: ManagerEmail; persisted: boolean } | null>(null);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const firstField = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) window.setTimeout(() => firstField.current?.focus(), 50);
  }, [open]);

  if (!open) return null;

  const close = () => {
    useUi.getState().set({ formOpen: false });
    if (flowStore.getState().stage === 'form') flowStore.getState().back();
  };

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const r = validateLead({ ...f, bestTime: f.bestTime as Lead['bestTime'], consent: f.consent as true });
    if (!r.ok) return setErrors(r.errors);
    setBusy(true);
    try {
      const flow = flowStore.getState();
      const saved = await leadStore.save({
        lang,
        contact: r.lead,
        early: earlyContactStore.get(),
        answers: flow.answers,
        tier: est?.tier ?? flow.tier,
        estimate: est?.result ?? null,
        analysis: analysisOf(flow), // chips as the client left them (the office's trace)
      });
      // the manager always reads Persian
      setSent({ email: buildManagerEmail(saved.lead, i18n.getFixedT('fa')), persisted: saved.persisted });
      // silent, in the background, once per visit; a failure changes nothing for the client
      try {
        void notifyOffice(buildNotifyText(summarizeLead(saved.lead, i18n.getFixedT('fa')), saved.lead.id));
      } catch {
        /* never blocks the request */
      }
      setPreview(true);
      setSentTo({ name: r.lead.name, mobile: r.lead.mobile, bestTime: r.lead.bestTime, code: saved.lead.id.slice(0, 8) });
      projectsStore.setContact({ name: r.lead.name, mobile: r.lead.mobile, email: r.lead.email ?? '', bestTime: r.lead.bestTime });
      flowStore.getState().goTo('done');
      projectsStore.markSubmitted(saved.lead.id, est?.result ?? null, snapshotOf(flowStore.getState()));
    } finally {
      setBusy(false);
    }
  };

  const loc = answers.A5 as LocationValue | undefined;
  const location = !loc ? '' : loc.kind === 'tehran' ? t('experience.form.tehranDistrict', { d: formatNumber(loc.district, lang) }) : `${loc.province}، ${loc.city}`;
  const qty = (answers.A4 ?? answers.A4L ?? answers.A4F) as number | undefined;
  const result = est?.result;
  const summary: [string, string][] = [
    [t('experience.form.summary.work'), answers.A1 ? t(`questions.A1.options.${answers.A1 as string}`) : ''],
    [t('experience.form.summary.area'), qty !== undefined && result?.status === 'ok' ? `${formatNumber(qty, lang)} ${t(`units.${result.unit}`)}` : ''],
    [t('experience.form.summary.location'), location],
    [t('experience.form.summary.start'), answers.A8 ? t(`questions.A8.options.${answers.A8 as string}`) : ''],
    [t('experience.form.summary.persona'), brief ? t(`personas.${brief.persona}.name`) : ''],
    [
      t('experience.form.summary.estimate'),
      result?.status === 'ok'
        ? totalRange(result, t, (v) => formatNumber(v, lang))
        : '',
    ],
  ];

  const input = 'lq-field';
  const label = 'mt-3 mb-1 block text-xs text-[var(--sp-ink-soft)]';
  const err = (k: LeadField) => (errors[k] ? <p className="mt-1 text-xs font-medium text-[var(--sp-alert)]">{t(`experience.form.errors.${k}`)}</p> : null);
  const done = stage === 'done';
  if (done && sent && preview) return <EmailPreview email={sent.email} persisted={sent.persisted} onContinue={() => setPreview(false)} />;

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[rgba(70,44,22,0.3)] p-3" onKeyDown={(e) => e.key === 'Escape' && close()}>
      <div role="dialog" aria-modal="true" aria-labelledby="lead-title" className={`${glass} lq-dense max-h-[92vh] w-[min(460px,94vw)] overflow-auto rounded-[2rem] p-6`}>
        {done ? (
          <>
            <h2 id="lead-title" className="mb-2 text-xl font-bold">
              {t('experience.form.doneTitle')} ✓
            </h2>
            <p className="mb-3 text-sm leading-7 text-[var(--sp-ink)]">{t('experience.form.doneBody', { name: sentTo.name })}</p>
            {/* what happens next, so the client is not left wondering (Elena, Aban 1405) */}
            <div data-testid="done-next" className="mb-3 rounded-2xl border border-white/90 bg-white/55 px-4 py-3">
              <p className="mb-1 text-xs font-bold text-[var(--sp-bronze-deep)]">{t('experience.form.next.title')}</p>
              <ol className={`${lang === 'fa' ? '[list-style-type:persian]' : 'list-decimal'} space-y-1 ps-5 text-[13px] leading-7 text-[var(--sp-ink)]`}>
                <li>
                  {t('experience.form.next.call', {
                    when: t(`experience.form.next.when.${sentTo.bestTime}`),
                    mobile: lang === 'fa' ? faDigits(sentTo.mobile) : sentTo.mobile,
                  })}
                </li>
                <li>{t('experience.form.next.review')}</li>
                <li>{t('experience.form.next.prepare')}</li>
              </ol>
              {sentTo.code && (
                <p className="mt-2 text-xs text-[var(--sp-ink-soft)]">
                  {t('experience.form.next.code')}: <span dir="ltr" className="font-mono">{sentTo.code}</span>
                </p>
              )}
            </div>
            <p className="mb-4 text-xs text-[var(--sp-ink-soft)]">{t('experience.form.offlineNote')}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" data-testid="done-start-another" onClick={startAnotherProject} className={btnPrimary}>
                + {t('projects.new')}
              </button>
              <button type="button" onClick={() => useUi.getState().set({ formOpen: false })} className={btnGhost}>
                {t('experience.form.close')}
              </button>
              {sent && (
                <button type="button" onClick={() => setPreview(true)} className={btnGhost}>
                  {t('experience.form.previewEmail')}
                </button>
              )}
            </div>
            {/* Class scenario (RINA-PLAN-v3 phase 5): client submits → the office opens /admin and sees it.
                TODO phase 7 (#10): remove this link before any real deployment — clients must not be pointed at the admin panel. */}
            <a href="/admin" target="_blank" rel="noopener" className="mt-4 inline-block text-xs text-[var(--sp-ink-soft)] underline-offset-4 hover:text-[var(--sp-bronze-deep)] hover:underline">
              {t('experience.form.openAdmin')} ↗
            </a>
          </>
        ) : (
          <form onSubmit={(e) => void send(e)} noValidate aria-busy={busy}>
            <h2 id="lead-title" className="text-xl font-bold">
              {t('experience.form.title')}
            </h2>
            <p className="mt-1 mb-3 text-sm text-[var(--sp-ink-soft)]">{t('experience.form.intro')}</p>
            <dl className="rounded-2xl border border-white/90 bg-white/55 px-4 py-3 text-[12.5px] leading-7">
              {summary
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k}>
                    <dt className="inline font-bold">{k}: </dt>
                    <dd className="inline">{v}</dd>
                  </div>
                ))}
            </dl>
            <label className={label} htmlFor="lead-name">
              {t('experience.form.name')} *
            </label>
            <input id="lead-name" ref={firstField} autoComplete="name" className={input} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} aria-invalid={!!errors.name} />
            {err('name')}
            <label className={label} htmlFor="lead-mobile">
              {t('experience.form.mobile')} *
            </label>
            <input
              id="lead-mobile"
              inputMode="tel"
              autoComplete="tel"
              dir="ltr"
              placeholder={t('experience.form.mobilePlaceholder')}
              className={`${input} rtl:text-right`}
              value={f.mobile}
              onChange={(e) => setF({ ...f, mobile: e.target.value })}
              aria-invalid={!!errors.mobile}
            />
            {err('mobile')}
            <label className={label} htmlFor="lead-email">
              {t('experience.form.email')}
            </label>
            <input id="lead-email" inputMode="email" autoComplete="email" dir="ltr" className={`${input} rtl:text-right`} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} aria-invalid={!!errors.email} />
            {err('email')}
            <label className={label} htmlFor="lead-time">
              {t('experience.form.bestTime')}
            </label>
            <select id="lead-time" className={input} value={f.bestTime} onChange={(e) => setF({ ...f, bestTime: e.target.value })}>
              {(['morning', 'noon', 'evening', 'any'] as const).map((k) => (
                <option key={k} value={k}>
                  {t(`experience.form.times.${k}`)}
                </option>
              ))}
            </select>
            <label className={label} htmlFor="lead-notes">
              {t('experience.form.notes')}
            </label>
            <textarea id="lead-notes" maxLength={500} className={`${input} min-h-16`} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
            {err('notes')}
            <label className="mt-3 flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1.5 accent-[#FF7E33]" checked={f.consent} onChange={(e) => setF({ ...f, consent: e.target.checked })} aria-invalid={!!errors.consent} />
              <span>{t('experience.form.consent')}</span>
            </label>
            {err('consent')}
            <div className="mt-4 flex gap-2">
              <button type="submit" className={`${btnPrimary} flex-1`}>
                {t('experience.form.send')}
              </button>
              <button type="button" onClick={close} className={`${btnGhost} flex-1`}>
                {t('experience.form.close')}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ loader & fps

function Loader() {
  const { t } = useTranslation();
  const ready = useUi((s) => s.panoReady && s.fontsReady);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (!ready) return;
    const id = window.setTimeout(() => setGone(true), 900);
    return () => window.clearTimeout(id);
  }, [ready]);
  if (gone) return null;
  return (
    <div
      aria-live="polite"
      className={`fixed inset-0 z-30 flex flex-col items-center justify-center gap-4 bg-page transition-opacity duration-700 ${ready ? 'pointer-events-none opacity-0' : 'opacity-100'}`}
    >
      <b className="font-en text-lg tracking-[0.35em] text-white">RINA DESIGN</b>
      <div className="h-[3px] w-44 overflow-hidden rounded bg-white/15">
        <i className="block h-full w-1/2 animate-pulse bg-accent" />
      </div>
      <span className="text-sm text-white/70">{t('experience.loading')}</span>
      <span className="text-xs text-white/50">{t('experience.dragHint')}</span>
    </div>
  );
}

function FpsMeter() {
  const { t } = useTranslation();
  const enabled = typeof location !== 'undefined' && new URLSearchParams(location.search).has('fps');
  const [fps, setFps] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let frames = 0;
    let last = performance.now();
    let raf = 0;
    const loop = (now: number) => {
      frames++;
      if (now - last >= 1000) {
        setFps(Math.round((frames * 1000) / (now - last)));
        frames = 0;
        last = now;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [enabled]);
  if (!enabled) return null;
  return (
    <div className={`${glass} fixed top-16 z-10 rounded-full px-3 py-1 font-en text-xs ltr:right-4 rtl:left-4`}>
      {fps} {t('experience.fps')}
    </div>
  );
}
