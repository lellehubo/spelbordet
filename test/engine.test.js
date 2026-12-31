import test from 'node:test'; import assert from 'node:assert/strict';
import { newRoom, seat, apply, view, deriveTeams, controls, cats, fixAudio, RuleError, readerOf, teamsOf } from '../lib/engine.js';
const table = (set = {}) => { const r = newRoom('T'); seat(r, 'a', ['Lelle', 'Kerstin'], 'Stockholm'); seat(r, 'b', ['Anna', 'Peder'], 'Skellefteå'); apply(r, 'a', { t: 'settings', set: { tiles: 'app', form: 'plats', ...set } }); return r; };
const dev = (r, id) => ['a', 'b'].find(d => controls(r, d).includes(id)), foe = (r, id) => r.game.teams.find(t => t.id !== id).id, T = (r, id) => r.game.teams.find(t => t.id === id);
const lay = (r, stop) => { for (const t of r.game.teams) { if (t.ready) continue; const d = dev(r, t.id); [...t.hand].forEach((b, i) => apply(r, d, { t: 'place', team: t.id, tile: b.id, slot: i })); apply(r, d, { t: 'ready', team: t.id, on: true }); } if (stop !== true) for (const t of r.game.teams) if (r.game.phase === 'swap' && !t.swapped) apply(r, dev(r, t.id), { t: 'keep', team: t.id }); };
const begin = (set, pos = 10) => { const r = table(set); apply(r, 'a', { t: 'start' }); lay(r); r.game.teams.forEach(t => t.pos = pos); const id = r.game.turn.team, o = foe(r, id); return { r, id, o, a: dev(r, id), b: dev(r, o) }; };

test('twenty subjects by default', () => assert.equal(cats(newRoom('x')).length, 20));
test('normal points: 1-4 when right, 0 when wrong', () => { for (const ok of [true, false]) { const { r, id, a, b } = begin(); apply(r, a, { t: 'read' }); apply(r, a, { t: 'answered' }); assert.throws(() => apply(r, a, { t: 'judge', ok }), RuleError); apply(r, b, { t: 'judge', ok }); if (ok) apply(r, b, { t: 'move', team: id }); assert.equal(T(r, id).pos, ok ? 11 : 10); assert.equal(r.game.phase, 'card'); } });
test('challenge: +3 before reading, +1 after, -1 when wrong, nothing when the asked team was right', () => {
  for (const [early, active, right, want] of [[1, 0, 1, 13], [0, 0, 1, 11], [1, 0, 0, 9], [0, 0, 0, 9], [1, 1, null, 10]]) {
    const { r, id, o, a, b } = begin(); if (early) apply(r, b, { t: 'challenge', team: o }); apply(r, a, { t: 'read' }); if (!early) apply(r, b, { t: 'challenge', team: o });
    apply(r, a, { t: 'answered' }); assert.equal(r.game.phase, 'counter'); apply(r, a, { t: 'flip' }); apply(r, b, { t: 'judge', ok: !!active }); if (!active) apply(r, a, { t: 'judge', ok: !!right });
    for (const m of [...r.game.turn.moves]) apply(r, 'a', { t: 'move', team: m.team }); assert.equal(T(r, o).pos, want); assert.equal(T(r, o).challenges, 1); assert.equal(T(r, id).pos, active ? 11 : 10);
  }
});
test('write: all +2 on top, some -2 but keep points, none -2', () => { for (const [w, want] of [['alla', 13], ['nagon', 9], ['ingen', 8]]) { const { r, id, a, b } = begin(); apply(r, a, { t: 'write' }); apply(r, a, { t: 'read' }); apply(r, a, { t: 'answered' }); assert.throws(() => apply(r, b, { t: 'judge', ok: true }), RuleError); apply(r, b, { t: 'judge', w }); apply(r, a, { t: 'move', team: id }); assert.equal(T(r, id).pos, want); } });
test('write needs two people in the team', () => { const { r, a } = begin({ form: 'person' }); assert.throws(() => apply(r, a, { t: 'write' }), /minst två/); });
test('nobody moves back from the start', () => { const { r, o, a, b } = begin({}, 0); apply(r, b, { t: 'challenge', team: o }); apply(r, a, { t: 'read' }); apply(r, a, { t: 'answered' }); apply(r, a, { t: 'flip' }); apply(r, b, { t: 'judge', ok: false }); apply(r, a, { t: 'judge', ok: false }); assert.equal(T(r, o).pos, 0); assert.equal(r.game.phase, 'card'); });
test('swap: before the round, once per team, one of your own against another team', () => {
  const r = table(); apply(r, 'a', { t: 'start' }); lay(r, true); assert.equal(r.game.phase, 'swap'); const [p, q] = r.game.teams, x = p.slots[3], y = q.slots[0];
  assert.throws(() => apply(r, 'a', { t: 'swap', team: p.id, tiles: [x.id, p.slots[1].id] }), RuleError); apply(r, 'a', { t: 'swap', team: p.id, tiles: [x.id, y.id] }); assert.equal(q.slots[0].cat, x.cat);
  assert.throws(() => apply(r, 'a', { t: 'swap', team: p.id, tiles: [y.id, x.id] }), /redan/); apply(r, 'b', { t: 'undo' }); assert.equal(T(r, p.id).slots[3].cat, x.cat); apply(r, 'a', { t: 'keep', team: p.id }); assert.equal(r.game.phase, 'swap'); apply(r, 'b', { t: 'keep', team: q.id }); assert.equal(r.game.phase, 'card'); });
