import type { StoredLead } from '../lead/leadStore';
import { summarizeLead, type Translate } from '../lead/leadSummary';

/**
 * CSV export of the demo requests (RINA-PLAN-v3 phase 5).
 * Opens correctly in Excel: UTF-8 BOM (Persian text), CRLF, every cell quoted.
 * Cells starting with = + - @ are prefixed with ' so a spreadsheet never runs them as formulas
 * (the client typed some of these values).
 */

export function csvCell(v: string | number | undefined | null): string {
  let s = v === undefined || v === null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

/** "09121234567" → "0912 123 4567": spaced, so Excel keeps it as text (and the leading 0) */
export const spacedMobile = (m: string) => (/^09\d{9}$/.test(m) ? `${m.slice(0, 4)} ${m.slice(4, 7)} ${m.slice(7)}` : m);

export function leadsToCsv(leads: readonly StoredLead[], t: Translate): string {
  const s = (k: string) => String(t(k));
  const header = [
    s('admin.csv.id'),
    s('admin.csv.createdAt'),
    s('experience.form.name'),
    s('email.fields.mobile'),
    s('email.fields.email'),
    s('experience.form.bestTime'),
    s('email.fields.notes'),
    s('email.fields.work'),
    s('admin.csv.project'),
    s('brief.direction'),
    s('admin.csv.match'),
    s('email.fields.tier'),
    s('admin.csv.minMillion'),
    s('admin.csv.maxMillion'),
    s('email.fields.time'),
    s('email.clientText'),
    s('admin.csv.insights'),
  ];
  const rows = leads.map((lead) => {
    const sum = summarizeLead(lead, t);
    const est = lead.estimate?.status === 'ok' ? lead.estimate : null;
    return [
      lead.id,
      lead.createdAt,
      sum.contact.name,
      spacedMobile(sum.contact.mobile),
      sum.contact.email,
      sum.contact.bestTime,
      sum.contact.notes,
      sum.work,
      sum.project.map(([k, v]) => `${k}: ${v}`).join(' | '),
      sum.brief?.persona,
      sum.brief?.percent,
      sum.estimate?.tier,
      est ? est.cost.min / 1e6 : '',
      est ? est.cost.max / 1e6 : '',
      sum.estimate?.time,
      sum.freeText,
      sum.insights?.items
        .filter((i) => !i.removed)
        .map((i) => i.text)
        .join(' | '),
    ];
  });
  return '﻿' + [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

/** e.g. rina-leads-2026-11-10.csv (Gregorian, so it sorts in a file list) */
export const csvFileName = (now: Date = new Date()) => `rina-leads-${now.toISOString().slice(0, 10)}.csv`;
