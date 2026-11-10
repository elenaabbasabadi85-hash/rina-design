import type { PersonaId } from './personas';
import type { Branch } from './questions';

/**
 * SAMPLE portfolio until the office's real projects arrive (issue: real portfolio, phase 5/7).
 * Pictures are procedural placeholders (src/scene/ui3d/art.ts), titles live in i18n
 * `portfolio.items.<id>`. Phase 3/5 moves this to the database with the same shape.
 */
export interface PortfolioItem {
  id: string;
  kind: 'interior' | 'facade';
  personas: readonly PersonaId[];
  art: string;
}

export const SAMPLE_PORTFOLIO: readonly PortfolioItem[] = [
  { id: 'niloufar', kind: 'interior', personas: ['warm_contemporary', 'japandi'], art: 'warm' },
  { id: 'aseman', kind: 'interior', personas: ['contemporary_minimal'], art: 'minimal' },
  { id: 'kouhsar', kind: 'interior', personas: ['organic_natural', 'japandi'], art: 'open' },
  { id: 'madar', kind: 'interior', personas: ['modern_industrial'], art: 'industrial' },
  { id: 'kakh', kind: 'interior', personas: ['neoclassical_luxury'], art: 'classic' },
  { id: 'golestan', kind: 'interior', personas: ['organic_natural'], art: 'natural' },
  { id: 'sayeh', kind: 'interior', personas: ['warm_contemporary', 'neoclassical_luxury'], art: 'refuge' },
  { id: 'ketab', kind: 'interior', personas: ['warm_contemporary'], art: 'layered' },
  { id: 'arghavan', kind: 'facade', personas: ['contemporary_minimal', 'modern_industrial'], art: 'facadeModern' },
  { id: 'baharestan', kind: 'facade', personas: ['neoclassical_luxury'], art: 'facadeClassic' },
  { id: 'mouj', kind: 'facade', personas: ['organic_natural', 'warm_contemporary'], art: 'facadeStriking' },
  { id: 'kooche', kind: 'facade', personas: ['japandi', 'warm_contemporary'], art: 'facadeHarmonious' },
];

/**
 * Four items for the 2×2 gallery: persona match first, then work type, stable order.
 * `page` cycles through the rest ("more samples").
 */
export function selectPortfolio(
  persona: PersonaId | undefined,
  branch: Branch | undefined,
  page = 0,
  items: readonly PortfolioItem[] = SAMPLE_PORTFOLIO,
): PortfolioItem[] {
  const kind = branch === 'facade' ? 'facade' : branch ? 'interior' : undefined;
  const score = (it: PortfolioItem) =>
    (persona && it.personas.includes(persona) ? 2 : 0) + (kind && it.kind === kind ? 1 : 0);
  const ranked = items
    .map((it, order) => ({ it, order, s: score(it) }))
    .sort((a, b) => b.s - a.s || a.order - b.order)
    .map((x) => x.it);
  if (ranked.length <= 4) return ranked;
  const start = (page * 4) % ranked.length;
  return Array.from({ length: 4 }, (_, k) => ranked[(start + k) % ranked.length]!);
}
