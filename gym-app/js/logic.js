// Reine Logik ohne Oberfläche, mit Node testbar.
import { GROUPS, TEMPLATES, defaultTarget, seedExercises } from './seed.js';

export const FEELS = [
  { id: 'locker', label: 'Locker' }, { id: 'gut', label: 'Mittel' },
  { id: 'hart', label: 'Hart' }, { id: 'limit', label: 'Am Limit' },
  { id: 'zaeh', label: 'Zäh', old: true }]; // nur noch für Einträge aus 0.1
export const CLEAN = [
  { id: 'wacklig', label: 'Wacklig' }, { id: 'okay', label: 'Okay' },
  { id: 'sauber', label: 'Sauber' }, { id: 'perfekt', label: 'Perfekt' }];
export const FIT = [
  { id: 'muede', label: 'Müde' }, { id: 'geht', label: 'Geht so' },
  { id: 'fit', label: 'Fit' }, { id: 'topfit', label: 'Topfit' }];
export const DAY_FEELS = [
  { id: 'super', label: 'Super' }, { id: 'gut', label: 'Gut' },
  { id: 'okay', label: 'Okay' }, { id: 'zaeh', label: 'Zäh' }];
export const COLORS = [{ id: 'blau', label: 'Blau' }, { id: 'violett', label: 'Violett' }, { id: 'orange', label: 'Orange' }];
// Bedarf je Muskel: Richtwert in Sätzen pro Woche, Schätzung fürs Erhalten
export const NEEDS = [{ id: 'viel', label: 'Viel', sets: 8 }, { id: 'mittel', label: 'Mittel', sets: 5 }, { id: 'wenig', label: 'Wenig', sets: 3 }];
const NEED_DEFAULT = { Brust: 'viel', 'Oberer Rücken': 'viel', Schultern: 'mittel', Bizeps: 'mittel', Trizeps: 'mittel', Quadrizeps: 'mittel', Beinbeuger: 'mittel' };
export const needOf = (data, group) => NEEDS.find(n => n.id === (data.needs[group] ?? NEED_DEFAULT[group] ?? 'wenig'));
const FRESH_DAYS = 14; // nach so vielen Tagen ist der Balken leer

let counter = 0;
export const uid = () => Date.now().toString(36) + (counter++).toString(36) + Math.random().toString(36).slice(2, 6);

export const newData = () => ({ kind: 'gymplan', version: 1, exercises: seedExercises(), workouts: [], templates: [], color: 'blau', needs: {}, active: null });

/* ---------- Zahlen und Daten ---------- */
export function parseNum(text) {
  const s = String(text ?? '').trim().replace('−', '-').replace(',', '.');
  if (!/^[-+]?\d*\.?\d+$/.test(s)) return null;
  return Math.round(Number(s) * 100) / 100;
}
export const fmtNum = n => String(Math.round(n * 100) / 100).replace('.', ',').replace('-', '−');

const pad = n => String(n).padStart(2, '0');
export const isoDay = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayNo = iso => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
export const daysBetween = (from, to) => dayNo(to) - dayNo(from);
export function agoText(days) {
  if (days == null) return 'noch nicht geloggt';
  if (days <= 0) return 'heute';
  if (days === 1) return 'gestern';
  return `vor ${days} Tagen`;
}

export function fmtSet(ex, { w, r }) {
  const reps = ex.mode === 'zeit' ? `${r} s` : `${r}`;
  if (ex.mode === 'bw') {
    if (!w) return `${reps} Wdh.`;
    return w > 0 ? `+${fmtNum(w)} kg × ${reps}` : `${fmtNum(w)} kg Hilfe × ${reps}`;
  }
  if (!w) return ex.mode === 'zeit' ? reps : `${reps} Wdh.`;
  return `${fmtNum(w)} kg × ${reps}`;
}