test('home stretch: a right answer is one step, for the asked team and for challengers', () => {
  const { r, id, o, a, b } = begin({}, 15); r.game.turn.slot = 3; apply(r, a, { t: 'read' }); apply(r, a, { t: 'answered' }); apply(r, b, { t: 'judge', ok: true }); assert.deepEqual(r.game.turn.moves, [{ team: id, steps: 1, stretch: true }]);
  const n = begin({}, 14); n.r.game.turn.slot = 3; apply(n.r, n.a, { t: 'read' }); apply(n.r, n.a, { t: 'answered' }); apply(n.r, n.b, { t: 'judge', ok: true }); assert.equal(n.r.game.turn.moves[0].steps, 1);
  const e = begin({}, 14); apply(e.r, e.b, { t: 'challenge', team: e.o }); apply(e.r, e.a, { t: 'read' }); apply(e.r, e.a, { t: 'answered' }); apply(e.r, e.a, { t: 'flip' }); apply(e.r, e.b, { t: 'judge', ok: false }); apply(e.r, e.a, { t: 'judge', ok: true }); assert.equal(e.r.game.turn.moves[0].steps, 1);
  const c = begin({}, 16); apply(c.r, c.b, { t: 'challenge', team: c.o }); apply(c.r, c.a, { t: 'read' }); apply(c.r, c.a, { t: 'answered' }); apply(c.r, c.a, { t: 'flip' }); apply(c.r, c.b, { t: 'judge', ok: false }); apply(c.r, c.a, { t: 'judge', ok: true }); assert.equal(c.r.game.turn.moves[0].steps, 1); });
test('several challengers: the first who is right takes the points, the next only if the first was wrong', () => {
  for (const [first, want] of [[true, [[0, 3]]], [false, [[0, -1], [1, 3]]]]) { const r = table({ form: 'person' }); apply(r, 'a', { t: 'start' }); lay(r); r.game.teams.forEach(t => t.pos = 8); const act = r.game.turn.team, ch = r.game.teams.filter(t => t.id !== act).slice(0, 2).map(t => t.id);
    for (const c of ch) apply(r, dev(r, c), { t: 'challenge', team: c }); apply(r, 'a', { t: 'read' }); apply(r, dev(r, act), { t: 'answered' }); apply(r, 'a', { t: 'flip' }); const j = who => ['a', 'b'].find(d => controls(r, d).some(x => x !== who));
    apply(r, j(act), { t: 'judge', ok: false }); apply(r, j(ch[0]), { t: 'judge', ok: first }); if (!first) apply(r, j(ch[1]), { t: 'judge', ok: true }); assert.deepEqual(r.game.turn.moves.map(m => [ch.indexOf(m.team), m.steps]), want); } });
