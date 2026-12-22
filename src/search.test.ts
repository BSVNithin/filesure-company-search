import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseCsv } from './data';
import { buildIndex, search, suggest } from './search';

const companies = parseCsv(readFileSync('public/companies.csv', 'utf8'));
const index = buildIndex(companies);
const names = (q: string) => search(index, q).map((r) => r.company.name);

describe('data', () => {
  it('reads all 600 companies', () => expect(companies).toHaveLength(600));
});

describe('name search', () => {
  it('puts an exact name first', () => {
    expect(names('Manthan Logistics Private Limited')[0]).toMatch(/^Manthan Logistics (Private )?Limited$/);
  });
  it.each(['manthan logistics pvt ltd', 'MANTHAN  LOGISTICS', 'manthanlogistics'])('ignores how it is typed: %s', (q) => {
    expect(names(q)[0]).toContain('Manthan Logistics');
  });
  it.each(['mantan logistics', 'manthan logistcis', 'manthn logisticss', 'blupeak infra'])('forgives spelling: %s', (q) => {
    expect(names(q)[0]).toMatch(q.startsWith('blu') ? /Bluepeak Infra/ : /Manthan Logistics/);
  });
  it('works while the last word is half typed', () => {
    expect(names('manthan logi')[0]).toContain('Manthan Logistics');
  });
  it('finds a company by its old name and says so', () => {
    const hit = search(index, 'Everline Foods')[0];
    expect(hit.matchedOn).toBe('oldName');
    expect(hit.company.name).toBe('Quillon Agro India Private Limited');
  });
  it('shows the current holder of a name first, and former holders too', () => {
    const results = search(index, 'Harbourly Electricals Private Limited');
    expect(results[0].company.name).toMatch(/^Harbourly Electricals (Private )?Limited$/);
    expect(results.some((r) => r.matchedOn === 'oldName')).toBe(true);
  });
  it('returns nothing for nonsense or only legal words', () => {
    expect(names('zzqxv wkkj')).toEqual([]);
    expect(names('private limited')).toEqual([]);
  });
  it('copes with very long input', () => expect(names('manthan '.repeat(500))).toBeInstanceOf(Array));
});

describe('number search', () => {
  const target = 'U63241UP2023PTC100000';
  it.each([target, target.toLowerCase(), 'U63241 UP 2023 PTC 100000', 'PTC100000', '100000',
    'U63241UP2023PTC10000', 'U63214UP2023PTC100000'])('finds %s', (q) => {
    const hit = search(index, q)[0];
    expect(hit.company.number).toBe(target);
    expect(hit.matchedOn).toBe('number');
  });
  it('returns nothing for an unknown number', () => expect(names('X99999ZZ1800ABC999999')).toEqual([]));
});

describe('suggestions', () => {
  it('offers close names when nothing matches', () => {
    expect(suggest(index, 'manthan shipping')[0]).toContain('Manthan');
  });
  it('offers nothing for nonsense', () => expect(suggest(index, 'zzqxv')).toEqual([]));
});
