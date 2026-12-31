/**
 * Spelkväll – keeps order while people play their own physical quiz board game over video.
 * It holds no questions and no board: those are on the table. It tracks tiles, turns, tokens and points.
 * Pure state transitions; every change goes through apply(room, deviceId, action).
 */
export class RuleError extends Error {}
const need = (ok, msg) => { if (!ok) throw new RuleError(msg); };

export const COLORS = ['rod', 'bla', 'gron', 'orange', 'lila', 'vit', 'rosa', 'gul'];
export const SUBJECTS = 'Arkitektur, Design, Film, Geografi, Historia, Konst & scen, Kändisar, Litteratur, Mat & dryck, Musik, Natur, Naturvetenskap, Näringsliv, Politik, Samhälle, Sport, Språk, Teknologi & spel, Tradition & tro, Tv & serier';
const MAX_TEAMS = 8, MAX_PEOPLE = 8, UNDO_DEPTH = 20;
/** Points and token counts. All of them can be changed in the lobby. */
export const RULES = { goal: 20, challenges: 2, early: 3, late: 1, loss: 1, bonus: 2, refill: 1, stretch: 5 };
const LIMITS = { goal: [5, 99], challenges: [0, 5], early: [0, 9], late: [0, 9], loss: [0, 9], bonus: [0, 9], refill: [0, 1], stretch: [0, 20] };

/** Roles: 'kamera' films the board, 'hand' is a player's own phone without picture or sound. */
const plays = d => d.role !== 'kamera', hears = d => !d.role;

export function newRoom(code) {
  return {
    v: 3, code, created: Date.now(), touched: Date.now(), devices: {}, audio: {}, whisper: {},
    settings: { form: 'person', tiles: 'pase', timer: 0, per: 0, title: '', box: '', cats: SUBJECTS, ...RULES },
    colorPick: {}, order: [], wins: {}, game: null, undo: [], rev: 0,
  };
}

const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const joinNames = n => n.length < 2 ? (n[0] || '') : n.slice(0, -1).join(', ') + ' & ' + n.at(-1);
export const cats = room => [...new Set(room.settings.cats.split(/[\n,;]/).map(x => x.trim().slice(0, 20)).filter(Boolean))].slice(0, 60);

/** Unique people in joining order. The same name at the same place on two devices is one person. */
export function people(room) {
  const seen = new Map();
  for (const d of Object.values(room.devices)) for (const name of plays(d) ? d.names : []) {
    const key = d.place + '|' + name.toLowerCase();
    if (!seen.has(key)) seen.set(key, { key, name, place: d.place });
  }
  return [...seen.values()];
}