/** Mehrere Sätze kurz: gleiches Gewicht wird zusammengefasst, z. B. „60 kg × 10, 9, 8“. */
export function fmtSets(ex, sets) {
  const runs = [];
  for (const s of sets) {
    if (runs.at(-1)?.w === s.w) runs.at(-1).r.push(s.r); else runs.push({ w: s.w, r: [s.r] });
  }
  return runs.map(({ w, r }) => fmtSet(ex, { w, r: r.join(', ') })).join(' · ');
}

/** Prüft die Eingabe eines Satzes; liefert { set } oder { error }. */
export function readSet(ex, wText, rText) {
  const w = String(wText ?? '').trim() === '' ? 0 : parseNum(wText);
  const r = parseNum(rText);
  if (w == null || w > 999 || w < (ex.mode === 'bw' ? -200 : 0)) return { error: 'Das Gewicht passt so nicht' };
  if (r == null || r < 1 || r > 999 || !Number.isInteger(r)) return { error: ex.mode === 'zeit' ? 'Wie viele Sekunden?' : 'Wie viele Wiederholungen?' };
  return { set: { w, r } };
}

/* ---------- Training ---------- */
/** Arbeitssätze. Aufwärmsätze (`warm`) zählen nirgends mit: nicht bei Bestwerten, Kilos, Kurven oder Muskeln. */
export const work = item => item.sets.filter(s => !s.warm);
export const warmups = item => item.sets.filter(s => s.warm);
/** Bewertungen einer Übung: je Arbeitssatz, sonst die alte Bewertung für die ganze Übung (bis 0.4). */
export function ratings(item) {
  const own = item.sets.filter(s => !s.warm && (s.feel || s.clean));
  return own.length ? own : item.feel || item.clean ? [{ feel: item.feel, clean: item.clean }] : [];
}
/** Kurzfassung, z. B. „Mittel bis Hart · Sauber“. */
export function ratingText(item) {
  const span = (list, key) => {
    const at = ratings(item).map(r => list.findIndex(x => x.id === r[key])).filter(i => i >= 0);
    if (!at.length) return '';
    const lo = list[Math.min(...at)].label, hi = list[Math.max(...at)].label;
    return lo === hi ? lo : `${lo} bis ${hi}`;
  };
  return [span(FEELS, 'feel'), span(CLEAN, 'clean')].filter(Boolean).join(' · ');
}
/** Ziel einer Übung im Training: Vorgabe der Vorlage, sonst das hinterlegte Ziel. */
export function targetOf(data, item) {
  const text = item.target || exById(data, item.exId)?.target || '';
  const m = text.match(/^\s*(\d+)\s*[×x*]\s*(.+?)\s*$/i);
  return { text, sets: m ? Number(m[1]) : null, reps: m ? m[2] : null };
}

export const exById = (data, id) => data.exercises.find(e => e.id === id);
export const byNewest = (a, b) => b.date.localeCompare(a.date) || String(b.start).localeCompare(String(a.start));

/** Alle Vorlagen: eigene zuerst, dann Gym A/B. */
export const templates = data => [...data.templates,
  ...TEMPLATES.map(t => ({ id: t.id, name: t.name, builtin: true, items: t.items.map(([exId, target]) => ({ exId, target })) }))];

/** „Kurz und gut“: bis zu vier Hauptübungen mit je zwei Sätzen, notfalls mit regelmäßigen aufgefüllt. */
export function shortItems(data) {
  const pick = tier => data.exercises.filter(e => !e.archived && e.tier === tier);
  return [...pick('haupt'), ...pick('oft')].slice(0, 4).map(e => ({ exId: e.id, target: '2 × 8–12' }));
}
const SHORT = 'Kurz und gut';
const fresh = ({ exId, target }) => ({ exId, target, sets: [], feel: null, clean: null });
/** Macht aus dem laufenden, noch leeren Training die kurze Runde. */
export function makeShort(data) { Object.assign(data.active, { name: SHORT, items: shortItems(data).map(fresh) }); }

