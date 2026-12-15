'use strict';
const test = require('node:test');
const assert = require('node:assert');
const G = require('../sim/spiel.js');
const A = require('../sim/aktionen.js');
const FI = require('../sim/filiale.js');
const C = require('../sim/kern.js');
const K = require('../sim/kalender.js');
const B = require('../sim/bank.js');
const ZV = require('../sim/zahlungsverkehr.js');

const bis = (S, z) => { while (S.zeit < z) G.vorspulen(S, 10); };
function neuesKonto(seed) {
  for (let s = seed; s < seed + 40; s++) {
    const S = G.neuesSpiel(s); S.pause = false; S.zeit = K.tagBeginn(S.zeit) + 9 * 60 + 30;
    const v = FI.ankunft(S, 'konto'); if (!v) continue; const p = C.buerger(S, v.bid); if (p.typ === 'firma') continue;
    assert.ok(A.aktion(S, 'filiale_ansprechen', { id: v.id }).ok);
    A.aktion(S, 'kunde_anlegen', { bid: p.id, name: p.n, vorname: p.v, geb: p.geb, strasse: p.strasse, plz: p.plz, ort: p.ort, ausweis: p.ausweis });
    const ko = A.aktion(S, 'konto_eroeffnen', { bid: p.id, produkt: 'giro', gebuehr: 4.9 }); if (!ko.konto) continue;
    return { S, v, p, k: B.konto(S, ko.konto) };
  }
  throw new Error('kein Privatkunde');
}
const wechselDatum = S => { let z = K.inDiensttagen(S.zeit, 13); while (!K.istDiensttag(z)) z += K.TAG; return K.datum(z); };

test('Kontowechsel nach ZKG: Ermächtigung, Liste, Umsetzung, Gehalt kommt an', () => {
  const { S, p, k } = neuesKonto(3);
  assert.ok(A.aktion(S, 'zkg_erfassen', { konto: k.id, iban: 'DE00 1234', datum: wechselDatum(S) }).fehler, 'falsche Prüfziffer akzeptiert');
  assert.ok(/frühestens/.test(A.aktion(S, 'zkg_erfassen', { konto: k.id, iban: ZV.alt(S, p).iban, datum: K.datum(K.inDiensttagen(S.zeit, 3)) }).fehler));
  const r = A.aktion(S, 'zkg_erfassen', { konto: k.id, iban: ZV.alt(S, p).iban, datum: wechselDatum(S) }); assert.ok(r.ok, r.fehler);
  assert.ok(A.aktion(S, 'karte_giro', { konto: k.id }).ok);
  A.aktion(S, 'filiale_ende', {});
  const w = ZV.wechselVon(S, k.id);
  assert.ok(A.aktion(S, 'zkg_anfordern', { id: w.id }).ok); assert.ok(!w.spaet);
  bis(S, K.inDiensttagen(S.zeit, 6) + 17 * 60);
  assert.equal(w.status, 'liste'); assert.ok(w.liste.some(x => x.art === 'ein') && w.liste.some(x => x.art === 'ls'));
  assert.ok(S.mails.some(m => m.anhBeleg && m.anhBeleg.includes(w.listeBeleg)), 'Liste kam nicht als PDF');
  for (const x of w.liste) assert.ok(A.aktion(S, 'zkg_umsetzen', { id: w.id, item: x.id, aktion: x.gekuendigt ? 'weg' : 'ok' }).ok);
  bis(S, w.datum + 30 * K.TAG);
  assert.equal(w.status, 'fertig'); assert.ok(p.gehaltHier);
  assert.ok(k.umsaetze.some(u => u.typ === 'ein'), 'kein Geldeingang'); assert.ok(k.umsaetze.some(u => u.typ === 'ls'), 'keine Lastschrift');
  assert.ok((S.wertLog || []).some(x => /Kontowechsel sauber/.test(x.grund || x.text || '')));
  assert.ok(k.karten[0].status === 'aktiv');
});

test('Kontowechsel: falsche IBAN -> Rückfrage; gekündigter Vertrag übernommen -> Beschwerde', () => {
  const { S, p, k } = neuesKonto(21);
  const a = ZV.alt(S, p); const falsch = ZV.ibanAus(a.blz || '37050299', 123456789);
  A.aktion(S, 'zkg_erfassen', { konto: k.id, iban: falsch, datum: wechselDatum(S) }); A.aktion(S, 'filiale_ende', {});
  const w = ZV.wechselVon(S, k.id); A.aktion(S, 'zkg_anfordern', { id: w.id });
  bis(S, K.inDiensttagen(S.zeit, 6) + 17 * 60); assert.equal(w.status, 'abgelehnt');
  assert.ok(A.aktion(S, 'zkg_korrigieren', { id: w.id, iban: a.iban }).ok);
  bis(S, K.inDiensttagen(S.zeit, 6) + 17 * 60); assert.equal(w.status, 'liste');
  for (const x of w.liste) A.aktion(S, 'zkg_umsetzen', { id: w.id, item: x.id, aktion: 'ok' });
  bis(S, w.datum + 30 * K.TAG);
  if (w.liste.some(x => x.gekuendigt)) assert.ok(S.mails.some(m => m.betreff === 'Probleme nach dem Kontowechsel' && /gekündigt/.test(m.text)));
  assert.ok(w.status === 'fertig' || w.status === 'gescheitert');
});

