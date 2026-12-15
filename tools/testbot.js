'use strict';
// Testroboter: spielt Tage durch wie ein sorgfältiger Spieler. Er „schummelt“ und liest die Wahrheit
// (echte Personalien, Fälschungen), damit Tests prüfen können, dass richtige Arbeit auch als richtig zählt.
const G = require('../sim/spiel.js'), A = require('../sim/aktionen.js'), K = require('../sim/kalender.js');
const C = require('../sim/kern.js'), B = require('../sim/bank.js'), FI = require('../sim/filiale.js'), KR = require('../sim/kredit.js'), AU = require('../sim/aufsicht.js');

const ZV = require('../sim/zahlungsverkehr.js');
const log = (S, t) => { S.bot = S.bot || { log: [], fehler: [] }; S.bot.log.push(t); if (S.bot.log.length > 400) S.bot.log.shift(); };
function ak(S, typ, d) { const r = A.aktion(S, typ, d); if (r.fehler) { S.bot = S.bot || { log: [], fehler: [] }; S.bot.fehler.push(`${typ}: ${r.fehler}`); } return r; }

function filiale(S) {
  const f = FI.F(S); if (f.aktuell || !f.warte.length) return false;
  const v = FI.besuch(S, f.warte[0]); if (ak(S, 'filiale_ansprechen', { id: v.id }).fehler) return false;
  for (const k of Object.keys(v.fakten)) A.aktion(S, 'filiale_fragen', { frage: k });
  if (v.mit.length > 1) A.aktion(S, 'filiale_unterlagen', { liste: v.mit.filter(d => d !== 'bareinzahlung') });
  const p = C.buerger(S, v.bid);
  if (v.typ !== 'service' && !p.stamm) ak(S, 'kunde_anlegen', p.typ === 'firma' ? { bid: p.id, firma: p.firma, register: p.hrb, name: p.n, vorname: p.v, geb: p.geb, strasse: p.strasse, plz: p.plz, ort: p.ort, wb: `${p.v} ${p.n}`, tel: p.tel, mail: p.mail } : { bid: p.id, name: p.n, vorname: p.v, geb: p.geb, strasse: p.strasse, plz: p.plz, ort: p.ort, ausweis: p.ausweis, tel: p.tel, mail: p.mail });
  const w = v.wunsch;
  if (v.typ === 'konto') { const ko = ak(S, 'konto_eroeffnen', { bid: p.id, produkt: 'giro', gebuehr: Math.min(S.produkte.giro.gebuehr, w.maxGebuehr) }); if (ko.konto && p.typ !== 'firma') { let z = K.inDiensttagen(S.zeit, 13); ak(S, 'zkg_erfassen', { konto: ko.konto, iban: ZV.alt(S, p).iban, datum: K.datum(z) }); ak(S, 'karte_giro', { konto: ko.konto }); if (w.visa) ak(S, 'karte_visa', { konto: ko.konto, stufe: 'classic', limit: Math.max(500, Math.min(2500, Math.round((p.netto || 1000) * 0.8 / 100) * 100)) }); } }
  if (v.typ === 'anlage' && !(v.wahr && v.wahr.geldwaesche)) ak(S, 'konto_eroeffnen', { bid: p.id, produkt: w.produkt, zins: Math.max(S.produkte[w.produkt].zins, w.minZins) });
  if (['kredit', 'baufi', 'firma'].includes(v.typ)) { if (!B.giroVon(S, p.id)) ak(S, 'konto_eroeffnen', { bid: p.id, produkt: 'giro', gebuehr: 4.9 }); ak(S, 'antrag_neu', { bid: p.id, art: w.produkt, betrag: w.betrag, lz: w.lz }); }
  if (v.typ === 'service') {
    const k = B.giroVon(S, p.id);
    if (v.sub === 'bar' && k) { if (B.B(S).kasse < w.betrag) log(S, 'Kasse leer'); else ak(S, 'kasse', { art: 'aus', konto: k.id, betrag: w.betrag }); }
    if (v.sub === 'karte' && k) ak(S, 'service', { art: 'karte_sperren', konto: k.id });
    if (v.sub === 'zv') zvAnliegen(S, ZV.Z(S).anliegen.find(a => a.id === v.zvAnliegen));
    if (v.sub === 'dispo' && k) ak(S, 'service', { art: 'dispo', konto: k.id, wert: 1500 });
    if (v.sub === 'beschwerde' && k) ak(S, 'service', { art: 'gebuehr_erstatten', konto: k.id, wert: S.produkte.giro.gebuehr });
    if (v.sub === 'adresse' && k) ak(S, 'service', { art: 'adresse', konto: k.id, wert: (v.fakten.anliegen.text.match(/Adresse ist (.+?) in/) || [])[1] + '|53721 Siegburg' });
  }
  const r = ak(S, 'filiale_ende', {}); S.bot = S.bot || { log: [], fehler: [] }; S.bot.beratungen = (S.bot.beratungen || 0) + 1; if (r.maengel && r.maengel.length) S.bot.fehler.push(`Beratung ${v.typ}/${v.sub || ''}: ${r.maengel.join(', ')}`);
  return true;
}
function kredite(S) {
  for (const a of KR.A(S).filter(a => a.status === 'in_pruefung')) {
    const p = C.buerger(S, a.kunde);
    if (!a.schufa) ak(S, 'antrag_schufa', { id: a.id });
    if (KR.ansicht(S, a.id).belege.length < 2 && S.zeit - a.z < 3 * K.TAG) continue; // auf Nachreichung warten
    ak(S, 'antrag_haushalt', { id: a.id, hh: p.typ === 'firma' ? { gewinn: p.gewinn, kapitaldienst: p.schulden * 0.12 } : { netto: p.netto, miete: p.miete, leben: p.lebenshaltung, kredite: p.schulden, wert: p.objektWert || '' } });
    const vor = KR.ratingVorschlag(S, a);
    if (p.fake || vor >= 9) { ak(S, 'antrag_votum', { id: a.id, entscheidung: 'ablehnen', begruendung: p.fake ? 'Gehaltsabrechnung gefälscht: Dokumenteigenschaften zeigen Word, Netto passt nicht zum Kontoauszug.' : 'Kapitaldienstfähigkeit nicht gegeben, Haushaltsrechnung negativ.' }); continue; }
    if (S.phase >= 1 && a.betrag >= 50000 && !a.marktfolge) { if (S.zeit - a.z > 4 * K.TAG) ak(S, 'antrag_votum', { id: a.id, entscheidung: 'genehmigen', zins: S.produkte[a.art].zins, lz: a.lz, betrag: 49000, rating: vor, begruendung: 'Ohne Marktfolge nur bis 49.000 €, Kapitaldienst tragfähig.' }); continue; }
    ak(S, 'antrag_votum', { id: a.id, entscheidung: 'genehmigen', zins: Math.min(S.produkte[a.art].zins, (a.wunsch && a.wunsch.maxZins) || 99), lz: a.lz, betrag: a.betrag, rating: vor, begruendung: 'Kapitaldienst tragfähig laut Haushaltsrechnung, SCHUFA unauffällig, Belege plausibel.', sicherheit: a.art === 'baufi' ? 'Grundschuld erstrangig' : '' });
  }
  for (const k of B.B(S).kredite.filter(k => k.status === 'zugesagt')) if (k.art !== 'baufi' || k.grundschuld) ak(S, 'kredit_auszahlen', { kredit: k.id });
  for (const k of B.B(S).kredite.filter(k => k.rueckstand && B.kreditLaufend(k))) {
    if (k.rueckstand >= 2 && k.status !== 'gekuendigt') { if (!k.ratenpauseGenutzt && k.rueckstand === 2) A.aktion(S, 'kredit_mahnen', { kredit: k.id, aktion: 'ratenpause' }); else ak(S, 'kredit_mahnen', { kredit: k.id, aktion: 'kuendigen' }); }
    else if (k.status === 'gekuendigt' && !k.inkasso) ak(S, 'kredit_mahnen', { kredit: k.id, aktion: 'inkasso' });
    else if (!k.letzteMahnung || S.zeit - k.letzteMahnung > 20 * K.TAG) A.aktion(S, 'kredit_mahnen', { kredit: k.id, aktion: 'mahnung' });
  }
}
function buero(S) {
  const b = B.B(S);
  // Konditionen einmal im Monat an den Markt anpassen (Einlagen knapp unter dem EZB-Satz, Kredite mit Marge)
  const mon = K.iso(S.zeit).slice(0, 7); if (S.botKond !== mon) { S.botKond = mon; const M = require('../sim/markt.js'); const lz = S.markt.leitzins;
    const setz = (id, z) => { if (Math.abs(S.produkte[id].zins - z) > 0.04) ak(S, 'produkt', { id, zins: Math.round(z * 100) / 100 }); };
    setz('tagesgeld', Math.min(lz - 0.3, M.bester(S, 'tagesgeld') + 0.05)); setz('festgeld12', Math.min(lz - 0.1, M.bester(S, 'festgeld12') + 0.05)); setz('raten', Math.max(lz + 3.2, M.bester(S, 'raten') - 0.1)); setz('baufi', Math.max(S.markt.kapital + 0.9, M.bester(S, 'baufi'))); }
  if (b.kasse < 15000 && !S.botBargeld) { ak(S, 'bargeld', { betrag: 30000 }); S.botBargeld = S.zeit; } if (S.botBargeld && S.zeit - S.botBargeld > 2 * K.TAG) S.botBargeld = null;
  for (const x of require('../sim/eigen.js').E(S).rechnungen.filter(x => x.status === 'offen')) { if (x.fehlerArt) ak(S, 'rechnung_reklamieren', { id: x.id, text: x.fehlerArt === 'doppelt' ? 'Diese Rechnung haben wir bereits bezahlt (doppelt).' : x.fehlerArt === 'nicht_bestellt' ? 'Wir haben diesen Eintrag nie bestellt. Bitte stornieren.' : 'Der Betrag entspricht nicht dem Vertrag. Bitte korrigieren.' }); else ak(S, 'rechnung_freigeben', { id: x.id }); }
  for (const m of AU.A(S).meldungen.filter(m => ['offen', 'rueckfrage'].includes(m.status))) ak(S, 'meldung', { id: m.id, werte: Object.fromEntries(Object.entries(m.soll).map(([k, v]) => [k, String(v).replace('.', ',')])) });
  if (!AU.A(S).mvp.kapitalplanung && K.iso(S.zeit) >= '2026-01-12') {
    const kz = B.kennzahlen(S); const d = { erlaeuterung: 'Planannahmen: moderates Wachstum der Kundenkredite in Siegburg, Refinanzierung über Kundeneinlagen, keine Ausschüttung, Kapitalerhöhung 2027 durch Investor. Advers: Rezession mit doppelten Ausfallraten.'.padEnd(160, '.') };
    [[1, 1], [1.6, 0.85], [2.6, 0.8]].forEach(([g, a], i) => { const kk = Math.round(kz.kernkapital * (1 + i * 0.05)); const rwa = Math.round(kz.rwa * g * 1.5); d['kk' + i] = kk; d['rwa' + i] = rwa; d['q' + i] = (kk / rwa * 100).toFixed(2).replace('.', ','); const kka = Math.round(kk * a); d['kka' + i] = kka; d['rwaa' + i] = rwa; d['qa' + i] = (kka / rwa * 100).toFixed(2).replace('.', ','); });
    ak(S, 'kapitalplanung', d);
  }
}
function anrufe(S) { for (const a of S.anrufe.filter(x => x.status === 'klingelt' || x.status === 'aktiv')) { if (a.status === 'klingelt') A.aktion(S, 'anruf_annehmen', { id: a.id }); if (a.optionen && a.optionen.length) A.aktion(S, 'anruf_sagen', { id: a.id, text: a.optionen[0].text, opt: a.optionen[0].id }); A.aktion(S, 'anruf_beenden', { id: a.id }); } }

