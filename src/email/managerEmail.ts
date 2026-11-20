import type { StoredLead } from '../lead/leadStore';
import { summarizeLead, type Translate } from '../lead/leadSummary';

/**
 * The manager's email (RINA-PLAN-v3 §4: brief + estimate + contact), RTL HTML.
 * In the real version (after the presentation) exactly this HTML is sent to the office;
 * in this period it is only shown on the "manager email preview" page — nothing is sent.
 * Email-safe: table layout, inline styles, no scripts, no external images or fonts.
 * Everything the client typed is HTML-escaped. The content comes from `summarizeLead`,
 * the same summary the admin panel shows.
 */

export type { Translate };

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

function row(label: string, value: string): string {
  return `<tr><td style="padding:6px 0;color:${MUTED};font-size:13px;width:34%;vertical-align:top">${escapeHtml(label)}</td><td style="padding:6px 0;color:${INK};font-size:14px;vertical-align:top">${value}</td></tr>`;
}

function section(title: string, body: string): string {
  return `<tr><td style="padding:22px 28px 6px 28px"><h2 style="margin:0 0 10px 0;font-size:16px;color:${ACCENT};border-bottom:1px solid ${LINE};padding-bottom:8px">${escapeHtml(title)}</h2>${body}</td></tr>`;
}

const table = (rows: string) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">${rows}</table>`;

function swatchRow(colors: readonly string[]): string {
  return colors
    .map((c) => `<span style="display:inline-block;width:22px;height:22px;border-radius:11px;background:${c};border:1px solid ${LINE};margin-left:4px"></span>`)
    .join('');
}

