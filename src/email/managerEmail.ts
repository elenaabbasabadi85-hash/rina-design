import { buildBrief } from '../brief/buildBrief';
import { PALETTES } from '../config/palettes';
import { isComplete, type Answers, type CountersValue, type LocationValue } from '../config/questions';
import { formatNumber } from '../i18n/format';
import type { StoredLead } from '../lead/leadStore';

/**
 * The manager's email (RINA-PLAN-v3 §4: brief + estimate + contact), RTL HTML.
 * In the real version (after the presentation) exactly this HTML is sent to the office;
 * in this period it is only shown on the "manager email preview" page — nothing is sent.
 * Email-safe: table layout, inline styles, no scripts, no external images or fonts.
 * Everything the client typed is HTML-escaped.
 */

/** i18next's t (fixed to Persian by the caller) */
export type Translate = (key: string, options?: Record<string, unknown>) => unknown;

export interface ManagerEmail {
  subject: string;
  html: string;
}

const ACCENT = '#A8844A';
const INK = '#2A211B';
const MUTED = '#6E6258';
const LINE = '#E6DDD0';
const FONT = "Vazirmatn, Tahoma, 'Segoe UI', Arial, sans-serif";

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

const n = (v: number) => formatNumber(v, 'fa');
const faDigits = (v: string) => v.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]!);

function row(label: string, value: string): string {
  return `<tr><td style="padding:6px 0;color:${MUTED};font-size:13px;width:34%;vertical-align:top">${escapeHtml(label)}</td><td style="padding:6px 0;color:${INK};font-size:14px;vertical-align:top">${value}</td></tr>`;
}

function section(title: string, body: string): string {
  return `<tr><td style="padding:22px 28px 6px 28px"><h2 style="margin:0 0 10px 0;font-size:16px;color:${ACCENT};border-bottom:1px solid ${LINE};padding-bottom:8px">${escapeHtml(title)}</h2>${body}</td></tr>`;
}

const table = (rows: string) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">${rows}</table>`;

function projectRows(a: Answers, t: Translate): string {
  const s = (k: string, o?: Record<string, unknown>) => String(t(k, o));
  const opt = (id: string) => (a[id] === undefined ? '' : s(`questions.${id}.options.${String(a[id])}`));
  const rows: [string, string][] = [
    [s('email.fields.work'), opt('A1')],
    [s('email.fields.property'), opt('A2')],
    [s('email.fields.spaces'), Array.isArray(a.A3) ? (a.A3 as string[]).map((v) => s(`questions.A3.options.${v}`)).join('، ') : ''],
  ];
  if (typeof a.A4 === 'number') rows.push([s('email.fields.area'), `${n(a.A4)} ${s('units.m2')}`]);
  if (typeof a.A4L === 'number') rows.push([s('email.fields.landArea'), `${n(a.A4L)} ${s('units.m2')}`]);
  if (typeof a.A4F === 'number') rows.push([s('email.fields.floors'), `${n(a.A4F)} ${s('units.floor')}`]);
  if (typeof a.A4W === 'number') rows.push([s('email.fields.width'), `${n(a.A4W)} ${s('units.m')}`]);
  const loc = a.A5 as LocationValue | undefined;
  if (loc) rows.push([s('email.fields.location'), loc.kind === 'tehran' ? s('experience.form.tehranDistrict', { d: n(loc.district) }) : `${loc.province}، ${loc.city}`]);
  rows.push([s('email.fields.condition'), [opt('A6'), opt('A6AGE')].filter(Boolean).join(' — ')]);
  rows.push([s('email.fields.occupied'), opt('A7')]);
  rows.push([s('email.fields.start'), opt('A8')]);
  rows.push([s('email.fields.decision'), opt('A9')]);
  const household = a.B1 as CountersValue | undefined;
  if (household?.counts) {
    const parts = Object.entries(household.counts)
      .filter(([, c]) => c > 0)
      .map(([k, c]) => `${s(`questions.B1.counters.${k}`)}: ${n(c)}`);
    const toggles = Object.entries(household.toggles ?? {})
      .filter(([, on]) => on)
      .map(([k]) => s(`questions.B1.toggles.${k}`));
    rows.push([s('email.fields.household'), [...parts, ...toggles].join('، ')]);
  }
  return table(
    rows
      .filter(([, v]) => v)
      .map(([k, v]) => row(k, escapeHtml(v)))
      .join(''),
  );
}