// Schriftliche Kreditanfragen: Unterlagen anfordern und zum Termin einladen
// Zahlungsverkehr wie ein sorgfältiger Spieler: Kontowechsel umsetzen, Anliegen richtig bearbeiten
function zvAnliegen(S, a) {
  if (!a || a.status !== 'offen') return; const k = B.konto(S, a.konto); const u = a.umsatz && k.umsaetze.find(x => x.id === a.umsatz);
  if (a.art === 'ls_zurueck' && u) ak(S, 'zv_rueckgabe', { konto: k.id, umsatz: u.id, grund: 'autorisiert' });
  if (a.art === 'ls_fremd' && u) { ak(S, 'zv_rueckgabe', { konto: k.id, umsatz: u.id, grund: 'unautorisiert' }); ak(S, 'zv_sperren', { konto: k.id, ci: u.ci, name: u.name }); }
  if (a.art === 'ls_alt' && u) ak(S, 'zv_ablehnen', { konto: k.id, umsatz: u.id, text: 'Die 8-Wochen-Frist ist abgelaufen, bitte direkt beim Gläubiger reklamieren.' });
  if (a.art === 'da_aendern') { const d = k.zv.da.find(x => x.id === a.wert.da); ak(S, 'zv_dauerauftrag', { konto: k.id, id: d.id, betrag: String(a.wert.betrag), tag: d.tag, ab: K.datum(a.wert.ab), zweck: d.zweck }); }
  if (a.art === 'da_loeschen') ak(S, 'zv_dauerauftrag', { konto: k.id, id: a.wert.da, loeschen: true });
  if (a.art === 'auszug') ak(S, 'zv_auszug', { konto: k.id, von: K.datum(S.zeit - 92 * K.TAG), bis: K.datum(S.zeit) });
}
function zv(S) {
  const Z = ZV.Z(S);
  for (const w of Z.wechsel) {
    if (w.status === 'erfasst') ak(S, 'zkg_anfordern', { id: w.id });
    if (w.status === 'liste') for (const x of w.liste) if (!x.erledigt && !x.weg) ak(S, 'zkg_umsetzen', { id: w.id, item: x.id, aktion: x.gekuendigt ? 'weg' : 'ok' });
  }
  for (const a of Z.anliegen.filter(a => a.status === 'offen' && a.kanal === 'mail')) zvAnliegen(S, a);
}
function post(S) {
  zv(S);
  for (const v of FI.F(S).liste.filter(x => x.kanal === 'mail' && x.status === 'schriftlich' && !x.botGeschrieben)) {
    const m = S.mails.find(x => x.id === v.mail); if (!m) continue; v.botGeschrieben = true;
    A.aktion(S, 'mail_antwort', { id: m.id, text: 'Guten Tag, vielen Dank für Ihre Anfrage. Bitte schicken Sie mir Ihre Gehaltsabrechnungen und Kontoauszüge. Gern können Sie auch einen Termin in der Filiale wahrnehmen, ich freue mich auf Ihren Besuch.' });
  }
}
// Ein Arbeitstag (oder freier Tag) bis Feierabend
function tag(S) {
  const start = K.tagBeginn(S.zeit);
  if (K.istDiensttag(S.zeit)) {
    while (K.tagBeginn(S.zeit) === start && K.minDesTages(S.zeit) < 17 * 60 + 30) {
      anrufe(S); while (filiale(S)) anrufe(S);
      if (K.minDesTages(S.zeit) % 60 === 0) { kredite(S); buero(S); post(S); }
      G.vorspulen(S, 1);
    }
  }
  G.feierabend(S);
}
module.exports = { tag, post, filiale, kredite, buero, anrufe };
