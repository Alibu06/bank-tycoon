'use strict';
const test = require('node:test');
const assert = require('node:assert');
const G = require('../sim/spiel.js');
const B = require('../sim/bank.js');
const A = require('../sim/aktionen.js');
const F = require('../sim/faelle.js');
const BH = require('../sim/behoerden.js');
const T = require('../tools/testbot.js');

const bilanzOk = S => { const b = B.bilanz(S); const s = l => l.reduce((a, x) => a + x[1], 0); return Math.abs(s(b.aktiva) - s(b.passiva)) < 0.05; };
const spiel = seed => { const S = G.neuesSpiel(seed); S.pause = false; for (let i = 0; i < 50; i++) T.tag(S); return S; };
const tage = (S, n) => { for (let i = 0; i < n; i++) { T.tag(S); assert.ok(bilanzOk(S), 'Bilanz Tag ' + i); } };
const mailVon = (S, f, von) => S.mails.find(m => m.fall === f.id && m.von === von);

test('Pfändung: PDF im Anhang, Sperre + P-Konto + Erklärung -> keine Haftung, Gläubiger bekommt Geld', () => {
  const S = spiel(31); const f = F.starte(S, 'pfaendung'); assert.ok(f);
  const m = mailVon(S, f, 'x:ag'); assert.ok(m.anhBeleg && m.anhBeleg.length === 1, 'PfÜB fehlt als PDF');
  assert.ok(/Rechtspflegerin/.test(m.text) && /Neue Poststraße/.test(m.text), 'Signatur des Gerichts fehlt');
  const k = B.konto(S, f.daten.k);
  assert.ok(A.aktion(S, 'sperre_setzen', { konto: k.id, art: 'pfaendung', az: f.daten.az }).ok);
  assert.ok(A.aktion(S, 'pkonto', { konto: k.id }).ok);
  assert.ok(A.aktion(S, 'kasse', { art: 'aus', konto: k.id, betrag: k.saldo + 5000 }).fehler, 'Kasse muss gesperrt sein');
  A.aktion(S, 'mail_neu', { an: 'x:ag', betreff: `Drittschuldnererklärung ${f.daten.az}`, text: `Erklärung nach § 840 ZPO: Girokonto ${k.nr}, Guthaben ${k.saldo} €, wird als P-Konto geführt.` });
  tage(S, 40);
  assert.ok(f.daten.erklaert, 'Erklärung nicht erkannt'); assert.ok(!f.daten.verletzt, 'trotz Sperre Haftung');
  assert.ok(f.status !== 'offen');
});

test('Arrest ohne Sperre: Geld fließt ab und die Bank haftet; mit Sperre bleibt es', () => {
  const S = spiel(32); const f = F.starte(S, 'arrest'); assert.ok(f);
  tage(S, 25); assert.ok(f.daten.verletzt > 0, 'ohne Sperre müsste Geld abfließen');
  assert.ok(S.mails.some(m => m.fall === f.id && /Veräußerungsverbot/.test(m.betreff)), 'Haftungsmail fehlt');
  const S2 = spiel(32); const f2 = F.starte(S2, 'arrest'); const k2 = B.konto(S2, f2.daten.k);
  assert.ok(A.aktion(S2, 'sperre_setzen', { konto: k2.id, art: 'arrest', betrag: String(f2.daten.betrag).replace('.', ','), az: f2.daten.az }).ok);
  tage(S2, 25); assert.ok(!f2.daten.verletzt, 'mit Sperre darf nichts abfließen');
});