export function deriveTeams(room) {
  const ppl = people(room), form = room.settings.form, groups = [];
  const places = [...new Set(ppl.map(p => p.place))], rows = places.map(pl => ppl.filter(p => p.place === pl));
  const add = (i, p) => (groups[i] ||= []).push(p);
  if (form === 'person') {
    const order = [];
    for (let i = 0; i < Math.max(0, ...rows.map(r => r.length)); i++) for (const r of rows) if (r[i]) order.push(r[i]);
    order.forEach((p, i) => add(i % MAX_TEAMS, p));
  } else if (form === 'blandat') {
    const n = Math.min(MAX_TEAMS, Math.max(1, ...rows.map(r => r.length)));
    rows.forEach(r => r.forEach((p, i) => add(i % n, p)));
  } else rows.forEach((r, i) => r.forEach(p => add(i % MAX_TEAMS, p)));
  const teams = groups.filter(Boolean).map((g, i) => ({
    id: 't' + i, key: g.map(p => p.key).join('+'), members: g.map(p => p.key), size: g.length,
    name: joinNames(g.map(p => p.name)), place: [...new Set(g.map(p => p.place))].join(' + '),
  }));
  const taken = new Set();
  for (const t of teams) { const c = room.colorPick[t.key]; if (c && !taken.has(c)) { t.color = c; taken.add(c); } }
  for (const t of teams) if (!t.color) { t.color = COLORS.find(c => !taken.has(c)); taken.add(t.color); }
  const rank = t => { const i = (room.order || []).indexOf(t.key); return i < 0 ? 99 : i; };
  return teams.map((t, i) => [t, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(x => x[0]);
}
/** Who reads the question: the next player in turn order, or the next one sitting by the box when only one place has it. */
export function readerOf(room) {
  const g = room.game, box = room.settings.box; if (!g?.turn) return null;
  const i = g.teams.findIndex(t => t.id === g.turn.team), rest = g.teams.slice(i + 1).concat(g.teams.slice(0, i));
  return (rest.find(t => !box || t.place.split(' + ').includes(box)) || rest[0])?.id || null;
}
export const teamsOf = room => room.game ? room.game.teams : deriveTeams(room);

/** Which teams a device may act for. */
export function controls(room, devId) {
  const d = room.devices[devId]; if (!d) return [];
  const keys = d.names.map(n => d.place + '|' + n.toLowerCase());
  return teamsOf(room).filter(t => t.members.some(m => keys.includes(m))).map(t => t.id);
}

/** Tiles each. Normally four; with many players only as many as the categories last for, unless the table wants four anyway. */
export const perTeam = (room, n) => room.settings.per || Math.max(1, Math.min(4, Math.floor(cats(room).length / n)));

const teamById = (g, id) => { const t = g.teams.find(t => t.id === id); need(t, 'Okänt lag'); return t; };

function startRound(room) {
  const g = room.game, s = room.settings, n = g.teams.length; g.per ||= 4;
  g.round++; g.phase = 'place'; g.turn = null; g.queue = [];
  for (const t of g.teams) {
    t.hand = []; t.slots = Array(g.per).fill(null); t.done = Array(g.per).fill(null); t.ready = false;
    if (g.round === 1 || s.refill) { t.challenges = s.challenges; t.swap = 1; t.write = t.size > 1 ? 1 : 0; }
  }
  if (s.tiles === 'app') {
    const all = cats(room), bag = []; while (bag.length < n * g.per) bag.push(...shuffle([...all]));
    bag.slice(0, n * g.per).forEach((cat, i) => g.teams[i % n].hand.push({ id: 'b' + (++g.seq), cat }));
  }
  const off = (g.round - 1) % n;
  for (let v = 0; v < g.per; v++) for (let i = 0; i < n; i++) g.queue.push({ team: g.teams[(i + off) % n].id, slot: v });
}

/** After everyone has laid their tiles, each team may swap once before the round begins. */
function openSwaps(room) {
  const g = room.game; for (const t of g.teams) t.swapped = !t.swap;
  if (g.teams.every(t => t.swapped)) return nextTurn(room);
  g.phase = 'swap';
}
/** The home stretch: a piece on its way in stops on the first square, and from there a right answer is a single step. */
function stretched(room, team, steps) { const first = room.game.goal - room.settings.stretch; if (!room.settings.stretch || steps <= 1) return steps; return team.pos >= first ? 1 : Math.min(steps, first - team.pos); }

function nextTurn(room) {
  const g = room.game, q = g.queue.shift();
  if (!q) return startRound(room);
  g.phase = 'card'; g.turn = { ...q, challenges: [], write: false, started: 0, verdict: null, moves: [] };
}

function settle(room) {
  const g = room.game, T = g.turn;
  teamById(g, T.team).done[T.slot] = T.verdict ? 'ratt' : 'fel';
  T.moves = T.moves.filter(m => m.steps && !(m.steps < 0 && teamById(g, m.team).pos === 0));   // nobody moves back from the start
  g.phase = 'move'; if (!T.moves.length) nextTurn(room);
}

const plain = (v, n) => String(v ?? '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, n);

export function apply(room, devId, a) {
  const dev = room.devices[devId]; need(dev, 'Ni är inte med i rummet');
  const g = room.game, s = room.settings, ev = [], mine = controls(room, devId);
  const own = id => need(mine.includes(id), 'Det är inte ert lag');
  const alone = Object.values(room.devices).filter(d => d.online && plays(d)).length < 2;
  const notOnly = id => alone || mine.some(m => m !== id);
  const save = () => { room.undo.push(structuredClone(room.game)); if (room.undo.length > UNDO_DEPTH) room.undo.shift(); };
  const phase = (...p) => need(g && p.includes(g.phase), 'Inte just nu');
  const idle = () => need(!g || g.phase === 'over', 'Ändras mellan partier');

  switch (a.t) {
    case 'settings': {
      const v = a.set || {}; if (Object.keys(v).some(k => !['timer', 'box'].includes(k))) idle();
      if (typeof v.box === 'string' && (!v.box || people(room).some(p => p.place === v.box))) s.box = v.box;
      if (['plats', 'person', 'blandat'].includes(v.form)) s.form = v.form;
      if (['pase', 'app'].includes(v.tiles)) s.tiles = v.tiles;
      if ([0, 30, 60, 90].includes(v.timer)) s.timer = v.timer;
      if (typeof v.title === 'string') s.title = plain(v.title, 30);
      if ([0, 4].includes(+v.per)) s.per = +v.per;
      if (typeof v.cats === 'string') s.cats = v.cats.replace(/[<>]/g, '').slice(0, 2000);
      for (const [k, [lo, hi]] of Object.entries(LIMITS)) if (Number.isInteger(v[k]) && v[k] >= lo && v[k] <= hi) s[k] = v[k];
      break;
    }
    case 'color': {
      idle(); const teams = deriveTeams(room), t = teams.find(t => t.id === a.team); need(t && COLORS.includes(a.color), 'Okänd färg');
      const holder = teams.find(o => o.color === a.color); if (holder && holder !== t) room.colorPick[holder.key] = t.color;
      room.colorPick[t.key] = a.color; break;
    }
    case 'order': {
      idle(); const keys = deriveTeams(room).map(t => t.key);
      if (a.lots) { shuffle(keys); ev.push({ k: 'order' }); } else { const i = deriveTeams(room).findIndex(t => t.id === a.team); need(i >= 0, 'Okänd spelare'); if (i) [keys[i - 1], keys[i]] = [keys[i], keys[i - 1]]; }
      room.order = keys; break;
    }
    case 'start': {
      idle(); const teams = deriveTeams(room); need(teams.length >= 2, 'Det behövs minst två lag'); need(cats(room).length >= 4, 'Det behövs minst fyra kategorier');
      room.undo = []; room.game = { phase: 'place', round: 0, seq: 0, goal: s.goal, per: perTeam(room, teams.length), teams: teams.map(t => ({ ...t, pos: 0, right: 0, asked: 0 })), queue: [], turn: null, winner: null };
      startRound(room); ev.push({ k: 'round' }); break;
    }
    case 'draw': {                                             // a tile drawn from the real bag; anyone at the table may enter it
      phase('place'); need(s.tiles === 'pase', 'Appen drar brickorna'); const t = teamById(g, a.team); need(!t.ready, 'Laget är redan klart');
      const all = [...t.hand, ...t.slots.filter(Boolean)], had = all.find(b => b.cat === a.cat);
      if (had) { t.hand = t.hand.filter(b => b !== had); t.slots = t.slots.map(b => b === had ? null : b); break; }
      need(cats(room).includes(a.cat), 'Okänd kategori'); need(all.length < t.slots.length, 'Alla brickor är redan dragna');
      t.hand.push({ id: 'b' + (++g.seq), cat: a.cat }); ev.push({ k: 'tile' }); break;
    }
    case 'place': {
      phase('place'); own(a.team); const t = teamById(g, a.team); need(!t.ready, 'Ni är redan klara');
      const from = t.slots.findIndex(b => b?.id === a.tile), h = t.hand.findIndex(b => b.id === a.tile); need(from >= 0 || h >= 0, 'Brickan finns inte');
      const tile = from >= 0 ? t.slots[from] : t.hand[h];
      if (a.slot === null) { if (from >= 0) { t.slots[from] = null; t.hand.push(tile); } } else {
        need(Number.isInteger(a.slot) && a.slot >= 0 && a.slot < t.slots.length, 'Okänd plats'); const there = t.slots[a.slot];
        if (from >= 0) t.slots[from] = there; else { t.hand.splice(h, 1); if (there) t.hand.push(there); }
        t.slots[a.slot] = tile;
      }
      ev.push({ k: 'tile' }); break;
    }
    case 'ready': {
      phase('place'); own(a.team); const t = teamById(g, a.team); need(t.slots.every(Boolean), 'Lägg alla brickorna först');
      need(typeof a.on === 'boolean', 'Okänt läge');
      const last = a.on && g.teams.every(x => x === t || x.ready); if (last) save(); t.ready = a.on;
      if (last) { openSwaps(room); ev.push({ k: 'round' }); } break;
    }
    case 'swap': {
      phase('swap'); own(a.team); const t = teamById(g, a.team); need(!t.swapped && t.swap > 0, 'Bytet är redan använt');
      need(Array.isArray(a.tiles) && a.tiles.length === 2, 'Välj två brickor');
      const [p, q] = a.tiles.map(id => { for (const x of g.teams) { const i = x.slots.findIndex(b => b?.id === id); if (i >= 0) { need(!x.done[i], 'Den brickan är redan spelad'); return [x, i]; } } need(false, 'Brickan finns inte'); });
      need(p[0] !== q[0] && (p[0] === t || q[0] === t), 'Byt en av era egna mot en hos ett annat lag'); save();
      const A = p[0].slots[p[1]], B = q[0].slots[q[1]]; p[0].slots[p[1]] = B; q[0].slots[q[1]] = A; t.swap--; t.swapped = true;
      ev.push({ k: 'swap', team: t.id, cats: [A.cat, B.cat] });
      if (g.teams.every(t => t.swapped)) { nextTurn(room); ev.push({ k: 'round' }); } break;
    }
    case 'keep': {
      phase('swap'); own(a.team); const t = teamById(g, a.team); need(!t.swapped, 'Ni är redan klara'); save(); t.swapped = true;
      if (g.teams.every(t => t.swapped)) { nextTurn(room); ev.push({ k: 'round' }); } break;
    }
    case 'lay': {                                              // confirmed reading from the camera; empty places stay empty
      phase('place'); const t = teamById(g, a.team); need(!t.ready, 'Laget är redan klart'); need(Array.isArray(a.cats) && a.cats.length === t.slots.length, 'Fel antal platser');
      const all = cats(room), given = a.cats.filter(Boolean); need(given.every(c => all.includes(c)) && new Set(given).size === given.length, 'Okänd kategori');
      t.hand = []; t.slots = a.cats.map(cat => cat ? { id: 'b' + (++g.seq), cat } : null); ev.push({ k: 'tile' }); break;
    }
    case 'write': {
      phase('card'); own(g.turn.team); const t = teamById(g, g.turn.team); need(t.size > 1, 'Det krävs minst två i laget');
      save(); if (g.turn.write) { g.turn.write = false; t.write++; } else { need(t.write > 0, 'Skriv är redan använt'); t.write--; g.turn.write = true; ev.push({ k: 'write', team: t.id }); } break;
    }
    case 'read': { phase('card'); save(); g.phase = 'question'; g.turn.started = Date.now(); ev.push({ k: 'read' }); break; }
    case 'challenge': {
      phase('card', 'question'); own(a.team); need(a.team !== g.turn.team, 'Ni kan inte utmana er själva');
      const t = teamById(g, a.team), i = g.turn.challenges.findIndex(c => c.team === a.team); save();
      if (i >= 0) { g.turn.challenges.splice(i, 1); t.challenges++; }
      else { need(t.challenges > 0, 'Inga BW kvar'); t.challenges--; g.turn.challenges.push({ team: a.team, early: g.phase === 'card', verdict: null }); ev.push({ k: 'challenge', team: a.team, early: g.phase === 'card' }); } break;
    }
    case 'answered': { phase('question'); own(g.turn.team); save(); g.phase = g.turn.challenges.length ? 'counter' : 'judge'; break; }
    case 'flip': { phase('counter'); save(); g.phase = 'judge'; break; }
    case 'judge': {
      phase('judge'); const T = g.turn, t = teamById(g, T.team);
      if (T.verdict === null) {
        need(notOnly(T.team), 'Motståndarna dömer svaret');
        const w = T.write ? a.w : a.ok ? 'alla' : 'ingen'; need(['alla', 'nagon', 'ingen'].includes(w), 'Hur många skrev rätt?'); save();
        T.verdict = w !== 'ingen'; t.asked++; if (T.verdict) t.right++;
        { const full = (T.verdict ? T.slot + 1 : 0) + (T.write ? (w === 'alla' ? s.bonus : -s.bonus) : 0), steps = stretched(room, t, full); T.moves.push({ team: T.team, steps, stretch: steps !== full }); }
        ev.push({ k: T.verdict ? 'right' : 'wrong' });
        if (T.verdict || !T.challenges.length) settle(room);    // challengers only score when the asked team was wrong
      } else {
        const c = T.challenges.find(c => c.verdict === null); need(c, 'Inget kvar att döma'); need(notOnly(c.team), 'De andra dömer er utmaning'); save();
        c.verdict = !!a.ok; const ct = teamById(g, c.team), full = c.early ? s.early : s.late, up = stretched(room, ct, full); T.moves.push({ team: c.team, steps: a.ok ? up : -s.loss, stretch: !!a.ok && up !== full }); ev.push({ k: a.ok ? 'right' : 'wrong' });
        if (a.ok || !T.challenges.some(c => c.verdict === null)) settle(room);   // the first challenger who is right takes the points
      } break;
    }
    case 'move': {
      phase('move'); const T = g.turn, i = T.moves.findIndex(m => m.team === a.team); need(i >= 0, 'Den pjäsen ska inte flyttas nu'); save();
      const [m] = T.moves.splice(i, 1), t = teamById(g, m.team); t.pos = Math.max(0, Math.min(g.goal, t.pos + m.steps)); ev.push({ k: 'pawn' });
      if (t.pos >= g.goal) { g.phase = 'over'; g.winner = t.id; T.moves = []; room.wins[t.name] = (room.wins[t.name] || 0) + 1; ev.push({ k: 'win' }); }
      else if (!T.moves.length) nextTurn(room); break;
    }
    case 'nudge': { need(g && g.phase !== 'over', 'Inget parti igång'); const t = teamById(g, a.team); save(); t.pos = Math.max(0, Math.min(g.goal - 1, t.pos + (a.d > 0 ? 1 : -1))); break; }
    case 'undo': {
      need(room.undo.length, 'Inget att ångra'); if (g?.phase === 'over') room.wins[teamById(g, g.winner).name]--;
      room.game = room.undo.pop(); ev.push({ k: 'undo' }); break;
    }
    case 'end': { need(g, 'Inget parti igång'); room.game = null; room.undo = []; break; }
    case 'rot': { dev.rot = ((dev.rot || 0) + 1) % 4; break; }
    case 'audio': { need(hears(dev), 'Den här enheten har inget ljud'); room.audio[dev.place] = devId; break; }
    case 'whisper': { room.whisper[dev.place] = !!a.on; break; }
    case 'takeover': { need(g && dev.names.length, 'Inget parti igång'); const t = teamById(g, a.team), key = dev.place + '|' + dev.names[0].toLowerCase(); if (!t.members.includes(key)) t.members.push(key); break; }
    default: need(false, 'Okänt drag');
  }
  room.rev++; room.touched = Date.now(); return ev;
}

export const cleanNames = arr => [...new Set((Array.isArray(arr) ? arr : []).map(n => plain(n, 18).replace(/\|/g, '')).filter(Boolean))].slice(0, MAX_PEOPLE);
export const cleanPlace = p => plain(p, 24).replace(/\|/g, '') || 'Hemma';

export function seat(room, id, names, place, role) {
  role = ['kamera', 'hand'].includes(role) ? role : undefined; names = role === 'kamera' ? [] : cleanNames(names); place = cleanPlace(place);
  need(role === 'kamera' || names.length, 'Skriv minst ett namn'); need(room.devices[id] || Object.keys(room.devices).length < 16, 'Rummet är fullt');
  if (!room.game) need(new Set([...Object.values(room.devices).filter(d => d.id !== id && plays(d)).flatMap(d => d.names.map(n => d.place.toLowerCase() + '|' + n.toLowerCase())), ...names.map(n => place.toLowerCase() + '|' + n.toLowerCase())]).size <= MAX_PEOPLE, 'Ni kan vara högst åtta spelare');
  place = Object.values(room.devices).map(d => d.place).find(p => p.toLowerCase() === place.toLowerCase()) || place;
  room.devices[id] = { ...room.devices[id], id, names, place, role, online: true };
  const g = room.game;
  if (g) for (const n of names) { const key = place + '|' + n.toLowerCase(); if (!g.teams.some(t => t.members.includes(key))) (g.teams.find(t => t.place.includes(place)) || g.teams[0]).members.push(key); }
  fixAudio(room); room.rev++;
}

/** One device per place owns microphone and speaker; the next one takes over if it leaves. */
export function fixAudio(room) {
  for (const pl of new Set(Object.values(room.devices).map(d => d.place))) {
    const cur = room.devices[room.audio[pl]]; if (cur && cur.place === pl && cur.online && hears(cur)) continue;
    const next = Object.values(room.devices).find(d => d.place === pl && d.online && hears(d)); if (next) room.audio[pl] = next.id; else delete room.audio[pl];
  }
}

export function view(room, devId) {
  const { undo, colorPick, order, ...rest } = room, v = { ...rest, mine: controls(room, devId), canUndo: undo.length > 0, now: Date.now(), teams: teamsOf(room), cats: cats(room) };
  if (room.game) { v.game = { per: 4, ...room.game }; delete v.game.queue; delete v.game.teams; if (v.game.turn) v.game.turn = { ...v.game.turn, reader: readerOf(room) }; }
  return v;
}
