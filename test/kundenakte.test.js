'use strict';
const test = require('node:test');
const assert = require('node:assert');
const G = require('../sim/spiel.js');
const A = require('../sim/aktionen.js');
const FI = require('../sim/filiale.js');
const C = require('../sim/kern.js');
const K = require('../sim/kalender.js');
const BA = require('../server/bankansicht.js');

function amPlatz(bedingung) {
  for (let s = 1; s < 400; s++) {
    const S = G.neuesSpiel(s); S.pause = false; S.zeit = K.tagBeginn(S.zeit) + 9 * 60 + 30;
    const v = FI.ankunft(S, 'konto'); if (!v) continue; const p = C.buerger(S, v.bid); if (p.typ === 'firma' || !bedingung(p)) continue;
    A.aktion(S, 'filiale_ansprechen', { id: v.id }); return { S, v, p };
  }
  throw new Error('niemand passend');
}
const anlegen = (S, p, x = {}) => A.aktion(S, 'kunde_anlegen', { bid: p.id, name: p.n, vorname: p.v, geb: p.geb, strasse: p.strasse, plz: p.plz, ort: p.ort, ausweis: p.ausweis, ...x });

test('Kontaktdaten: Kunde nennt Telefon und E-Mail, ohne Adresse keine Mail, falsche Adresse kommt zurück', () => {
  const { S, v, p } = amPlatz(() => true);
  A.aktion(S, 'filiale_fragen', { text: 'Unter welcher Telefonnummer erreiche ich Sie, und haben Sie eine E-Mail?' });
  const t = v.dialog[v.dialog.length - 1].text; assert.ok(t.includes(p.tel) && t.includes(p.mail), t);
  anlegen(S, p);
  assert.ok(/keine E-Mail-Adresse/.test(A.aktion(S, 'mail_neu', { an: 'b:' + p.id, betreff: 'Test', text: 'Hallo' }).fehler));
  assert.ok(/Telefonnummer/.test(A.aktion(S, 'anruf_starten', { an: 'b:' + p.id }).fehler || ''));
  assert.ok(A.aktion(S, 'kunde_kontakt', { bid: p.id, tel: p.tel, mail: 'falsch' + p.mail }).ok);
  const vorher = S.mails.length; A.aktion(S, 'mail_neu', { an: 'b:' + p.id, betreff: 'Test', text: 'Hallo' });
  assert.ok(S.mails.slice(vorher).some(m => m.von === 'x:postmaster' && /Unzustellbar/.test(m.betreff)));
  assert.ok(A.aktion(S, 'kunde_kontakt', { bid: p.id, tel: p.tel, mail: p.mail }).ok);
  const n = S.mails.length; A.aktion(S, 'mail_neu', { an: 'b:' + p.id, betreff: 'Test 2', text: 'Hallo' });
  assert.ok(!S.mails.slice(n).some(m => m.von === 'x:postmaster'));
});

test('Umzug: Ausweis zeigt alte Anschrift, Kunde sagt die neue; ohne Kontaktdaten gibt es einen Mangel', () => {
  const { S, v, p } = amPlatz(p => !!p.ausweisAdresse);
  A.aktion(S, 'filiale_fragen', { frage: 'person' });
  assert.ok(/umgezogen/.test(v.dialog[v.dialog.length - 1].text));
  const aus = require('../sim/belege.js').L(S).find(b => b.kunde === p.id && b.art === 'ausweis');
  assert.ok(aus.inhalt.adresse.includes(p.ausweisAdresse.strasse.toUpperCase().replace(/ß/g, 'SS')) || aus.inhalt.adresse.includes(p.ausweisAdresse.strasse.toUpperCase()));
  const r = anlegen(S, p, { strasse: p.ausweisAdresse.strasse, plz: p.ausweisAdresse.plz, ort: p.ausweisAdresse.ort }); assert.ok(r.ok);
  assert.ok(p.stamm.abweichungen.includes('Straße'), 'alte Anschrift aus dem Ausweis muss als Abweichung zählen');
  A.aktion(S, 'konto_eroeffnen', { bid: p.id, produkt: 'giro', gebuehr: 3 });
  const e = A.aktion(S, 'filiale_ende', {}); assert.ok((e.maengel || v.maengel).some(m => /Kontaktdaten/.test(m)), JSON.stringify(v.maengel));
});

test('Kundenakte: Historie, Hinweise, Profil aus dem Gespräch, Notiz', () => {
  const { S, v, p } = amPlatz(() => true);
  for (const q of ['anliegen', 'person', 'beruf', 'einkommen']) A.aktion(S, 'filiale_fragen', { frage: q });
  anlegen(S, p);
  A.aktion(S, 'konto_eroeffnen', { bid: p.id, produkt: 'giro', gebuehr: 3 });
  assert.ok(A.aktion(S, 'kunde_notiz', { bid: p.id, text: 'Möchte im Frühjahr über Baufinanzierung reden.' }).ok);
  const k = BA.bankos(S, { bereich: 'kunden', id: p.id }).kunde;
  assert.ok(k.profil.beruf && k.profil.netto);
  assert.ok(k.historie.some(h => h.art === 'Notiz' && /Baufinanzierung/.test(h.text)));
  assert.ok(k.historie.some(h => h.art === 'Konto'));
  assert.ok(k.hinweise.some(h => /Telefonnummer/.test(h.text)));
  assert.ok(k.legit && k.legit.nr === p.ausweis);
});
