'use strict';
const test = require('node:test');
const assert = require('node:assert');
const G = require('../sim/spiel.js');
const A = require('../sim/aktionen.js');
const FI = require('../sim/filiale.js');
const KR = require('../sim/kredit.js');
const W = require('../sim/welt.js');
const C = require('../sim/kern.js');
const K = require('../sim/kalender.js');
const BL = require('../sim/belege.js');

const bis = (S, z) => { while (S.zeit < z) G.vorspulen(S, 10); };
function baufiMitPartner(seed0) {
  for (let s = seed0; s < seed0 + 40; s++) {
    const S = G.neuesSpiel(s); S.pause = false; S.zeit = K.tagBeginn(S.zeit) + 9 * 60 + 30;
    const v = FI.anfrageSchriftlich(S, 'baufi'); const p = C.buerger(S, v.bid);
    if (p.partnerId && C.buerger(S, p.partnerId).brutto && !p.fake) return { S, v, p, q: C.buerger(S, p.partnerId) };
  }
  throw new Error('kein Fall');
}

test('Fragen nach der Partnerin gehen an die Angaben der Partnerin', () => {
  assert.deepEqual(FI.deuten('Wie viel verdient Ihre Partnerin?'), ['p_einkommen']);
  assert.deepEqual(FI.deuten('Wer ist wir?'), ['partner']);
  assert.ok(FI.deuten('Wie hoch ist Ihr Nettoeinkommen?').includes('einkommen'));
  const { S, v, p, q } = baufiMitPartner(3);
  // Gespräch in der Filiale
  FI.F(S).warte.push(v.id); v.status = 'wartet';
  assert.ok(A.aktion(S, 'filiale_ansprechen', { id: v.id }).ok);
  A.aktion(S, 'filiale_fragen', { text: 'Wie viel verdient Ihre Partnerin?' });
  const ant = v.dialog[v.dialog.length - 1].text;
  assert.ok(ant.includes(Math.round(q.netto).toLocaleString('de-DE')), ant); assert.ok(!ant.includes(Math.round(p.netto).toLocaleString('de-DE') + ' €.'), ant);
});

test('Schriftliche Anfrage: Mail kommt, Rückfrage per Mail wird mit PDF beantwortet, Mitantrag zählt', () => {
  const { S, v, p, q } = baufiMitPartner(11);
  const m = S.mails.find(x => x.von === 'b:' + p.id); assert.ok(m && /Baufinanzierung/.test(m.betreff), 'Anfrage-Mail fehlt');
  assert.equal(v.status, 'schriftlich');
  const r = A.aktion(S, 'mail_antwort', { id: m.id, text: 'Guten Tag,\n\nvielen Dank für Ihre Anfrage. Wie viel verdient Ihre Partnerin netto? Bitte schicken Sie mir die Gehaltsabrechnungen Ihrer Partnerin und Ihre Kontoauszüge der letzten drei Monate.\n\nViele Grüße' });
  assert.ok(r.gesendet);
  bis(S, S.zeit + 16 * 60);
  const aw = S.mails.find(x => x.von === 'b:' + p.id && /^AW:/.test(x.betreff)); assert.ok(aw, 'Antwort fehlt');
  assert.ok(aw.text.includes(Math.round(q.netto).toLocaleString('de-DE')), aw.text);
  assert.ok(aw.anhBeleg && aw.anhBeleg.length >= 3, 'Anhänge fehlen: ' + JSON.stringify(aw.anh));
  const gb = BL.L(S).filter(b => b.art === 'gehalt' && b.kunde === q.id); assert.equal(gb.length, 3, 'Gehaltsabrechnungen Partnerin');
  assert.ok(gb[0].inhalt.name.includes(q.v));
  // Kunde anlegen, Antrag, Mitantrag
  assert.ok(A.aktion(S, 'kunde_anlegen', { bid: p.id, name: p.n, vorname: p.v, geb: p.geb, strasse: p.strasse, plz: p.plz, ort: p.ort, ausweis: p.ausweis, staat: 'deutsch', beruf: p.beruf, pep: 'nein' }).ok !== false);
  const an = A.aktion(S, 'antrag_neu', { bid: p.id, art: 'baufi', betrag: v.wunsch.betrag, lz: 300 }); assert.ok(an.id, JSON.stringify(an));
  const akte = KR.ansicht(S, an.id); assert.ok(akte.partner && akte.partner.id === q.id); assert.ok(akte.belege.some(b => b.art === 'gehalt'));
  const pdVorher = W.wahrePD(S, p, 1500);
  assert.ok(A.aktion(S, 'antrag_mit', { id: an.id, mit: q.id }).ok);
  assert.ok(W.wahrePD(S, p, 1500) <= pdVorher);
  assert.equal(KR.ansicht(S, an.id).mitName, `${q.v} ${q.n}`);
});

test('Schriftliche Anfrage ohne Reaktion: Nachfrage, dann verloren', () => {
  const { S, v } = baufiMitPartner(21);
  bis(S, K.inDiensttagen(S.zeit, 8) + 12 * 60);
  assert.equal(v.status, 'verloren');
});
