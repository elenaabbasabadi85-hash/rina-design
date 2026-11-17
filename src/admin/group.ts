import type { StoredLead } from '../lead/leadStore';

export interface ContactGroup {
  /** Normalised mobile (the same person sending several projects) */
  key: string;
  leads: StoredLead[];
}

/**
 * Requests from the same contact, together (Elena, Aban 1405: several projects in one visit).
 * Same person = same mobile (already normalised to 09xxxxxxxxx by the form). Groups keep the
 * order of `leads` (newest first): a group sits where its newest request is, and its requests
 * stay newest first inside it.
 */
export function groupByContact(leads: readonly StoredLead[]): ContactGroup[] {
  const groups = new Map<string, ContactGroup>();
  for (const lead of leads) {
    const key = lead.contact.mobile.replace(/\D/g, '') || lead.id;
    const g = groups.get(key);
    if (g) g.leads.push(lead);
    else groups.set(key, { key, leads: [lead] });
  }
  return [...groups.values()];
}
