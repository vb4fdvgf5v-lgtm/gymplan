import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';
import { GROUPS, TEMPLATES } from '../js/seed.js';

const at = (y, m, d) => new Date(y, m - 1, d, 18, 0);
const train = (data, day, exId, sets, feel = 'gut') => {
  L.startWorkout(data, { exIds: [exId], now: day });
  data.active.items[0].sets = sets.map(([w, r]) => ({ w, r })); data.active.items[0].feel = feel;
  return L.finishWorkout(data, day);
};

test('Startdaten sind stimmig', () => {
  const { exercises } = L.newData(), ids = exercises.map(e => e.id), names = exercises.map(e => e.name);
  assert.equal(new Set(ids).size, ids.length); assert.equal(new Set(names).size, names.length);
  for (const e of exercises) for (const g of [e.main, ...e.side]) assert.ok(GROUPS.includes(g), `${e.name}: ${g}`);
  for (const t of TEMPLATES) for (const [id] of t.items) assert.ok(ids.includes(id), id);
  assert.equal(exercises.filter(e => e.tier === 'haupt').length, 4);
  assert.equal(exercises.filter(e => e.tier !== 'katalog').length, 15);
});
test('Zahlen und Sätze', () => {
  assert.equal(L.parseNum('62,5'), 62.5); assert.equal(L.parseNum('−20'), -20); assert.equal(L.parseNum('abc'), null);
  const kg = { mode: 'kg' }, bw = { mode: 'bw' };
  assert.equal(L.fmtSet(kg, { w: 62.5, r: 8 }), '62,5 kg × 8'); assert.equal(L.fmtSet(bw, { w: 0, r: 8 }), '8 Wdh.');
  assert.equal(L.fmtSet(bw, { w: -20, r: 8 }), '−20 kg Hilfe × 8');
  assert.equal(L.fmtSets(kg, [{ w: 60, r: 10 }, { w: 60, r: 9 }, { w: 55, r: 8 }]), '60 kg × 10, 9 · 55 kg × 8');
  assert.equal(L.fmtSets(bw, [{ w: 0, r: 10 }, { w: 0, r: 9 }]), '10, 9 Wdh.');
  assert.deepEqual(L.readSet(kg, '', '10'), { set: { w: 0, r: 10 } });
  assert.ok(L.readSet(kg, '-5', '10').error); assert.ok(L.readSet(kg, '50', '0').error); assert.ok(L.readSet(kg, '50', '8,5').error);
});
test('Tage über Zeitumstellung und Jahreswechsel', () => {
  assert.equal(L.daysBetween('2026-10-24', '2026-10-26'), 2); assert.equal(L.daysBetween('2026-12-31', '2027-01-01'), 1);
});
test('Abschließen lässt leere Übungen weg; letzte Male neueste zuerst', () => {
  const d = L.newData();
  train(d, at(2026, 12, 1), 'butterfly', [[40, 10]]); train(d, at(2026, 12, 8), 'butterfly', [[45, 10], [45, 8]]);
  L.startWorkout(d, { template: 'A' }); assert.equal(L.finishWorkout(d), null); assert.ok(d.active);
  L.discardActive(d);
  assert.deepEqual(L.lastTimes(d, 'butterfly').map(t => t.date), ['2026-12-08', '2026-12-01']);
  const it = { exId: 'butterfly', target: '', sets: [] };
  assert.deepEqual(L.nextDraft(d, it), { w: '45', r: '10', warm: false, feel: null, clean: null });
  it.sets.push({ w: 47.5, r: 9 }); assert.equal(L.nextDraft(d, it).w, '47,5'); assert.equal(L.nextDraft(d, it).r, '8');
});
test('Bestwerte nur gegenüber früheren Trainings', () => {
  const d = L.newData();
  assert.equal(L.newBests(d, train(d, at(2026, 12, 1), 'butterfly', [[40, 10]])).length, 0);
  assert.equal(L.newBests(d, train(d, at(2026, 12, 3), 'butterfly', [[40, 10]])).length, 0);
  assert.deepEqual(L.newBests(d, train(d, at(2026, 12, 5), 'butterfly', [[40, 11]]))[0].set, { w: 40, r: 11 });
});
test('Nebenmuskeln zählen halb, nie Trainiertes steht hinten', () => {
  const d = L.newData(); train(d, at(2026, 12, 1), 'rudern-eng', [[50, 10]]);
  const st = L.groupStatus(d, '2026-12-01'), g = n => st.find(s => s.group === n);
  assert.equal(g('Oberer Rücken').fresh, 1); assert.equal(g('Bizeps').fresh, .5); assert.equal(g('Bizeps').main, null);
  assert.deepEqual(st.sort(L.byRest).slice(0, 2).map(s => s.group), ['Bizeps', 'Oberer Rücken']);
  assert.ok(L.groupStatus(d, '2027-03-01').every(s => s.fresh === 0));
});
test('Sätze gegen Bedarf: Mitarbeit halb, nur 7 Tage, änderbar', () => {
  const d = L.newData(), S = n => Array(n).fill([50, 10]);
  train(d, at(2026, 12, 1), 'schraegbank-multi', S(4)); train(d, at(2026, 12, 8), 'schraegbank-multi', S(6)); train(d, at(2026, 12, 9), 'butterfly', S(2)); train(d, at(2026, 12, 9), 'trizeps-seil', S(2));
  const g = n => L.groupStatus(d, '2026-12-10').find(s => s.group === n);
  assert.deepEqual([g('Brust').sets, g('Brust').goal, g('Brust').share], [8, 8, 1]); assert.deepEqual([g('Trizeps').sets, g('Trizeps').goal], [5, 5]);
  assert.equal(L.groupStatus(d, '2026-12-15').find(s => s.group === 'Brust').sets, 2);
  d.needs.Trizeps = 'viel'; assert.equal(g('Trizeps').goal, 8); assert.deepEqual(L.readBackup(JSON.stringify(d)).needs, { Trizeps: 'viel' });
  assert.deepEqual(L.readBackup(JSON.stringify({ ...d, needs: { Brust: 'x', Nase: 'viel' } })).needs, {});
});
test('Aufwärmsätze zählen nirgends mit und werden beim nächsten Mal vorgeschlagen', () => {
  const d = L.newData(), sets = [{ w: 90, r: 10, warm: true }, { w: 50, r: 10 }, { w: 50, r: 8 }];
  L.startWorkout(d, { exIds: ['butterfly', 'klimmzuege'], now: at(2026, 12, 8) });
  d.active.items[0].sets = sets; d.active.items[1].sets = [{ w: 0, r: 5, warm: true }]; const w = L.finishWorkout(d);
  assert.equal(w.items.length, 2); assert.equal(L.volume(d, w), 900);
  const a = L.achieved(d, Infinity, '2026-12-09'); assert.equal(a.sets, 2); assert.deepEqual(a.bests.map(b => [b.exId, b.best.w]), [['butterfly', 50]]);
  const g = L.groupStatus(d, '2026-12-09'); assert.equal(g.find(s => s.group === 'Brust').sets, 2); assert.equal(g.find(s => s.group === 'Oberer Rücken').main, null);
  assert.equal(L.curve(d, 'butterfly', 'w')[0].y, 50); assert.equal(L.lastTimes(d, 'klimmzuege').length, 0);
  const it = { exId: 'butterfly', target: '', sets: [] };
  assert.deepEqual([L.nextDraft(d, it).warm, L.nextDraft(d, it).w], [true, '90']); assert.deepEqual([L.nextDraft(d, it, false).w, L.nextDraft(d, it, false).r], ['50', '10']);
  it.sets.push(sets[0]); assert.deepEqual([L.nextDraft(d, it).warm, L.nextDraft(d, it).w], [false, '50']);
  assert.deepEqual(L.readBackup(JSON.stringify(d)), d);
});
test('Bewertung je Satz und Ziel je Übung', () => {
  const d = L.newData(), it = { exId: 'butterfly', target: '', feel: 'locker', clean: null, sets: [{ w: 1, r: 1, warm: true }, { w: 1, r: 1 }] };
  assert.equal(L.ratingText(it), 'Locker');
  it.sets.push({ w: 1, r: 1, feel: 'gut', clean: 'sauber' }, { w: 1, r: 1, feel: 'hart', clean: 'sauber' }); assert.equal(L.ratingText(it), 'Mittel bis Hart · Sauber');
  assert.deepEqual(L.targetOf(d, it), { text: '3 × 10–15', sets: 3, reps: '10–15' }); assert.equal(L.targetOf(d, { ...it, target: '2 × 8–12' }).sets, 2);
  assert.equal(L.targetOf(d, { ...it, target: 'bis es reicht' }).sets, null);
  L.saveExercise(d, { ...L.exById(d, 'butterfly'), target: '' }); assert.equal(L.targetOf(L.readBackup(JSON.stringify(d)), it).text, '');
});
test('Altes Training ändern und verwerfen', () => {
  const d = L.newData(), w = train(d, at(2026, 12, 1), 'butterfly', [[40, 10]]);
  assert.ok(L.editWorkout(d, w.id)); d.active.items[0].sets[0].w = 99;
  L.discardActive(d); assert.equal(d.workouts[0].items[0].sets[0].w, 40);
  L.editWorkout(d, w.id); d.active.items[0].sets[0].w = 42.5; L.finishWorkout(d);
  assert.equal(d.workouts.length, 1); assert.equal(d.workouts[0].items[0].sets[0].w, 42.5); assert.equal(d.workouts[0].original, undefined);
});
test('Übungen anlegen, doppelte ablehnen, mit Verlauf nur ausblenden', () => {
  const d = L.newData();
  assert.ok(L.saveExercise(d, { name: ' ' }).error); assert.ok(L.saveExercise(d, { name: 'klimmzüge' }).error);
  const { ex } = L.saveExercise(d, { name: 'Test', main: 'Po', side: ['Po', 'Waden'] }); assert.deepEqual(ex.side, ['Waden']);
  L.removeExercise(d, ex.id); assert.equal(L.exById(d, ex.id), undefined);
  train(d, at(2026, 12, 1), 'butterfly', [[40, 10]]); L.removeExercise(d, 'butterfly'); assert.ok(L.exById(d, 'butterfly').archived);
});
test('Geschafft: Summen, Zeitraum und Bestwerte seit dem Start', () => {
  const d = L.newData();
  train(d, at(2026, 10, 1), 'butterfly', [[40, 10]], 'hart'); train(d, at(2026, 12, 1), 'butterfly', [[45, 10], [45, 8]], 'hart');
  train(d, at(2026, 12, 2), 'klimmzuege', [[10, 5]]);
  const all = L.achieved(d, Infinity, '2026-12-10'), month = L.achieved(d, 30, '2026-12-10');
  assert.deepEqual([all.workouts, all.sets, all.kg, all.feel], [3, 4, 1210, 'hart']);
  assert.deepEqual([month.workouts, month.kg], [2, 810]);
  assert.deepEqual(month.bests[0], { exId: 'butterfly', best: { w: 45, r: 10 }, first: { w: 40, r: 10 } });
  assert.equal(month.bests[1].first, null); assert.equal(L.achieved(d, 30, '2027-06-01').workouts, 0);
});
test('Alte Sicherung ohne neue Bewertungen bleibt lesbar', () => {
  const d = L.demoData(new Date(2026, 11, 29));
  for (const w of d.workouts) { delete w.fit; delete d.templates; delete d.color; delete d.needs; for (const i of w.items) { delete i.clean; i.feel = 'zaeh'; i.sets = i.sets.filter(s => !s.warm).map(({ w, r }) => ({ w, r })); } }
  for (const e of d.exercises) delete e.target;
  const r = L.readBackup(JSON.stringify(d)); assert.equal(r.workouts[0].fit, null); assert.deepEqual([r.templates, r.color], [[], 'blau']); assert.equal(r.workouts[0].items[0].clean, null); assert.equal(r.workouts[0].items[0].feel, 'zaeh');
  assert.equal(L.ratingText(r.workouts[0].items[0]), 'Zäh'); assert.equal(L.exById(r, 'klimmzuege').target, '3 × 6–10');
  assert.equal(r.workouts.length, 18);
});
test('Kurz und gut: vier Hauptübungen, auch nachträglich', () => {
  const d = L.newData(); L.startWorkout(d, { template: 'kurz' });
  assert.deepEqual(d.active.items.map(i => i.exId), ['klimmzuege', 'rudern-eng', 'schraegbank-multi', 'butterfly']);
  L.startWorkout(d, { template: 'B' }); d.active.fit = 'muede'; L.makeShort(d);
  assert.equal(d.active.items.length, 4); assert.equal(d.active.fit, 'muede'); assert.equal(d.active.name, 'Kurz und gut');
});
test('Eigene Trainings: speichern, ändern, starten, Übung entfernen', () => {
  const d = L.newData(), items = [{ exId: 'butterfly', target: '3 × 8' }, { exId: 'bauch', target: '' }];
  assert.ok(L.saveTemplate(d, { name: '', items }).error); assert.ok(L.saveTemplate(d, { name: 'X', items: [] }).error); assert.ok(L.saveTemplate(d, { name: 'gym a', items }).error);
  const { t } = L.saveTemplate(d, { name: 'Oben', items }); L.saveTemplate(d, { ...t, name: 'Oben 2' });
  assert.equal(d.templates.length, 1); L.startWorkout(d, { template: t.id });
  assert.equal(d.active.name, 'Oben 2'); assert.equal(d.active.items[0].target, '3 × 8'); d.active = null;
  L.removeExercise(d, 'bauch'); assert.deepEqual(d.templates[0].items.map(i => i.exId), ['butterfly']);
  assert.equal(L.asTemplate({ name: 'Freies Training', items: [{ exId: 'a', target: '', sets: [1, 2] }] }).items[0].target, '2 Sätze');
});
test('Kurven und Achsen', () => {
  const d = L.newData(); train(d, at(2026, 12, 5), 'butterfly', [[45, 10], [50, 5]]); train(d, at(2026, 12, 1), 'butterfly', [[40, 10]]);
  assert.deepEqual(L.curve(d, 'butterfly', 'w').map(p => p.y), [40, 50]); assert.deepEqual(L.curve(d, 'butterfly', 'v').map(p => p.y), [400, 700]);
  assert.deepEqual(L.curveKinds(d, L.exById(d, 'klimmzuege')).map(k => k.id), ['r']);
  for (const ys of [[40, 50], [50, 50], [0, 0], [8, 9], [-20, 5], [1200, 8400], [47.5, 50]]) {
    const t = L.ticks(ys); assert.ok(t[0] <= Math.min(...ys) && t.at(-1) >= Math.max(...ys) && t.length >= 2 && t.length <= 6, `${ys}: ${t}`);
  }
});
test('Muster nur bei genug Daten und klarem Unterschied', () => {
  assert.deepEqual(L.patterns(L.newData()), []);
  const demo = L.patterns(L.demoData(new Date(2026, 11, 29))); assert.match(demo.find(p => p.title === 'Fitness').text, /^Wenn du fit startest/);
  const d = L.newData();
  for (let n = 0; n < 20; n++) { const w = train(d, at(2026, 11, 1 + n), 'butterfly', [[50, 10]]); w.fit = n % 2 ? 'fit' : 'muede'; w.feel = 'okay'; }
  assert.match(L.patterns(d).find(p => p.title === 'Fitness').text, /kaum einen Unterschied/);
  d.workouts.length = 5; assert.deepEqual(L.patterns(d), []);
});
test('Sicherung: hin und zurück gleich, auch mit laufender Änderung; Fremdes wird abgelehnt', () => {
  const d = L.demoData(new Date(2026, 11, 29)); assert.equal(d.workouts.length, 18);
  assert.deepEqual(L.readBackup(JSON.stringify(d)), d);
  L.editWorkout(d, d.workouts[0].id); assert.deepEqual(L.readBackup(JSON.stringify(d)), d);
  assert.throws(() => L.readBackup('{kaputt')); assert.throws(() => L.readBackup('{"kind":"kochplan"}'));
  assert.throws(() => L.readBackup(JSON.stringify({ ...d, workouts: [{ id: 1 }] })));
});
