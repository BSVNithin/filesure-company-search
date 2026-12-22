/**
 * Company search over an in-memory list.
 *
 * Ranking, best first: exact name, name starts with the query, every word
 * matches, query appears inside the name, then spelling-tolerant matches.
 * A match on a former name scores slightly below the same match on the
 * current name. Numbers are searched only when the query looks like one.
 */
import type { Company } from './data';

export const MAX_QUERY = 100;

/** Words that say nothing about which company is meant. */
const LEGAL = new Set(['private', 'pvt', 'limited', 'ltd', 'llp']);

export type MatchedOn = 'name' | 'oldName' | 'number' | 'none';

export type Result = {
  company: Company;
  score: number;
  matchedOn: MatchedOn;
  /** Words of the matched name (normalised) that the query hit, for highlighting. */
  hits: string[];
};

type Text = { words: string[]; compact: string };
type Entry = { company: Company; name: Text; old: Text | null };
export type Index = Entry[];

export function normalizeWords(value: string): string[] {
  return value.toLowerCase().replace(/&/g, ' and ').split(/[^a-z0-9]+/).filter(Boolean);
}

function toText(value: string): Text {
  const words = normalizeWords(value).filter((w) => !LEGAL.has(w));
  return { words, compact: words.join('') };
}

/** False when the query is too short, or is only words like "Private Limited". */
export const hasSearchableText = (query: string) => toText(query).compact.length >= 2;

export function buildIndex(companies: Company[]): Index {
  return companies.map((company) => ({
    company,
    name: toText(company.name),
    old: company.oldName ? toText(company.oldName) : null,
  }));
}

/** Edits allowed for a word of this length. */
const allowance = (length: number) => (length <= 3 ? 0 : length <= 7 ? 1 : 2);

/** Damerau-Levenshtein distance (a swapped pair of letters counts as one). */
function distance(a: string, b: string): number {
  if (a === b) return 0;
  let two: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        cur[j] = Math.min(cur[j], two[j - 2] + 1);
      }
    }
    two = prev;
    prev = cur;
  }
  return prev[b.length];
}

/** Distance from `q` to the closest beginning of `word` (for half-typed words). */
function prefixDistance(q: string, word: string): number {
  let best = Infinity;
  for (let n = q.length - 1; n <= q.length + 1; n++) {
    if (n > 0 && n <= word.length) best = Math.min(best, distance(q, word.slice(0, n)));
  }
  return best;
}

/** Match every query word to a different name word; null if any word has no partner. */
function matchWords(query: string[], words: string[]): { cost: number; hits: string[] } | null {
  const used = new Set<number>();
  const hits: string[] = [];
  let cost = 0;
  for (const q of query) {
    let best = Infinity;
    let at = -1;
    words.forEach((word, i) => {
      if (used.has(i)) return;
      let c = Infinity;
      if (word === q) c = 0;
      else if (word.startsWith(q)) c = 0.1;
      else {
        const d = Math.min(distance(q, word), q.length >= 4 ? prefixDistance(q, word) : Infinity);
        if (d <= allowance(q.length)) c = d;
      }
      if (c < best) { best = c; at = i; }
    });
    if (at < 0) return null;
    used.add(at);
    hits.push(words[at]);
    cost += best;
  }
  return { cost, hits };
}

function scoreText(query: string[], compact: string, text: Text): { score: number; hits: string[] } | null {
  if (text.compact === compact) return { score: 1000, hits: text.words };
  const words = matchWords(query, text.words);
  if (text.compact.startsWith(compact)) return { score: 900, hits: words?.hits ?? text.words };
  if (words && words.cost < 1) return { score: 800 - words.cost * 10, hits: words.hits };
  if (compact.length >= 3 && text.compact.includes(compact)) {
    return { score: 700, hits: text.words.filter((w) => compact.includes(w)) };
  }
  if (words) return { score: 500 - words.cost * 20, hits: words.hits };
  // Words run together or split apart, with a typo: compare without spaces.
  if (compact.length >= 6) {
    const d = prefixDistance(compact, text.compact);
    if (d <= allowance(compact.length)) return { score: 400 - d * 20, hits: text.words };
  }
  return null;
}

