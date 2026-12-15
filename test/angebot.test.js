'use strict';
const test = require('node:test');
const assert = require('node:assert');
const G = require('../sim/spiel.js');
const A = require('../sim/aktionen.js');
const FI = require('../sim/filiale.js');
const C = require('../sim/kern.js');
const K = require('../sim/kalender.js');
const AN = require('../server/ansichten.js');

const bis = (S, z) => { while (S.zeit < z) G.vorspulen(S, 10); };
const pz = x => String(x.toFixed(2)).replace('.', ',');
function gespraech(seed) {
  const S = G.neuesSpiel(seed); S.pause = false; S.zeit = K.tagBeginn(S.zeit) + 9 * 60 + 30;
  const v = FI.ankunft(S, 'baufi'); assert.ok(v);
  assert.ok(A.aktion(S, 'filiale_ansprechen', { id: v.id }).ok);
  A.aktion(S, 'filiale_fragen', { text: 'Ich habe mir alles notiert und komme in den nächsten Tagen mit einem Angebot auf Sie zu.' });
  assert.ok(v.zugesagt, 'Zusage nicht erkannt'); assert.ok(/warte|Nachricht|mailen/i.test(v.dialog[v.dialog.length - 1].text), v.dialog[v.dialog.length - 1].text);
  A.aktion(S, 'filiale_ende', {});
  assert.ok(v.wartetAngebot); assert.ok(!(S.wertLog || []).some(w => /kein Kreditantrag/.test(w.grund || w.text || '')));
  return { S, v, p: C.buerger(S, v.bid) };
}
function angebotSchicken(S, v, p, zins) {
  const html = `<div class="pbr"><p>Ihr Finanzierungsangebot</p><table class="pbr-kond"><tr><td>Darlehensbetrag</td><td>${v.wunsch.betrag.toLocaleString('de-DE')} €</td></tr><tr><td>Sollzins, fest für 10 Jahre</td><td>${pz(zins)} % p. a.</td></tr></table></div>`;
  const d = A.aktion(S, 'dokument', { titel: 'Angebot ' + p.n, vorlage: 'angebot', an: 'b:' + p.id, inhalt: html });
  const pdf = A.aktion(S, 'dokument_pdf', { id: d.id, name: 'Finanzierungsangebot ' + p.n });
  assert.ok(pdf.ok && pdf.id);
  assert.ok(AN.dateien(S).dateien.some(x => x.id === 'b' + pdf.id && x.typ === 'pdf'), 'PDF fehlt im Explorer');
  const r = A.aktion(S, 'mail_neu', { an: 'b:' + p.id, betreff: 'Ihr Finanzierungsangebot', text: 'Guten Tag,\n\nwie besprochen anbei unser Angebot.\n\nViele Grüße', dateien: [pdf.id] });
  const g = S.mails.find(m => m.id === r.gesendet); assert.deepEqual(g.anhBeleg, [pdf.id]); assert.ok(g.anh[0].endsWith('.pdf'));
  bis(S, S.zeit + 16 * 60);
  return S.mails.filter(m => m.von === 'b:' + p.id).pop();
}

test('Zusage im Gespräch, Angebot als PDF per Mail: guter Zins wird angenommen', () => {
  const { S, v, p } = gespraech(5);
  const aw = angebotSchicken(S, v, p, v.wunsch.maxZins - 0.3);
  assert.ok(aw && /Unterschreiben/.test(aw.text), aw && aw.text);
  assert.ok(v.angebot && !v.wartetAngebot);
  bis(S, K.inDiensttagen(S.zeit, 4) + 17 * 60);
  assert.ok(v.dialog.some(x => /wegen Ihres Angebots/.test(x.text)), 'Kunde kommt nicht zum Termin');
});

test('Zu teures Angebot: erst Verhandlung, dann verloren', () => {
  const { S, v, p } = gespraech(9);
  const aw = angebotSchicken(S, v, p, v.wunsch.maxZins + 0.4);
  assert.ok(/entgegenkommen/.test(aw.text), aw.text); assert.equal(v.status, 'fertig');
  const aw2 = angebotSchicken(S, v, p, v.wunsch.maxZins + 0.4);
  assert.ok(/zu teuer/.test(aw2.text), aw2.text); assert.equal(v.status, 'verloren');
});

test('Zusage ohne Angebot: Nachfrage, dann verloren', () => {
  const { S, v, p } = gespraech(13);
  bis(S, K.inDiensttagen(S.zeit, 14) + 12 * 60);
  assert.ok(S.mails.some(m => m.von === 'b:' + p.id && /Angebot melden/.test(m.text)), 'keine Nachfrage');
  assert.equal(v.status, 'verloren');
});