export function saveTemplate(data, form) {
  const name = String(form.name ?? '').trim().slice(0, 40);
  if (!name) return { error: 'Wie soll das Training heißen?' };
  if (!form.items.length) return { error: 'Nimm mindestens eine Übung dazu' };
  if (templates(data).some(t => t.id !== form.id && t.name.toLowerCase() === name.toLowerCase())) return { error: 'Den Namen gibt es schon' };
  const t = { id: form.id || uid(), name, items: form.items.map(i => ({ exId: i.exId, target: String(i.target ?? '').trim().slice(0, 30) })) };
  const at = data.templates.findIndex(x => x.id === t.id);
  if (at >= 0) data.templates[at] = t; else data.templates.push(t);
  return { t };
}
/** Übungen eines Trainings als Vorlage; ohne Vorgabe zählt die Zahl der Sätze. */
export const asTemplate = w => ({ id: '', name: ['Freies Training', SHORT].includes(w.name) || TEMPLATES.some(t => t.name === w.name) ? '' : w.name,
  items: w.items.map(i => ({ exId: i.exId, target: i.target || (i.sets.length ? plSets(i.sets.length) : '') })) });
const plSets = n => (n === 1 ? '1 Satz' : `${n} Sätze`);

export function startWorkout(data, { template = null, exIds = [], now = new Date() } = {}) {
  const t = template === 'kurz' ? { name: SHORT, items: shortItems(data) } : templates(data).find(x => x.id === template);
  const items = (t ? t.items : exIds.map(exId => ({ exId, target: '' }))).map(fresh);
  data.active = {
    id: uid(), date: isoDay(now), start: now.toISOString(), end: null, name: t ? t.name : 'Freies Training',
    items: items.filter(i => { const e = exById(data, i.exId); return e && !e.archived; }), fit: null, feel: null, note: '',
  };
  return data.active;
}

/** Schließt das laufende Training ab. Übungen ohne Satz fallen still weg. */
export function finishWorkout(data, now = new Date()) {
  const { original, ...w } = data.active;
  w.items = w.items.filter(i => i.sets.length);
  if (!w.items.length) return null;
  w.end = original ? original.end : now.toISOString();
  data.workouts.push(w);
  data.workouts.sort(byNewest);
  data.active = null;
  return w;
}

/** Holt ein altes Training zum Ändern zurück. Das Original bleibt erhalten, bis gespeichert wird. */
export function editWorkout(data, id) {
  const w = data.workouts.find(x => x.id === id);
  if (!w || data.active) return false;
  data.workouts = data.workouts.filter(x => x !== w);
  data.active = { ...structuredClone(w), original: w };
  return true;
}
export function discardActive(data) {
  if (data.active?.original) { data.workouts.push(data.active.original); data.workouts.sort(byNewest); }
  data.active = null;
}

/** Letzte Male einer Übung, neueste zuerst. */
export function lastTimes(data, exId, n = Infinity) {
  const out = [];
  for (const w of [...data.workouts].sort(byNewest)) {
    const sets = w.items.filter(i => i.exId === exId);
    const done = sets.flatMap(work);
    if (done.length) out.push({ id: w.id, date: w.date, sets: done, all: sets.flatMap(i => i.sets), rating: sets.map(ratingText).filter(Boolean).join(', ') });
    if (out.length >= n) break;
  }
  return out;
}

