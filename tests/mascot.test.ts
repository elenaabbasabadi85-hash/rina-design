import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nextProvider } from 'react-i18next';
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MascotView } from '../src/experience/MascotGuide';
import { MASCOT_POSE, MASCOT_POSES, MASCOT_STEPS, mascotStep } from '../src/experience/mascotSteps';
import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';
import faJson from '../src/i18n/fa.json';
import enJson from '../src/i18n/en.json';

/** «النا» (Elena) mascot guide: right pose and line per step, both languages, accessible markup */

const i18n = createInstance();
await i18n.use(initReactI18next).init({ lng: 'fa', resources: { fa: { translation: faJson }, en: { translation: enJson } }, interpolation: { escapeValue: false } });

const fa = JSON.parse(readFileSync('src/i18n/fa.json', 'utf8')).experience.mascot;
const en = JSON.parse(readFileSync('src/i18n/en.json', 'utf8')).experience.mascot;
const render = (step: Parameters<typeof MascotView>[0]['step'], initialOpen = true) =>
  renderToStaticMarkup(createElement(I18nextProvider, { i18n }, createElement(MascotView, { step, initialOpen })));

describe('mascot steps', () => {
  it('uses the planned pose for each step', () => {
    expect(MASCOT_POSE).toEqual({ welcome: 'hello', project: 'pointing', life: 'thinking', taste: 'thinking', brief: 'pointing', estimate: 'happy', done: 'bye' });
  });

  it('follows what the visitor looks at', () => {
    expect(mascotStep('welcome', 'welcome', undefined)).toBe('welcome');
    expect(mascotStep('questions', 'questions', 'A')).toBe('project');
    expect(mascotStep('questions', 'questions', 'B')).toBe('life');
    expect(mascotStep('questions', 'questions', 'C')).toBe('taste');
    expect(mascotStep('questions', 'questions', 'D')).toBe('taste');
    expect(mascotStep('brief', 'brief', undefined)).toBe('brief');
    expect(mascotStep('portfolio', 'brief', undefined)).toBe('brief');
    expect(mascotStep('estimate', 'estimate', undefined)).toBe('estimate');
    expect(mascotStep('estimate', 'form', undefined)).toBe('estimate');
    expect(mascotStep('estimate', 'done', undefined)).toBe('done');
  });

  it('has a Persian and an English line for every step, and alt text for every pose', () => {
    for (const step of MASCOT_STEPS) {
      expect(fa[step], `fa ${step}`).toBeTruthy();
      expect(en[step], `en ${step}`).toBeTruthy();
    }
    for (const pose of MASCOT_POSES) {
      expect(fa.alt[pose]).toBeTruthy();
      expect(en.alt[pose]).toBeTruthy();
    }
  });

  it('is called «النا» / Elena everywhere, never «دستیار» / assistant', () => {
    expect(fa.welcome).toContain('من النا هستم');
    expect(en.welcome).toContain("I'm Elena");
    expect(fa.name).toContain('النا');
    expect(en.name).toContain('Elena');
    const all = JSON.stringify([fa, en]);
    expect(all).not.toMatch(/دستیار|assistant/i);
    for (const pose of MASCOT_POSES) {
      expect(fa.alt[pose]).toMatch(/^النا /);
      expect(en.alt[pose]).toMatch(/^Elena /);
    }
  });

  it('keeps the office brand name untouched', () => {
    expect(readFileSync('src/i18n/fa.json', 'utf8')).toContain('رینا دیزاین');
  });

  it('ships a webp for each pose', () => {
    for (const pose of MASCOT_POSES) expect(existsSync(`public/mascot/${pose}.webp`), pose).toBe(true);
  });
});

describe('MascotView', () => {
  it('shows the step line in a polite live region, with the pose as the only alt text', async () => {
    await i18n.changeLanguage('fa');
    const html = render('estimate');
    expect(html).toContain(fa.estimate);
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain(`alt="${fa.alt.happy}"`);
    expect(html).toContain('/mascot/happy.webp');
    expect(html.match(/alt="[^"]+"/g)).toHaveLength(1); // the four hidden poses have an empty alt
  });

  it('speaks English when the language is English', async () => {
    await i18n.changeLanguage('en');
    expect(render('welcome')).toContain(en.welcome.replace(/'/g, '&#x27;')); // markup escapes the apostrophe
    await i18n.changeLanguage('fa');
  });

  it('has the motion layers: ground shadow, float body, sway and hop wrappers', async () => {
    await i18n.changeLanguage('fa');
    const html = render('welcome');
    for (const c of ['mascot-shadow', 'mascot-body', 'mascot-sway', 'mascot-hop']) expect(html).toContain(c);
    expect(html).toContain(`aria-label="${fa.name}"`);
  });

  it('turns every mascot animation off with reduced motion', () => {
    const css = readFileSync('src/index.css', 'utf8');
    const calm = css.slice(css.lastIndexOf('@media (prefers-reduced-motion: reduce)'));
    for (const c of ['.mascot-body', '.mascot-sway', '.mascot-shadow', '.mascot-bubble', '.mascot-figure']) expect(calm).toContain(c);
  });

  it('keeps only the character (and a screen-reader line) once the bubble is closed', async () => {
    await i18n.changeLanguage('fa');
    const html = render('done', false);
    expect(html).not.toContain('mascot-bubble');
    expect(html).toContain('class="sr-only"');
    expect(html).toContain(fa.done);
    expect(html).toContain('mascot-figure');
  });
});
