/** Original illustrations for Långbordet: pieces, cutlery and board motifs. */
import { CAT, GLAZE, UI } from './icons.js';

export const TEAM = { kanna: '#3f5bd0', fagel: '#cf2f47', kotte: '#1f7d5a', ljus: '#d98306' };
export const PAWN_NAME = { kanna: 'Kaffepannan', fagel: 'Domherren', kotte: 'Kotten', ljus: 'Ljusstaken' };

const shade = '<ellipse cx="32" cy="74" rx="21" ry="5" fill="#000" opacity=".28"/>';
const base = c => `<path d="M12 68c0-5 9-8 20-8s20 3 20 8-9 8-20 8-20-3-20-8Z" fill="${c}"/><path d="M12 66c0-5 9-8 20-8s20 3 20 8-9 7-20 7-20-2-20-7Z" fill="#fff" opacity=".22"/>`;
const PAWN = {
  kanna: `${base('#22377f')}<path d="M19 60 23 27h18l4 33c0 4-26 4-26 0Z" fill="#3f5bd0"/><path d="M23 27h7l-3 35c-5 0-8-1-8-2Z" fill="#fff" opacity=".28"/><path d="M43 35l12-8 2 4-11 14Z" fill="#2f48b0"/><path d="M22 34c-13-3-15 18-2 18" fill="none" stroke="#1b2540" stroke-width="4" stroke-linecap="round"/><path d="M22 27c0-7 20-7 20 0Z" fill="#5f79e6"/><circle cx="32" cy="18.5" r="3.5" fill="#1b2540"/><path d="M21 48h23" stroke="#fff" stroke-width="2.5" stroke-dasharray="3 3"/>`,
  fagel: `${base('#8d1b2f')}<path d="M27 61v5m9-5v5" stroke="#2b1c18" stroke-width="3" stroke-linecap="round"/><path d="M49 55 60 66 45 61Z" fill="#23263d"/><path d="M13 44c0-13 9-22 20-22s19 11 19 24-8 17-19 17-20-7-20-19Z" fill="#cf2f47"/><path d="M29 30c10-5 22 2 23 16s-6 17-14 17c4-9 3-23-9-33Z" fill="#59607f"/><path d="M34 40c8 2 15 8 18 14" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M14 33c0-12 8-19 17-19s15 6 15 12c-9 8-22 11-32 7Z" fill="#1d2038"/><path d="M15 27 6 32l9 3Z" fill="#474b63"/><circle cx="23" cy="25" r="2.6" fill="#fff"/><circle cx="22.5" cy="25" r="1.4" fill="#000"/>`,
  kotte: `${base('#12513a')}<path d="M32 12c13 10 18 22 16 34-2 11-9 18-16 18s-14-7-16-18c-2-12 3-24 16-34Z" fill="#7a4a22"/>${[[32, 20], [25, 28], [39, 28], [19, 38], [32, 37], [45, 38], [25, 47], [39, 47], [32, 57], [20, 53], [44, 53]].map(([x, y]) => `<path d="M${x - 6} ${y - 3}q6 13 12 0q-6-5-12 0Z" fill="#b97a3d" stroke="#5c3514" stroke-width="1.2"/>`).join('')}<path d="M32 14c-3-6-12-9-19-6 3 7 12 10 19 6Zm0 0c2-7 10-11 18-9-2 8-10 12-18 9Z" fill="#1f7d5a"/>`,
  ljus: `${base('#8a5203')}<path d="M17 60c0-6 30-6 30 0 0 5-30 5-30 0Z" fill="#f0b03c"/><path d="M45 57c10-4 12 8 3 8" fill="none" stroke="#d98306" stroke-width="4"/><path d="M25 57V31h14v26c0 3-14 3-14 0Z" fill="#fff8e6"/><path d="M25 31h5v28c-3 0-5-1-5-2Z" fill="#e8d9b4"/><path d="M39 34c0 6-4 4-4 10" stroke="#e8d9b4" stroke-width="3" fill="none" stroke-linecap="round"/><path class="flame" d="M32 7c7 8 8 12 8 15a8 8 0 0 1-16 0c0-3 1-7 8-15Z" fill="#ff9d1f"/><path class="flame" d="M32 15c3 4 4 6 4 8a4 4 0 0 1-8 0c0-2 1-4 4-8Z" fill="#fff0a8"/><path d="M32 27v5" stroke="#3a2a10" stroke-width="2"/>`,
};
export const pawn = (k, cls = '') => `<svg class="pawnart ${cls}" viewBox="0 0 64 80" aria-hidden="true">${shade}${PAWN[k] || ''}</svg>`;