/** Vorschlag für den nächsten Satz: Gewicht von heute, sonst vom letzten Mal. Aufwärmen nur, wenn es beim letzten Mal an dieser Stelle so war. */
export function nextDraft(data, item, warm) {
  const before = lastTimes(data, item.exId, 1)[0], all = before?.all ?? [], main = before?.sets ?? [], n = item.sets.length;
  warm ??= !!all[n]?.warm && item.sets.every(s => s.warm);
  const last = warm ? all.filter(s => s.warm) : main, mine = item.sets.filter(s => !!s.warm === warm);
  const prev = mine.at(-1), same = last[mine.length], step = exById(data, item.exId)?.step ?? 2.5;
  const half = warm && main[0]?.w > 0 && exById(data, item.exId)?.mode !== 'bw' ? Math.round(main[0].w / 2 / step) * step : 0;
  const w = warm ? same?.w ?? prev?.w ?? half : prev ? prev.w : last[0]?.w;
  const r = same?.r ?? prev?.r ?? last.at(-1)?.r ?? (warm ? 10 : parseInt(targetOf(data, item).reps, 10) || 10);
  return { w: w ? fmtNum(w) : '', r: String(r), warm, feel: null, clean: null };
}

const better = (a, b) => a.w > b.w || (a.w === b.w && a.r > b.r);
const top = sets => sets.reduce((m, s) => (!m || better(s, m) ? s : m), null);
/** Neue Bestwerte eines Trainings gegenüber allem davor. Das erste Mal zählt nicht. */
export function newBests(data, workout) {
  const before = { workouts: data.workouts.filter(w => w.id !== workout.id && byNewest(w, workout) > 0) };
  return [...new Set(workout.items.map(i => i.exId))].flatMap(exId => {
    const old = top(lastTimes(before, exId).flatMap(t => t.sets));
    const now = top(workout.items.filter(i => i.exId === exId).flatMap(work));
    return old && now && better(now, old) ? [{ exId, set: now }] : [];
  });
}

/* ---------- Geschafft ---------- */
/** Bewegtes Gewicht in kg. Körpergewicht und Zeitübungen zählen nicht mit. */
export const volume = (data, w) => w.items.reduce((sum, i) =>
  (exById(data, i.exId)?.mode === 'kg' ? sum + work(i).reduce((n, s) => n + s.w * s.r, 0) : sum), 0);

/** Was in den letzten `days` Tagen (oder insgesamt) geschafft wurde. */
export function achieved(data, days = Infinity, today = isoDay()) {
  const list = data.workouts.filter(w => daysBetween(w.date, today) < days);
  const items = list.flatMap(w => w.items).filter(i => work(i).length), rated = items.flatMap(ratings);
  const often = ids => {
    const n = {}; for (const id of ids) if (id) n[id] = (n[id] ?? 0) + 1;
    return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  };
  const bests = [...new Set(items.map(i => i.exId))].map(exId => {
    const best = top(items.filter(i => i.exId === exId).flatMap(work));
    const first = top(lastTimes(data, exId).at(-1).sets);
    return { exId, best, first: better(best, first) ? first : null };
  }).sort((a, b) => !!b.first - !!a.first);
  return {
    workouts: list.length, sets: items.reduce((n, i) => n + work(i).length, 0),
    kg: list.reduce((n, w) => n + volume(data, w), 0), bests,
    fit: often(list.map(w => w.fit)), feel: often(rated.map(r => r.feel)), clean: often(rated.map(r => r.clean)),
  };
}

/* ---------- Kurven ---------- */
/** Welche Kurven für eine Übung Sinn ergeben. */
export function curveKinds(data, ex) {
  const weighted = lastTimes(data, ex.id).some(t => t.sets.some(s => s.w));
  if (ex.mode === 'zeit') return [{ id: 'r', label: 'Sekunden', unit: 's' }];
  const reps = { id: 'r', label: 'Wiederholungen', unit: 'Wdh.' };
  if (ex.mode === 'bw') return weighted ? [reps, { id: 'w', label: 'Zusatzgewicht', unit: 'kg' }] : [reps];
  return weighted ? [{ id: 'w', label: 'Bestes Gewicht', unit: 'kg' }, { id: 'v', label: 'Bewegt pro Training', unit: 'kg' }] : [reps];
}
/** Ein Punkt je Training, älteste zuerst. */
export const curve = (data, exId, kind) => lastTimes(data, exId).reverse().map(t => ({
  date: t.date, sets: t.sets,
  y: kind === 'v' ? t.sets.reduce((n, s) => n + s.w * s.r, 0) : Math.max(...t.sets.map(s => s[kind])),
}));
/** Glatte Achsenwerte, die alle Punkte einschließen (3 bis 5 Stück). */
export function ticks(ys) {
  let lo = Math.min(...ys), hi = Math.max(...ys);
  const raw = Math.max((hi - lo) / 3, hi - lo ? 0 : Math.max(1, Math.abs(hi) * .05));
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, [1, 2, 2.5, 5, 10].map(m => m * p).find(s => s >= raw - 1e-9));
  if (lo === hi) { lo -= step; hi += step; }
  const out = [];
  for (let k = Math.floor(lo / step); k <= Math.ceil(hi / step - 1e-9); k++) out.push(Math.round(k * step * 100) / 100);
  return out;
}

