/** Icons and team colours for Spelkväll. Subject icons come from Lucide, matched by ordinary subject words. */
import { CAT, UI } from './icons.js';
export const TEAM = { rod: '#c9596b', bla: '#5b93bd', gron: '#7d9a86', orange: '#d9962e', lila: '#a585cf', vit: '#ece5d6', rosa: '#e79ab9', gul: '#ead35c' };
export const COLOR_NAME = { rod: 'Röd', bla: 'Blå', gron: 'Grön', orange: 'Orange', lila: 'Lila', vit: 'Vit', rosa: 'Rosa', gul: 'Gul' };
const LIKE = [['geografi', 'Kartan'], ['histor', 'Förr i tiden'], ['naturvet', 'Labbet'], ['natur', 'Naturen'], ['mat', 'Köket'], ['dryck', 'Baren'], ['musik', 'Musik'], ['film', 'Film'], ['tv', 'Tv-soffan'], ['litter', 'Böcker'], ['konst', 'Konst'], ['design', 'Prylar'], ['sport', 'Idrott'], ['språk', 'Språk'], ['teknolog', 'Rymden'], ['teknik', 'Rymden'], ['arkitekt', 'Stockholm'], ['tradition', 'Myter'], ['spel', 'Siffror'], ['näring', 'Siffror'], ['politik', 'Norrut']];
const EXTRA = { politik: UI.users, samhälle: UI.users, kändis: UI.star, näring: UI.sparkles };
export const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${UI[n]}</svg>`;
/** One symbol per category in the box, same subjects as on the players' own tiles, drawn in Lucide's line style. */
const SYMBOL = {
 "Arkitektur": "<path d=\"M10 9.728V16\" /> <path d=\"M14 9.728V16\" /> <path d=\"M18 20V4\" /> <path d=\"m22 11-4-4A7.5 7.5 0 0 1 6 7l-4 4\" /> <path d=\"M22 16H2\" /> <path d=\"M6 20V4\" />",
 "Design": "<path d=\"M7.5 3.5h9l-1 8h-7z\"/><path d=\"M6 14.5h12\"/><path d=\"M9 11.5v3M15 11.5v3\"/><path d=\"m8 14.5-1.5 6.5M16 14.5l1.5 6.5\"/>",
 "Film": "<path d=\"m12.296 3.464 3.02 3.956\" /> <path d=\"M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3z\" /> <path d=\"M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\" /> <path d=\"m6.18 5.276 3.1 3.899\" />",
 "Geografi": "<circle cx=\"12\" cy=\"12\" r=\"10\" /> <path d=\"M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20\" /> <path d=\"M2 12h20\" />",
 "Historia": "<path d=\"M5 22h14\" /> <path d=\"M5 2h14\" /> <path d=\"M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22\" /> <path d=\"M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2\" />",
 "Konst & scen": "<path d=\"M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z\" /> <circle cx=\"13.5\" cy=\"6.5\" r=\".5\" fill=\"currentColor\" /> <circle cx=\"17.5\" cy=\"10.5\" r=\".5\" fill=\"currentColor\" /> <circle cx=\"6.5\" cy=\"12.5\" r=\".5\" fill=\"currentColor\" /> <circle cx=\"8.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\" />",
 "Kändisar": "<path d=\"M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z\" /> <circle cx=\"12\" cy=\"13\" r=\"3\" />",
 "Litteratur": "<path d=\"M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20\" />",
 "Mat & dryck": "<path d=\"M8 22h8\" /> <path d=\"M7 10h10\" /> <path d=\"M12 15v7\" /> <path d=\"M12 15a5 5 0 0 0 5-5c0-2-.5-4-2-8H9c-1.5 4-2 6-2 8a5 5 0 0 0 5 5\" />",
 "Musik": "<path d=\"M21 16V3a1 1 0 0 0-1.28-.96l-10 2.917a1 1 0 0 0-.72.96V19\" /> <circle cx=\"18\" cy=\"16\" r=\"3\" /> <circle cx=\"6\" cy=\"19\" r=\"3\" />",
 "Natur": "<circle cx=\"11\" cy=\"4\" r=\"2\" /> <circle cx=\"18\" cy=\"8\" r=\"2\" /> <circle cx=\"20\" cy=\"16\" r=\"2\" /> <path d=\"M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045q-.64-2.065-2.7-2.705A3.5 3.5 0 0 1 5.5 10Z\" />",
 "Naturvetenskap": "<path d=\"M14 2v6a2 2 0 0 0 .245.96l5.51 10.08A2 2 0 0 1 18 22H6a2 2 0 0 1-1.755-2.96l5.51-10.08A2 2 0 0 0 10 8V2\" /> <path d=\"M6.453 15h11.094\" /> <path d=\"M8.5 2h7\" />",
 "Näringsliv": "<path d=\"M4 10h12\" /> <path d=\"M4 14h9\" /> <path d=\"M19 6a7.7 7.7 0 0 0-5.2-2A7.9 7.9 0 0 0 6 12c0 4.4 3.5 8 7.8 8 2 0 3.8-.8 5.2-2\" />",
 "Politik": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" ry=\"2\" /> <path d=\"m15 9-6 6\" /> <path d=\"m9 9 6 6\" />",
 "Samhälle": "<path d=\"M14 22v-1a3 3 0 0 0-3-3H5a3 3 0 0 0-3 3v1\" /> <path d=\"M22 16v-1a3 3 0 0 0-3-3h-4\" /> <circle cx=\"16\" cy=\"5\" r=\"3\" /> <circle cx=\"8\" cy=\"11\" r=\"3\" />",
 "Sport": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"m12 8 3.8 2.76-1.45 4.48h-4.7L8.2 10.76z\"/><path d=\"M12 8V2.500M15.8 10.76l5.500-1.8M14.350 15.240l3.500 4.800M9.650 15.240l-3.500 4.800M8.200 10.760l-5.500-1.800\"/>",
 "Språk": "<path d=\"M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719\" />",
 "Teknologi & spel": "<path d=\"M12 2v10\" /> <path d=\"M18.4 6.6a9 9 0 1 1-12.77.04\" />",
 "Tradition & tro": "<path d=\"M12 2.5v19M6.500 8.500h11\"/>",
 "Tv & serier": "<path d=\"m17 2-5 5-5-5\" /> <rect width=\"20\" height=\"15\" x=\"2\" y=\"7\" rx=\"2\" />"
};
export const catIcon = name => { if (SYMBOL[name]) return `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${SYMBOL[name]}</svg>`; const n = name.toLowerCase(), e = Object.keys(EXTRA).find(k => n.includes(k)), l = LIKE.find(([k]) => n.includes(k)); return `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${e ? EXTRA[e] : l ? CAT[l[1]].i : UI.star}</svg>`; };
/** One lamp over a table that joins two places. */
export const logo = () => `<svg class="logoart" viewBox="0 0 240 110" aria-hidden="true" fill="none" stroke="#f4b8a0" stroke-width="1.6" stroke-linecap="round"><path d="M120 0v30"/><path d="M96 54c0-14 11-24 24-24s24 10 24 24Z" fill="#f4b8a0"/><path d="M96 54 40 100h160L144 54Z" fill="#f4b8a0" fill-opacity=".09" stroke="none"/><path d="M20 100h200"/><circle cx="34" cy="78" r="9"/><circle cx="206" cy="78" r="9"/><path d="M18 100c2-15 30-15 32 0m140 0c2-15 30-15 32 0"/></svg>`;

/** The challenge: a jagged blast with a bolt through it. */
const spikes = (n, R, r) => Array.from({ length: n * 2 }, (_, i) => { const a = Math.PI * i / n - Math.PI / 2, k = i % 2 ? r : R * (i % 4 ? .84 : 1); return `${(50 + Math.cos(a) * k).toFixed(1)},${(50 + Math.sin(a) * k).toFixed(1)}`; }).join(' ');
export const blast = (color = '#ff6a45') => `<svg class="blast" viewBox="0 0 100 100" aria-hidden="true"><polygon points="${spikes(11, 49, 29)}" fill="${color}"/><polygon points="${spikes(11, 36, 23)}" fill="#fff1d6"/><path d="M56 22 34 54h13l-5 25 24-34H52Z" fill="#141a22"/></svg>`;