test('camera reading: only known subjects, no duplicates, gaps allowed', () => { const r = table({ tiles: 'pase' }); apply(r, 'a', { t: 'start' }); const o = r.game.teams[1].id; assert.throws(() => apply(r, 'a', { t: 'lay', team: o, cats: ['Film', 'Film', null, null] }), RuleError); assert.throws(() => apply(r, 'a', { t: 'lay', team: o, cats: ['Hittepå', null, null, null] }), RuleError); apply(r, 'a', { t: 'lay', team: o, cats: ['Historia', 'Litteratur', 'Natur', null] }); assert.deepEqual(T(r, o).slots.map(b => b?.cat), ['Historia', 'Litteratur', 'Natur', undefined]); });
test('tiles from the real bag: either side may enter them, only the team arranges', () => { const r = table({ tiles: 'pase' }); apply(r, 'a', { t: 'start' }); const o = r.game.teams[1].id; for (const c of ['Film', 'Musik', 'Sport', 'Natur']) apply(r, 'a', { t: 'draw', team: o, cat: c }); assert.throws(() => apply(r, 'a', { t: 'draw', team: o, cat: 'Design' }), /redan dragna/); apply(r, 'a', { t: 'draw', team: o, cat: 'Film' }); assert.equal(T(r, o).hand.length, 3); assert.throws(() => apply(r, 'a', { t: 'place', team: o, tile: T(r, o).hand[0].id, slot: 0 }), RuleError); });
test('camera is no player and has no sound', () => { const r = newRoom('X'); seat(r, 'k', [], 'Stockholm', 'kamera'); seat(r, 'a', ['Lelle'], 'Stockholm'); seat(r, 'b', ['Anna'], 'Skellefteå'); assert.equal(deriveTeams(r).length, 2); assert.equal(r.audio.Stockholm, 'a'); assert.throws(() => apply(r, 'k', { t: 'audio' }), RuleError); });
test('hostile input is stripped or ignored', () => { const r = table({ goal: 9999, early: -4, title: '<b>x' }); assert.equal(r.settings.goal, 20); assert.equal(r.settings.early, 3); assert.equal(r.settings.title, 'bx'); seat(r, 'c', ['<img>'], '<i>'); assert.ok(!JSON.stringify(r.devices).includes('<')); });
test('300 random evenings end legally', () => {
  for (let n = 0; n < 300; n++) { const p = x => Math.random() < x, r = table({ form: ['plats', 'person', 'blandat'][n % 3], refill: n % 2 }); apply(r, 'a', { t: 'start' }); let i = 0;
    while (r.game.phase !== 'over') { assert.ok(i++ < 9000); const g = r.game, t = g.turn;
      if (g.phase === 'place' || g.phase === 'swap') lay(r); else if (g.phase === 'card') { if (T(r, t.team).write && p(.2)) apply(r, dev(r, t.team), { t: 'write' }); for (const x of g.teams) if (x.id !== t.team && x.challenges && p(.15)) apply(r, dev(r, x.id), { t: 'challenge', team: x.id }); apply(r, 'a', { t: 'read' }); }
      else if (g.phase === 'question') apply(r, dev(r, t.team), { t: 'answered' }); else if (g.phase === 'counter') apply(r, 'a', { t: 'flip' });
      else if (g.phase === 'judge') { const who = t.verdict === null ? t.team : t.challenges.find(c => c.verdict === null).team, d = ['a', 'b'].find(d => controls(r, d).some(x => x !== who)); apply(r, d, t.verdict === null && t.write ? { t: 'judge', w: ['alla', 'nagon', 'ingen'][n % 3] } : { t: 'judge', ok: p(.6) }); }
      else apply(r, 'a', { t: 'move', team: t.moves[0].team });
      for (const x of r.game.teams) assert.ok(x.pos >= 0 && x.pos <= 20 && x.challenges >= 0 && x.write >= 0); if (p(.03) && r.undo.length) apply(r, 'a', { t: 'undo' }); view(r, 'a'); } }
});

test('a phone as hand control: same person, never sound, may play', () => {
  const r = table({ form: 'person' }); seat(r, 'h', ['Kerstin'], 'Stockholm', 'hand'); assert.equal(deriveTeams(r).length, 4); assert.equal(controls(r, 'h').length, 1); assert.throws(() => apply(r, 'h', { t: 'audio' }), RuleError);
  r.devices.a.online = false; fixAudio(r); assert.equal(r.audio.Stockholm, undefined); r.devices.a.online = true; fixAudio(r); assert.equal(r.audio.Stockholm, 'a');
});

test('home stretch: a piece on its way in stops on the first square', () => {
  for (const [pos, slot, want] of [[14, 3, 1], [12, 3, 3], [11, 3, 4], [10, 3, 4], [14, 0, 1]]) { const { r, id, a, b } = begin({}, pos); r.game.turn.slot = slot; apply(r, a, { t: 'read' }); apply(r, a, { t: 'answered' }); apply(r, b, { t: 'judge', ok: true }); assert.deepEqual(r.game.turn.moves, [{ team: id, steps: want, stretch: want !== slot + 1 }], `från ${pos}`); }
});