/* ---------- Muster ---------- */
const mean = a => a.reduce((n, x) => n + x, 0) / a.length;
/** Unterschied zweier Gruppen; nur wenn er groß genug und größer als das übliche Auf und Ab ist. */
function gap(a, b, minN, minDiff) {
  if (a.length < minN || b.length < minN) return null;
  const spread = x => x.reduce((n, v) => n + (v - mean(x)) ** 2, 0) / (x.length - 1) / x.length;
  const diff = mean(a) - mean(b), se = Math.sqrt(spread(a) + spread(b));
  return { diff, clear: Math.abs(diff) >= minDiff && Math.abs(diff) >= 2 * se };
}
/** Leistung eines Trainings im Vergleich zu den bis zu drei Malen davor je Übung (0 = wie zuletzt). */
function performances(data) {
  const past = {}, out = new Map();
  const power = (ex, sets) => {
    if (ex?.mode === 'kg') { const s = sets.filter(x => x.w > 0); return s.length ? Math.max(...s.map(x => x.w * (1 + x.r / 30))) : null; }
    return ex?.mode === 'bw' && sets.length && sets.every(x => !x.w) ? 1 + Math.max(...sets.map(x => x.r)) / 30 : null;
  };
  for (const w of [...data.workouts].sort(byNewest).reverse()) {
    const rel = [];
    for (const i of w.items) {
      const p = power(exById(data, i.exId), work(i)); if (p == null) continue;
      const before = (past[i.exId] ??= []);
      if (before.length >= 2) rel.push(p / mean(before.slice(-3)) - 1);
      before.push(p);
    }
    if (rel.length) out.set(w, mean(rel));
  }
  return out;
}
/** Findet Zusammenhänge in den eigenen Trainings. Liefert nur, was genug Einträge stützen. */
export function patterns(data) {
  const out = [], perf = performances(data), ws = [...perf.keys()];
  const low = w => w.fit === 'muede' || w.fit === 'geht', high = w => w.fit === 'fit' || w.fit === 'topfit';
  const dates = [...new Set(data.workouts.map(w => w.date))].sort();
  const rest = w => { const i = dates.indexOf(w.date); return i > 0 ? daysBetween(dates[i - 1], w.date) : null; };
  const pair = (title, a, b, aText, bText, same) => {
    const A = ws.filter(a), B = ws.filter(b), g = gap(A.map(w => perf.get(w)), B.map(w => perf.get(w)), 4, .015);
    const basis = `aus ${A.length + B.length} Trainings`;
    if (g?.clear) {
      const [x, y] = g.diff > 0 ? [aText, bText] : [bText, aText];
      out.push({ title, text: `${x} bist du im Schnitt ${fmtNum(Math.round(Math.abs(g.diff) * 1000) / 10)} % stärker als ${y}.`, basis });
    } else if (g && same && Math.min(A.length, B.length) >= 6 && Math.abs(g.diff) < .015) out.push({ title, text: same, basis });
  };
  pair('Fitness', high, low, 'Wenn du fit startest,', 'an müden Tagen', 'Ob du müde oder fit startest, macht bei deiner Kraft bisher kaum einen Unterschied.');
  pair('Schlaf', w => w.note.includes('Gut geschlafen'), w => w.note.includes('Wenig geschlafen'), 'Nach gutem Schlaf', 'nach wenig Schlaf', 'Wenig Schlaf merkt man deiner Kraft bisher kaum an.');
  pair('Pause', w => rest(w) >= 4, w => rest(w) != null && rest(w) <= 2, 'Nach mindestens vier Tagen Pause', 'nach höchstens zwei Tagen Pause', 'Ob kurze oder längere Pause: Deine Kraft bleibt bisher gleich.');

  const tired = data.workouts.filter(w => low(w) && w.feel), nice = tired.filter(w => w.feel === 'super' || w.feel === 'gut');
  if (tired.length >= 4 && nice.length / tired.length >= .6) {
    out.push({ title: 'Müde gestartet', text: `Wenn du nicht so fit warst, wurde es trotzdem meistens gut: ${nice.length} von ${tired.length} Mal.`, basis: `aus ${tired.length} Trainings` });
  }
  const rated = data.workouts.flatMap(w => w.items).flatMap(ratings).filter(i => i.feel && i.feel !== 'zaeh' && i.clean);
  const val = l => l.map(i => (i.clean === 'sauber' || i.clean === 'perfekt' ? 1 : 0));
  const H = rated.filter(i => i.feel === 'hart' || i.feel === 'limit'), E = rated.filter(i => i.feel === 'locker' || i.feel === 'gut');
  const g = gap(val(H), val(E), 12, .15), pct = l => `${Math.round(mean(val(l)) * 100)} %`;
  if (g?.clear) out.push({ title: 'Sauberkeit', text: `Bei harten Sätzen bewertest du ${pct(H)} als sauber, bei lockeren ${pct(E)}.`, basis: `aus ${rated.length} Bewertungen` });
  return out;
}

