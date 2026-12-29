/** Original illustrations for Hönshjärnor: four hens, their gear and the yard. */
import { CAT, GLAZE, UI } from './icons.js';

export const TEAM = { prof: '#7a2fd0', disco: '#e0218a', viking: '#d8420b', pilot: '#0b7285' };
export const PAWN_NAME = { prof: 'Professorn', disco: 'Discohönan', viking: 'Vikingen', pilot: 'Piloten' };

/** One hen body in the team colour. Hat and glasses give the character. */
const hen = (c, d, comb, extra) => `<ellipse cx="32" cy="75" rx="18" ry="4" fill="#000" opacity=".28"/><path d="M26 64v9m-5 1 5-3 5 3M39 64v9m-5 1 5-3 5 3" stroke="#ff9a1f" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M50 44c9-10 13-8 12-3 3 0 2 6-1 8 2 2-1 7-9 8Z" fill="${d}"/><path d="M8 48C6 32 16 12 31 12c13 0 15 11 16 20 6 4 9 10 8 17-2 13-13 18-24 18S10 61 8 48Z" fill="${c}"/><path d="M14 52c3 9 12 12 22 11-9 5-19 1-22-11Z" fill="#fff" opacity=".28"/>
<path d="M30 42c8-3 18 0 20 5-3 9-16 11-21 3Z" fill="${d}"/><path d="M35 48q5 4 10 0" stroke="#fff" stroke-width="2" fill="none" opacity=".6"/>${comb ? '<path d="M20 15c-3-8 4-9 6-4 1-8 9-8 9 0 4-4 9 0 4 7Z" fill="#f01f3c"/>' : ''}
<circle cx="22" cy="27" r="6.5" fill="#fff"/><circle cx="35" cy="26" r="7.5" fill="#fff"/><circle cx="20.5" cy="28.5" r="2.6" fill="#1c0b2b"/><circle cx="37.5" cy="24" r="3" fill="#1c0b2b"/><path d="M22 34 12 38l10 5 8-5Z" fill="#ffb21f"/><path d="M12 38h18" stroke="#c96f00" stroke-width="1.5"/><path d="M20 43c-3 7 5 9 5 2" fill="#f01f3c"/>${extra}`;
const PAWN = {
  prof: hen('#9b55ee', '#5b17a8', true, '<g fill="none" stroke="#1c0b2b" stroke-width="2.6"><circle cx="22" cy="27" r="8"/><circle cx="36" cy="26" r="9"/><path d="M45 25l5-2"/></g><path d="M18 9 34 2l15 6-15 7Z" fill="#1c0b2b"/><path d="M48 8v9" stroke="#ffd21f" stroke-width="2.5"/><circle cx="48" cy="18" r="2.5" fill="#ffd21f"/>'),
  disco: hen('#ff4fae', '#b20d68', false, '<g fill="#3a1206"><circle cx="17" cy="14" r="9"/><circle cx="29" cy="8" r="10"/><circle cx="42" cy="13" r="9"/><circle cx="47" cy="22" r="6"/></g><path d="M12 23h15l2 2 2-2h15l-3 10H32l-3-4-3 4H15Z" fill="#ffd21f"/><path d="M15 25h9l-2 5h-6Zm19 0h9l-2 5h-6Z" fill="#7b00c8"/><path d="M28 60q8 5 17-1" stroke="#ffd21f" stroke-width="3" fill="none"/>'),
  viking: hen('#ff7a2f', '#a82c00', false, '<path d="M13 19C5 17 3 8 6 2c3 6 6 8 11 9Zm33 0c8-2 10-11 7-17-3 6-6 8-11 9Z" fill="#fff3d0" stroke="#c9a86a"/><path d="M12 21C12 7 22 4 30 4s18 4 18 17Z" fill="#9aa7bd"/><path d="M11 19h38v5H11Z" fill="#6d7a93"/><path d="M27 4h6v15h-6Z" fill="#6d7a93"/><path d="M14 43c-2 14 6 17 9 17s9-6 7-16Z" fill="#ffc83a"/><path d="M12 38l10-4 8 4-8 5Z" fill="#ff9a1f"/>'),
  pilot: hen('#18a5bd', '#07505e', false, '<path d="M12 27C9 9 20 5 30 5s20 6 18 22l-3 12c-1-14-4-20-14-20S14 20 12 27Z" fill="#7a4420"/><g stroke="#4c2710" stroke-width="2.5" fill="#bff3ff" fill-opacity=".45"><circle cx="21.5" cy="26" r="8.5"/><circle cx="37" cy="25" r="9.5"/></g><path d="M44 46c10-1 14 4 18 1-1 7-10 7-17 6Z" fill="#f01f3c"/><path d="M24 47q10 6 22-1l1 5q-12 6-23 1Z" fill="#f01f3c"/>'),
};
export const pawn = (k, cls = '') => `<svg class="pawnart ${cls}" viewBox="0 0 64 80" aria-hidden="true">${PAWN[k] || PAWN.prof}</svg>`;

