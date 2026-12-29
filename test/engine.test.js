import test from 'node:test';
import assert from 'node:assert/strict';
import { newRoom, seat, apply, view, deriveTeams, controls, RuleError, toastSteps } from '../lib/engine.js';
import { BANK, CATEGORIES, parseCustom } from '../lib/questions.js';

const table = (form = 'plats') => {
  const r = newRoom('TEST1');
  seat(r, 'a', ['Lelle', 'Kerstin'], 'Stockholm'); seat(r, 'b', ['Anna', 'Peder'], 'Skellefteå');
  r.settings.form = form; return r;
};
const dev = (r, team) => ['a', 'b', 'c', 'd'].find(d => controls(r, d).includes(team));
const lay = r => { for (const t of r.game.teams) { const d = dev(r, t.id); [...t.hand].forEach((b, i) => apply(r, d, { t: 'place', team: t.id, tile: b.id, slot: i })); apply(r, d, { t: 'ready', team: t.id }); } };
const other = (r, id) => r.game.teams.find(t => t.id !== id).id;

test('question bank: 20 categories, 16 unique questions each', () => {
  assert.equal(CATEGORIES.length, 20);
  for (const c of CATEGORIES) { assert.equal(BANK[c].length, 16, c); assert.ok(c.length <= 12, c); }
});
test('team forms', () => {
  assert.deepEqual(deriveTeams(table()).map(t => t.name), ['Lelle & Kerstin', 'Anna & Peder']);
  assert.equal(deriveTeams(table('person')).length, 4);
  assert.deepEqual(deriveTeams(table('blandat')).map(t => t.name), ['Lelle & Anna', 'Kerstin & Peder']);
  assert.deepEqual(deriveTeams(table('person')).map(t => t.name), ['Lelle', 'Anna', 'Kerstin', 'Peder']); assert.deepEqual(controls(table('person'), 'a'), ['t0', 't2']);
});
test('one device per person: same place gives same team, same name is one person', () => {
  const r = newRoom('X'); seat(r, 'a', ['Lelle'], 'Stockholm'); seat(r, 'b', ['Kerstin'], 'stockholm'); seat(r, 'c', ['Anna'], 'Skellefteå'); seat(r, 'd', ['Peder'], 'Skellefteå');
  assert.equal(deriveTeams(r).length, 2); assert.deepEqual(controls(r, 'b'), ['t0']); assert.equal(r.audio.Stockholm, 'a');
});
test('secrets stay secret', () => {
  const r = table(); r.settings.show = 'lasare'; apply(r, 'a', { t: 'start' }); lay(r);
  const act = dev(r, r.game.turn.team), rd = dev(r, r.game.turn.reader);
  assert.throws(() => apply(r, act, { t: 'read' }), RuleError);
  apply(r, rd, { t: 'read' });
  assert.equal(view(r, act).game.turn.q.q, null); assert.ok(view(r, rd).game.turn.q.q); assert.equal(view(r, rd).game.turn.q.a, null);
  apply(r, act, { t: 'answered' }); assert.ok(view(r, act).game.turn.q.a);
});
test('egg wins when active team is wrong, costs when right', () => {
  for (const ok of [true, false]) {
    const r = table(); apply(r, 'a', { t: 'start' }); lay(r); r.game.teams.forEach(t => t.pos = 10);
    const T = r.game.turn.team, O = other(r, T), a = dev(r, T), b = dev(r, O);
    apply(r, b, { t: 'read' }); assert.throws(() => apply(r, a, { t: 'egg', team: T }), RuleError);
    apply(r, b, { t: 'egg', team: O }); apply(r, a, { t: 'answered' }); assert.equal(r.game.phase, 'counter');
    apply(r, b, { t: 'flip' }); apply(r, b, { t: 'judge', ok });
    if (!ok) { assert.throws(() => apply(r, b, { t: 'judge', ok: true }), RuleError); apply(r, a, { t: 'judge', ok: true }); }
    for (const m of [...r.game.turn.moves]) apply(r, dev(r, m.team), { t: 'move', team: m.team });
    const pos = id => r.game.teams.find(t => t.id === id).pos;
    assert.equal(pos(T), ok ? 11 : 10); assert.equal(pos(O), ok ? 9 : 12);
  }
});
test('swap changes category, once per round, and undo restores it', () => {
  const r = table(); apply(r, 'a', { t: 'start' }); lay(r);
  const [x, y] = r.game.teams, tiles = [x.plates[3].id, y.plates[0].id], before = x.plates[3].cat;
  assert.throws(() => apply(r, 'a', { t: 'swap', team: 't0', tiles: [x.plates[0].id, x.plates[1].id] }), RuleError);
  apply(r, 'a', { t: 'swap', team: 't0', tiles }); assert.equal(r.game.teams[1].plates[0].cat, before);
  assert.throws(() => apply(r, 'a', { t: 'swap', team: 't0', tiles }), RuleError);
  apply(r, 'b', { t: 'undo' }); assert.equal(r.game.teams[0].plates[3].cat, before); assert.equal(r.game.teams[0].fox, 1);
});
test('played tiles are marked and cannot be swapped', () => {
  const r = table(); apply(r, 'a', { t: 'start' }); lay(r); const T = r.game.turn.team, O = other(r, T);
  apply(r, dev(r, O), { t: 'read' }); apply(r, dev(r, T), { t: 'answered' }); apply(r, dev(r, O), { t: 'judge', ok: false });
  const t = r.game.teams.find(t => t.id === T), o = r.game.teams.find(t => t.id === O);
  assert.equal(t.done[0], 'fel'); assert.equal(r.game.phase, 'card');
  assert.throws(() => apply(r, 'a', { t: 'swap', team: 't0', tiles: [t.plates[0].id, o.plates[1].id] }), /redan spelad/);
});
test('nap gives a new question and hands eggs back', () => {
  const r = table(); apply(r, 'a', { t: 'start' }); lay(r);
  const T = r.game.turn.team, O = other(r, T); apply(r, dev(r, O), { t: 'read' }); apply(r, dev(r, O), { t: 'egg', team: O });
  const q = r.game.turn.q.q; apply(r, dev(r, T), { t: 'nap' });
  assert.notEqual(r.game.turn.q.q, q); assert.equal(r.game.teams.find(t => t.id === O).eggs, 2);
  assert.throws(() => apply(r, dev(r, T), { t: 'nap' }), RuleError);
});
test('own questions and own box', () => {
  assert.deepEqual(Object.keys(parseCustom('A; q?; a\nB; q; a\ntrasig')), ['A', 'B']);
  const r = table(); apply(r, 'a', { t: 'settings', set: { deck: 'lada', ownCats: 'Ett, Två, Tre, Fyra' } });
  apply(r, 'a', { t: 'start' }); lay(r); apply(r, dev(r, r.game.turn.reader), { t: 'read' }); assert.equal(r.game.turn.q, null);
});
test('hostile names are stripped', () => { const r = newRoom('X'); seat(r, 'a', ['<img onerror=1>'], '<b>'); assert.ok(!JSON.stringify(r.devices).includes('<')); });
test('300 random full games terminate with legal state', () => {
  for (let n = 0; n < 300; n++) {
    const r = table(['plats', 'person', 'blandat'][n % 3]); r.settings.length = ['kort', 'lagom', 'lang'][n % 3];
    apply(r, 'a', { t: 'start' }); let guard = 0; const rnd = p => Math.random() < p;
    while (r.game.phase !== 'over') {
      assert.ok(guard++ < 9000); const g = r.game, T = g.turn;
      if (g.phase === 'place') lay(r);
      else if (g.phase === 'card') {
        if (rnd(.15)) { const s = g.teams.find(t => t.fox); const open = g.teams.map(t => t.plates.filter((_, i) => !t.done[i])); if (s && open[0].length && open[1].length) apply(r, dev(r, s.id), { t: 'swap', team: s.id, tiles: [open[0][0].id, open[1][0].id] }); }
        apply(r, dev(r, other(r, T.team)) === dev(r, T.team) ? 'b' : dev(r, other(r, T.team)), { t: 'read' });
      } else if (g.phase === 'question') { for (const t of g.teams) if (t.id !== T.team && t.eggs && rnd(.3)) apply(r, dev(r, t.id), { t: 'egg', team: t.id }); apply(r, dev(r, T.team), { t: 'answered' }); }
      else if (g.phase === 'counter') apply(r, 'a', { t: 'flip' });
      else if (g.phase === 'judge') { const who = T.verdict === null ? T.team : T.eggs.find(f => f.verdict === null).team; const d = ['a', 'b'].find(d => controls(r, d).some(x => x !== who)); apply(r, d, { t: 'judge', ok: rnd(.55) }); }
      else if (g.phase === 'move') { const m = T.moves[0]; apply(r, dev(r, m.team), { t: 'move', team: m.team }); }
      for (const t of r.game.teams) { assert.ok(t.pos >= 0 && t.pos <= r.game.goal && t.eggs >= 0 && t.fox >= 0); if (r.game.phase !== 'over') assert.equal(t.plates.filter(Boolean).length + t.hand.length, 4); }
      if (rnd(.03) && r.undo.length) apply(r, 'a', { t: 'undo' });
    }
    assert.equal(r.game.teams.find(t => t.id === r.game.winner).pos, r.game.goal);
  }
});
test('toast steps are inside the track', () => { for (const g of [20, 30, 42]) assert.ok(toastSteps(g).every(s => s > 0 && s < g)); });
test('board camera is no player, never owns sound and counts as nobody', () => {
  const r = newRoom('X'); seat(r, 'k', [], 'Stockholm', 'kamera'); assert.equal(r.audio.Stockholm, undefined);
  seat(r, 'a', ['Lelle'], 'Stockholm'); seat(r, 'b', ['Anna'], 'Skellefteå'); assert.equal(deriveTeams(r).length, 2); assert.equal(r.audio.Stockholm, 'a'); assert.deepEqual(controls(r, 'k'), []);
  r.settings.deck = 'lada'; apply(r, 'a', { t: 'start' }); assert.equal(view(r, 'a').categories, 20); lay(r); apply(r, dev(r, r.game.turn.team), { t: 'read' }); assert.equal(r.game.phase, 'question');
  apply(r, 'k', { t: 'rot' }); assert.equal(r.devices.k.rot, 1);
});
test('house rules: early and late eggs score as the table decided', () => {
  for (const [early, want] of [[true, 4], [false, 1]]) {
    const r = table(); apply(r, 'a', { t: 'settings', set: { early: 4, late: 1, loss: 2, junk: 9 } }); apply(r, 'a', { t: 'start' }); lay(r); r.game.teams.forEach(t => t.pos = 9);
    const T = r.game.turn.team, O = other(r, T), a = dev(r, T), b = dev(r, O);
    if (early) apply(r, b, { t: 'egg', team: O }); apply(r, b, { t: 'read' }); if (!early) apply(r, b, { t: 'egg', team: O });
    apply(r, a, { t: 'answered' }); apply(r, b, { t: 'flip' }); apply(r, b, { t: 'judge', ok: false }); apply(r, a, { t: 'judge', ok: true });
    assert.deepEqual(r.game.turn.moves, [{ team: O, steps: want }]);
  }
  const r = table(); apply(r, 'a', { t: 'settings', set: { late: 0 } }); apply(r, 'a', { t: 'settings', set: { late: 99 } }); assert.equal(r.settings.late, 0);
});
