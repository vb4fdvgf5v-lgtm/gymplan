import { GROUPS } from './seed.js';
import * as L from './logic.js';

const VERSION = '0.5';
const params = new URLSearchParams(location.search);
const DEMO = params.has('demo');
const KEY = DEMO ? 'gym:demo4' : 'gym:data';

/* ---------- Speicher ---------- */
let data = load();
function load() {
  const text = localStorage.getItem(KEY);
  if (text) {
    try { return L.readBackup(text); } catch { localStorage.setItem(`${KEY}:defekt`, text); }
  }
  return DEMO ? L.demoData() : L.newData();
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); return true; }
  catch { toast('Speichern hat nicht geklappt. Bitte sichere deine Daten.'); return false; }
}
// In einem zweiten Tab geändert: übernehmen statt überschreiben
addEventListener('storage', e => { if (e.key === KEY && e.newValue) { data = load(); render(); } });

/* ---------- Zustand der Oberfläche ---------- */
const ui = { tab: 'home', sheets: [], open: null, past: null, draft: null, editSet: null, q: '', group: '', more: false, span: 'all', kind: null };
const $app = document.getElementById('app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const PATHS = {
  spark: 'M12 4v4M12 16v4M4 12h4M16 12h4M7 7l2 2M15 15l2 2M17 7l-2 2M9 15l-2 2',
  dumbbell: 'M7 6v12M4 9v6M17 6v12M20 9v6M7 12h10', body: 'M12 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM5 9l5 1v4l-2 7M19 9l-5 1v4l2 7M10 14h4',
  clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM12 8v4l3 2', list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', check: 'M5 12.5l4.5 4.5L19 7.5', x: 'M6 6l12 12M18 6L6 18',
  right: 'M9 5l7 7-7 7', left: 'M15 5l-7 7 7 7', down: 'M5 9l7 7 7-7', up: 'M5 15l7-7 7 7',
  edit: 'M4 20l1-4L16 5l3 3L8 19l-4 1Z', trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', swap: 'M4 8h15l-3-3M20 16H5l3 3',
  save: 'M12 4v11M7.5 11l4.5 4.5 4.5-4.5M5 20h14', open: 'M12 16V5M7.5 9L12 4.5 16.5 9M5 20h14', search: 'M11 5a6 6 0 1 0 0 12 6 6 0 0 0 0-12ZM15.5 15.5L20 20',
  star: 'M12 4l2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.5L4 9.700l5.600-.7Z', more: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4',
};
const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[n]}"/></svg>`;

let toastTimer;
function toast(text) {
  const t = document.getElementById('toast');
  t.textContent = text; t.className = 'on';
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.className = ''; }, 2600);
}
const ex = id => L.exById(data, id) ?? { id, name: 'Unbekannte Übung', main: 'Brust', side: [], mode: 'kg', step: 2.5, note: '' };
const dateText = (iso, opt = { weekday: 'short', day: 'numeric', month: 'short' }) => new Date(`${iso}T12:00`).toLocaleDateString('de-DE', opt);
const label = (list, id) => list.find(f => f.id === id)?.label ?? '';
const joinRest = (...parts) => parts.filter(Boolean).join(' · ');
const rating = i => L.ratingText(i);
const warmText = (e, i) => (L.warmups(i).length ? `Aufgewärmt: ${L.warmups(i).map(s => L.fmtSet(e, s)).join(' · ')}` : '');
const setsLine = (e, i) => (L.work(i).length ? L.fmtSets(e, L.work(i)) : 'nur aufgewärmt');
const kg = n => `${Math.round(n).toLocaleString('de-DE')} kg`;
const choices = (list, on, act, n = '') => `<div class="feels">${list.filter(f => !f.old || f.id === on).map(f =>
  `<button class="${on === f.id ? 'on' : ''}" aria-pressed="${on === f.id}" data-do="${act}" data-n="${n}" data-id="${f.id}">${f.label}</button>`).join('')}</div>`;
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const ago = iso => L.agoText(Math.max(0, L.daysBetween(iso, L.isoDay())));

/* ---------- Seiten ---------- */
const LINES = ['Alles kann, nichts muss.', 'Drei Übungen sind auch ein Training.', 'Such dir aus, worauf du Lust hast.',
  'Pause gehört dazu. Da wachsen die Muskeln.', 'Mach einfach das, was heute Spaß macht.'];

function home() {
  if (data.active) return training();
  const h = new Date().getHours();
  const last = data.workouts[0];
  const own = g => data.exercises.some(e => !e.archived && e.tier !== 'katalog' && e.main === g);
  const rested = L.groupStatus(data).filter(s => (s.main != null || s.side != null) && own(s.group)).sort(L.byRest).slice(0, 3);
  return `
    <header class="top"><h1>${h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend'}</h1>
      <button class="icon-btn" data-do="settings" aria-label="Einstellungen und Sicherung">${icon('more')}</button></header>
    <p class="muted lead">${LINES[Math.floor(Date.now() / 864e5) % LINES.length]}</p>
    <button class="hero" data-do="start"><span><b>Training starten</b><small>Übungen frei zusammenstellen</small></span>${icon('plus')}</button>
    <button class="card short" data-do="short"><span><b>Kurz und gut</b><small>${plural(L.shortItems(data).length, 'Übung', 'Übungen')}, je 2 Sätze. Für Tage mit wenig Zeit oder Energie.</small></span>${icon('right')}</button>
    <h2>Deine Trainings</h2>
    <div class="two">${L.templates(data).map(t => `<button class="card tpl" data-do="tpl" data-id="${esc(t.id)}"><b>${esc(t.name)}</b>
      <small>${esc([...new Set(t.items.map(i => ex(i.exId).main))].slice(0, 4).join(', '))}</small></button>`).join('')}
      <button class="card tpl new" data-do="new-tpl">${icon('plus')}<small>Neues Training zusammenstellen</small></button></div>
    ${rested.length ? `<h2>Gut ausgeruht</h2><div class="chips">${rested.map(s =>
      `<button class="chip" data-do="group" data-id="${s.group}">${s.group}<small>${restText(s)}</small></button>`).join('')}</div>` : ''}
    ${last ? `<h2>Zuletzt</h2>${workoutCard(last)}` : ''}`;
}
const setsText = s => (s.share >= 1 ? `${L.fmtNum(s.sets)} ${s.sets === 1 ? 'Satz' : 'Sätze'}, gut versorgt` : `${L.fmtNum(s.sets)} von etwa ${s.goal} Sätzen`);
const restText = s => (s.main != null ? L.agoText(s.main) : s.side != null ? `${L.agoText(s.side)} mitgearbeitet` : 'noch nicht geloggt');

