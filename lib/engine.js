/**
 * Hönshjärnor – rules engine. Pure state transitions, no I/O.
 * Every mutation goes through apply(room, deviceId, action); it throws RuleError on illegal moves.
 */
import { BANK, CATEGORIES, parseCustom } from './questions.js';

export class RuleError extends Error {}
const need = (ok, msg) => { if (!ok) throw new RuleError(msg); };

export const LENGTHS = { kort: 20, lagom: 30, lang: 42 };
export const PAWNS = ['prof', 'disco', 'viking', 'pilot'];
export const EGGS = 2;
/** Everyday quiz subjects as a starting point for people reading from their own box. Editable in the lobby. */
export const BOX_SUBJECTS = 'Arkitektur, Blandat, Design, Ekonomi, Film, Geografi, Historia, Kändisar, Litteratur, Mat & dryck, Musik, Natur, Politik, Religion, Samhälle, Sport, Språk, Teknik, Tv, Vetenskap';
const MAX_TEAMS = 4, UNDO_DEPTH = 12;

export const toastSteps = goal => [Math.round(goal * 0.2), Math.round(goal * 0.5), Math.round(goal * 0.8)];

export function newRoom(code) {
  return {
    code, created: Date.now(), touched: Date.now(),
    devices: {},                       // id -> {id, names, place, online}
    audio: {},                         // place -> deviceId that owns mic + speaker
    whisper: {},                       // place -> bool
    settings: { form: 'plats', length: 'lagom', timer: 0, show: 'alla', deck: 'inbyggd', own: '', ownCats: '', early: 2, late: 2, loss: 1 },
    used: {},                          // category -> [question index]
    pawnPick: {},                      // team key -> pawn
    wins: {}, v: 2,
    game: null, undo: [], rev: 0,
  };
}