/** Builds the manager email for a stored request. `t` must be fixed to Persian. */
export function buildManagerEmail(lead: StoredLead, t: Translate): ManagerEmail {
  const s = (k: string, o?: Record<string, unknown>) => String(t(k, o));
  const sum = summarizeLead(lead, t);
  const c = sum.contact;
  const { subject } = sum;

  // ---- contact
  const phone = escapeHtml(c.mobile);
  const contactRows = [
    row(s('experience.form.name'), `<strong>${escapeHtml(c.name)}</strong>`),
    row(s('email.fields.mobile'), `<a href="tel:${phone}" style="color:${INK};text-decoration:none;direction:ltr;unicode-bidi:embed">${escapeHtml(c.mobileFa)}</a>`),
    c.email ? row(s('email.fields.email'), `<a href="mailto:${escapeHtml(c.email)}" style="color:${INK};direction:ltr;unicode-bidi:embed">${escapeHtml(c.email)}</a>`) : '',
    row(s('experience.form.bestTime'), escapeHtml(c.bestTime)),
    c.notes ? row(s('email.fields.notes'), escapeHtml(c.notes).replace(/\n/g, '<br>')) : '',
    c.early?.name ? row(s('email.fields.earlyName'), escapeHtml(c.early.name)) : '',
    c.early?.phoneFa ? row(s('email.fields.earlyPhone'), `<span style="direction:ltr;unicode-bidi:embed">${escapeHtml(c.early.phoneFa)}</span>`) : '',
  ].join('');
  const callButton = `<a href="tel:${phone}" style="display:inline-block;margin-top:12px;background:${ACCENT};color:#fff;text-decoration:none;font-weight:bold;font-size:14px;padding:10px 22px;border-radius:22px">${escapeHtml(s('email.call'))}</a>`;

  // ---- brief
  let briefHtml = `<p style="margin:0;color:${MUTED};font-size:14px">${escapeHtml(s('email.noBrief'))}</p>`;
  const b = sum.brief;
  if (b) {
    const lines = b.lines
      .map(
        (l) =>
          `<tr><td style="padding:7px 0;border-bottom:1px solid ${LINE}"><div style="font-weight:bold;color:${INK};font-size:14px">${escapeHtml(l.need)}</div><div style="color:${MUTED};font-size:13px;margin-top:2px">← ${escapeHtml(l.suggestion)}</div></td></tr>`,
      )
      .join('');
    const flags = b.flags.length
      ? `<p style="margin:12px 0 0 0;font-size:13px;color:${INK}"><strong>${escapeHtml(s('email.flags'))}:</strong> ${b.flags
          .map((f) => `<span style="display:inline-block;border:1px solid ${ACCENT};color:${ACCENT};border-radius:12px;padding:1px 10px;margin:2px 0 2px 4px">${escapeHtml(f)}</span>`)
          .join('')}</p>`
      : '';
    briefHtml = `
      <div style="font-size:13px;color:${MUTED}">${escapeHtml(s('brief.direction'))}</div>
      <div style="font-size:22px;font-weight:bold;color:${INK};margin-top:2px">${escapeHtml(b.persona)}</div>
      <div style="font-size:14px;color:${MUTED}">${escapeHtml(b.subtitle)}</div>
      <div style="font-size:15px;font-weight:bold;color:${ACCENT};margin-top:6px">${escapeHtml(b.match)}${
        b.alsoClose ? ` <span style="font-weight:normal;color:${MUTED};font-size:13px">· ${escapeHtml(b.alsoClose)}</span>` : ''
      }</div>
      <h3 style="margin:18px 0 4px 0;font-size:14px;color:${INK}">${escapeHtml(s('brief.program'))}</h3>
      ${table(lines)}
      ${flags}
      <h3 style="margin:18px 0 6px 0;font-size:14px;color:${INK}">${escapeHtml(s('brief.materialsPalette'))}</h3>
      <div style="font-size:14px;color:${INK}">${escapeHtml(b.materials.join(' • '))}</div>
      <div style="margin-top:8px">${swatchRow(b.palette.colors)} <span style="font-size:13px;color:${MUTED};vertical-align:middle">${escapeHtml(b.palette.name)}${
        b.palette.suggested ? ` (${escapeHtml(s('brief.paletteSuggested'))})` : ''
      }</span></div>
      <p style="margin:16px 0 0 0;font-size:12px;color:${MUTED}">${escapeHtml(s('brief.footnote'))}</p>`;
  }
  const freeText = sum.freeText
    ? `<blockquote style="margin:14px 0 0 0;padding:10px 14px;background:#F7F2EA;border-right:3px solid ${ACCENT};font-size:14px;color:${INK}"><div style="font-size:12px;color:${MUTED};margin-bottom:4px">${escapeHtml(s('email.clientText'))}</div>${escapeHtml(sum.freeText)}</blockquote>`
    : '';

  // ---- what was understood from the free text (kept chips, then the ones the client removed)
  let insightsHtml = '';
  if (sum.insights?.items.length) {
    const kept = sum.insights.items.filter((i) => !i.removed);
    const removed = sum.insights.items.filter((i) => i.removed);
    const chip = (text: string) =>
      `<span style="display:inline-block;border:1px solid ${LINE};background:#FBF8F3;color:${INK};border-radius:12px;padding:2px 10px;margin:2px 0 2px 4px;font-size:13px">${escapeHtml(text)}</span>`;
    insightsHtml = `<div style="margin:14px 0 0 0">
      <div style="font-size:13px;font-weight:bold;color:${INK};margin-bottom:4px">${escapeHtml(s('insights.office'))} <span style="font-weight:normal;color:${MUTED};font-size:12px">· ${escapeHtml(s(`insights.source.${sum.insights.source}`))}</span></div>
      ${kept.length ? kept.map((i) => chip(i.text)).join('') : `<span style="font-size:13px;color:${MUTED}">${escapeHtml(s('insights.noneLeft'))}</span>`}
      ${removed.length ? `<div style="margin-top:6px;font-size:12px;color:${MUTED}">${escapeHtml(s('insights.removedByClient'))}: ${removed.map((i) => `<span style="text-decoration:line-through">${escapeHtml(i.text)}</span>`).join('، ')}</div>` : ''}
    </div>`;
  }

  // ---- estimate
  const est = sum.estimate;
  let estimateHtml = `<p style="margin:0;font-size:14px;color:${INK}">${escapeHtml(s('estimate.unavailable'))}</p>`;
  if (est) {
    estimateHtml = `
      <div style="font-size:22px;font-weight:bold;color:${ACCENT}">${escapeHtml(est.range)}</div>
      ${est.includes ? `<p style="margin:4px 0 0 0;font-size:13px;color:${INK}">${escapeHtml(est.includes)}</p>` : ''}
      ${est.minimum ? `<p style="margin:4px 0 0 0;font-size:13px;color:${MUTED}">${escapeHtml(est.minimum)}</p>` : ''}
      ${table(
        [
          row(s('email.fields.tier'), escapeHtml(est.tier)),
          row(s('email.fields.quantity'), escapeHtml(est.quantity)),
          row(s('email.fields.zone'), escapeHtml(est.coefficient)),
          row(s('email.fields.time'), escapeHtml(est.time)),
        ].join(''),
      )}
      ${est.isSample ? `<p style="margin:10px 0 0 0;font-size:13px;font-weight:bold;color:#9A5B13">${escapeHtml(s('estimate.sample'))}</p>` : ''}
      <p style="margin:6px 0 0 0;font-size:12px;color:${MUTED}">${escapeHtml(s('estimate.disclaimer'))}</p>`;
  }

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
  ${section(s('email.project'), table(sum.project.map(([k, v]) => row(k, escapeHtml(v))).join('')))}
  ${section(s('brief.title'), briefHtml + freeText + insightsHtml)}
  ${section(s('estimate.title'), estimateHtml)}
  <tr><td style="padding:22px 28px;color:${MUTED};font-size:12px;border-top:1px solid ${LINE}">${escapeHtml(s('email.footer', { time: sum.when, id: lead.id }))}</td></tr>
</table>
</td></tr></table>
</body>
</html>`;
  return { subject, html };
}
