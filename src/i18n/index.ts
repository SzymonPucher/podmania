import { getAllCookies, setCookie } from '../core/CookieStorage';
import { PL, PL_HTML, PL_PLURALS } from './pl';
import { PL_CAMPAIGN } from './plCampaign';
import { PL_MAPS } from './plMaps';

/**
 * Lightweight gettext-style localisation.
 *
 * English is the source language: every UI string stays written in English in the
 * code and in index.html, and doubles as its own translation key. `t()` returns the
 * Polish text when Polish is active and a translation exists, otherwise the English
 * source unchanged, so a missing translation degrades gracefully instead of breaking.
 */

export type Language = 'en' | 'pl';

export const LANGUAGES: readonly { id: Language; label: string; short: string }[] = [
  { id: 'en', label: 'English', short: 'EN' },
  { id: 'pl', label: 'Polski', short: 'PL' },
];

const LANGUAGE_COOKIE_NAME = 'pm_lang';

type Params = Record<string, string | number>;

function isLanguage(value: unknown): value is Language {
  return value === 'en' || value === 'pl';
}

function detectInitialLanguage(): Language {
  const saved = getAllCookies()[LANGUAGE_COOKIE_NAME];
  if (isLanguage(saved)) return saved;
  try {
    const preferred = navigator.languages?.length ? navigator.languages : [navigator.language];
    if (preferred.some((l) => typeof l === 'string' && l.toLowerCase().startsWith('pl'))) {
      return 'pl';
    }
  } catch {
    /* ignore navigator access errors */
  }
  return 'en';
}

let currentLanguage: Language = detectInitialLanguage();
const listeners = new Set<(lang: Language) => void>();

function interpolate(text: string, params?: Params): string {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in params ? String(params[key]) : match
  );
}

/** Translates an English source string, filling `{name}` placeholders from `params`. */
export function t(source: string, params?: Params): string {
  const text = currentLanguage === 'pl' ? PL[source] ?? PL_CAMPAIGN[source] ?? source : source;
  return interpolate(text, params);
}

/**
 * Like `t()`, but prefers the campaign dictionary (story, rivals, paddock plays) when a
 * word means something different there, e.g. the act title "Heat" vs. the HUD gauge.
 */
export function tc(source: string, params?: Params): string {
  const text = currentLanguage === 'pl' ? PL_CAMPAIGN[source] ?? PL[source] ?? source : source;
  return interpolate(text, params);
}

/**
 * Count phrase such as "{n} laps". English picks `one` or `other`; Polish looks up the
 * three plural forms (1 / 2–4 / 5+) in PL_PLURALS, keyed by the English `one` string.
 */
export function tn(n: number, one: string, other: string, params?: Params): string {
  const all = { n, ...params };
  if (currentLanguage === 'pl') {
    const forms = PL_PLURALS[one];
    if (forms) {
      const mod10 = n % 10;
      const mod100 = n % 100;
      const form =
        n === 1 ? forms[0] : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? forms[1] : forms[2];
      return interpolate(form, all);
    }
  }
  return interpolate(n === 1 ? one : other, all);
}

/** Localised subtitle/description for a race track (names stay as proper nouns). */
export function tMap(
  mapId: string,
  field: 'subtitle' | 'description',
  fallback: string
): string {
  if (currentLanguage !== 'pl') return fallback;
  return PL_MAPS[mapId]?.[field] ?? fallback;
}

export function getLanguage(): Language {
  return currentLanguage;
}

/** BCP 47 locale for number/date formatting in the active language. */
export function getLocale(): string {
  return currentLanguage === 'pl' ? 'pl-PL' : 'en-US';
}

export function onLanguageChange(listener: (lang: Language) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Switches the UI language, remembers it in a cookie and re-renders static text. */
export function setLanguage(lang: Language): void {
  // The language choice is a functional preference (like the How to Play prompt
  // cookie), so it is stored regardless of the scores/times cookie consent.
  setCookie(LANGUAGE_COOKIE_NAME, lang);
  if (lang === currentLanguage) return;
  currentLanguage = lang;
  applyStaticTranslations();
  for (const listener of listeners) listener(lang);
}

// ---------------------------------------------------------------------------
// Static markup in index.html
// ---------------------------------------------------------------------------

interface TextEntry {
  node: Text;
  source: string;
  lead: string;
  trail: string;
}
interface AttrEntry {
  el: Element;
  attr: string;
  source: string;
}
interface HtmlEntry {
  el: Element;
  key: string;
  sourceHtml: string;
}

const textEntries: TextEntry[] = [];
const attrEntries: AttrEntry[] = [];
const htmlEntries: HtmlEntry[] = [];
let staticCaptured = false;

const TRANSLATABLE_ATTRS = ['title', 'aria-label', 'placeholder', 'alt'] as const;
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'SVG', 'TEXTAREA', 'NOSCRIPT']);

function normalize(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function captureStaticText(root: Element): void {
  // Rich blocks (text mixed with <strong>/<kbd>) are swapped as whole innerHTML.
  for (const el of root.querySelectorAll('[data-i18n]')) {
    const key = el.getAttribute('data-i18n') ?? '';
    if (key && PL_HTML[key]) {
      htmlEntries.push({ el, key, sourceHtml: el.innerHTML });
    }
  }

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
    acceptNode(node) {
      if (node.nodeType === Node.ELEMENT_NODE) {
        const el = node as Element;
        if (SKIP_TAGS.has(el.tagName.toUpperCase()) || el.hasAttribute('data-i18n')) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_SKIP;
      }
      return NodeFilter.FILTER_ACCEPT;
    },
  });

  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const textNode = node as Text;
    const raw = textNode.nodeValue ?? '';
    const source = normalize(raw);
    if (!source || PL[source] === undefined) continue;
    const lead = raw.match(/^\s*/)?.[0] ?? '';
    const trail = raw.match(/\s*$/)?.[0] ?? '';
    textEntries.push({ node: textNode, source, lead: lead ? ' ' : '', trail: trail ? ' ' : '' });
  }

  for (const attr of TRANSLATABLE_ATTRS) {
    for (const el of root.querySelectorAll(`[${attr}]`)) {
      const source = normalize(el.getAttribute(attr) ?? '');
      if (source && PL[source] !== undefined) {
        attrEntries.push({ el, attr, source });
      }
    }
  }
}

/**
 * Translates the static markup of index.html. The first call records the English
 * originals, so it must run before any script rewrites those elements.
 */
export function applyStaticTranslations(): void {
  if (!staticCaptured) {
    staticCaptured = true;
    captureStaticText(document.body);
  }
  document.documentElement.lang = currentLanguage;

  for (const entry of textEntries) {
    entry.node.nodeValue = entry.lead + t(entry.source) + entry.trail;
  }
  for (const entry of attrEntries) {
    entry.el.setAttribute(entry.attr, t(entry.source));
  }
  for (const entry of htmlEntries) {
    entry.el.innerHTML = currentLanguage === 'pl' ? PL_HTML[entry.key] : entry.sourceHtml;
  }
}
