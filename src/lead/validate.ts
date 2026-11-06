import { z } from 'zod';
import { normalizeDigits } from '../lib/digits';

/**
 * Contact form (PRD FR-7). Shared by the client form and, in phase 3, api/leads.
 * Mobile: Iranian number, Persian or Latin digits, +98 / 0098 / 0 prefixes → 09xxxxxxxxx.
 */

export function normalizeMobile(input: string): string | null {
  const s = normalizeDigits(input).replace(/[-()]/g, '');
  const m = /^(?:\+98|0098|98|0)?(9\d{9})$/.exec(s);
  return m ? `0${m[1]}` : null;
}

export const BEST_TIMES = ['morning', 'noon', 'evening', 'any'] as const;

export const leadSchema = z.object({
  name: z.string().trim().min(2, 'name').max(80, 'name'),
  mobile: z
    .string()
    .transform((v, ctx) => {
      const m = normalizeMobile(v);
      if (!m) {
        ctx.addIssue({ code: 'custom', message: 'mobile' });
        return z.NEVER;
      }
      return m;
    }),
  email: z
    .string()
    .trim()
    .max(120, 'email')
    .refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v), 'email')
    .optional()
    .transform((v) => (v ? v : undefined)),
  bestTime: z.enum(BEST_TIMES).default('any'),
  notes: z.string().trim().max(500, 'notes').optional().default(''),
  consent: z.literal(true, { error: 'consent' }),
});

export type LeadInput = z.input<typeof leadSchema>;
export type Lead = z.output<typeof leadSchema>;
export type LeadField = 'name' | 'mobile' | 'email' | 'notes' | 'consent';

/** Validates the form; returns the cleaned lead or the first error per field. */
export function validateLead(input: LeadInput): { ok: true; lead: Lead } | { ok: false; errors: Partial<Record<LeadField, true>> } {
  const r = leadSchema.safeParse(input);
  if (r.success) return { ok: true, lead: r.data };
  const errors: Partial<Record<LeadField, true>> = {};
  for (const issue of r.error.issues) {
    const field = issue.path[0] as LeadField | undefined;
    if (field) errors[field] = true;
  }
  return { ok: false, errors };
}
