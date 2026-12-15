'use strict';
const test = require('node:test');
const assert = require('node:assert');
const G = require('../sim/spiel.js');
const A = require('../sim/aktionen.js');
const DG = require('../sim/digital.js');
const K = require('../sim/kalender.js');
const T = require('../tools/testbot.js');
const AN = require('../server/ansichten.js');

test('Website: Vorlage unverändert veröffentlicht -> Beschwerden und Abmahnung, korrigiert -> keine Befunde', () => {
  const S = G.neuesSpiel(5); S.pause = false;
  assert.ok(!A.aktion(S, 'digital', { op: 'web_veroeffentlichen' }).fehler);
  for (let i = 0; i < 45; i++) T.tag(S);
  const arten = S.faelle.filter(f => f.typ === 'web_befund').map(f => f.daten.art);
  assert.ok(arten.includes('platzhalter') && arten.includes('impressum'), arten.join(','));
  assert.ok(DG.W(S).stats.length > 30);
  // Korrigierte Seite
  const e = JSON.parse(JSON.stringify(DG.W(S).entwurf));
  e.seiten[0].bloecke = [{ id: 'h', typ: 'hero', titel: 'Ihre Bank in Siegburg', text: 'Persönlich und digital.', bild: 'siegburg' }, { id: 'p', typ: 'produkte', titel: 'Produkte', auswahl: ['tagesgeld'], zins: 'bankos' }, { id: 'pr', typ: 'preise', stand: '01.01.2026' }];
  e.seiten[1].bloecke = [{ id: 'k', typ: 'kontakt', adresse: 'Kaiserstraße 12, 53721 Siegburg', tel: '02241 30871-0', mail: 'info@mkb.de' }, { id: 'o', typ: 'oeffnung', zeiten: 'Mo–Fr 9:00–12:30 und 14:00–17:00 Uhr' }];
  e.seiten[2].bloecke = [{ id: 'i', typ: 'impressum', firma: 'Milovanovic Kreditbank AG', anschrift: 'Kaiserstraße 12, 53721 Siegburg', vertreten: 'Aleksandar Milovanovic (Vorstand)', register: 'HRB 17702, Amtsgericht Siegburg', ustid: 'DE 356 118 204', aufsicht: 'BaFin, Graurheindorfer Straße 108, 53117 Bonn', kontakt: '02241 30871-0, info@mkb.de' }, { id: 'd', typ: 'datenschutz', verantwortlich: 'Milovanovic Kreditbank AG', dsb: 'extern', text: 'Wir verarbeiten personenbezogene Daten nur zur Vertragserfüllung (Art. 6 Abs. 1 lit. b DSGVO). Sie haben das Recht auf Auskunft, Berichtigung und Löschung.' }];
  assert.ok(!A.aktion(S, 'digital', { op: 'web_speichern', entwurf: e }).fehler);
  A.aktion(S, 'digital', { op: 'web_veroeffentlichen' });
  assert.deepStrictEqual(Object.keys(DG.webBefunde(S, DG.W(S).live)), []);
  e.seiten[0].bloecke[1].zins = 'manuell'; e.seiten[0].bloecke[1].manuell = { tagesgeld: '9,99' }; A.aktion(S, 'digital', { op: 'web_speichern', entwurf: e }); A.aktion(S, 'digital', { op: 'web_veroeffentlichen' });
  assert.ok(DG.webBefunde(S, DG.W(S).live).zins);
});

test('App: Tests, Release mit Stufen, Rollback, Monatswerte', () => {
  const S = G.neuesSpiel(7); S.pause = false; for (let i = 0; i < 5; i++) T.tag(S);
  S.konzern = { anteilEigen: 1, runden: [], projekte: [{ id: 1, art: 'online', wahl: 'eigen', status: 'fertig', start: S.zeit, ende: S.zeit }], einheiten: [{ id: 'e1', art: 'online', wahl: 'eigen', name: 'MKB Online & App', status: 'offen', start: S.zeit, kunden: 30000, einlagen: 0, kredite: 0, potenzial: 450000, kk: 1, zinsAufschlag: 0, personal: 0, ergebnis: [] }], online: 'live' };
  const a = DG.A(S); assert.strictEqual(a.version, '1.0.0');
  const e = JSON.parse(JSON.stringify(a.entwurf)); e.seiten.ueberweisung = e.seiten.ueberweisung.filter(b => b.typ !== 'iban'); e.sicherheit.tanAb = 100;
  assert.ok(!A.aktion(S, 'digital', { op: 'app_speichern', entwurf: e }).fehler);
  assert.ok(A.aktion(S, 'digital', { op: 'app_release', wann: K.iso(S.zeit + 2 * K.TAG) + 'T10:00' }).fehler, 'ohne Tests kein Release');
  A.aktion(S, 'digital', { op: 'app_tests' }); assert.ok(a.tests.rot.some(t => /IBAN/.test(t)));
  assert.ok(A.aktion(S, 'digital', { op: 'app_release', wann: K.iso(S.zeit + 2 * K.TAG) + 'T10:00' }).fehler, 'rote Tests blockieren');
  assert.ok(!A.aktion(S, 'digital', { op: 'app_release', wann: K.iso(S.zeit + 2 * K.TAG) + 'T10:00', stufe: '10', trotzRot: true }).fehler);
  for (let i = 0; i < 35; i++) T.tag(S);
  assert.ok(a.historie.length >= 2 && a.monate.length >= 1 && a.bewertungen.length);
  assert.ok(!A.aktion(S, 'digital', { op: 'app_rollback' }).fehler);
  assert.ok(a.live.seiten.ueberweisung.some(b => b.typ === 'iban'));
  // Lindner: Bausteine fest
  a.wahl = 'lindner'; S.konzern.projekte[0].wahl = 'lindner'; const e2 = JSON.parse(JSON.stringify(a.live)); e2.seiten.start.pop();
  assert.ok(A.aktion(S, 'digital', { op: 'app_speichern', entwurf: e2 }).fehler);
});

test('Gesendete Mails tragen die Signatur, außer sie wurde abgewählt', () => {
  const S = G.neuesSpiel(3);
  A.aktion(S, 'mail_neu', { an: 'x:presse', betreff: 'Test', text: 'Hallo' });
  A.aktion(S, 'mail_neu', { an: 'x:presse', betreff: 'Ohne', text: 'Hallo', sig: false });
  const o = AN.outlook(S); const m1 = o.find(m => m.betreff === 'Test'), m2 = o.find(m => m.betreff === 'Ohne');
  assert.ok(m1.sig && m1.sig.n); assert.strictEqual(m2.sig, null);
});