test('Lastschriftrückgabe: 8 Wochen, unautorisiert mit Mandat -> Rückbelastung, Gläubiger sperren', () => {
  const { S, k } = neuesKonto(7); A.aktion(S, 'filiale_ende', {});
  const zv = k.zv || (k.zv = { da: [], mandate: [], ein: [], sperre: [], aktiv: true });
  const m = { id: C.nid(S), name: 'Stadtwerke Test', ci: 'DE98ZZZ09999999999', mref: 'MR1', betrag: 50, tag: 5 };
  zv.mandate.push(m);
  const alt = B.umsatz(S, k, -50, 'SEPA-LASTSCHRIFT Stadtwerke Test', 'extern', { typ: 'ls', name: m.name, ci: m.ci, mref: m.mref, mandat: m.id }); alt.z = S.zeit - 70 * K.TAG;
  assert.ok(/8 Wochen/.test(A.aktion(S, 'zv_rueckgabe', { konto: k.id, umsatz: alt.id, grund: 'autorisiert' }).fehler));
  const s0 = k.saldo; const r = A.aktion(S, 'zv_rueckgabe', { konto: k.id, umsatz: alt.id, grund: 'unautorisiert' }); assert.ok(r.ok, r.fehler);
  assert.ok(Math.abs(k.saldo - s0 - 50) < 0.01);
  bis(S, K.inDiensttagen(S.zeit, 16) + 17 * 60);
  assert.ok(k.umsaetze.some(u => u.typ === 'rueckbel'), 'keine Rückbelastung trotz Mandat');
  assert.ok(A.aktion(S, 'zv_sperren', { konto: k.id, ci: m.ci, name: m.name }).ok); assert.ok(m.gesperrt);
});

test('Dauerauftrag ändern erledigt Anliegen; Karten: girocard + Visa über PAYONE', () => {
  const { S, p, k } = neuesKonto(13);
  assert.ok(A.aktion(S, 'zv_dauerauftrag', { konto: k.id, name: 'Vermieter Test', iban: ZV.ibanAus('38070724', 4711), betrag: '800,00', tag: 1, zweck: 'Miete' }).ok);
  const d = k.zv.da[0];
  const an = ZV.anliegenNeu(S, { bid: p.id, konto: k.id, art: 'da_aendern', kanal: 'mail', wert: { da: d.id, betrag: 850, ab: K.tagBeginn(S.zeit) + 20 * K.TAG } });
  assert.ok(A.aktion(S, 'zv_dauerauftrag', { konto: k.id, id: d.id, betrag: '850,00', tag: 1, ab: K.datum(K.tagBeginn(S.zeit) + 10 * K.TAG) }).ok);
  const a = ZV.Z(S).anliegen.find(x => x.art === 'da_aendern'); assert.equal(a.status, 'erledigt');
  assert.ok(A.aktion(S, 'karte_giro', { konto: k.id }).ok);
  assert.ok(A.aktion(S, 'karte_giro', { konto: k.id }).fehler, 'zweite girocard erlaubt');
  assert.ok(/Verfügungsrahmen/.test(A.aktion(S, 'karte_visa', { konto: k.id, stufe: 'classic', limit: 9000 }).fehler));
  assert.ok(A.aktion(S, 'karte_visa', { konto: k.id, stufe: 'classic', limit: 1000 }).ok);
  A.aktion(S, 'filiale_ende', {});
  bis(S, K.inDiensttagen(S.zeit, 3) + 17 * 60);
  const visa = k.karten.find(c => c.art === 'visa'); assert.ok(['bestellt', 'aktiv', 'abgelehnt'].includes(visa.status), visa.status);
  assert.ok(S.mails.some(m => m.von === 'x:payone'), 'keine PAYONE-Mail');
  void an;
});

