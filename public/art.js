/** Icons and team colours for Spelkväll. Subject icons come from Lucide, matched by ordinary subject words. */
import { CAT, UI } from './icons.js';
export const TEAM = { rod: '#c9596b', bla: '#5b93bd', gron: '#7d9a86', orange: '#d9962e', lila: '#a585cf', vit: '#ece5d6', rosa: '#e79ab9', gul: '#ead35c' };
export const COLOR_NAME = { rod: 'Röd', bla: 'Blå', gron: 'Grön', orange: 'Orange', lila: 'Lila', vit: 'Vit', rosa: 'Rosa', gul: 'Gul' };
const LIKE = [['geografi', 'Kartan'], ['histor', 'Förr i tiden'], ['naturvet', 'Labbet'], ['natur', 'Naturen'], ['mat', 'Köket'], ['dryck', 'Baren'], ['musik', 'Musik'], ['film', 'Film'], ['tv', 'Tv-soffan'], ['litter', 'Böcker'], ['konst', 'Konst'], ['design', 'Prylar'], ['sport', 'Idrott'], ['språk', 'Språk'], ['teknolog', 'Rymden'], ['teknik', 'Rymden'], ['arkitekt', 'Stockholm'], ['tradition', 'Myter'], ['spel', 'Siffror'], ['näring', 'Siffror'], ['politik', 'Norrut']];
const EXTRA = { politik: UI.users, samhälle: UI.users, kändis: UI.star, näring: UI.sparkles };
export const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${UI[n]}</svg>`;
export const catIcon = name => { const n = name.toLowerCase(), e = Object.keys(EXTRA).find(k => n.includes(k)), l = LIKE.find(([k]) => n.includes(k)); return `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${e ? EXTRA[e] : l ? CAT[l[1]].i : UI.star}</svg>`; };
/** One lamp over a table that joins two places. */
export const logo = () => `<svg class="logoart" viewBox="0 0 240 110" aria-hidden="true" fill="none" stroke="#f4b8a0" stroke-width="1.6" stroke-linecap="round"><path d="M120 0v30"/><path d="M96 54c0-14 11-24 24-24s24 10 24 24Z" fill="#f4b8a0"/><path d="M96 54 40 100h160L144 54Z" fill="#f4b8a0" fill-opacity=".09" stroke="none"/><path d="M20 100h200"/><circle cx="34" cy="78" r="9"/><circle cx="206" cy="78" r="9"/><path d="M18 100c2-15 30-15 32 0m140 0c2-15 30-15 32 0"/></svg>`;

/** The challenge: a jagged blast with a bolt through it. */
const spikes = (n, R, r) => Array.from({ length: n * 2 }, (_, i) => { const a = Math.PI * i / n - Math.PI / 2, k = i % 2 ? r : R * (i % 4 ? .84 : 1); return `${(50 + Math.cos(a) * k).toFixed(1)},${(50 + Math.sin(a) * k).toFixed(1)}`; }).join(' ');
export const blast = (color = '#ff6a45') => `<svg class="blast" viewBox="0 0 100 100" aria-hidden="true"><polygon points="${spikes(11, 49, 29)}" fill="${color}"/><polygon points="${spikes(11, 36, 23)}" fill="#fff1d6"/><path d="M56 22 34 54h13l-5 25 24-34H52Z" fill="#141a22"/></svg>`;