/* ---------- Überblick ---------- */
/** Je Muskelgruppe: Tage seit Haupt-/Nebeneinsatz, Frische 0–1 und Sätze der letzten 7 Tage gegen den Richtwert (Nebenmuskeln zählen halb). */
export function groupStatus(data, today = isoDay()) {
  const st = Object.fromEntries(GROUPS.map(g => [g, { group: g, main: null, side: null, sets: 0 }]));
  const min = (a, b) => (a == null ? b : Math.min(a, b));
  for (const w of data.workouts) {
    const d = Math.max(0, daysBetween(w.date, today));
    for (const i of w.items) {
      const ex = exById(data, i.exId);
      const n = work(i).length;
      if (!ex || !n) continue;
      if (d < 7) { st[ex.main].sets += n; for (const g of ex.side) st[g].sets += n / 2; }
      st[ex.main].main = min(st[ex.main].main, d);
      for (const g of ex.side) st[g].side = min(st[g].side, d);
    }
  }
  const f = d => (d == null ? 0 : Math.max(0, 1 - d / FRESH_DAYS));
  return GROUPS.map(g => ({ ...st[g], fresh: Math.max(f(st[g].main), f(st[g].side) / 2), goal: needOf(data, g).sets, share: st[g].sets / needOf(data, g).sets }));
}
const mainAge = s => s.main ?? (s.side == null ? -1 : 1000 + s.side);
/** Gruppen, die am längsten Pause hatten, zuerst. Nie Trainiertes steht am Ende. */
export const byRest = (a, b) => {
  const na = a.main == null && a.side == null, nb = b.main == null && b.side == null;
  return na - nb || a.fresh - b.fresh || mainAge(b) - mainAge(a);
};
/** Wer gemessen am eigenen Bedarf zuletzt am wenigsten hatte, zuerst. */
export const byNeed = (a, b) => Math.min(1, a.share) - Math.min(1, b.share) || byRest(a, b);
export function exerciseStatus(data, today = isoDay()) {
  return data.exercises.filter(e => !e.archived).map(ex => {
    const last = lastTimes(data, ex.id, 1)[0];
    return { ex, days: last ? Math.max(0, daysBetween(last.date, today)) : null };
  });
}