test('Finanzagent: Konto sperren und Rückruf trotz Sperre zurücküberweisen', () => {
  const S = spiel(33); const f = F.starte(S, 'finanzagent'); assert.ok(f); const k = B.konto(S, f.daten.k);
  assert.ok(S.gwg.some(g => g.konto === k.id && g.verdacht), 'GwG-Fall fehlt');
  assert.ok(A.aktion(S, 'sperre_setzen', { konto: k.id, art: 'voll', az: 'Recall ' + f.daten.recallRef }).ok);
  assert.ok(A.aktion(S, 'ueberweisung', { konto: k.id, name: f.daten.opfer, iban: f.daten.opferIban, betrag: '1,00' }).fehler, 'Vollsperre muss Überweisungen stoppen');
  assert.ok(A.aktion(S, 'ueberweisung', { konto: k.id, name: f.daten.opfer, iban: f.daten.opferIban, betrag: String(f.daten.rest).replace('.', ','), zweck: f.daten.recallRef, trotzSperre: true }).ok);
  tage(S, 12); assert.equal(f.daten.abgehoben || 0, 0, 'Abhebung trotz Sperre'); assert.ok(f.daten.zurueck >= f.daten.rest - 0.01);
  assert.ok(/zurück/.test(f.log.map(l => l.text).join(' ')));
});

test('Sterbefall: Nachlasssperre, Auszahlung nach Erbschein je zur Hälfte', () => {
  const S = spiel(34); const f = F.starte(S, 'sterbefall'); assert.ok(f); const k = B.konto(S, f.daten.k);
  assert.ok(A.aktion(S, 'sperre_setzen', { konto: k.id, art: 'nachlass', az: 'Sterbefall' }).ok);
  assert.ok(A.aktion(S, 'service', { art: 'kuendigen', konto: k.id }).fehler, 'Auflösung trotz Nachlass');
  let i = 0; while (!f.daten.erbschein && i++ < 20) T.tag(S); assert.ok(f.daten.erbschein, 'kein Erbschein');
  const h = Math.floor(k.saldo * 50) / 100; const rest = Math.round((k.saldo - h) * 100) / 100;
  assert.ok(A.aktion(S, 'ueberweisung', { konto: k.id, name: 'Tochter', iban: f.daten.ibanT, betrag: String(h).replace('.', ','), trotzSperre: true }).ok);
  assert.ok(A.aktion(S, 'ueberweisung', { konto: k.id, name: 'Sohn', iban: f.daten.ibanS, betrag: String(rest).replace('.', ','), trotzSperre: true }).ok);
  tage(S, 25); assert.equal(f.status, 'erledigt'); assert.ok(f.log.some(l => /ausgezahlt/.test(l.text)), f.log.map(l => l.text).join(' | '));
});

test('Sanktionsliste: echter Treffer eingefroren und gemeldet, nichts fließt ab', () => {
  let S, f; for (let s = 40; s < 60 && !(f && f.daten.echt); s++) { S = spiel(s); f = F.starte(S, 'sanktion'); }
  assert.ok(f && f.daten.echt); const k = B.konto(S, f.daten.k); const g = S.gwg.find(x => x.id === f.daten.gwg);
  assert.ok(A.aktion(S, 'sperre_setzen', { konto: k.id, art: 'sanktion', az: 'EU-Sanktionsliste' }).ok);
  assert.ok(A.aktion(S, 'gwg', { id: g.id, entscheidung: 'gemeldet' }).ok);
  const n0 = S.wertLog.length; tage(S, 8); assert.ok(!f.daten.verletzt); assert.equal(f.status, 'erledigt');
  assert.ok(S.wertLog.slice(n0).some(x => /Sanktionstreffer korrekt behandelt/.test(x.grund || '') && x.delta.aufsicht > 0), 'Sanktionsfall muss positiv gewertet werden');
});

test('Gefälschtes Ersuchen: Antwort mit Kontostand ist eine Datenpanne', () => {
  let S, f; for (let s = 60; s < 90 && !(f && f.daten.fake); s++) { S = spiel(s); f = F.starte(S, 'sta_auskunft'); }
  assert.ok(f && f.daten.fake); const p = S.buerger.find(x => x.id === f.daten.p); const k = B.giroVon(S, p.id);
  A.aktion(S, 'mail_neu', { an: 'x:sta_fake', betreff: 'Auskunft', text: `Konto ${k.nr}, Kontostand ${k.saldo} €` });
  tage(S, 6); assert.ok(f.daten.panne);
});