const shuffle = (a, rnd = Math.random) => {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const joinNames = n => n.length < 2 ? (n[0] || '') : n.slice(0, -1).join(', ') + ' & ' + n.at(-1);

/** Unique people in joining order. Two devices listing the same name at the same place are one person. */
export function people(room) {
  const seen = new Map();
  for (const d of Object.values(room.devices)) for (const name of d.role ? [] : d.names) {
    const key = d.place + '|' + name.toLowerCase();
    if (!seen.has(key)) seen.set(key, { key, name, place: d.place, devices: [] });
    seen.get(key).devices.push(d.id);
  }
  return [...seen.values()];
}

/** Derives teams from the people at the table and the chosen team form. */
export function deriveTeams(room) {
  const ppl = people(room), form = room.settings.form;
  const groups = [];
  const places = [...new Set(ppl.map(p => p.place))];
  if (form === 'person') {
    // Every other seat at every other place, so the neighbour who reads your question sits on the far side.
    const rows = places.map(pl => ppl.filter(p => p.place === pl)), order = [];
    for (let i = 0; i < Math.max(0, ...rows.map(r => r.length)); i++) for (const r of rows) if (r[i]) order.push(r[i]);
    order.forEach((p, i) => (groups[i % MAX_TEAMS] ||= []).push(p));
  } else if (form === 'blandat') {
    const byPlace = places.map(pl => ppl.filter(p => p.place === pl));
    const n = Math.min(MAX_TEAMS, Math.max(1, ...byPlace.map(x => x.length)));
    byPlace.forEach(list => list.forEach((p, i) => (groups[i % n] ||= []).push(p)));
  } else {
    places.forEach((pl, i) => (groups[i % MAX_TEAMS] ||= []).push(...ppl.filter(p => p.place === pl)));
  }
  const taken = new Set();
  const teams = groups.filter(Boolean).map((g, i) => ({
    id: 't' + i, key: g.map(p => p.key).join('+'), members: g.map(p => p.key),
    name: joinNames(g.map(p => p.name)), place: [...new Set(g.map(p => p.place))].join(' + '),
  }));
  for (const t of teams) { const w = room.pawnPick[t.key]; if (w && !taken.has(w)) { t.pawn = w; taken.add(w); } }
  for (const t of teams) if (!t.pawn) { t.pawn = PAWNS.find(p => !taken.has(p)); taken.add(t.pawn); }
  return teams;
}

export const teamsOf = room => room.game ? room.game.teams : deriveTeams(room);

/** Which teams a device may act for. */
export function controls(room, devId) {
  const d = room.devices[devId];
  if (!d) return [];
  const keys = d.names.map(n => d.place + '|' + n.toLowerCase());
  return teamsOf(room).filter(t => t.members.some(m => keys.includes(m))).map(t => t.id);
}

function bankFor(room) {
  const s = room.settings;
  if (s.deck === 'egna') return parseCustom(s.own);
  if (s.deck === 'lada') {
    const cats = [...new Set((s.ownCats || BOX_SUBJECTS).split(/[\n,;]/).map(x => x.trim().slice(0, 16)).filter(Boolean))];
    return Object.fromEntries((cats.length ? cats : CATEGORIES).map(c => [c, null]));
  }
  return BANK;
}

function deal(room) {
  const g = room.game, cats = Object.keys(bankFor(room)), want = g.teams.length * 4;
  const bag = [];
  while (bag.length < want) bag.push(...shuffle([...cats]));
  // Round-robin dealing keeps duplicates away from the same hand as far as possible.
  g.teams.forEach(t => { t.hand = []; t.plates = [null, null, null, null]; t.done = [null, null, null, null]; t.ready = false; t.eggs = EGGS; t.fox = 1; });
  let id = g.round * 100;
  const first = bag.slice(0, want);
  first.forEach((cat, i) => g.teams[i % g.teams.length].hand.push({ id: 'b' + (id++), cat }));
}

function startRound(room) {
  const g = room.game;
  g.round++; g.phase = 'place'; g.turn = null; g.queue = [];
  deal(room);
  const n = g.teams.length, off = (g.round - 1) % n;
  for (let v = 0; v < 4; v++) for (let i = 0; i < n; i++) g.queue.push({ team: g.teams[(i + off) % n].id, slot: v });
}

function nextTurn(room) {
  const g = room.game;
  const q = g.queue.shift();
  if (!q) return startRound(room);
  const i = g.teams.findIndex(t => t.id === q.team);
  const reader = g.teams[(i + 1) % g.teams.length].id;
  g.phase = 'card';
  g.turn = { team: q.team, slot: q.slot, reader, eggs: [], q: null, started: 0, verdict: null, moves: [] };
}

function drawQuestion(room, cat) {
  const list = bankFor(room)[cat];
  if (!list || !list.length) return null;                    // own box: the question is read from paper
  const key = (room.settings.deck === 'egna' ? 'e:' : '') + cat;
  let used = room.used[key] || [];
  let free = list.map((_, i) => i).filter(i => !used.includes(i));
  if (!free.length) { used = []; free = list.map((_, i) => i); }
  const i = free[Math.floor(Math.random() * free.length)];
  room.used[key] = [...used, i];
  return { ...list[i] };
}

const teamById = (g, id) => { const t = g.teams.find(t => t.id === id); need(t, 'Okänt lag'); return t; };
const snapshot = room => structuredClone({ game: room.game, used: room.used });

function settleMoves(room) {
  const g = room.game;
  teamById(g, g.turn.team).done[g.turn.slot] = g.turn.verdict ? 'ratt' : 'fel';
  g.turn.moves = g.turn.moves.filter(m => m.steps);
  g.phase = 'move';
  if (!g.turn.moves.length) nextTurn(room);
}

function place(g, team, pos) {
  team.pos = Math.max(0, Math.min(g.goal, pos));
}

const plain = (v, n) => String(v ?? '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, n);

/** Applies an action. Returns an optional list of table events for sound and animation. */
export function apply(room, devId, a) {
  const dev = room.devices[devId];
  need(dev, 'Ni är inte i hönsgården');
  const g = room.game, ev = [];
  const mine = controls(room, devId);
  const own = id => need(mine.includes(id), 'Det är inte ert lag');
  const alone = Object.values(room.devices).filter(d => d.online).length < 2;
  const save = () => { room.undo.push(snapshot(room)); if (room.undo.length > UNDO_DEPTH) room.undo.shift(); };
  const phase = (...p) => need(g && p.includes(g.phase), 'Inte just nu');

  switch (a.t) {
    case 'settings': {
      need(!g || g.phase === 'over' || Object.keys(a.set).every(k => ['timer', 'show'].includes(k)), 'Ändras mellan partier');
      const s = room.settings, v = a.set || {};
      if (['plats', 'person', 'blandat'].includes(v.form)) s.form = v.form;
      if (v.length in LENGTHS) s.length = v.length;
      if ([0, 30, 45, 60, 90].includes(v.timer)) s.timer = v.timer;
      for (const k of ['early', 'late', 'loss']) if (Number.isInteger(v[k]) && v[k] >= 0 && v[k] <= 5) s[k] = v[k];
      if (['alla', 'lasare'].includes(v.show)) s.show = v.show;
      if (['inbyggd', 'egna', 'lada'].includes(v.deck)) s.deck = v.deck;
      if (typeof v.own === 'string') s.own = v.own.slice(0, 60000);
      if (typeof v.ownCats === 'string') s.ownCats = v.ownCats.slice(0, 2000);
      break;
    }
    case 'pawn': {
      need(!g || g.phase === 'over', 'Välj pjäs före partiet');
      const teams = deriveTeams(room), t = teams.find(t => t.id === a.team);
      need(t, 'Okänt lag'); need(PAWNS.includes(a.pawn), 'Okänd pjäs');
      const holder = teams.find(o => o.pawn === a.pawn);
      if (holder && holder !== t) room.pawnPick[holder.key] = t.pawn;
      room.pawnPick[t.key] = a.pawn;
      break;
    }
    case 'start': {
      need(!g || g.phase === 'over', 'Partiet är redan igång');
      const teams = deriveTeams(room);
      need(teams.length >= 2, 'Det behövs minst två lag');
      need(Object.keys(bankFor(room)).length >= 4, 'Det behövs minst fyra kategorier');
      room.undo = [];
      room.game = { phase: 'place', round: 0, goal: LENGTHS[room.settings.length], teams: teams.map(t => ({ ...t, pos: 0, nap: 1, right: 0, asked: 0, stung: 0 })), queue: [], turn: null, winner: null };
      startRound(room); ev.push({ k: 'deal' });
      break;
    }
    case 'place': {
      phase('place'); own(a.team);
      const t = teamById(g, a.team);
      need(!t.ready, 'Redena är redan klara');
      const from = t.plates.findIndex(b => b?.id === a.tile), h = t.hand.findIndex(b => b.id === a.tile);
      need(from >= 0 || h >= 0, 'Kycklingen finns inte');
      const tile = from >= 0 ? t.plates[from] : t.hand[h];
      if (a.slot === null) {
        if (from >= 0) { t.plates[from] = null; t.hand.push(tile); }
      } else {
        need(Number.isInteger(a.slot) && a.slot >= 0 && a.slot < 4, 'Okänt rede');
        const there = t.plates[a.slot];
        if (from >= 0) t.plates[from] = there; else { t.hand.splice(h, 1); if (there) t.hand.push(there); }
        t.plates[a.slot] = tile;
      }
      ev.push({ k: 'tile', team: t.id });
      break;
    }
    case 'ready': {
      phase('place'); own(a.team);
      const t = teamById(g, a.team);
      need(!t.hand.length, 'Lägg alla fyra kycklingarna först');
      t.ready = !t.ready;
      if (g.teams.every(t => t.ready)) { save(); nextTurn(room); ev.push({ k: 'served' }); }
      break;
    }
    case 'swap': {
      phase('card'); own(a.team);
      const t = teamById(g, a.team);
      need(t.fox > 0, 'Räven har redan varit framme den här rundan');
      need(Array.isArray(a.tiles) && a.tiles.length === 2 && a.tiles[0] !== a.tiles[1], 'Välj två kycklingar');
      const spots = a.tiles.map(id => {
        for (const x of g.teams) { const i = x.plates.findIndex(b => b?.id === id); if (i >= 0) { need(!x.done[i], 'Den kycklingen är redan spelad'); return [x, i]; } }
        need(false, 'Kycklingen finns inte');
      });
      need(spots[0][0] !== spots[1][0], 'Välj kycklingar från två olika lag');
      save();
      const [[x, i], [y, j]] = spots;
      [x.plates[i], y.plates[j]] = [y.plates[j], x.plates[i]];
      t.fox--;
      ev.push({ k: 'swap', team: t.id, tiles: a.tiles });
      break;
    }
    case 'read': {
      phase('card');
      need(alone || room.settings.deck === 'lada' || mine.some(id => id !== g.turn.team), 'De andra läser kortet för er');
      save();
      const t = teamById(g, g.turn.team);
      g.turn.q = drawQuestion(room, t.plates[g.turn.slot].cat);
      g.turn.started = Date.now(); g.phase = 'question';
      ev.push({ k: 'draw' });
      break;
    }
    case 'nap': {
      phase('question'); own(g.turn.team);
      const t = teamById(g, g.turn.team);
      need(t.nap > 0, 'Tuppluren är redan tagen');
      save();
      t.nap--; g.turn.q = drawQuestion(room, t.plates[g.turn.slot].cat); g.turn.started = Date.now();
      g.turn.eggs.forEach(f => teamById(g, f.team).eggs++); g.turn.eggs = [];
      ev.push({ k: 'nap', team: t.id });
      break;
    }
    case 'egg': {
      phase('card', 'question'); own(a.team);
      need(a.team !== g.turn.team, 'Man lägger inte ägg under sin egen fråga');
      const t = teamById(g, a.team), i = g.turn.eggs.findIndex(f => f.team === a.team);
      save();
      if (i >= 0) { g.turn.eggs.splice(i, 1); t.eggs++; }
      else { need(t.eggs > 0, 'Inga ägg kvar den här rundan'); t.eggs--; g.turn.eggs.push({ team: a.team, verdict: null, early: g.phase === 'card' }); ev.push({ k: 'egg', team: a.team }); }
      break;
    }
    case 'answered': {
      phase('question'); own(g.turn.team); save();
      g.phase = g.turn.eggs.length ? 'counter' : 'judge';
      if (g.phase === 'judge') ev.push({ k: 'flip' });
      break;
    }
    case 'flip': {
      phase('counter'); save(); g.phase = 'judge'; ev.push({ k: 'flip' });
      break;
    }
    case 'judge': {
      phase('judge');
      const T = g.turn, active = teamById(g, T.team);
      if (T.verdict === null) {
        need(alone || mine.some(id => id !== T.team), 'Motståndarna dömer ert svar');
        save();
        T.verdict = !!a.ok; active.asked++;
        if (a.ok) {
          active.right++;
          T.moves.push({ team: T.team, steps: T.slot + 1 });
          for (const f of T.eggs) { f.verdict = false; T.moves.push({ team: f.team, steps: -(room.settings.loss ?? 1) }); }
          ev.push({ k: 'right', team: T.team }); settleMoves(room);
        } else { ev.push({ k: 'wrong', team: T.team }); if (!T.eggs.length) settleMoves(room); }
      } else {
        const f = T.eggs.find(f => f.verdict === null);
        need(f, 'Inget kvar att döma');
        need(alone || mine.some(id => id !== f.team), 'De andra dömer ert ägg');
        save();
        f.verdict = !!a.ok;
        T.moves.push({ team: f.team, steps: a.ok ? (room.settings[f.early ? 'early' : 'late'] ?? 2) : -(room.settings.loss ?? 1) });
        if (a.ok) {
          teamById(g, f.team).stung++;
          for (const o of T.eggs) if (o.verdict === null) { o.verdict = 'retur'; teamById(g, o.team).eggs++; }
        }
        ev.push({ k: a.ok ? 'right' : 'wrong', team: f.team });
        if (!T.eggs.some(f => f.verdict === null)) settleMoves(room);
      }
      break;
    }
    case 'move': {
      phase('move');
      const i = g.turn.moves.findIndex(m => m.team === a.team);
      need(i >= 0, 'Den pjäsen ska inte flyttas nu'); own(a.team);
      save();
      const [m] = g.turn.moves.splice(i, 1), t = teamById(g, m.team);
      place(g, t, t.pos + m.steps);
      ev.push({ k: 'pawn', team: t.id });
      if (m.steps > 0 && toastSteps(g.goal).includes(t.pos)) { t.eggs++; ev.push({ k: 'toast', team: t.id }); }
      if (t.pos >= g.goal) {
        g.phase = 'over'; g.winner = t.id; g.turn.moves = [];
        room.wins[t.name] = (room.wins[t.name] || 0) + 1;
        ev.push({ k: 'win', team: t.id });
      } else if (!g.turn.moves.length) { const r = g.round; nextTurn(room); if (g.round !== r) ev.push({ k: 'deal' }); }
      break;
    }
    case 'nudge': {                                            // friendly manual correction
      need(g && g.phase !== 'over', 'Inget parti igång');
      const t = teamById(g, a.team); save(); place(g, t, Math.min(g.goal - 1, t.pos + (a.d > 0 ? 1 : -1)));
      ev.push({ k: 'pawn', team: t.id });
      break;
    }
    case 'undo': {
      const s = room.undo.pop(); need(s, 'Inget att ångra');
      if (g?.phase === 'over') { const n = teamById(g, g.winner).name; room.wins[n]--; }
      room.game = s.game; room.used = s.used; ev.push({ k: 'undo' });
      break;
    }
    case 'end': { need(g, 'Inget parti igång'); room.game = null; room.undo = []; break; }
    case 'rot': { dev.rot = ((dev.rot || 0) + 1) % 4; break; }
    case 'audio': { room.audio[dev.place] = devId; break; }
    case 'whisper': { room.whisper[dev.place] = !!a.on; break; }
    case 'names': {
      need(!g || g.phase === 'over', 'Ändra namn mellan partier');
      const n = cleanNames(a.names); need(n.length, 'Skriv minst ett namn'); dev.names = n; break;
    }
    case 'takeover': {                                         // steer another team whose device is gone
      need(g, 'Inget parti igång');
      const t = teamById(g, a.team), key = dev.place + '|' + dev.names[0].toLowerCase();
      if (!t.members.includes(key)) t.members.push(key);
      break;
    }
    default: need(false, 'Okänt drag');
  }
  room.rev++; room.touched = Date.now();
  return ev;
}

export const cleanNames = arr => [...new Set((Array.isArray(arr) ? arr : []).map(n => plain(n, 18).replace(/\|/g, '')).filter(Boolean))].slice(0, 4);
export const cleanPlace = p => plain(p, 24).replace(/\|/g, '') || 'Hemma';

/** Seats a device. A newcomer during a game joins the team at the same place. */
export function seat(room, id, names, place, role) {
  names = cleanNames(names); place = cleanPlace(place);
  role = role === 'kamera' ? role : undefined;
  if (role) names = []; else need(names.length, 'Skriv minst ett namn');
  need(room.devices[id] || Object.keys(room.devices).length < 8, 'Hönsgården är full');
  const known = Object.values(room.devices).map(d => d.place).find(p => p.toLowerCase() === place.toLowerCase());
  if (known) place = known;
  room.devices[id] = { ...room.devices[id], id, names, place, role, online: true };
  const g = room.game;
  if (g) for (const n of names) {
    const key = place + '|' + n.toLowerCase();
    if (!g.teams.some(t => t.members.includes(key))) (g.teams.find(t => t.place.includes(place)) || g.teams[0]).members.push(key);
  }
  fixAudio(room); room.rev++;
}

/** One device per place owns microphone and speaker; hand over if it leaves. */
export function fixAudio(room) {
  for (const pl of new Set(Object.values(room.devices).map(d => d.place))) {
    const cur = room.devices[room.audio[pl]];
    if (cur && cur.place === pl && cur.online && !cur.role) continue;
    const next = Object.values(room.devices).find(d => d.place === pl && d.online && !d.role);
    if (next) room.audio[pl] = next.id;
  }
}

/** Personal view: hides question and answer until this device may see them. */
export function view(room, devId) {
  const mine = controls(room, devId), g = room.game;
  const { undo, used, settings, ...rest } = room;
  const v = { ...rest, settings: { ...settings, ownCats: settings.ownCats || BOX_SUBJECTS }, mine, canUndo: undo.length > 0, now: Date.now(), teams: teamsOf(room), categories: Object.keys(bankFor(room)).length };
  if (g) {
    v.game = { ...g, toast: toastSteps(g.goal), left: g.queue.length };
    delete v.game.queue;
    if (g.turn) {
      const open = ['judge', 'move', 'over'].includes(g.phase);
      const sees = open || settings.show === 'alla' || mine.includes(g.turn.reader);
      v.game.turn = { ...g.turn, q: g.turn.q ? { q: sees ? g.turn.q.q : null, a: open ? g.turn.q.a : null } : null };
    }
  }
  return v;
}