export const fork = c => `<svg viewBox="0 0 28 96" aria-hidden="true"><path d="M5 4v20c0 8 4 11 6 13v20h6V37c2-2 6-5 6-13V4h-3.5v18h-3V4h-3v18h-3V4h-3v18H8.500V4Z" fill="#dfe4ee" stroke="#8b93a8"/><path d="M10 54h8l2 34c0 6-12 6-12 0Z" fill="${c}"/><path d="M11 57h3l-1 33c-2 0-3-1-3-2Z" fill="#fff" opacity=".35"/></svg>`;
export const spoon = c => `<svg viewBox="0 0 28 96" aria-hidden="true"><path d="M14 3c7 0 11 8 11 17S20 35 17 38v19h-6V38C8 35 3 29 3 20S7 3 14 3Z" fill="#dfe4ee" stroke="#8b93a8"/><path d="M14 8c4 0 7 5 7 12s-3 11-7 11Z" fill="#fff" opacity=".7"/><path d="M10 54h8l2 34c0 6-12 6-12 0Z" fill="${c}"/><path d="M11 57h3l-1 33c-2 0-3-1-3-2Z" fill="#fff" opacity=".35"/></svg>`;
export const candle = () => `<svg viewBox="0 0 28 96" aria-hidden="true"><path d="M7 42h14v44c0 4-14 4-14 0Z" fill="#fff8e6"/><path d="M7 42h5v47c-3 0-5-1-5-3Z" fill="#e3d2a8"/><path d="M14 36v8" stroke="#3a2a10" stroke-width="2"/><path class="flame" d="M14 8c8 11 9 16 9 20a9 9 0 0 1-18 0c0-4 1-9 9-20Z" fill="#ff9d1f"/><path class="flame" d="M14 19c3 5 4 7 4 10a4 4 0 0 1-8 0c0-3 1-5 4-10Z" fill="#fff0a8"/></svg>`;
export const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${UI[n]}</svg>`;

const LIKE = { Geografi: 'Kartan', Historia: 'Förr i tiden', Natur: 'Naturen', 'Mat & dryck': 'Köket', Litteratur: 'Böcker', Tv: 'Tv-soffan', Sport: 'Idrott', Vetenskap: 'Labbet', Teknik: 'Prylar', Design: 'Konst', Arkitektur: 'Stockholm', Religion: 'Myter', Blandat: 'Siffror' };
export const cat = name => {
  name = LIKE[name] || name;
  if (CAT[name]) return CAT[name];
  let h = 0; for (const ch of name) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return { c: GLAZE[h % GLAZE.length], i: UI.star };
};
export const catIcon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${cat(n).i}</svg>`;

export const cup = (x, y, r) => `<g transform="translate(${x} ${y}) scale(${r / 24})"><ellipse cy="15" rx="21" ry="6" fill="#fff"/><path d="M-13-8h26c0 14-4 22-13 22S-13 6-13-8Z" fill="#fff" stroke="#cdd3e4"/><path d="M12-4c10-3 11 10-2 11" fill="none" stroke="#fff" stroke-width="3.5"/><ellipse cy="-8" rx="13" ry="4" fill="#5a3018"/><path d="M-5-15c-4-4 3-5 0-9m9 9c-4-4 3-5 0-9" stroke="#fff" stroke-width="2" fill="none" opacity=".8" stroke-linecap="round"/></g>`;
export const glasses = (x, y, r) => `<g transform="translate(${x} ${y}) scale(${r / 24})" fill="none" stroke="#1d2140" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M-16-9l12-4 3 9c1 5-8 8-10 3ZM-7 2l4 11m-5 2 10-4"/><path d="M16-9 4-13 1-4c-1 5 8 8 10 3ZM7 2 3 13m5 2L-2 11"/></g>`;

export const logo = () => `<svg class="logoart" viewBox="0 0 300 92" aria-hidden="true"><path d="M8 40h284l-9 17H17Z" fill="#e2b678"/><path d="M8 40h284v5H8Z" fill="#f3d3a0"/><path d="M34 57l-9 33m241-33 9 33" stroke="#b98343" stroke-width="8" stroke-linecap="round"/><path d="M96 40h108l3 17H93Z" fill="#2c43a6"/><path d="M100 48h100" stroke="#fff" stroke-width="2" stroke-dasharray="3 5"/><g transform="translate(40 -4) scale(.58)">${PAWN.kanna}</g><g transform="translate(222 -4) scale(.58)">${PAWN.fagel}</g><g transform="translate(131 -5) scale(.58)">${PAWN.ljus}</g></svg>`;