function training() {
  const a = data.active, edit = !!a.original;
  const sets = a.items.reduce((n, i) => n + L.work(i).length, 0), any = a.items.some(i => i.sets.length);
  return `
    <header class="top"><div><h1>${esc(a.name)}</h1>
      <p class="muted small">${edit ? `${dateText(a.date)} · wird geändert` : `seit ${new Date(a.start).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr`}${sets ? ` · ${plural(sets, 'Satz', 'Sätze')}` : ''}${a.fit ? ` · ${label(L.FIT, a.fit)} gestartet` : ''}</p></div>
      <button class="icon-btn" data-do="discard" aria-label="${edit ? 'Änderungen verwerfen' : 'Training verwerfen'}">${icon('x')}</button></header>
    ${any ? '' : `<section class="card ask"><p><b>Wie fit fühlst du dich?</b> <small>Nur wenn du magst</small></p>${choices(L.FIT, a.fit, 'fit')}
      ${a.fit === 'muede' && a.name !== 'Kurz und gut' ? `<button class="btn wide" data-do="make-short">Heute lieber kurz und gut? ${plural(L.shortItems(data).length, 'Übung', 'Übungen')}, je 2 Sätze</button>` : ''}</section>`}
    ${a.items.length ? '' : '<div class="empty">Womit magst du anfangen?</div>'}
    ${a.items.map(itemCard).join('')}
    <button class="btn wide" data-do="pick">${icon('plus')}Übung dazu</button>
    ${any ? `<button class="btn primary wide" data-do="finish">${edit ? 'Änderungen speichern' : 'Training abschließen'}</button>` : ''}
    ${a.items.length ? '<button class="link" data-do="keep-tpl">Übungen als eigenes Training speichern</button>' : ''}`;
}

function itemCard(it, n) {
  const e = ex(it.exId), open = ui.open === n;
  const last = L.lastTimes(data, it.exId, 5), goal = L.targetOf(data, it), done = L.work(it).length;
  const goalText = goal.text && (goal.sets ? `Ziel ${goal.sets} × ${goal.reps}${done ? `, ${done >= goal.sets ? 'geschafft' : `${done} von ${goal.sets} Sätzen`}` : ''}` : `Ziel ${goal.text}`);
  return `<section class="card item ${open ? 'open' : ''} " id="item-${n}">
    <button class="item-head" data-do="toggle" data-n="${n}" aria-expanded="${open}">
      <span><b>${esc(e.name)}</b><small>${it.sets.length ? esc(setsLine(e, it)) : e.main}</small>${goalText ? `<small class="goal">${esc(goalText)}</small>` : ''}</span>
      ${goal.sets && done >= goal.sets && !open ? `<em>${icon('check')}</em>` : icon(open ? 'up' : 'down')}</button>
    ${open ? `<div class="item-body">
      ${e.note ? `<p class="note">${esc(e.note)}</p>` : ''}
      ${last.length ? `<button class="last" data-do="past" data-n="${n}" aria-expanded="${ui.past === n}"><span>Letzte Male<small>${ago(last[0].date)}: ${esc(L.fmtSets(e, last[0].sets))}</small></span>${icon(ui.past === n ? 'up' : 'down')}</button>
        ${ui.past === n ? `<div class="past">${last.map(t => timeRow(e, t)).join('')}</div>` : ''}` : '<p class="muted small">Heute zum ersten Mal geloggt. Nimm, was sich gut anfühlt.</p>'}
      ${it.sets.length ? `<div class="sets">${it.sets.map((s, i) => {
        const no = s.warm ? '–' : it.sets.slice(0, i + 1).filter(x => !x.warm).length;
        return `<button class="set ${ui.editSet === i ? 'on' : ''} ${s.warm ? 'warm' : ''}" data-do="edit-set" data-n="${n}" data-i="${i}" aria-label="${s.warm ? 'Aufwärmsatz' : `Satz ${no}`} ändern"><small>${no}</small><b>${esc(L.fmtSet(e, s))}</b><span>${s.warm ? 'Aufwärmen' : joinRest(label(L.FEELS, s.feel), label(L.CLEAN, s.clean))}</span></button>`;
      }).join('')}</div>` : ''}
      ${entry(it, e, n)}
      ${it.sets.length && ui.editSet == null ? `<button class="btn wide" data-do="item-done" data-n="${n}">Übung fertig</button>` : ''}
      <div class="row-links"><button data-do="ex" data-id="${esc(e.id)}">${icon('list')}Übung</button>
        ${it.sets.length ? '' : `<button data-do="swap" data-n="${n}">${icon('swap')}Tauschen</button>`}
        <button data-do="drop" data-n="${n}">${icon('trash')}Entfernen</button></div>
    </div>` : ''}</section>`;
}
function entry(it, e, n) {
  ui.draft ??= ui.editSet != null ? { warm: false, feel: null, clean: null, ...it.sets[ui.editSet], w: L.fmtNum(it.sets[ui.editSet].w), r: String(it.sets[ui.editSet].r) } : L.nextDraft(data, it);
  const field = (k, name, step) => `<div class="field"><label for="in-${k}">${name}</label><div class="stepper">
    <button data-do="step" data-k="${k}" data-by="${-step}" aria-label="${name} weniger">${icon('minus')}</button>
    <input id="in-${k}" data-draft="${k}" type="text" inputmode="${k === 'w' && e.mode !== 'bw' ? 'decimal' : k === 'r' ? 'numeric' : 'text'}" value="${esc(ui.draft[k])}" placeholder="0" autocomplete="off">
    <button data-do="step" data-k="${k}" data-by="${step}" aria-label="${name} mehr">${icon('plus')}</button></div></div>`;
  const d = ui.draft;
  return `<div class="seg kind">${[[false, 'Arbeitssatz'], [true, 'Aufwärmen']].map(([v, t]) => `<button class="${d.warm === v ? 'on' : ''}" aria-pressed="${d.warm === v}" data-do="warm" data-n="${n}" data-v="${v ? 1 : ''}">${t}</button>`).join('')}</div>
    <div class="entry">${field('w', e.mode === 'bw' ? 'Zusatz kg (− = Hilfe)' : 'Gewicht in kg', e.step)}
    ${field('r', e.mode === 'zeit' ? 'Sekunden' : 'Wiederholungen', e.mode === 'zeit' ? 5 : 1)}</div>
    ${d.warm ? '' : `<div class="rate"><p>Wie intensiv?</p>${choices(L.FEELS, d.feel, 'feel', n)}<p>Wie sauber?</p>${choices(L.CLEAN, d.clean, 'clean', n)}</div>`}
    ${ui.editSet != null
      ? `<div class="two"><button class="btn" data-do="del-set" data-n="${n}">Satz löschen</button><button class="btn primary" data-do="set" data-n="${n}">Satz ändern</button></div>`
      : `<button class="btn primary wide" data-do="set" data-n="${n}">${icon('check')}${d.warm ? 'Aufwärmsatz' : `Satz ${L.work(it).length + 1}`} speichern</button>`}`;
}
const timeRow = (e, t) => `<div class="time"><span>${dateText(t.date)}<small>${ago(t.date)}${t.rating ? `<br>${esc(t.rating)}` : ''}</small></span><b>${esc(L.fmtSets(e, t.sets))}</b></div>`;

function muscles() {
  const st = L.groupStatus(data).sort(L.byNeed);
  const seen = st.filter(s => s.main != null || s.side != null), never = st.filter(s => !seen.includes(s));
  const all = L.exerciseStatus(data);
  const logged = all.filter(s => s.days != null).sort((a, b) => b.days - a.days);
  const open = all.filter(s => s.days == null && s.ex.tier !== 'katalog');
  return `<header class="top"><h1>Muskeln</h1></header>
    <p class="muted lead">Deine letzten 7 Tage. Oben steht, was gerade am meisten Platz für Sätze hat.</p>
    ${seen.length ? `<div class="tiles">${seen.map(s => `<button class="tile" data-do="group" data-id="${s.group}"><b>${s.group}</b><span class="cnt">${setsText(s)}</span><small>${restText(s)}</small>
      <span class="bar"><i style="width:${Math.min(100, Math.round(s.share * 100))}%"></i></span></button>`).join('')}</div>
      <p class="muted small">Mitarbeit zählt halb: Beim Bankdrücken bekommt der Trizeps pro Satz einen halben. Die Richtwerte sind grob und fürs Erhalten gedacht. Tippe auf einen Muskel, um seinen zu ändern.</p>`
      : '<div class="empty">Nach deinem ersten Training siehst du hier, welche Muskeln gerade dran waren.</div>'}
    ${never.length ? `<h2>Noch nicht geloggt</h2><div class="chips">${never.map(s => `<button class="chip" data-do="group" data-id="${s.group}">${s.group}</button>`).join('')}</div>` : ''}
    ${logged.length ? `<h2>Übungen, längste Pause zuerst</h2><div class="card rows">${logged.map(exRow).join('')}</div>` : ''}
    ${logged.length && open.length ? `<h2>Übungen ohne Eintrag</h2><div class="card rows">${open.map(exRow).join('')}</div>` : ''}`;
}
const exRow = s => `<button class="row" data-do="ex" data-id="${esc(s.ex.id)}"><span>${esc(s.ex.name)}<small>${s.ex.main}</small></span><em>${s.days == null ? '' : L.agoText(s.days)}</em>${icon('right')}</button>`;

function workoutCard(w) {
  return `<button class="card wo" data-do="workout" data-id="${esc(w.id)}"><span class="wo-top"><b>${dateText(w.date)}</b><small>${ago(w.date)}</small></span>
    <span class="muted">${esc(w.items.map(i => ex(i.exId).name).join(', '))}</span>
    <small class="muted">${esc(w.name)}${w.feel ? ` · ${label(L.DAY_FEELS, w.feel)}` : ''}${w.note ? ' · mit Notiz' : ''}</small></button>`;
}
function history() {
  let month = '';
  return `<header class="top"><h1>Verlauf</h1></header>
    ${data.workouts.length ? achievedCard() : ''}
    ${data.workouts.length ? data.workouts.map(w => {
      const m = dateText(w.date, { month: 'long', year: 'numeric' });
      const head = m === month ? '' : `<h2>${m}</h2>`; month = m;
      return head + workoutCard(w);
    }).join('') : '<div class="empty">Hier sammeln sich deine Trainings.</div>'}`;
}

function achievedCard() {
  const a = L.achieved(data, { month: 30, year: 365, all: Infinity }[ui.span]);
  const mood = [a.fit && `${label(L.FIT, a.fit)} gestartet`, a.feel && `Intensität ${label(L.FEELS, a.feel)}`, a.clean && `Ausführung ${label(L.CLEAN, a.clean)}`].filter(Boolean);
  return `<section class="card won"><b class="won-t">Das hast du geschafft</b>
    <div class="seg">${[['month', '30 Tage'], ['year', '12 Monate'], ['all', 'Insgesamt']].map(([v, t]) => `<button class="${ui.span === v ? 'on' : ''}" data-do="span" data-id="${v}">${t}</button>`).join('')}</div>
    ${a.workouts ? `<div class="nums"><p><b>${a.workouts}</b><small>${a.workouts === 1 ? 'Training' : 'Trainings'}</small></p><p><b>${a.sets}</b><small>${a.sets === 1 ? 'Satz' : 'Sätze'}</small></p>${a.kg ? `<p><b>${kg(a.kg)}</b><small>bewegt</small></p>` : ''}</div>
      ${mood.length ? `<p class="muted small">Meistens: ${mood.join(', ')}</p>` : ''}
      <button class="btn wide" data-do="bests">Bestwerte und Kurven${icon('right')}</button>
      <button class="btn wide" data-do="patterns">${icon('spark')}Deine Muster</button>` : '<p class="muted">Gerade war Pause. Alles Frühere bleibt dir unter „Insgesamt“.</p>'}</section>`;
}

/** Übungsliste; für die Übersicht und zum Auswählen im Training. */
function exList(row) {
  const q = ui.q.trim().toLowerCase();
  const st = L.exerciseStatus(data).filter(s => (!ui.group || s.ex.main === ui.group || (s.ex.side.includes(ui.group) && s.ex.tier !== 'katalog')) &&
    (!q || `${s.ex.name} ${s.ex.main}`.toLowerCase().includes(q)));
  const part = (tier, title) => {
    const list = st.filter(s => s.ex.tier === tier).sort((a, b) => a.ex.name.localeCompare(b.ex.name, 'de'));
    if (!list.length) return '';
    if (tier === 'katalog' && !q && !ui.group && !ui.more) return `<button class="btn wide" data-do="more">Weitere ${list.length} Übungen zeigen</button>`;
    return `<h2>${title}</h2><div class="card rows">${list.map(row).join('')}</div>`;
  };
  return `<label class="search">${icon('search')}<input id="q" type="text" placeholder="Übung suchen" aria-label="Übung suchen" value="${esc(ui.q)}" autocomplete="off"></label>
    <div class="chips scroll"><button class="chip ${ui.group ? '' : 'on'}" data-do="filter" data-id="">Alle</button>${GROUPS.map(g => `<button class="chip ${ui.group === g ? 'on' : ''}" data-do="filter" data-id="${g}">${g}</button>`).join('')}</div>
    ${part('haupt', 'Hauptübungen')}${part('oft', 'Regelmäßig')}${part('katalog', 'Weitere')}
    ${st.length ? '' : '<div class="empty">Nichts gefunden.</div>'}
    <button class="btn wide" data-do="new-ex">${icon('plus')}Neue Übung${q ? ` „${esc(ui.q.trim())}“` : ''}</button>`;
}
const exercises = () => `<header class="top"><h1>Übungen</h1></header>${exList(exRow)}`;

/* ---------- Kurve ---------- */
let chart = null; // Punkte der gerade sichtbaren Kurve, für das Antippen
function curveCard(e) {
  const kinds = L.curveKinds(data, e), kind = kinds.find(k => k.id === ui.kind) ?? kinds[0], pts = L.curve(data, e.id, kind.id);
  chart = null;
  if (pts.length < 2) return pts.length ? '<div class="empty">Ab dem zweiten Mal siehst du hier deine Kurve.</div>' : '';
  const W = 340, H = 190, box = { l: 44, r: 14, t: 14, b: 26 }, tick = L.ticks(pts.map(p => p.y));
  const span = Math.max(1, L.daysBetween(pts[0].date, pts.at(-1).date)), lo = tick[0], hi = tick.at(-1);
  const x = (p, i) => box.l + (W - box.l - box.r) * (pts[0].date === pts.at(-1).date ? i / (pts.length - 1) : L.daysBetween(pts[0].date, p.date) / span);
  const y = v => H - box.b - (H - box.t - box.b) * (v - lo) / (hi - lo);
  const at = pts.map((p, i) => ({ x: x(p, i), y: y(p.y), title: `${L.fmtNum(p.y).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} ${kind.unit}`, text: `${dateText(p.date, { day: 'numeric', month: 'short', year: 'numeric' })} · ${L.fmtSets(e, p.sets)}` }));
  chart = { at, W };
  const end = at.at(-1), day = p => dateText(p.date, { day: 'numeric', month: 'short' });
  return `<section class="card curve">
    ${kinds.length > 1 ? `<div class="seg">${kinds.map(k => `<button class="${k === kind ? 'on' : ''}" data-do="kind" data-id="${k.id}">${k.label}</button>`).join('')}</div>` : `<b>${kind.label}, bester Satz</b>`}
    <p class="read" aria-live="polite"><b id="c-title">${esc(end.title)}</b><small id="c-text">${esc(end.text)}</small></p>
    <svg id="curve" viewBox="0 0 ${W} ${H}" tabindex="0" role="img" aria-label="${kind.label} über ${pts.length} Trainings. Alle Werte stehen darunter im Verlauf.">
      ${tick.map(t => `<line class="grid" x1="${box.l}" x2="${W - box.r}" y1="${y(t)}" y2="${y(t)}"/><text x="${box.l - 8}" y="${y(t) + 4}" text-anchor="end">${L.fmtNum(t).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}</text>`).join('')}
      <text x="${box.l}" y="${H - 6}">${day(pts[0])}</text><text x="${W - box.r}" y="${H - 6}" text-anchor="end">${day(pts.at(-1))}</text>
      <line id="c-line" class="cross" x1="${end.x}" x2="${end.x}" y1="${box.t}" y2="${H - box.b}"/>
      <polyline class="line" points="${at.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}"/>
      ${at.length <= 20 ? at.map(p => `<circle class="dot" cx="${p.x}" cy="${p.y}" r="4"/>`).join('') : ''}
      <circle id="c-dot" class="dot big" cx="${end.x}" cy="${end.y}" r="6"/></svg>
    <small>Tippe auf die Kurve, um einzelne Trainings zu sehen.</small></section>`;
}
function showPoint(i) {
  const p = chart?.at[i]; if (!p) return;
  chart.i = i;
  document.getElementById('c-title').textContent = p.title; document.getElementById('c-text').textContent = p.text;
  const l = document.getElementById('c-line'), d = document.getElementById('c-dot');
  l.setAttribute('x1', p.x); l.setAttribute('x2', p.x); d.setAttribute('cx', p.x); d.setAttribute('cy', p.y);
}
function pointAt(e) {
  const svg = e.target.closest?.('#curve'); if (!svg || !chart) return;
  const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * chart.W;
  showPoint(chart.at.reduce((m, p, i) => (Math.abs(p.x - x) < Math.abs(chart.at[m].x - x) ? i : m), 0));
}

/* ---------- Fenster ---------- */
const SHEETS = {
  pick: s => ({
    title: s.swap != null ? 'Übung tauschen' : 'Übungen wählen',
    body: exList(({ ex: e, days }) => {
      const on = (s.tpl ?? data.active)?.items.some(i => i.exId === e.id);
      return `<button class="row pick ${on ? 'on' : ''}" data-do="choose" data-id="${esc(e.id)}" aria-pressed="${!!on}"><span>${esc(e.name)}<small>${e.main}${days == null ? '' : ` · ${L.agoText(days)}`}</small></span>${icon(on ? 'check' : 'plus')}</button>`;
    }),
    foot: s.swap != null ? '' : `<button class="btn primary wide" data-do="close">${(s.tpl ?? data.active)?.items.length ? `Weiter mit ${plural((s.tpl ?? data.active).items.length, 'Übung', 'Übungen')}` : 'Zurück'}</button>`,
  }),
  tpl: s => {
    const t = L.templates(data).find(x => x.id === s.id);
    return { title: t.name, body: `<div class="card rows">${t.items.map(i => `<button class="row" data-do="ex" data-id="${esc(i.exId)}"><span>${esc(ex(i.exId).name)}<small>${esc(i.target || ex(i.exId).main)}</small></span>${icon('right')}</button>`).join('')}</div>
      <div class="${t.builtin ? '' : 'two'}">${t.builtin ? '' : `<button class="btn" data-do="del-tpl" data-id="${esc(t.id)}">${icon('trash')}Löschen</button>`}
        <button class="btn wide" data-do="edit-tpl" data-id="${esc(t.id)}">${icon('edit')}${t.builtin ? 'Als eigenes Training anpassen' : 'Ändern'}</button></div>`,
      foot: data.active ? '' : `<button class="btn primary wide" data-do="template" data-id="${esc(t.id)}">Training starten</button>` };
  },
  'tpl-form': s => ({ title: s.tpl.id ? 'Training ändern' : 'Eigenes Training', body: `
      <label class="lab" for="t-name">Name</label><input class="inp" id="t-name" data-tpl="name" value="${esc(s.tpl.name)}" maxlength="40" placeholder="Zum Beispiel Oberkörper" autocomplete="off">
      ${s.tpl.items.length ? `<div class="card rows">${s.tpl.items.map((i, n) => `<div class="tpl-row"><span><b>${esc(ex(i.exId).name)}</b>
        <input data-target="${n}" id="t-${n}" value="${esc(i.target)}" maxlength="30" placeholder="Sätze, z. B. 3 × 8–12" aria-label="Sätze für ${esc(ex(i.exId).name)}" autocomplete="off"></span>
        <button class="icon-btn" data-do="tpl-up" data-n="${n}" ${n ? '' : 'disabled'} aria-label="Nach oben">${icon('up')}</button>
        <button class="icon-btn" data-do="tpl-drop" data-n="${n}" aria-label="Entfernen">${icon('x')}</button></div>`).join('')}</div>` : ''}
      <button class="btn wide" data-do="tpl-pick">${icon('plus')}Übungen wählen</button>`,
      foot: '<button class="btn primary wide" data-do="save-tpl">Speichern</button>' }),
  patterns: () => {
    const list = L.patterns(data);
    return { title: 'Deine Muster', body: list.length
      ? `${list.map(p => `<section class="card pat"><small>${p.title}</small><p>${esc(p.text)}</p><small>${p.basis}</small></section>`).join('')}
        <p class="muted small">Stärker heißt: verglichen mit deinen letzten drei Malen bei derselben Übung. Das sind Zusammenhänge aus deinen Einträgen, keine Beweise.</p>`
      : `<div class="empty">Noch zeigt sich kein klares Muster. Das ist normal, die App meldet nur, was mehrere Trainings stützen.</div>
        <p class="muted small">Wenn du magst, hilf mit: Fitness vor dem Training, Schlaf in der Notiz und die Bewertung je Übung.</p>` };
  },
  group: s => {
    const st = L.groupStatus(data).find(x => x.group === s.id);
    const list = L.exerciseStatus(data).filter(x => x.ex.main === s.id).sort((a, b) => (a.ex.tier === 'katalog') - (b.ex.tier === 'katalog') || (b.days ?? -1) - (a.days ?? -1));
    const mine = list.filter(x => x.ex.tier !== 'katalog'), rest = list.filter(x => x.ex.tier === 'katalog');
    return { title: s.id, body: `<div class="card need"><p><b>${setsText(st)}</b><small>in den letzten 7 Tagen${st.main == null && st.side == null ? '' : `, zuletzt ${restText(st)}`}</small></p>
        <span class="bar"><i style="width:${Math.min(100, Math.round(st.share * 100))}%"></i></span>
        <p class="lab">Wie viel soll dieser Muskel bekommen?</p><div class="seg">${L.NEEDS.map(n => `<button class="${L.needOf(data, s.id) === n ? 'on' : ''}" aria-pressed="${L.needOf(data, s.id) === n}" data-do="need" data-g="${s.id}" data-id="${n.id}">${n.label}<small>etwa ${n.sets}</small></button>`).join('')}</div></div>
      ${mine.length ? `<h2>Deine Übungen</h2><div class="card rows">${mine.map(exRow).join('')}</div>` : ''}
      ${rest.length ? `<h2>Weitere Ideen</h2><div class="card rows">${rest.map(exRow).join('')}</div>` : ''}` };
  },
  ex: s => {
    const e = ex(s.id), times = L.lastTimes(data, s.id);
    const inIt = data.active?.items.some(i => i.exId === s.id);
    return { title: e.name, body: `<p class="muted">${e.main}${e.side.length ? `, dazu ${e.side.join(', ')}` : ''}${e.target ? `<br>Ziel ${esc(e.target)}` : ''}</p>
      ${e.note ? `<p class="note">${esc(e.note)}</p>` : ''}
      <div class="two"><button class="btn" data-do="edit-ex" data-id="${esc(e.id)}">${icon('edit')}Ändern</button>
        ${inIt ? '<button class="btn" disabled>Im Training</button>' : `<button class="btn primary" data-do="train-ex" data-id="${esc(e.id)}">${icon('plus')}${data.active ? 'Ins Training' : 'Damit starten'}</button>`}</div>
      ${curveCard(e)}
      <h2>Verlauf</h2>${times.length ? `<div class="card past">${times.map(t => timeRow(e, t)).join('')}</div>` : '<div class="empty">Noch kein Eintrag.</div>'}` };
  },
  form: s => {
    const f = s.form;
    const opt = (k, list) => `<div class="seg">${list.map(([v, t]) => `<button class="${f[k] === v ? 'on' : ''}" data-do="form" data-k="${k}" data-v="${v}">${t}</button>`).join('')}</div>`;
    return { title: f.id ? 'Übung ändern' : 'Neue Übung', body: `
      <label class="lab" for="f-name">Name</label><input class="inp" id="f-name" data-form="name" value="${esc(f.name)}" maxlength="80" autocomplete="off">
      <p class="lab">Hauptmuskel</p><div class="chips">${GROUPS.map(g => `<button class="chip ${f.main === g ? 'on' : ''}" data-do="form" data-k="main" data-v="${g}">${g}</button>`).join('')}</div>
      <p class="lab">Arbeitet auch mit</p><div class="chips">${GROUPS.filter(g => g !== f.main).map(g => `<button class="chip ${f.side.includes(g) ? 'on' : ''}" data-do="form-side" data-v="${g}">${g}</button>`).join('')}</div>
      <p class="lab">Gezählt wird</p>${opt('mode', [['kg', 'Gewicht'], ['bw', 'Körpergewicht'], ['zeit', 'Zeit']])}
      <label class="lab" for="f-target">Ziel, Sätze × Wiederholungen</label><input class="inp" id="f-target" data-form="target" value="${esc(f.target)}" maxlength="30" placeholder="3 × 8–12" autocomplete="off">
      <p class="lab">Schritt beim Gewicht in kg</p>${opt('step', [[1, '1'], [1.25, '1,25'], [2.5, '2,5'], [5, '5']])}
      <p class="lab">Steht unter</p>${opt('tier', [['haupt', 'Hauptübung'], ['oft', 'Regelmäßig'], ['katalog', 'Weitere']])}
      <label class="lab" for="f-note">Notiz, zum Beispiel Sitzhöhe</label><textarea class="inp" id="f-note" data-form="note" rows="2" maxlength="300">${esc(f.note)}</textarea>
      ${f.id ? `<button class="btn wide" data-do="del-ex" data-id="${esc(f.id)}">${icon('trash')}Übung entfernen</button>` : ''}`,
      foot: '<button class="btn primary wide" data-do="save-ex">Speichern</button>' };
  },
  finish: () => {
    const a = data.active;
    return { title: 'Wie war dein Training?', body: `<p class="muted">Alles freiwillig. Du kannst auch direkt speichern.</p>
      <p class="lab">Davor war ich</p>${choices(L.FIT, a.fit, 'fit')}
      <p class="lab">Das Training war</p>${choices(L.DAY_FEELS, a.feel, 'day-feel')}
      <label class="lab" for="w-note">Notiz</label><textarea class="inp" id="w-note" data-active="note" rows="3" placeholder="Wenn du magst">${esc(a.note)}</textarea>
      <div class="chips">${['Gut geschlafen', 'Wenig geschlafen', 'Direkt von der Arbeit', 'Viel Energie', 'Wenig Zeit'].map(t => `<button class="chip" data-do="note-add" data-v="${t}">${t}</button>`).join('')}</div>
      <label class="lab" for="w-date">Datum</label><input class="inp" id="w-date" data-active="date" type="date" value="${a.date}" max="${L.isoDay()}">`,
      foot: '<button class="btn primary wide" data-do="finish-save">Speichern</button>' };
  },
  done: s => {
    const w = data.workouts.find(x => x.id === s.id);
    const sets = w.items.reduce((n, i) => n + L.work(i).length, 0);
    const groups = [...new Set(w.items.map(i => ex(i.exId).main))];
    const best = L.newBests(data, w);
    const lift = L.volume(data, w);
    return { title: '', body: `<div class="done-hero">${icon('check')}<h1>Schön gemacht!</h1><p>${plural(w.items.length, 'Übung', 'Übungen')}, ${plural(sets, 'Satz', 'Sätze')}${lift ? `, ${kg(lift)} bewegt` : ''}. Jetzt darfst du dich ausruhen.</p></div>
      <h2>Trainiert</h2><div class="chips">${groups.map(g => `<span class="chip on">${g}</span>`).join('')}</div>
      ${best.length ? `<h2>Neue Bestwerte</h2><div class="card past">${best.map(b => `<div class="time"><span>${esc(ex(b.exId).name)}</span><b>${esc(L.fmtSet(ex(b.exId), b.set))}</b></div>`).join('')}</div>` : ''}
      <h2>Das hast du gemacht</h2><div class="card past">${w.items.map(i => `<div class="time"><span>${esc(ex(i.exId).name)}${rating(i) ? `<small>${rating(i)}</small>` : ''}</span><b>${esc(setsLine(ex(i.exId), i))}</b></div>`).join('')}</div>
      <button class="btn wide" data-do="export">${icon('save')}Sicherung speichern</button>`,
      foot: '<button class="btn primary wide" data-do="close">Fertig</button>' };
  },
  workout: s => {
    const w = data.workouts.find(x => x.id === s.id);
    const mins = w.end ? Math.round((new Date(w.end) - new Date(w.start)) / 6e4) : 0;
    return { title: dateText(w.date, { weekday: 'long', day: 'numeric', month: 'long' }), body: `
      <p class="muted">${esc([w.name, mins > 0 && mins < 300 ? `${mins} Minuten` : '', L.volume(data, w) ? `${kg(L.volume(data, w))} bewegt` : ''].filter(Boolean).join(' · '))}</p>
      ${w.fit || w.feel ? `<p class="muted">${[w.fit && `Davor: ${label(L.FIT, w.fit)}`, w.feel && `Training: ${label(L.DAY_FEELS, w.feel)}`].filter(Boolean).join(' · ')}</p>` : ''}
      ${w.note ? `<p class="note">${esc(w.note)}</p>` : ''}
      ${w.items.map(i => `<button class="card wo" data-do="ex" data-id="${esc(i.exId)}"><span class="wo-top"><b>${esc(ex(i.exId).name)}</b><small>${rating(i)}</small></span><span class="num">${esc(setsLine(ex(i.exId), i))}</span>${L.warmups(i).length ? `<small>${esc(warmText(ex(i.exId), i))}</small>` : ''}</button>`).join('')}
      <div class="two"><button class="btn" data-do="del-workout" data-id="${esc(w.id)}">${icon('trash')}Löschen</button><button class="btn" data-do="edit-workout" data-id="${esc(w.id)}">${icon('edit')}Ändern</button></div>
      <button class="btn wide" data-do="wo-tpl" data-id="${esc(w.id)}">${icon('save')}Als eigenes Training speichern</button>` };
  },
  bests: () => {
    const a = L.achieved(data, { month: 30, year: 365, all: Infinity }[ui.span]);
    return { title: 'Deine Bestwerte', body: `<p class="muted">${{ month: 'Aus den letzten 30 Tagen', year: 'Aus den letzten 12 Monaten', all: 'Aus allen Trainings' }[ui.span]}. Tippe auf eine Übung für die Kurve.</p>
      <div class="card past">${a.bests.map(b => { const e = ex(b.exId); return `<button class="time" data-do="ex" data-id="${esc(e.id)}"><span>${esc(e.name)}${b.first ? `<small>angefangen mit ${esc(L.fmtSet(e, b.first))}</small>` : ''}</span><b class="${b.first ? 'up' : ''}">${esc(L.fmtSet(e, b.best))}</b></button>`; }).join('')}</div>` };
  },
  settings: () => ({ title: 'Einstellungen', body: `
    <p class="lab">Farbe</p><div class="seg colors">${L.COLORS.map(c => `<button class="${data.color === c.id ? 'on' : ''}" aria-pressed="${data.color === c.id}" data-do="color" data-id="${c.id}"><i data-color="${c.id}"></i>${c.label}</button>`).join('')}</div>
    <h2>Deine Daten</h2>
    <p class="muted">Alles liegt nur auf diesem Gerät, im Speicher dieser App. Löschst du die App, ist es weg. Eine Sicherung ist eine Datei, die du zum Beispiel in iCloud Drive ablegst.</p>
    <div class="card"><b>${plural(data.workouts.length, 'Training', 'Trainings')}</b><p class="muted small">${data.exercises.filter(e => !e.archived).length} Übungen${savedAt() ? `<br>Zuletzt gesichert: ${ago(savedAt())}` : ''}</p></div>
    <button class="btn primary wide" data-do="export">${icon('save')}Sicherung speichern</button>
    <button class="btn wide" data-do="import">${icon('open')}Sicherung laden</button>
    <input type="file" id="file" accept=".json,application/json" hidden>
    <p class="muted small">Gymplan ${VERSION}${DEMO ? ', Beispieldaten' : ''}</p>` }),
  confirm: s => ({ title: s.title, body: `<p class="muted">${esc(s.text)}</p>`,
    foot: `<div class="two"><button class="btn" data-do="close">Abbrechen</button><button class="btn primary" data-do="yes">${esc(s.yes)}</button></div>` }),
};

/* ---------- Zeichnen ---------- */
const TABS = [['home', 'dumbbell', 'Training'], ['muscles', 'body', 'Muskeln'], ['history', 'clock', 'Verlauf'], ['exercises', 'list', 'Übungen']];
let lastKey = '';
function render() {
  document.documentElement.dataset.color = data.color;
  const s = ui.sheets.at(-1), key = `${ui.tab}/${ui.sheets.length}/${s?.type ?? ''}/${s?.id ?? ''}`;
  const act = document.activeElement, focus = act?.id && $app.contains(act) ? [act.id, act.selectionStart] : null;
  const y = document.querySelector('.sheet-body')?.scrollTop ?? 0;
  const chipX = document.querySelector('.scroll')?.scrollLeft ?? 0;
  const v = s && SHEETS[s.type](s);
  const page = { home, muscles, history, exercises }[ui.tab]();
  $app.innerHTML = `<main class="page" ${v ? 'inert' : ''}>${DEMO ? '<div class="demo">Beispieldaten, getrennt von deinen echten</div>' : ''}${page}</main>
    <nav class="tabs" ${v ? 'inert' : ''}>${TABS.map(([id, i, t]) => `<button class="${ui.tab === id ? 'on' : ''}" data-do="tab" data-id="${id}" ${ui.tab === id ? 'aria-current="page"' : ''}>${icon(i)}<span>${t}</span></button>`).join('')}</nav>
    ${v ? `<div class="sheet ${s.type === 'confirm' ? 'small-sheet' : ''}" role="dialog" aria-modal="true" aria-label="${esc(v.title || 'Geschafft')}"><header><button class="icon-btn" data-do="close" aria-label="Zurück">${icon('left')}</button><h3>${esc(v.title)}</h3></header>
      <div class="sheet-body">${v.body}</div>${v.foot ? `<footer>${v.foot}</footer>` : ''}</div>` : ''}`;
  document.body.classList.toggle('locked', !!v);
  if (key === lastKey) {
    const b = document.querySelector('.sheet-body'); if (b) b.scrollTop = y;
    const c = document.querySelector('.scroll'); if (c) c.scrollLeft = chipX;
    if (focus) {
      const el = document.getElementById(focus[0]); el?.focus({ preventScroll: true });
      if (focus[1] != null && el?.type === 'text') el.setSelectionRange(focus[1], focus[1]);
    }
  }
  lastKey = key;
}
const push = s => { ui.sheets.push(s); };
const askFirst = (title, text, yes, run) => push({ type: 'confirm', title, text, yes, run });
const openItem = n => { ui.open = n; ui.past = null; ui.draft = null; ui.editSet = null; };
const resetFilter = () => { ui.q = ''; ui.group = ''; ui.more = false; };
const goTraining = () => { ui.tab = 'home'; ui.sheets = []; scrollTo(0, 0); };

/* ---------- Aktionen ---------- */
const DO = {
  tab: d => { ui.tab = d.id; resetFilter(); scrollTo(0, 0); },
  close: () => { ui.sheets.pop(); },
  yes: () => { const s = ui.sheets.pop(); s.run(); },
  settings: () => push({ type: 'settings' }),
  start: () => { L.startWorkout(data); openItem(null); resetFilter(); push({ type: 'pick' }); save(); },
  template: d => { L.startWorkout(data, { template: d.id }); openItem(null); ui.sheets = []; save(); scrollTo(0, 0); },
  short: () => DO.template({ id: 'kurz' }),
  'make-short': () => { L.makeShort(data); openItem(null); save(); },
  color: d => { data.color = d.id; save(); },
  kind: d => { ui.kind = d.id; },
  patterns: () => push({ type: 'patterns' }),
  tpl: d => push({ type: 'tpl', id: d.id }),
  'new-tpl': () => push({ type: 'tpl-form', tpl: { id: '', name: '', items: [] } }),
  'keep-tpl': () => push({ type: 'tpl-form', tpl: L.asTemplate(data.active) }),
  'wo-tpl': d => push({ type: 'tpl-form', tpl: L.asTemplate(data.workouts.find(w => w.id === d.id)) }),
  'edit-tpl': d => {
    const t = structuredClone(L.templates(data).find(x => x.id === d.id));
    push({ type: 'tpl-form', tpl: t.builtin ? { id: '', name: `Mein ${t.name}`, items: t.items } : t });
  },
  'tpl-pick': () => { resetFilter(); push({ type: 'pick', tpl: ui.sheets.at(-1).tpl }); },
  'tpl-up': d => { const l = ui.sheets.at(-1).tpl.items, n = Number(d.n); l.splice(n - 1, 0, l.splice(n, 1)[0]); },
  'tpl-drop': d => { ui.sheets.at(-1).tpl.items.splice(d.n, 1); },
  'save-tpl': () => {
    const res = L.saveTemplate(data, ui.sheets.at(-1).tpl);
    if (res.error) { toast(res.error); return; }
    ui.sheets.pop(); if (save()) toast('Training gespeichert');
  },
  'del-tpl': d => askFirst('Vorlage löschen?', 'Deine schon gemachten Trainings bleiben im Verlauf.', 'Löschen', () => {
    data.templates = data.templates.filter(t => t.id !== d.id); ui.sheets = []; save();
  }),
  pick: () => { resetFilter(); push({ type: 'pick' }); },
  swap: d => { resetFilter(); ui.group = ex(data.active.items[d.n].exId).main; push({ type: 'pick', swap: Number(d.n) }); },
  choose: d => {
    const form = ui.sheets.at(-1).tpl;
    if (form) {
      const n = form.items.findIndex(i => i.exId === d.id);
      if (n < 0) form.items.push({ exId: d.id, target: '' }); else form.items.splice(n, 1);
      return;
    }
    const items = data.active.items, s = ui.sheets.at(-1), at = items.findIndex(i => i.exId === d.id);
    if (s.swap != null) {
      if (at >= 0 && at !== s.swap) { toast('Die ist heute schon dabei'); return; }
      items[s.swap].exId = d.id; ui.sheets.pop(); openItem(s.swap);
    } else if (at < 0) { items.push({ exId: d.id, target: '', sets: [], feel: null, clean: null }); if (items.length === 1) openItem(0); }
    else if (items[at].sets.length) { toast('Hier sind schon Sätze geloggt'); return; }
    else { items.splice(at, 1); openItem(null); }
    save();
  },
  toggle: d => openItem(ui.open === Number(d.n) ? null : Number(d.n)),
  past: d => { ui.past = ui.past === Number(d.n) ? null : Number(d.n); },
  step: d => {
    const now = L.parseNum(ui.draft[d.k]) ?? 0, neg = d.k === 'w' && ex(data.active.items[ui.open].exId).mode === 'bw';
    ui.draft[d.k] = L.fmtNum(Math.max(d.k === 'r' ? 1 : neg ? -200 : 0, now + Number(d.by)));
  },
  set: d => {
    const it = data.active.items[d.n], res = L.readSet(ex(it.exId), ui.draft.w, ui.draft.r);
    if (res.error) { toast(res.error); return; }
    const { warm, feel, clean } = ui.draft;
    if (warm) res.set.warm = true; else { if (feel) res.set.feel = feel; if (clean) res.set.clean = clean; }
    if (ui.editSet != null) it.sets[ui.editSet] = res.set; else it.sets.push(res.set);
    ui.editSet = null; ui.draft = null; save();
  },
  'edit-set': d => { ui.editSet = ui.editSet === Number(d.i) ? null : Number(d.i); ui.draft = null; },
  'del-set': d => { data.active.items[d.n].sets.splice(ui.editSet, 1); ui.editSet = null; ui.draft = null; save(); },
  feel: d => {
    ui.draft.feel = ui.draft.feel === d.id ? null : d.id;
  },
  clean: d => { ui.draft.clean = ui.draft.clean === d.id ? null : d.id; },
  warm: d => {
    const warm = !!d.v;
    if (ui.editSet != null) ui.draft.warm = warm;
    else if (ui.draft.warm !== warm) ui.draft = L.nextDraft(data, data.active.items[d.n], warm);
  },
  fit: d => { data.active.fit = data.active.fit === d.id ? null : d.id; save(); },
  'item-done': d => {
    // Nächste noch offene Übung aufklappen
    const next = data.active.items.findIndex((i, n) => n > d.n && !i.sets.length);
    openItem(next < 0 || data.active.original ? null : next);
    setTimeout(() => document.getElementById(`item-${ui.open ?? d.n}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  },
  span: d => { ui.span = d.id; },
  bests: () => push({ type: 'bests' }),
  drop: d => {
    const it = data.active.items[d.n];
    const run = () => { data.active.items.splice(d.n, 1); openItem(null); save(); };
    if (it.sets.length) askFirst('Übung entfernen?', `${plural(it.sets.length, 'Satz', 'Sätze')} von „${ex(it.exId).name}“ fallen dann weg.`, 'Entfernen', run); else run();
  },
  discard: () => {
    const run = () => { L.discardActive(data); openItem(null); save(); };
    if (data.active.original) askFirst('Änderungen verwerfen?', 'Das Training bleibt dann so, wie es vorher war.', 'Verwerfen', run);
    else if (data.active.items.some(i => i.sets.length)) askFirst('Training verwerfen?', 'Die Sätze von heute werden dann nicht gespeichert.', 'Verwerfen', run);
    else run();
  },
  finish: () => push({ type: 'finish' }),
  'day-feel': d => { data.active.feel = data.active.feel === d.id ? null : d.id; save(); },
  'note-add': d => { const n = data.active.note.trim(); if (!n.includes(d.v)) data.active.note = n ? `${n}, ${d.v}` : d.v; save(); },
  'finish-save': () => {
    const edit = !!data.active.original, w = L.finishWorkout(data);
    ui.sheets = []; openItem(null); save(); scrollTo(0, 0);
    if (edit) { ui.tab = 'history'; toast('Gespeichert'); } else push({ type: 'done', id: w.id });
  },
  workout: d => push({ type: 'workout', id: d.id }),
  'edit-workout': d => {
    if (!L.editWorkout(data, d.id)) { toast('Schließ erst dein laufendes Training ab'); return; }
    openItem(null); goTraining(); save();
  },
  'del-workout': d => askFirst('Training löschen?', 'Es verschwindet dann aus Verlauf und Übersicht.', 'Löschen', () => {
    data.workouts = data.workouts.filter(w => w.id !== d.id); ui.sheets = []; save();
  }),
  need: d => { data.needs[d.g] = d.id; save(); },
  group: d => push({ type: 'group', id: d.id }),
  ex: d => { ui.kind = null; push({ type: 'ex', id: d.id }); },
  'train-ex': d => {
    if (!data.active) L.startWorkout(data);
    data.active.items.push({ exId: d.id, target: '', sets: [], feel: null, clean: null });
    openItem(data.active.items.length - 1); goTraining(); save();
  },
  filter: d => { ui.group = d.id; },
  more: () => { ui.more = true; },
  'new-ex': () => push({ type: 'form', form: { id: '', name: ui.q.trim(), main: ui.group || 'Brust', side: [], tier: 'oft', mode: 'kg', step: 2.5, target: '3 × 8–12', note: '' } }),
  'edit-ex': d => push({ type: 'form', form: structuredClone(ex(d.id)) }),
  form: d => {
    const f = ui.sheets.at(-1).form; f[d.k] = d.k === 'step' ? Number(d.v) : d.v;
    if (d.k === 'main') f.side = f.side.filter(g => g !== d.v);
  },
  'form-side': d => { const f = ui.sheets.at(-1).form; f.side = f.side.includes(d.v) ? f.side.filter(g => g !== d.v) : [...f.side, d.v]; },
  'save-ex': () => {
    const res = L.saveExercise(data, ui.sheets.at(-1).form);
    if (res.error) { toast(res.error); return; }
    ui.sheets.pop(); ui.q = ''; ui.draft = null;
    if (save()) toast('Gespeichert');
  },
  'del-ex': d => askFirst('Übung entfernen?', 'Sie verschwindet aus deinen Listen. Frühere Trainings bleiben erhalten.', 'Entfernen', () => {
    L.removeExercise(data, d.id); openItem(null); ui.sheets = ui.sheets.filter(s => s.type === 'pick' || s.type === 'group'); save();
  }),
  export: exportData,
  import: () => { document.getElementById('file').click(); return false; },
};

const SAVED = `${KEY}:gesichert`;
const savedAt = () => localStorage.getItem(SAVED);
const markSaved = () => { try { localStorage.setItem(SAVED, L.isoDay()); } catch { /* nur eine Anzeige */ } render(); };
async function exportData() {
  const name = `gymplan-sicherung-${L.isoDay()}.json`;
  const file = new File([JSON.stringify(data, null, 2)], name, { type: 'application/json' });
  // Auf dem iPhone über „Teilen“ in Dateien sichern, sonst normaler Download
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); markSaved(); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  markSaved(); toast('Sicherung gespeichert');
}
async function importFile(file) {
  try {
    const next = L.readBackup(await file.text());
    askFirst('Sicherung laden?', `Sie enthält ${plural(next.workouts.length, 'Training', 'Trainings')} und ersetzt alles, was jetzt in der App ist (${plural(data.workouts.length, 'Training', 'Trainings')}).`, 'Laden', () => {
      data = next; openItem(null); ui.sheets = [];
      if (save()) toast('Sicherung geladen');
    });
  } catch (e) { toast(e.message); }
  render();
}

/* ---------- Ereignisse ---------- */
$app.addEventListener('click', e => {
  const b = e.target.closest('[data-do]');
  if (!b || b.disabled) return;
  if (DO[b.dataset.do](b.dataset) !== false) render();
});
$app.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (d.draft) ui.draft[d.draft] = t.value;
  else if (d.tpl) ui.sheets.at(-1).tpl[d.tpl] = t.value;
  else if (d.target) ui.sheets.at(-1).tpl.items[d.target].target = t.value;
  else if (d.form) ui.sheets.at(-1).form[d.form] = t.value;
  else if (d.active === 'note') { data.active.note = t.value; save(); }
  else if (d.active === 'date') { if (t.value && t.value <= L.isoDay()) { data.active.date = t.value; save(); } }
  else if (t.id === 'q') { ui.q = t.value; if (!e.isComposing) render(); }
});
$app.addEventListener('pointerdown', pointAt);
$app.addEventListener('pointermove', pointAt);
$app.addEventListener('focusin', e => { if (e.target.dataset.draft) e.target.select(); });
$app.addEventListener('change', e => { if (e.target.id === 'file' && e.target.files[0]) importFile(e.target.files[0]); });
addEventListener('keydown', e => {
  if (e.target.id === 'curve' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
    e.preventDefault(); showPoint((chart.i ?? chart.at.length - 1) + (e.key === 'ArrowLeft' ? -1 : 1));
  }
  if (e.key === 'Escape' && ui.sheets.length) { ui.sheets.pop(); render(); }
  if (e.key === 'Enter' && e.target.dataset?.draft) { DO.set({ n: ui.open }); render(); }
});

if (params.has('view') && TABS.some(t => t[0] === params.get('view'))) ui.tab = params.get('view');
render();
if (DEMO) save();
// Bittet das Gerät, die Daten bei wenig Speicherplatz nicht wegzuräumen
navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
