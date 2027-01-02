// Startdaten: Übungen mit Haupt- und Nebenmuskeln, Vorlagen Gym A/B.
export const GROUPS = ['Brust', 'Oberer Rücken', 'Unterer Rücken', 'Schultern', 'Bizeps', 'Trizeps',
  'Unterarme', 'Bauch', 'Quadrizeps', 'Beinbeuger', 'Po', 'Waden'];

// tier: haupt = Hauptübung, oft = regelmäßig, katalog = weitere Übungen
// mode: kg = Gewicht, bw = Körpergewicht (± Zusatz/Hilfe), zeit = Sekunden statt Wiederholungen
const own = (id, name, main, side, tier = 'oft', mode = 'kg') =>
  ({ id, name, main, side, tier, mode, step: 2.5, note: '' });

const OWN = [
  own('klimmzuege', 'Klimmzüge', 'Oberer Rücken', ['Bizeps', 'Unterarme'], 'haupt', 'bw'),
  own('rudern-eng', 'Rudern enger Griff', 'Oberer Rücken', ['Bizeps'], 'haupt'),
  own('schraegbank-multi', 'Schrägbankdrücken Multipresse', 'Brust', ['Schultern', 'Trizeps'], 'haupt'),
  own('butterfly', 'Butterfly Maschine', 'Brust', [], 'haupt'),
  own('rudern-breit', 'Rudern breiter Griff', 'Oberer Rücken', ['Schultern', 'Bizeps']),
  own('ueberzuege', 'Überzüge', 'Oberer Rücken', []),
  own('trizeps-seil', 'Trizepsdrücken am Seilzug', 'Trizeps', []),
  own('bizeps-seil', 'Bizepscurls am Seilzug', 'Bizeps', []),
  own('reverse-butterfly', 'Butterfly Reverse', 'Schultern', ['Oberer Rücken']),
  own('rdl', 'Rumänisches Kreuzheben', 'Beinbeuger', ['Po', 'Unterer Rücken']),
  own('beinpresse', 'Beinpresse', 'Quadrizeps', ['Po']),
  own('beinstrecker', 'Beinstrecker', 'Quadrizeps', []),
  own('beinbeuger', 'Beinbeuger Maschine', 'Beinbeuger', []),
  own('hyperextensions', 'Hyperextensions (Rückenstrecker)', 'Unterer Rücken', ['Po', 'Beinbeuger'], 'oft', 'bw'),
  own('bauch', 'Bauchübung', 'Bauch', []),
];