test('two to eight players at two places: own colour, equal tiles, no tile twice, a legal game to the end', () => {
  const all = ['Lelle', 'Anna', 'Kerstin', 'Peder', 'Viggo', 'Abbe', 'Bille', 'Elli'];
  for (let n = 2; n <= 8; n++) for (const tiles of ['app', 'pase']) {
    const r = newRoom('P'), at = i => all.slice(0, n).filter((_, k) => k % 2 === i); seat(r, 'a', at(0), 'Stockholm'); seat(r, 'b', at(1), 'Skellefteå'); apply(r, 'a', { t: 'settings', set: { tiles } }); apply(r, 'a', { t: 'start' }); const g = () => r.game, dev = id => controls(r, 'a').includes(id) ? 'a' : 'b';
    assert.equal(g().teams.length, n); assert.equal(new Set(g().teams.map(t => t.color)).size, n); assert.equal(g().per, Math.min(4, Math.floor(20 / n)));
    for (let i = 0; i < 9000 && g().phase !== 'over'; i++) { const T = g().turn, t = g().teams.find(t => !t.ready);
      if (g().phase === 'place') { const used = g().teams.flatMap(t => [...t.hand, ...t.slots.filter(Boolean)].map(b => b.cat)); if (t.hand.length + t.slots.filter(Boolean).length < g().per) { assert.equal(tiles, 'pase'); apply(r, 'a', { t: 'draw', team: t.id, cat: cats(r).find(c => !used.includes(c)) }); } else if (t.hand.length) apply(r, dev(t.id), { t: 'place', team: t.id, tile: t.hand[0].id, slot: t.slots.indexOf(null) }); else { assert.equal(new Set(used).size, used.length); apply(r, dev(t.id), { t: 'ready', team: t.id, on: true }); } }
      else if (g().phase === 'swap') { const x = g().teams.find(t => !t.swapped); apply(r, dev(x.id), { t: 'keep', team: x.id }); } else if (g().phase === 'card') apply(r, 'a', { t: 'read' }); else if (g().phase === 'question') apply(r, dev(T.team), { t: 'answered' }); else if (g().phase === 'counter') apply(r, 'a', { t: 'flip' });
      else if (g().phase === 'judge') apply(r, dev(T.team) === 'a' ? 'b' : 'a', { t: 'judge', ok: Math.random() < .7 }); else apply(r, dev(T.moves[0].team), { t: 'move', team: T.moves[0].team }); }
    assert.equal(g().phase, 'over', `${n} spelare, ${tiles}`);
  }
  const r = newRoom('Q'); seat(r, 'a', all.slice(0, 5), 'Stockholm'); assert.throws(() => seat(r, 'b', ['Anna', 'Peder', 'X', 'Y'], 'Skellefteå'), /högst åtta/); seat(r, 'h', ['Lelle'], 'Stockholm', 'hand'); assert.equal(deriveTeams(r).length, 5);
});

test('turn order is set before the start and the next player reads', () => {
  const r = newRoom('T'); seat(r, 'a', ['Lelle', 'Kerstin'], 'Stockholm'); seat(r, 'b', ['Anna', 'Peder'], 'Skellefteå'); const names = () => teamsOf(r).map(t => t.name).join();
  assert.equal(names(), 'Lelle,Anna,Kerstin,Peder'); apply(r, 'b', { t: 'order', team: teamsOf(r)[3].id }); assert.equal(names(), 'Lelle,Anna,Peder,Kerstin'); apply(r, 'a', { t: 'order', lots: true }); assert.equal(new Set(names().split(',')).size, 4); const fixed = names();
  seat(r, 'c', ['Viggo'], 'Stockholm'); assert.ok(names().startsWith(fixed)); assert.ok(names().endsWith('Viggo'));
  const g = begin({}); g.r.game.teams.forEach((t, i) => { g.r.game.turn.team = t.id; assert.equal(readerOf(g.r), g.r.game.teams[(i + 1) % g.r.game.teams.length].id); });
  apply(r, 'a', { t: 'settings', set: { box: 'Stockholm', tiles: 'app' } }); apply(r, 'a', { t: 'start' }); assert.throws(() => apply(r, 'a', { t: 'order', lots: true }), RuleError);
  for (const t of r.game.teams) { r.game.turn = { team: t.id }; const x = r.game.teams.find(q => q.id === readerOf(r)); assert.equal(x.place, 'Stockholm'); assert.notEqual(x.id, t.id); }
});
