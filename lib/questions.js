import { readFileSync } from 'node:fs';

/** Parses "# Category" headers followed by "question|answer" lines. */
export function parseBank(text) {
  const bank = {};
  let cat = null;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('#')) { cat = line.slice(1).trim(); bank[cat] = []; continue; }
    const [q, a] = line.split('|');
    if (cat && q && a) bank[cat].push({ q: q.trim(), a: a.trim() });
  }
  return bank;
}

/** Parses user questions: "category; question; answer", one per line. */
export function parseCustom(text) {
  const bank = {};
  for (const raw of String(text || '').slice(0, 60000).split('\n')) {
    const p = raw.split(/;|\t/).map(s => s.trim());
    if (p.length < 3 || !p[0] || !p[1] || !p[2]) continue;
    const cat = p[0].slice(0, 16);
    (bank[cat] ||= []).push({ q: p[1].slice(0, 300), a: p.slice(2).join('; ').slice(0, 200) });
  }
  return bank;
}

export const BANK = parseBank(readFileSync(new URL('../data/fragor.txt', import.meta.url), 'utf8'));
export const CATEGORIES = Object.keys(BANK);
