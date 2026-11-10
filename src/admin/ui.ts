/** Shared admin styles: the site's warm dark glass + brass accent (theme tokens via Tailwind). */
export const card = 'rounded-2xl border border-[rgba(200,164,106,0.28)] bg-[rgba(44,35,28,0.72)]';
const btn = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm transition-colors focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-45';
export const btnPrimary = `${btn} bg-accent font-bold text-plaque hover:bg-accent-soft`;
export const btnGhost = `${btn} border border-white/25 text-ivory hover:border-accent`;
export const btnDanger = `${btn} border border-[#e2917a]/60 text-[#f3c3b3] hover:border-[#e2917a] hover:bg-[#e2917a]/10`;
export const btnDangerSolid = `${btn} bg-[#c0583f] font-bold text-white hover:bg-[#d06a50]`;
export const input =
  'min-h-11 w-full rounded-xl border border-white/20 bg-[rgba(20,16,13,0.6)] px-3 text-base text-ivory placeholder:text-white/35 focus:border-accent focus:outline-none aria-[invalid=true]:border-[#e2917a]';
export const sectionTitle = 'mb-3 border-b border-white/10 pb-2 text-[15px] font-bold text-accent';