/* ---------- Übungen ---------- */
export function saveExercise(data, form) {
  const name = String(form.name ?? '').trim();
  if (!name) return { error: 'Wie heißt die Übung?' };
  if (data.exercises.some(e => e.id !== form.id && !e.archived && e.name.toLowerCase() === name.toLowerCase())) {
    return { error: 'Die Übung gibt es schon' };
  }
  const ex = cleanExercise({ ...form, name, id: form.id || uid() });
  const at = data.exercises.findIndex(e => e.id === ex.id);
  if (at >= 0) data.exercises[at] = ex; else data.exercises.push(ex);
  return { ex };
}
/** Mit Verlauf nur ausblenden, sonst wirklich löschen. */
export function removeExercise(data, id) {
  data.templates = data.templates.map(t => ({ ...t, items: t.items.filter(i => i.exId !== id) })).filter(t => t.items.length);
  if (data.active) data.active.items = data.active.items.filter(i => i.exId !== id || i.sets.length);
  const used = [...data.workouts, data.active, data.active?.original].some(w => w?.items.some(i => i.exId === id));
  if (used) exById(data, id).archived = true;
  else data.exercises = data.exercises.filter(e => e.id !== id);
}

function cleanExercise(e) {
  const main = GROUPS.includes(e.main) ? e.main : 'Brust';
  return {
    id: String(e.id), name: String(e.name || 'Übung').slice(0, 80), main,
    side: [...new Set(Array.isArray(e.side) ? e.side : [])].filter(g => g !== main && GROUPS.includes(g)),
    tier: ['haupt', 'oft', 'katalog'].includes(e.tier) ? e.tier : 'oft',
    mode: ['kg', 'bw', 'zeit'].includes(e.mode) ? e.mode : 'kg',
    step: Number(e.step) > 0 ? Number(e.step) : 2.5,
    target: e.target === undefined ? defaultTarget(String(e.id), e.mode) : String(e.target).trim().slice(0, 30),
    note: String(e.note ?? '').slice(0, 300), ...(e.archived ? { archived: true } : {}),
  };
}

