/** Icons and team colours for Spelkväll. Subject icons come from Lucide, matched by ordinary subject words. */
import { CAT, UI } from './icons.js';
export const TEAM = { rod: '#c9596b', bla: '#5b93bd', gron: '#7d9a86', orange: '#d08d4f' };
export const COLOR_NAME = { rod: 'Röd', bla: 'Blå', gron: 'Grön', orange: 'Orange' };
const LIKE = [['geografi', 'Kartan'], ['histor', 'Förr i tiden'], ['naturvet', 'Labbet'], ['natur', 'Naturen'], ['mat', 'Köket'], ['dryck', 'Baren'], ['musik', 'Musik'], ['film', 'Film'], ['tv', 'Tv-soffan'], ['litter', 'Böcker'], ['konst', 'Konst'], ['design', 'Prylar'], ['sport', 'Idrott'], ['språk', 'Språk'], ['teknolog', 'Rymden'], ['teknik', 'Rymden'], ['arkitekt', 'Stockholm'], ['tradition', 'Myter'], ['spel', 'Siffror'], ['näring', 'Siffror'], ['politik', 'Norrut']];
const EXTRA = { politik: UI.users, samhälle: UI.users, kändis: UI.star, näring: UI.sparkles };
export const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${UI[n]}</svg>`;
export const catIcon = name => { const n = name.toLowerCase(), e = Object.keys(EXTRA).find(k => n.includes(k)), l = LIKE.find(([k]) => n.includes(k)); return `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${e ? EXTRA[e] : l ? CAT[l[1]].i : UI.star}</svg>`; };
/** One lamp over a table that joins two places. */
export const logo = () => `<svg class="logoart" viewBox="0 0 240 110" aria-hidden="true" fill="none" stroke="#d9bd84" stroke-width="1.6" stroke-linecap="round"><path d="M120 0v30"/><path d="M96 54c0-14 11-24 24-24s24 10 24 24Z" fill="#d9bd84"/><path d="M96 54 40 100h160L144 54Z" fill="#d9bd84" fill-opacity=".09" stroke="none"/><path d="M20 100h200"/><circle cx="34" cy="78" r="9"/><circle cx="206" cy="78" r="9"/><path d="M18 100c2-15 30-15 32 0m140 0c2-15 30-15 32 0"/></svg>`;