export const compactNumber = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, '');

export function looksLikeNumber(query: string): boolean {
  const c = compactNumber(query);
  const digits = c.replace(/\D/g, '').length;
  return c.length >= 4 && digits >= 4 && digits / c.length >= 0.4;
}

/** Smallest edit distance between `q` and any stretch of `text`. */
function substringDistance(q: string, text: string): number {
  let prev: number[] = new Array(text.length + 1).fill(0);
  let two: number[] = [];
  for (let i = 1; i <= q.length; i++) {
    const cur = [i];
    for (let j = 1; j <= text.length; j++) {
      const cost = q[i - 1] === text[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && q[i - 1] === text[j - 2] && q[i - 2] === text[j - 1]) {
        cur[j] = Math.min(cur[j], two[j - 2] + 1);
      }
    }
    two = prev;
    prev = cur;
  }
  return Math.min(...prev);
}

function scoreNumber(query: string, number: string): number | null {
  if (number === query) return 1000;
  if (number.startsWith(query)) return 900;
  if (number.includes(query)) return 800;
  // A missing, extra, wrong or swapped character.
  const allowed = query.length >= 12 ? 2 : query.length >= 8 ? 1 : 0;
  if (!allowed) return null;
  const d = substringDistance(query, number);
  return d <= allowed ? 500 - d * 100 : null;
}

const byRelevance = (a: Result, b: Result) =>
  b.score - a.score ||
  Number(b.company.status === 'Active') - Number(a.company.status === 'Active') ||
  a.company.name.localeCompare(b.company.name) ||
  a.company.number.localeCompare(b.company.number);

/** An empty query lists everything, so that filters work on their own. */
export function search(index: Index, raw: string): Result[] {
  const query = raw.slice(0, MAX_QUERY).trim();
  if (!query) {
    return index
      .map(({ company }) => ({ company, score: 0, matchedOn: 'none' as const, hits: [] }))
      .sort(byRelevance);
  }

  const results: Result[] = [];
  if (looksLikeNumber(query)) {
    const number = compactNumber(query);
    for (const { company } of index) {
      const score = scoreNumber(number, company.number);
      if (score !== null) results.push({ company, score, matchedOn: 'number', hits: [] });
    }
  } else {
    if (!hasSearchableText(query)) return [];
    const { words, compact } = toText(query);
    for (const { company, name, old } of index) {
      const current = scoreText(words, compact, name);
      const former = old && scoreText(words, compact, old);
      if (current && (!former || current.score >= former.score - 50)) {
        results.push({ company, matchedOn: 'name', ...current });
      } else if (former) {
        results.push({ company, matchedOn: 'oldName', hits: former.hits, score: former.score - 50 });
      }
    }
  }

  // When there are solid matches, leave out the guesses.
  const solid = results.some((r) => r.score >= 650);
  return results.filter((r) => !solid || r.score >= 600).sort(byRelevance);
}

/** Closest names to offer when a search finds nothing. */
export function suggest(index: Index, raw: string, limit = 3): string[] {
  const words = normalizeWords(raw.slice(0, MAX_QUERY)).filter((w) => !LEGAL.has(w) && w.length > 2);
  if (!words.length) return [];
  const scored = new Map<string, number>();
  for (const { company, name } of index) {
    const similarity = words.map((q) =>
      Math.max(0, ...name.words.map((w) => 1 - distance(q, w) / Math.max(q.length, w.length))),
    );
    const best = Math.max(...similarity);
    const average = similarity.reduce((a, b) => a + b, 0) / words.length;
    if (best >= 0.6) scored.set(company.name, best + average);
  }
  return [...scored].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit).map(([n]) => n);
}
