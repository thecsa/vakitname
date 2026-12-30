import type { Language, QuoteDataset, QuoteEntry, TimeFormat } from './types';

export type DayPhase = 'dawn' | 'day' | 'golden' | 'night';

export function getMinuteKey(date: Date): string {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function getDayPhase(date: Date): DayPhase {
  const h = date.getHours();
  if (h >= 5 && h <= 8) return 'dawn';
  if (h >= 9 && h <= 16) return 'day';
  if (h >= 17 && h <= 19) return 'golden';
  return 'night';
}

export function formatDisplayTime(date: Date, format: TimeFormat, lang: Language): string {
  const hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');

  if (format === '24h') {
    return `${String(hours).padStart(2, '0')}:${minutes}`;
  }

  const isPm = hours >= 12;
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  const suffix = lang === 'en' ? (isPm ? 'p.m.' : 'a.m.') : (isPm ? 'PM' : 'AM');
  return `${h12}:${minutes} ${suffix}`;
}

/**
 * Deterministic daily rotation: picks the same quote for a given calendar day + minute,
 * and rotates to a different quote on subsequent days when multiple quotes exist.
 */
export function selectDailyQuote(dataset: QuoteDataset, date: Date): QuoteEntry | null {
  const key = getMinuteKey(date);
  const pool = dataset[key];
  if (!pool || pool.length === 0) {
    return null;
  }
  if (pool.length === 1) {
    return pool[0];
  }

  const localDayNumber = Math.floor(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000
  );
  const minuteOffset = date.getHours() * 60 + date.getMinutes();
  const idx = Math.abs(localDayNumber + minuteOffset) % pool.length;
  return pool[idx];
}

export interface HighlightParts {
  before: string;
  match: string;
  after: string;
}

export function splitHighlight(quote: string, highlight: string): HighlightParts {
  if (!highlight) {
    return { before: quote, match: '', after: '' };
  }

  const exactIdx = quote.indexOf(highlight);
  if (exactIdx !== -1) {
    return {
      before: quote.slice(0, exactIdx),
      match: quote.slice(exactIdx, exactIdx + highlight.length),
      after: quote.slice(exactIdx + highlight.length)
    };
  }

  const lowerIdx = quote.toLocaleLowerCase('tr').indexOf(highlight.toLocaleLowerCase('tr'));
  if (lowerIdx !== -1) {
    return {
      before: quote.slice(0, lowerIdx),
      match: quote.slice(lowerIdx, lowerIdx + highlight.length),
      after: quote.slice(lowerIdx + highlight.length)
    };
  }

  return { before: quote, match: '', after: '' };
}

export function getLengthTier(quote: string): 'xs' | 'short' | 'medium' | 'long' | 'xlong' {
  const len = quote.length;
  if (len <= 72) return 'xs';
  if (len <= 125) return 'short';
  if (len <= 190) return 'medium';
  if (len <= 255) return 'long';
  return 'xlong';
}

export function msUntilNextMinute(now: Date): number {
  const elapsed = now.getSeconds() * 1000 + now.getMilliseconds();
  return Math.max(50, 60_000 - elapsed + 30);
}