/* ---------- Sicherung ---------- */
/** Prüft und bereinigt eine Sicherung. Wirft einen Fehler mit lesbarer Meldung. */
export function readBackup(text) {
  let raw;
  try { raw = JSON.parse(text); } catch { throw new Error('Die Datei ist keine lesbare Sicherung'); }
  if (raw?.kind !== 'gymplan' || !Array.isArray(raw.exercises) || !Array.isArray(raw.workouts)) {
    throw new Error('Das ist keine Sicherung aus dieser App');
  }
  if (raw.version > 1) throw new Error('Die Sicherung stammt aus einer neueren App-Version');
  const exercises = raw.exercises.filter(e => e && e.id != null).map(cleanExercise);
  const ids = new Set(exercises.map(e => e.id));
  const feel = (list, f) => (list.some(x => x.id === f) ? f : null);
  const workout = w => {
    if (!w || !/^\d{4}-\d\d-\d\d$/.test(w.date) || !Array.isArray(w.items)) throw new Error('Ein Training in der Sicherung ist beschädigt');
    return {
      id: String(w.id ?? uid()), date: w.date, start: String(w.start ?? ''), end: w.end ? String(w.end) : null,
      name: String(w.name || 'Training'), fit: feel(FIT, w.fit), feel: feel(DAY_FEELS, w.feel), note: String(w.note ?? ''),
      items: w.items.map(i => {
        const exId = String(i.exId);
        if (!ids.has(exId)) { ids.add(exId); exercises.push(cleanExercise({ id: exId, name: 'Unbekannte Übung', tier: 'katalog' })); }
        return {
          exId, target: String(i.target ?? ''), feel: feel(FEELS, i.feel), clean: feel(CLEAN, i.clean),
          sets: (Array.isArray(i.sets) ? i.sets : []).map(s => ({ w: Number(s.w) || 0, r: Number(s.r) || 0, ...(s.warm ? { warm: true } : {}),
            ...(feel(FEELS, s.feel) ? { feel: s.feel } : {}), ...(feel(CLEAN, s.clean) ? { clean: s.clean } : {}) })).filter(s => s.r > 0),
        };
      }),
    };
  };
  const active = raw.active ? workout(raw.active) : null;
  if (active && raw.active.original) active.original = workout(raw.active.original);
  const workouts = raw.workouts.map(workout).sort(byNewest);
  const tpls = (Array.isArray(raw.templates) ? raw.templates : []).filter(t => t && Array.isArray(t.items)).map(t => ({
    id: String(t.id ?? uid()), name: String(t.name || 'Training').slice(0, 40),
    items: t.items.filter(i => ids.has(String(i?.exId))).map(i => ({ exId: String(i.exId), target: String(i.target ?? '').slice(0, 30) })),
  })).filter(t => t.items.length);
  return { kind: 'gymplan', version: 1, exercises, workouts, templates: tpls, color: COLORS.some(c => c.id === raw.color) ? raw.color : 'blau',
    needs: Object.fromEntries(GROUPS.filter(g => NEEDS.some(n => n.id === raw.needs?.[g])).map(g => [g, raw.needs[g]])), active };
}

/** Erfundene Beispieldaten für ?demo: gut zehn Wochen, damit Kurven und Muster etwas zeigen. */
export function demoData(now = new Date()) {
  const data = newData();
  const base = { klimmzuege: 0, 'rudern-eng': 55, 'rudern-breit': 50, 'schraegbank-multi': 50, butterfly: 45, ueberzuege: 25,
    'trizeps-seil': 25, 'bizeps-seil': 20, 'reverse-butterfly': 30, rdl: 60, beinpresse: 120, beinstrecker: 45, beinbeuger: 40, hyperextensions: 0, bauch: 30 };
  const fits = ['fit', 'muede', 'topfit', 'geht', 'fit', 'geht', 'fit', 'muede', 'topfit'];
  const free = ['klimmzuege', 'butterfly', 'schraegbank-multi', 'rudern-eng', 'bizeps-seil'];
  for (let n = 0; n < 18; n++) {
    const fit = fits[n % fits.length], good = fit === 'fit' || fit === 'topfit', up = Math.floor(n / 5) * 2.5;
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 2 - (17 - n) * 4 - (n % 2), 18, 5);
    const a = startWorkout(data, { template: [null, 'A', 'B'][n % 3], exIds: free, now: d });
    a.items.forEach((it, k) => {
      const w = base[it.exId] ? base[it.exId] + up : 0;
      it.sets = [10, 9, 8].map((r, j) => ({ w, r: r + (good ? 1 : -1) + (w ? 0 : Math.floor(n / 6)), feel: FEELS[Math.min(3, (n + k) % 2 + j)].id, clean: CLEAN[3 - Math.min(2, (n + k + j) % 3)].id }));
      if (w && k < 3) it.sets.unshift({ w: Math.round(w / 5) * 2.5, r: 10, warm: true });
    });
    a.fit = fit; a.feel = good ? 'super' : n % 4 === 3 ? 'okay' : 'gut'; a.note = good ? 'Gut geschlafen' : 'Wenig geschlafen';
    finishWorkout(data, new Date(+d + 62 * 6e4));
  }
  data.templates.push({ id: 'demo-tpl', name: 'Oberkörper locker', items: ['klimmzuege', 'butterfly', 'bizeps-seil'].map(exId => ({ exId, target: '3 × 8–12' })) });
  return data;
}