test('Gespräch Girokonto: Kunde versteht Karte, Kreditkarte, Kontowechsel', () => {
  const { S, v, k } = neuesKonto(3);
  const f = t => { A.aktion(S, 'filiale_fragen', { text: t }); return v.dialog[v.dialog.length - 1].text; };
  assert.ok(/Unterschrift/.test(f('Nein, Sie müssen nix unterschreiben.')));
  assert.ok(!/Wie meinen Sie/.test(f('Möchten Sie, dass ich Ihnen eine Girokarte bestelle?')));
  A.aktion(S, 'karte_giro', { konto: k.id });
  assert.ok(/schon bestellt/.test(f('Soll ich Ihnen eine Bankkarte bestellen?')));
  { const x = f('Möchten Sie auch eine Kreditkarte?'); assert.ok(!/Wie meinen Sie|Laufende Kredite|\bKredit\b/.test(x), x); }
});

test('Kurze Antworten: passende Vorgabe für die KI statt Anliegen', () => {
  const { S, v, p, k } = neuesKonto(3);
  const f = t => { const r = A.aktion(S, 'filiale_fragen', { text: t }); return { t: v.dialog[v.dialog.length - 1].text, ki: r.ki }; };
  assert.equal(v.offen, 'wechsel_was');
  A.aktion(S, 'zkg_erfassen', { konto: k.id, iban: ZV.alt(S, p).iban, datum: wechselDatum(S) });
  const a = f('richtig'); assert.ok(/Gehalt/.test(a.t), a.t);
  assert.ok(!/Wie meinen/.test(f('ok').t));
});

test('Floskeln: Abschied beendet das Gespräch, vorher erinnert der Kunde an offene Wünsche', () => {
  const { S, v, k } = neuesKonto(3);
  const f = t => { const r = A.aktion(S, 'filiale_fragen', { text: t }); return { r, t: v.dialog[v.dialog.length - 1].text }; };
  assert.ok(!/Wie meinen/.test(f('Einen Moment bitte.').t));
  const a = f('Super, dann wünsche ich Ihnen noch einen schönen Tag!');
  assert.ok(!a.r.ende && /Moment, eine Sache noch/.test(a.t), a.t);
  A.aktion(S, 'karte_giro', { konto: k.id });
  const b = f('Schönen Tag noch, tschüss!');
  assert.ok(b.r.ende && /Wiedersehen|Tschüss|alles Gute/.test(b.t), b.t); assert.equal(v.status, 'fertig');
});

test('Absage im Gespräch beendet ohne Mangel; Geschäftsbeziehung kündigen', () => {
  const S = G.neuesSpiel(5); S.pause = false; S.zeit = K.tagBeginn(S.zeit) + 9 * 60 + 30;
  const v = FI.ankunft(S, 'kredit'); A.aktion(S, 'filiale_ansprechen', { id: v.id });
  const r = A.aktion(S, 'filiale_fragen', { text: 'Leider können wir Ihnen kein Kreditangebot machen' });
  assert.ok(r.ende); assert.ok(!(v.maengel || []).includes('kein Kreditantrag angelegt'));
  const { S: S2, p, k } = neuesKonto(13); A.aktion(S2, 'filiale_ende', {});
  B.umsatz(S2, k, 500, 'Einzahlung', 'extern');
  assert.ok(A.aktion(S2, 'kunde_kuendigen', { bid: p.id, art: 'fristlos', grund: '' }).fehler);
  const x = A.aktion(S2, 'kunde_kuendigen', { bid: p.id, art: 'ordentlich', grund: '' }); assert.ok(x.ok, x.fehler);
  const AN = require('../server/bankansicht.js');
  assert.ok(!AN.kunden(S2).some(z => z.id === p.id), 'gekündigter Kunde steht noch in der Liste');
  bis(S2, S2.zeit + 65 * K.TAG);
  assert.equal(k.status, 'aufgeloest'); assert.equal(p.beziehung.status, 'beendet');
  assert.ok(A.aktion(S2, 'konto_eroeffnen', { bid: p.id, produkt: 'giro', gebuehr: 4.9 }).fehler);
});

test('„Brauchen Sie eine Girocard?“ wird als Kartenangebot verstanden', () => {
  const { S, v } = neuesKonto(3);
  A.aktion(S, 'filiale_fragen', { text: 'Brauchen Sie eine Girocard?' });
  assert.ok(!/nichts sagen|Wie meinen/.test(v.dialog[v.dialog.length - 1].text), v.dialog[v.dialog.length - 1].text);
});

test('Mitteilung der IBAN wird quittiert, nicht mit „nichts sagen“', () => {
  const S = G.neuesSpiel(5); S.pause = false; S.zeit = K.tagBeginn(S.zeit) + 9 * 60 + 30;
  const v = FI.ankunft(S, 'anlage'); A.aktion(S, 'filiale_ansprechen', { id: v.id });
  A.aktion(S, 'filiale_fragen', { text: 'Die IBAN Ihres Festgeldkontos lautet: DE19 3707 1200 0001 0000 21' });
  assert.ok(/überweise/.test(v.dialog[v.dialog.length - 1].text), v.dialog[v.dialog.length - 1].text);
});
