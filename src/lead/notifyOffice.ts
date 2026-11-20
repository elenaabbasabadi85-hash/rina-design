import type { LeadSummary } from './leadSummary';

/** Short plain-text message for the office's Bale chat (no Markdown; the server strips it anyway) */
export function buildNotifyText(sum: LeadSummary, id: string): string {
  const c = sum.contact;
  const lines = [
    `درخواست جدید رینا دیزاین`,
    `نام: ${c.name}`,
    `موبایل: ${c.mobileFa}`,
    c.early?.name || c.early?.phone ? `کادر اختیاری: ${[c.early.name, c.early.phoneFa].filter(Boolean).join(' / ')}` : '',
    `زمان تماس: ${c.bestTime}`,
    sum.work ? `نوع کار: ${sum.work}` : '',
    ...sum.project.slice(0, 6).map(([k, v]) => `${k}: ${v}`),
    sum.estimate ? `برآورد: ${sum.estimate.range}` : '',
    `شناسه: ${id.slice(0, 8)}`,
  ];
  return lines.filter(Boolean).join('\n');
}

export const NOTIFY_SENT_KEY = 'rina.notified.v1';
export const NOTIFY_TIMEOUT_MS = 8_000;

type Store = Pick<Storage, 'getItem' | 'setItem'>;

/**
 * Fire-and-forget: at most one notice per visit (sessionStorage flag, memory fallback), 8 s limit,
 * every failure swallowed — the client's experience never changes. Returns true if a request was made.
 */
let sentInMemory = false;
export async function notifyOffice(text: string, fetcher: typeof fetch = fetch, store: Store | null = safe()): Promise<boolean> {
  try {
    if (sentInMemory || store?.getItem(NOTIFY_SENT_KEY)) return false;
  } catch {
    if (sentInMemory) return false;
  }
  sentInMemory = true;
  try {
    store?.setItem(NOTIFY_SENT_KEY, '1');
  } catch {
    /* memory flag is enough */
  }
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), NOTIFY_TIMEOUT_MS);
  try {
    await fetcher('/api/notify-lead', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }), signal: ctl.signal, keepalive: true });
  } catch {
    /* silent */
  } finally {
    clearTimeout(timer);
  }
  return true;
}

/** test helper */
export const resetNotifyForTests = () => {
  sentInMemory = false;
};

function safe(): Store | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null;
  }
}