/** The team's egg: laid under the others' question. */
export const egg = c => `<svg viewBox="0 0 44 56" aria-hidden="true"><path d="M22 3c10 0 19 17 19 31 0 12-9 19-19 19S3 46 3 34C3 20 12 3 22 3Z" fill="#fff8e8" stroke="#1c0b2b" stroke-width="2.5"/><path d="M4.5 28l6 6 6-7 6 7 6-7 6 7 5-6c1 13-3 24-17.5 24S3.5 41 4.5 28Z" fill="${c}"/><path d="M13 12c-3 4-4 7-5 11" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>`;
export const fox = () => `<svg viewBox="0 0 52 56" aria-hidden="true"><path d="M6 6l12 9h16L46 6l-1 24c-2 11-12 20-19 22C19 50 9 41 7 30Z" fill="#f26a16" stroke="#1c0b2b" stroke-width="2.5" stroke-linejoin="round"/><path d="M8 28c7-1 14 4 18 14 4-10 11-15 18-14-2 11-11 20-18 23C19 48 10 39 8 28Z" fill="#fff"/><path d="M14 25q4-4 8 1m8 0q4-5 8-1" stroke="#1c0b2b" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M22 42h8l-4 5Z" fill="#1c0b2b"/><path d="M9 11l6 6-5 4Zm34 0-6 6 5 4Z" fill="#1c0b2b"/></svg>`;
export const nap = () => `<svg viewBox="0 0 52 56" aria-hidden="true"><path d="M8 36C8 16 24 6 44 14c-8 2-6 12 0 22Z" fill="#5b7bff" stroke="#1c0b2b" stroke-width="2.5"/><circle cx="45" cy="15" r="5.5" fill="#fff" stroke="#1c0b2b" stroke-width="2"/><rect x="4" y="33" width="44" height="10" rx="5" fill="#fff" stroke="#1c0b2b" stroke-width="2.5"/><g fill="#ffd21f"><circle cx="20" cy="26" r="2.5"/><circle cx="29" cy="20" r="2.5"/><circle cx="33" cy="28" r="2.5"/></g><path class="flame" d="M14 47h7l-7 7h7m5-6h5l-5 5h5" stroke="#1c0b2b" stroke-width="2.2" fill="none"/></svg>`;
/** Fried egg: a step on the way. */
export const friedEgg = (x, y, r, i) => `<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(i * 67) % 360}) scale(${(r / 30).toFixed(3)})" d="M-2-31C12-34 18-24 27-19c9 6 4 15 5 24 0 12-10 11-17 19-9 9-20 3-28-2-9-6-19-7-19-19 1-9-2-19 8-23 8-4 12-10 22-11Z" fill="#fff" stroke="#1c0b2b" stroke-opacity=".25" stroke-width="2"/><circle cx="${x}" cy="${y}" r="${r * .66}" fill="#ffc51f"/><path d="M${x - r * .42} ${y - r * .2}a${r * .46} ${r * .46} 0 0 1 ${r * .32} ${-r * .26}" stroke="#fff" stroke-width="${r * .11}" stroke-linecap="round" fill="none"/>`;
export const perch = (x, y, r) => `<g transform="translate(${x} ${y}) scale(${r / 24})"><circle r="27" fill="#ffd21f" stroke="#1c0b2b" stroke-width="2"/><path d="M0-22 5-7l16 0L8 3l5 15L0 9l-13 9 5-15-13-10 16 0Z" fill="#ff4fae" stroke="#1c0b2b" stroke-width="2" stroke-linejoin="round"/><path d="M-25 19h50" stroke="#8a4a14" stroke-width="7" stroke-linecap="round"/></g>`;
export const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${UI[n]}</svg>`;

const LIKE = { Geografi: 'Kartan', Historia: 'Förr i tiden', Natur: 'Naturen', 'Mat & dryck': 'Köket', Litteratur: 'Böcker', Tv: 'Tv-soffan', Sport: 'Idrott', Vetenskap: 'Labbet', Teknik: 'Prylar', Design: 'Konst', Arkitektur: 'Stockholm', Religion: 'Myter', Blandat: 'Siffror' };
export const cat = name => {
  name = LIKE[name] || name;
  if (CAT[name]) return CAT[name];
  let h = 0; for (const ch of name) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return { c: GLAZE[h % GLAZE.length], i: UI.star };
};
export const catIcon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${cat(n).i}</svg>`;

export const glasses = (x, y, r) => `<g transform="translate(${x} ${y}) scale(${r / 24})" fill="none" stroke="#1d2140" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M-16-9l12-4 3 9c1 5-8 8-10 3ZM-7 2l4 11m-5 2 10-4"/><path d="M16-9 4-13 1-4c-1 5 8 8 10 3ZM7 2 3 13m5 2L-2 11"/></g>`;

export const logo = () => `<svg class="logoart" viewBox="0 0 330 112" aria-hidden="true"><path d="M6 96h318" stroke="#8a4a14" stroke-width="11" stroke-linecap="round"/><path d="M12 93h300" stroke="#c97a2e" stroke-width="3" stroke-linecap="round"/><g transform="translate(20 0) scale(1.2)">${PAWN.prof}</g><g transform="translate(92 0) scale(1.2)">${PAWN.disco}</g><g transform="translate(166 0) scale(1.2)">${PAWN.viking}</g><g transform="translate(240 0) scale(1.2)">${PAWN.pilot}</g></svg>`;