// Aus uebungen-entwurf.md, ohne die Übungen, die oben schon stehen.
const CATALOG = `
Bankdrücken Langhantel|Brust|Trizeps,Schultern
Schrägbankdrücken Kurzhantel|Brust|Schultern,Trizeps
Flachbankdrücken Kurzhantel|Brust|Trizeps,Schultern
Negativbankdrücken|Brust|Trizeps
Brustpresse Maschine|Brust|Trizeps,Schultern
Fliegende Kurzhantel|Brust|Schultern
Kabelzug-Crossover|Brust|Schultern
Dips (Brustfokus)|Brust|Trizeps,Schultern|bw
Liegestütze|Brust|Trizeps,Schultern,Bauch|bw
Latzug breit|Oberer Rücken|Bizeps
Latzug eng / Untergriff|Oberer Rücken|Bizeps
Langhantelrudern|Oberer Rücken|Unterer Rücken,Bizeps
Kurzhantelrudern einarmig|Oberer Rücken|Bizeps
T-Bar-Rudern|Oberer Rücken|Bizeps,Unterer Rücken
Rudermaschine (Kraft)|Oberer Rücken|Bizeps
Shrugs|Oberer Rücken|Unterarme
Kreuzheben|Unterer Rücken|Po,Beinbeuger,Oberer Rücken,Unterarme
Good Mornings|Unterer Rücken|Beinbeuger,Po
Schulterdrücken Langhantel stehend|Schultern|Trizeps,Bauch
Schulterdrücken Kurzhantel sitzend|Schultern|Trizeps
Schulterpresse Maschine|Schultern|Trizeps
Seitheben Kurzhantel|Schultern|
Seitheben Kabel|Schultern|
Frontheben|Schultern|
Face Pulls|Schultern|Oberer Rücken
Aufrechtes Rudern|Schultern|Oberer Rücken,Bizeps
Langhantelcurls|Bizeps|Unterarme
Kurzhantelcurls|Bizeps|Unterarme
Hammercurls|Bizeps|Unterarme
Scottcurls|Bizeps|
Konzentrationscurls|Bizeps|
French Press / Skull Crusher|Trizeps|
Trizepsstrecken über Kopf|Trizeps|
Enges Bankdrücken|Trizeps|Brust,Schultern
Bankdips|Trizeps|Brust|bw
Unterarmcurls|Unterarme|
Farmer's Walk|Unterarme|Oberer Rücken,Bauch|zeit
Crunches am Kabel|Bauch|
Hängendes Beinheben|Bauch|Unterarme|bw
Plank|Bauch||zeit
Ab-Wheel|Bauch||bw
Russian Twists|Bauch|
Kniebeuge Langhantel|Quadrizeps|Po,Unterer Rücken
Frontkniebeuge|Quadrizeps|Po,Bauch
Hackenschmidt|Quadrizeps|Po
Ausfallschritte|Quadrizeps|Po,Beinbeuger
Bulgarian Split Squats|Quadrizeps|Po
Goblet Squat|Quadrizeps|Po
Hip Thrust|Po|Beinbeuger
Abduktoren-Maschine|Po|
Kickbacks am Kabel|Po|Beinbeuger
Wadenheben stehend|Waden|
Wadenheben sitzend|Waden|`.trim().split('\n').map((line, i) => {
  const [name, main, side, mode] = line.split('|');
  return own(`kat-${i + 1}`, name, main, side ? side.split(',') : [], 'katalog', mode || 'kg');
});

// Ziel je Übung (Sätze × Wiederholungen), angelehnt an trainingsplan.md. Gilt, wenn keine Vorlage etwas anderes vorgibt.
const TARGETS = {
  klimmzuege: '3 × 6–10', 'rudern-eng': '3 × 8–12', 'schraegbank-multi': '3 × 6–10', butterfly: '3 × 10–15', 'rudern-breit': '3 × 8–12',
  ueberzuege: '2 × 10–15', 'trizeps-seil': '2 × 10–12', 'bizeps-seil': '2 × 10–12', 'reverse-butterfly': '2 × 12–15', rdl: '3 × 8–10',
  beinpresse: '3 × 8–12', beinstrecker: '2 × 10–15', beinbeuger: '2 × 10–12', hyperextensions: '2 × 12–15', bauch: '2 × 10–15' };
export const defaultTarget = (id, mode) => TARGETS[id] ?? (mode === 'zeit' ? '3 × 30' : '3 × 8–12');

export const seedExercises = () => structuredClone([...OWN, ...CATALOG]).map(e => ({ ...e, target: defaultTarget(e.id, e.mode) }));

// Gym A/B aus trainingsplan.md (Stand 2026-12-29). Änderungen dort hier nachziehen.
export const TEMPLATES = [
  { id: 'A', name: 'Gym A', items: [
    ['beinpresse', '3 × 8–12'], ['schraegbank-multi', '3 × 6–10'], ['klimmzuege', '3 × 6–10'], ['beinbeuger', '2 × 10–12'],
    ['rudern-eng', '2 × 8–12'], ['butterfly', '2 × 10–15'], ['bizeps-seil', '2 × 10–12'], ['hyperextensions', '2 × 12–15']] },
  { id: 'B', name: 'Gym B', items: [
    ['rdl', '3 × 8–10'], ['schraegbank-multi', '3 × 8–12'], ['rudern-breit', '3 × 8–12'], ['beinstrecker', '2 × 10–15'],
    ['ueberzuege', '2 × 10–15'], ['reverse-butterfly', '2 × 12–15'], ['trizeps-seil', '2 × 10–12'], ['bauch', '2 × 10–15']] },
];