function swatchRow(colors: readonly string[]): string {
  return colors
    .map((c) => `<span style="display:inline-block;width:22px;height:22px;border-radius:11px;background:${c};border:1px solid ${LINE};margin-left:4px"></span>`)
    .join('');
}

/** Builds the manager email for a stored request. `t` must be fixed to Persian. */
export function buildManagerEmail(lead: StoredLead, t: Translate): ManagerEmail {
  const s = (k: string, o?: Record<string, unknown>) => String(t(k, o));
  const a = lead.answers;
  const c = lead.contact;
  const work = a.A1 ? s(`questions.A1.options.${String(a.A1)}`) : '';
  const subject = s('email.subject', { name: c.name, work });
  const brief = isComplete(a) ? buildBrief(a) : null;

  // ---- contact
  const phone = escapeHtml(c.mobile);
  const contactRows = [
    row(s('experience.form.name'), `<strong>${escapeHtml(c.name)}</strong>`),
    row(s('email.fields.mobile'), `<a href="tel:${phone}" style="color:${INK};text-decoration:none;direction:ltr;unicode-bidi:embed">${escapeHtml(faDigits(c.mobile))}</a>`),
    c.email ? row(s('email.fields.email'), `<a href="mailto:${escapeHtml(c.email)}" style="color:${INK};direction:ltr;unicode-bidi:embed">${escapeHtml(c.email)}</a>`) : '',
    row(s('experience.form.bestTime'), escapeHtml(s(`experience.form.times.${c.bestTime}`))),
    c.notes ? row(s('email.fields.notes'), escapeHtml(c.notes).replace(/\n/g, '<br>')) : '',
  ].join('');
  const callButton = `<a href="tel:${phone}" style="display:inline-block;margin-top:12px;background:${ACCENT};color:#fff;text-decoration:none;font-weight:bold;font-size:14px;padding:10px 22px;border-radius:22px">${escapeHtml(s('email.call'))}</a>`;

  // ---- brief
  let briefHtml = `<p style="margin:0;color:${MUTED};font-size:14px">${escapeHtml(s('email.noBrief'))}</p>`;
  if (brief) {
    const [top, second] = brief.matches;
    const materials = t(brief.materialsKey, { returnObjects: true });
    const chosen = brief.palette.chosen;
    const palette = PALETTES[chosen ?? brief.palette.suggested];
    const lines = brief.lines
      .map(
        (l) =>
          `<tr><td style="padding:7px 0;border-bottom:1px solid ${LINE}"><div style="font-weight:bold;color:${INK};font-size:14px">${escapeHtml(s(l.needKey))}</div><div style="color:${MUTED};font-size:13px;margin-top:2px">← ${escapeHtml(s(l.suggestionKey))}</div></td></tr>`,
      )
      .join('');
    const flags = brief.flags.length
      ? `<p style="margin:12px 0 0 0;font-size:13px;color:${INK}"><strong>${escapeHtml(s('email.flags'))}:</strong> ${brief.flags
          .map((f) => `<span style="display:inline-block;border:1px solid ${ACCENT};color:${ACCENT};border-radius:12px;padding:1px 10px;margin:2px 0 2px 4px">${escapeHtml(s(`brief.flags.${f}`))}</span>`)
          .join('')}</p>`
      : '';
    briefHtml = `
      <div style="font-size:13px;color:${MUTED}">${escapeHtml(s('brief.direction'))}</div>
      <div style="font-size:22px;font-weight:bold;color:${INK};margin-top:2px">${escapeHtml(s(`personas.${top!.id}.name`))}</div>
      <div style="font-size:14px;color:${MUTED}">${escapeHtml(s(`personas.${top!.id}.subtitle`))}</div>
      <div style="font-size:15px;font-weight:bold;color:${ACCENT};margin-top:6px">${escapeHtml(s('brief.match', { percent: n(top!.percent) }))}${
        second && second.percent > 0
          ? ` <span style="font-weight:normal;color:${MUTED};font-size:13px">· ${escapeHtml(s('experience.briefCard.alsoClose', { name: s(`personas.${second.id}.name`), percent: `${n(second.percent)}٪` }))}</span>`
          : ''
      }</div>
      <h3 style="margin:18px 0 4px 0;font-size:14px;color:${INK}">${escapeHtml(s('brief.program'))}</h3>
      ${table(lines)}
      ${flags}
      <h3 style="margin:18px 0 6px 0;font-size:14px;color:${INK}">${escapeHtml(s('brief.materialsPalette'))}</h3>
      <div style="font-size:14px;color:${INK}">${escapeHtml(Array.isArray(materials) ? materials.join(' • ') : '')}</div>
      <div style="margin-top:8px">${swatchRow(palette)} <span style="font-size:13px;color:${MUTED};vertical-align:middle">${escapeHtml(s(`palettes.${chosen ?? brief.palette.suggested}`))}${
        chosen ? '' : ` (${escapeHtml(s('brief.paletteSuggested'))})`
      }</span></div>
      <p style="margin:16px 0 0 0;font-size:12px;color:${MUTED}">${escapeHtml(s('brief.footnote'))}</p>`;
  }
  const freeText = typeof a.D2 === 'string' && a.D2.trim() ? `<blockquote style="margin:14px 0 0 0;padding:10px 14px;background:#F7F2EA;border-right:3px solid ${ACCENT};font-size:14px;color:${INK}"><div style="font-size:12px;color:${MUTED};margin-bottom:4px">${escapeHtml(s('email.clientText'))}</div>${escapeHtml(a.D2.trim())}</blockquote>` : '';

  // ---- estimate
  const est = lead.estimate;
  let estimateHtml = `<p style="margin:0;font-size:14px;color:${INK}">${escapeHtml(s('estimate.unavailable'))}</p>`;
  if (est?.status === 'ok') {
    estimateHtml = `
      <div style="font-size:22px;font-weight:bold;color:${ACCENT}">${escapeHtml(s('experience.estimateCard.millionRange', { min: n(est.cost.min / 1e6), max: n(est.cost.max / 1e6) }))}</div>
      ${table(
        [
          row(s('email.fields.tier'), escapeHtml(s(`estimate.tiers.${est.tier}`))),
          row(s('email.fields.quantity'), escapeHtml(`${n(est.quantity)} ${s(`units.${est.unit}`)}`)),
          row(s('email.fields.zone'), escapeHtml(`× ${n(est.coefficient)}`)),
          row(s('email.fields.time'), escapeHtml(est.weeks ? s('estimate.weeks', { min: n(est.weeks.min), max: n(est.weeks.max) }) : s('experience.estimateCard.noTime'))),
        ].join(''),
      )}
      ${est.isSample ? `<p style="margin:10px 0 0 0;font-size:13px;font-weight:bold;color:#9A5B13">${escapeHtml(s('estimate.sample'))}</p>` : ''}
      <p style="margin:6px 0 0 0;font-size:12px;color:${MUTED}">${escapeHtml(s('estimate.disclaimer'))}</p>`;
  }

  const when = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Tehran' }).format(new Date(lead.createdAt));

  const html = `<!doctype html>
<html lang="fa" dir="rtl">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:0;background:#F3EEE6;font-family:${FONT};direction:rtl;text-align:right">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F3EEE6"><tr><td align="center" style="padding:24px 10px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:620px;background:#FFFFFF;border-radius:14px;overflow:hidden;border:1px solid ${LINE};direction:rtl;text-align:right">
  <tr><td style="background:${INK};padding:22px 28px">
    <div style="font-family:Arial,sans-serif;letter-spacing:4px;font-size:12px;color:#C8A46A;direction:ltr;text-align:right">RINA DESIGN</div>
    <h1 style="margin:6px 0 0 0;font-size:20px;color:#FFFFFF">${escapeHtml(s('email.heading'))}</h1>
    <div style="margin-top:4px;font-size:13px;color:#D8CFC2">${escapeHtml(s('email.intro'))}</div>
  </td></tr>
  ${section(s('email.contact'), table(contactRows) + callButton)}
  ${section(s('email.project'), projectRows(a, t))}
  ${section(s('brief.title'), briefHtml + freeText)}
  ${section(s('estimate.title'), estimateHtml)}
  <tr><td style="padding:22px 28px;color:${MUTED};font-size:12px;border-top:1px solid ${LINE}">${escapeHtml(s('email.footer', { time: when, id: lead.id }))}</td></tr>
</table>
</td></tr></table>
</body>
</html>`;
  return { subject, html };
}
