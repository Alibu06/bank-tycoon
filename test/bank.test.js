'use strict';
const test = require('node:test');
const assert = require('node:assert');
const G = require('../sim/spiel.js');
const B = require('../sim/bank.js');
const A = require('../sim/aktionen.js');
const AU = require('../sim/aufsicht.js');
const KR = require('../sim/kredit.js');
const T = require('../tools/testbot.js');

const summe = l => l.reduce((a, x) => a + x[1], 0);
const bilanzOk = S => { const b = B.bilanz(S); return Math.abs(summe(b.aktiva) - summe(b.passiva)) < 0.05; };

test('Neues Spiel: Start 2. Januar 2026, 1 Mio Eigenkapital, Bilanz ausgeglichen', () => {
  const S = G.neuesSpiel(1);
  assert.equal(B.B(S).kapital, 1000000);
  assert.ok(bilanzOk(S));
  assert.ok(S.faelle.some(f => f.typ === 'erlaubnis' && f.status === 'offen'), 'BaFin-Erlaubnisfall fehlt');
});

test('Testbot spielt 70 Arbeitstage: Bilanz bleibt jeden Tag ausgeglichen, Meldungen werden angenommen', () => {
  const S = G.neuesSpiel(7); S.pause = false;
  for (let i = 0; i < 70; i++) { T.tag(S); assert.ok(bilanzOk(S), 'Bilanz nach Tag ' + i); }
  const b = B.B(S);
  assert.ok(b.konten.length > 50, 'zu wenige Konten: ' + b.konten.length);
  assert.ok(b.kredite.length > 5, 'zu wenige Kredite');
  const m = AU.A(S).meldungen; assert.ok(m.length >= 4);
  assert.ok(m.filter(x => x.status === 'angenommen').length >= m.length - 3, 'Meldungen nicht angenommen');
  assert.ok(B.kennzahlen(S).quote >= 0.12, 'Kapitalquote unter 12 %');
});

test('Kapitalplanung: Validierung meldet Fehler, korrekte Planung wird angenommen', () => {
  const S = G.neuesSpiel(3);
  const leer = A.aktion(S, 'kapitalplanung', {});
  assert.ok(leer.fehler && leer.liste.length > 5);
  const kz = B.kennzahlen(S); const d = { erlaeuterung: 'x'.repeat(160) };
  for (const i of [0, 1, 2]) { const kk = kz.kernkapital, rwa = kz.rwa * (1 + i), rwaa = rwa * 1.2, kka = kk * 0.9; Object.assign(d, { ['kk' + i]: kk, ['rwa' + i]: rwa, ['q' + i]: Math.round(kk / rwa * 10000) / 100, ['kka' + i]: kka, ['rwaa' + i]: rwaa, ['qa' + i]: Math.round(kka / rwaa * 10000) / 100 }); }
  const r = A.aktion(S, 'kapitalplanung', d);
  assert.ok(r.ok, JSON.stringify(r));
  assert.ok(!S.faelle.some(f => f.typ === 'erlaubnis' && f.status === 'offen'));
});

test('Kreditvotum verlangt Begründung und Rating', () => {
  const S = G.neuesSpiel(7); S.pause = false;
  for (let i = 0; i < 5; i++) T.tag(S);
  let a = KR.A(S).find(x => x.status === 'in_pruefung');
  for (let i = 0; !a && i < 30; i++) { G.vorspulen(S, 30); T.filiale(S); a = KR.A(S).find(x => x.status === 'in_pruefung'); }
  if (!a) return; // kein offener Antrag in diesem Lauf
  assert.ok(A.aktion(S, 'antrag_votum', { id: a.id, entscheidung: 'genehmigen', begruendung: 'kurz' }).fehler);
  assert.ok(A.aktion(S, 'antrag_votum', { id: a.id, entscheidung: 'genehmigen', begruendung: 'Kapitaldienst tragfähig, Belege plausibel.' }).fehler);
});

test('GwG: Dokumentation braucht Text, Verdachtsmeldung erzeugt FIU-Bestätigung', () => {
  const S = G.neuesSpiel(2);
  S.gwg = [{ id: 9001, z: S.zeit, kunde: S.buerger[0] ? S.buerger[0].id : 1, betrag: 15000, art: 'Bareinzahlung ab 10.000 €', status: 'offen', verdacht: true }];
  if (!S.buerger[0]) S.buerger.push({ id: 1, v: 'Max', n: 'Muster' });
  assert.ok(A.aktion(S, 'gwg', { id: 9001, entscheidung: 'dokumentiert', text: 'ok' }).fehler);
  const n = S.mails.length;
  assert.ok(A.aktion(S, 'gwg', { id: 9001, entscheidung: 'gemeldet' }).ok);
  assert.ok(S.mails.length > n);
});
