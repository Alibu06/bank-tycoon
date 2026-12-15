'use strict';
// BankOS-Stammdaten: Kunden anlegen (Legitimation nach GwG), Konten eröffnen, Kasse, Service-Anliegen.
const K = require('./kalender.js');
const C = require('./kern.js');
const B = require('./bank.js');
const FI = require('./filiale.js');
const BL = require('./belege.js');

const fehler = t => ({ fehler: t });
const norm = s => String(s || '').toLowerCase().normalize('NFC').replace(/\s+/g, ' ').replace(/str\./g, 'straße').trim();
const aktBesuch = (S, bid) => { const f = FI.F(S); const v = f.aktuell && FI.besuch(S, f.aktuell); return v && v.bid === +bid ? v : null; };

function kundeAnlegen(S, d) {
  const p = C.buerger(S, d.bid); if (!p) return fehler('Person unbekannt. Erst im Beratungsgespräch nach dem Ausweis fragen.');
  if (p.stamm) return fehler('Kunde ist schon angelegt (Kundennummer ' + p.stamm.nr + ').');
  const pflicht = p.typ === 'firma' ? ['firma', 'register', 'name', 'vorname', 'geb', 'strasse', 'plz', 'ort', 'wb'] : ['name', 'vorname', 'geb', 'strasse', 'plz', 'ort', 'ausweis'];
  const fehlt = pflicht.filter(k => !String(d[k] || '').trim()); if (fehlt.length) return fehler('Pflichtfelder fehlen: ' + fehlt.join(', '));
  // Abgleich mit dem Ausweis (verdeckt): Tippfehler fallen später auf (Post kommt zurück, Prüfer finden es)
  const abw = [];
  if (norm(d.name) !== norm(p.n)) abw.push('Name'); if (norm(d.vorname) !== norm(p.v)) abw.push('Vorname'); if (norm(d.geb) !== norm(p.geb)) abw.push('Geburtsdatum');
  if (norm(d.strasse) !== norm(p.strasse)) abw.push('Straße'); if (String(d.plz).trim() !== p.plz || norm(d.ort) !== norm(p.ort)) abw.push('PLZ/Ort');
  if (p.typ !== 'firma' && String(d.ausweis).trim().toUpperCase() !== p.ausweis) abw.push('Ausweisnummer');
  if (p.typ === 'firma') { if (!norm(d.firma).includes(norm(p.firma).split(' ').slice(0, 2).join(' '))) abw.push('Firma'); if (String(d.register).replace(/\s/g, '').toUpperCase() !== p.hrb.replace(/\s/g, '').toUpperCase() && p.rf !== 'e.K.') abw.push('Registernummer'); }
  const ausweis = BL.L(S).filter(b => b.kunde === p.id && b.art === 'ausweis').pop();
  const legit = !!ausweis && !ausweis.abgelaufen;
  p.stamm = { nr: 2000000 + p.id, angelegt: S.zeit, name: d.name.trim(), vorname: d.vorname.trim(), geb: d.geb.trim(), strasse: d.strasse.trim(), plz: String(d.plz).trim(), ort: d.ort.trim(), ausweis: String(d.ausweis || '').trim().toUpperCase(), firma: d.firma || null, register: d.register || null, wb: d.wb || null, tel: d.tel || '', mail: d.mail || '', legitimiert: legit, legitAm: legit ? S.zeit : null, abweichungen: abw, beruf: d.beruf || '', pep: !!d.pep };
  p.kunde = true; p.bekannt = true;
  S.stat = S.stat || {}; S.stat.neukunden = (S.stat.neukunden || 0) + 1;
  return { ok: true, nr: p.stamm.nr, hinweis: !ausweis ? 'Kein Ausweis vorgelegt: Legitimation fehlt (GwG).' : ausweis.abgelaufen ? 'Achtung: Der vorgelegte Ausweis ist abgelaufen. Legitimation ungültig.' : null };
}

function kontoEroeffnen(S, { bid, produkt, zins, gebuehr, dispo }) {
  const p = C.buerger(S, bid); if (!p || !p.stamm) return fehler('Erst den Kunden in BankOS anlegen.');
  const pr = S.produkte[produkt]; if (!pr || pr.art !== 'einlage') return fehler('Produkt wählen.');
  zins = zins === '' || zins == null ? pr.zins : +String(zins).replace(',', '.'); gebuehr = gebuehr === '' || gebuehr == null ? (pr.gebuehr || 0) : +String(gebuehr).replace(',', '.');
  if (!(zins >= 0 && zins < 8)) return fehler('Zinssatz unplausibel.');
  if (produkt !== 'giro' && !B.giroVon(S, p.id) && !p.referenz) p.referenz = true; // Referenzkonto bei der Hausbank
  const v = aktBesuch(S, bid) || FI.F(S).liste.slice().reverse().find(x => x.bid === p.id && K.tagBeginn(x.z) === K.tagBeginn(S.zeit));
  const w = v && v.wunsch || {};
  // Kunde entscheidet: passt das Angebot?
  if (w.produkt === produkt && w.minZins != null && zins + 0.001 < w.minZins) { if (v) v.dialog.push({ von: v.bid, text: `${zins.toFixed(2).replace('.', ',')} %? Da bekomme ich woanders mehr. Dann lasse ich das lieber.` }); return fehler('Die Kundin/der Kunde lehnt ab: Zins zu niedrig im Vergleich zum Angebot der Konkurrenz.'); }
  if (produkt === 'giro' && w.maxGebuehr != null && gebuehr > w.maxGebuehr) { if (v) v.dialog.push({ von: v.bid, text: 'Das ist ja teurer als bei meiner jetzigen Bank. Nein danke.' }); return fehler('Die Kundin/der Kunde lehnt ab: Kontoführung teurer als bisher.'); }
  const { konto, fehler: f } = B.kontoEroeffnen(S, { kunde: p.id, produkt, zins, gebuehr, dispo: +dispo || 0 }); if (f) return fehler(f);
  if (v && produkt === 'giro' && p.typ !== 'firma') v.offen = 'wechsel_was';
  if (v) v.dialog.push({ von: v.bid, text: produkt === 'giro' ? (p.typ === 'firma' ? 'Prima. Dann stelle ich die Zahlungen nach und nach um.' : 'Prima. Den Kontowechsel würde ich gleich mitmachen – was muss ich dafür unterschreiben?') : 'Gut, dann überweise ich das Geld in den nächsten Tagen.' });
  if (produkt === 'giro') { if (p.typ === 'firma') { p.gehaltHier = true; C.spaeter(S, C.R(S).int(60 * 20, 60 * 70), 'kunde', { art: 'startguthaben', konto: konto.id }); } else { p.gehaltHier = false; if (v && v.typ === 'konto') v.giroNeu = konto.id; C.um(S, K.inDiensttagen(S.zeit, 5) + 10 * 60, 'zv', { art: 'wechselNachfrage', konto: konto.id }); C.um(S, K.inDiensttagen(S.zeit, 8) + 9 * 60, 'zv', { art: 'girocardFehlt', konto: konto.id }); C.um(S, K.inDiensttagen(S.zeit, 15) + 10 * 60, 'zv', { art: 'wechselNachfrage', konto: konto.id, ende: true }); } }
  else if (w.produkt === produkt && w.betrag && !(v && v.wahr && v.wahr.geldwaesche)) C.spaeter(S, C.R(S).int(60 * 16, 60 * 70), 'kunde', { art: 'einzahlung', konto: konto.id, betrag: w.betrag });
  if (v && w.produkt === produkt) v.erledigt = true;
  S.stat = S.stat || {}; S.stat.neu7 = S.stat.neu7 || {}; const pk = produkt.startsWith('festgeld') ? 'tagesgeld' : produkt; S.stat.neu7[pk] = (S.stat.neu7[pk] || 0) + 1;
  return { ok: true, konto: konto.id, nr: konto.nr, iban: konto.iban };
}
function termin(S, d) {
  if (d.art === 'gwgFolge') return gwgFolge(S, d);
  const k = B.konto(S, d.konto); if (!k || k.status !== 'aktiv') return;
  const p = C.buerger(S, k.kunde);
  if (d.art === 'einzahlung') { B.umsatz(S, k, d.betrag, `Überweisung von ${p.v} ${p.n} (Referenzkonto)`, 'extern'); C.toast(S, 'bankos', 'Geldeingang', `${d.betrag.toLocaleString('de-DE')} € auf ${S.produkte[k.produkt].name} von ${p.v} ${p.n}`, { konto: k.id }); }
  if (d.art === 'startguthaben') { const x = Math.round(Math.max(150, p.typ === 'firma' ? p.umsatz / 12 * 0.15 : p.netto * (0.3 + C.R(S)() * 0.9)) / 10) * 10; B.umsatz(S, k, x, 'Kontowechselservice: Übertrag Restguthaben', 'extern'); }
}

// ---------- Kasse
function kasse(S, { art, konto, betrag }) {
  betrag = Math.round(+String(betrag).replace(',', '.') * 100) / 100; if (!(betrag > 0)) return fehler('Betrag eingeben.');
  const k = B.konto(S, konto); if (!k || k.status !== 'aktiv') return fehler('Konto nicht gefunden.');
  const p = C.buerger(S, k.kunde); const v = aktBesuch(S, k.kunde);
  if (art === 'aus') {
    if (B.B(S).kasse < betrag) return fehler(`Nicht genug Bargeld im Tresor (${B.B(S).kasse.toLocaleString('de-DE')} €). Bei Prosegur Bargeld bestellen.`);
    if (k.sperren && k.sperren.length) { const BH = require('./behoerden.js'); if (BH.verfuegbar(k) < betrag) return fehler(`Konto gesperrt (${BH.sperrText(k)}). Verfügbar: ${BH.eur(BH.verfuegbar(k))}.`); }
    if (k.saldo + (k.dispo || 0) < betrag) return fehler('Keine Deckung auf dem Konto.');
    if (!v) return fehler('Bargeld gibt es nur an Kunden, die vor dir stehen.');
    B.umsatz(S, k, -betrag, 'Barauszahlung Filiale Siegburg', 'bar');
    if (v.sub === 'bar' && Math.abs(v.wunsch.betrag - betrag) < 0.01) v.erledigt = true;
    v.dialog.push({ von: v.bid, text: 'Danke schön.' });
  } else {
    if (!v) return fehler('Bareinzahlung nur, wenn der Kunde vor dir steht.');
    B.umsatz(S, k, betrag, 'Bareinzahlung Filiale Siegburg', 'bar');
    if (betrag >= 10000) { S.gwg = S.gwg || []; S.gwg.push({ id: C.nid(S), z: S.zeit, kunde: p.id, konto: k.id, betrag, art: 'Bareinzahlung ab 10.000 €', herkunftNachweis: false, status: 'offen', verdacht: !!(v.wahr && v.wahr.geldwaesche) }); }
    if (v.wunsch.produkt === k.produkt) v.erledigt = true;
  }
  return { ok: true, kasse: B.B(S).kasse };
}
function bargeldBestellen(S, { betrag, art = 'liefern' }) {
  betrag = Math.round(+betrag); if (!(betrag >= 5000)) return fehler('Mindestens 5.000 €.');
  if (art === 'abholen' && B.B(S).kasse < betrag) return fehler('So viel Bargeld ist nicht im Tresor.');
  const z = K.naechsterDiensttag(S.zeit) + 10 * 60 + C.R(S).int(0, 90);
  C.um(S, z, 'kunde', { art: 'prosegur', betrag, richtung: art });
  C.mail(S, { von: 'x:prosegur', betreff: `Auftragsbestätigung ${art === 'liefern' ? 'Bargeldversorgung' : 'Bargeldentsorgung'} Filiale Siegburg`, text: `Sehr geehrte Damen und Herren,\n\nwir bestätigen Ihren Auftrag über ${betrag.toLocaleString('de-DE')} EUR (${art === 'liefern' ? 'Anlieferung aus der Bundesbank-Filiale Köln' : 'Abholung und Einzahlung bei der Bundesbank'}).\nTermin: ${K.wtDatum(z)}, Zeitfenster 10:00–12:00 Uhr.\n\nTransportentgelt laut Rahmenvertrag: 95,00 EUR zzgl. USt.\n\nProsegur Cash Services Germany GmbH\nDisposition Köln` });
  return { ok: true };
}
function prosegur(S, d) {
  const b = B.B(S);
  if (d.richtung === 'liefern') { b.bundesbank = B.r2(b.bundesbank - d.betrag); b.kasse = B.r2(b.kasse + d.betrag); }
  else { const x = Math.min(b.kasse, d.betrag); b.kasse = B.r2(b.kasse - x); b.bundesbank = B.r2(b.bundesbank + x); }
  require('./eigen.js').rechnung(S, 'prosegur', { betrag: 113.05, text: `Werttransport ${K.datum(S.zeit)} (${d.richtung === 'liefern' ? 'Ver' : 'Ent'}sorgung ${d.betrag.toLocaleString('de-DE')} €)` });
  C.toast(S, 'bankos', 'Prosegur', `Werttransport ist da: ${d.betrag.toLocaleString('de-DE')} € ${d.richtung === 'liefern' ? 'geliefert' : 'abgeholt'}.`, {});
}

// ---------- Service am Konto
function service(S, { art, konto, wert }) {
  const k = B.konto(S, konto); if (!k) return fehler('Konto nicht gefunden.');
  const p = C.buerger(S, k.kunde); const v = aktBesuch(S, k.kunde);
  if (art === 'karte_sperren') { for (const c of (k.karten || []).filter(c => c.art === 'giro' && c.status === 'aktiv')) { c.status = 'gesperrt'; c.gesperrt = S.zeit; c.grund = 'Verlust/Diebstahl'; } k.karteGesperrt = S.zeit; if (v && v.sub === 'karte') { v.erledigt = true; v.dialog.push({ von: v.bid, text: 'Puh, danke. Bekomme ich eine neue Karte?' }); } require('./eigen.js').zaehlen(S, 'karte', 1); return { ok: true }; }
  if (art === 'dispo') { const x = Math.round(+wert); if (!(x >= 0 && x <= 20000)) return fehler('Dispo 0 bis 20.000 €.'); k.dispo = x; if (v && v.sub === 'dispo') v.erledigt = true; return { ok: true }; }
  if (art === 'gebuehr_erstatten') { const x = Math.round(+String(wert).replace(',', '.') * 100) / 100; if (!(x > 0 && x < 200)) return fehler('Betrag?'); B.umsatz(S, k, x, 'Erstattung Entgelt (Kulanz)', 'intern'); B.guv(S, 'provision', -x); if (v && v.sub === 'beschwerde') { v.erledigt = true; v.dialog.push({ von: v.bid, text: 'Na also. Danke.' }); } return { ok: true }; }
  if (art === 'adresse') { const [str, plzOrt] = String(wert || '').split('|'); if (!str) return fehler('Neue Adresse eingeben.'); p.stamm.strasse = str.trim(); if (plzOrt) { const m = /^(\d{5})\s+(.+)$/.exec(plzOrt.trim()); if (m) { p.stamm.plz = m[1]; p.stamm.ort = m[2]; } } if (v && v.sub === 'adresse') { const soll = (v.fakten.anliegen.text.match(/Adresse ist (.+?) in/) || [])[1]; if (soll && norm(str) === norm(soll)) { v.erledigt = true; p.strasse = soll; } else if (soll) p.adresseFalsch = true; } return { ok: true }; }
  if (art === 'kuendigen') { if (k.saldo < -0.01) return fehler('Konto ist im Minus.'); if (k.sperren && k.sperren.length) return fehler('Auf dem Konto liegt eine Sperre. Erst klären und aufheben.'); if (p.verstorben && k.saldo > 0.01) return fehler('Der Kunde ist verstorben: Guthaben erst an die Erben überweisen (laut Erbschein), dann auflösen.'); if (k.saldo > 0) B.umsatz(S, k, -k.saldo, 'Auflösung, Auszahlung an Referenzkonto', 'extern'); k.status = 'aufgeloest'; return { ok: true }; }
  return fehler('Unbekannt');
}

// ---------- Geldwäsche: Herkunft dokumentieren oder Verdachtsmeldung (goAML)
function gwg(S, { id, entscheidung, text = '' }) {
  const g = (S.gwg || []).find(x => x.id === +id); if (!g) return fehler('Fall nicht gefunden.'); if (g.status !== 'offen') return fehler('Fall ist schon bearbeitet.');
  const p = C.buerger(S, g.kunde);
  if (g.sanktion) {
    // Sanktionslisten-Treffer: Namensgleichheit dokumentieren oder der Bundesbank melden (die Bewertung macht der Fall)
    if (entscheidung === 'dokumentiert') { text = String(text).trim(); if (text.length < 15) return fehler('Bitte begründen, warum es nicht die gelistete Person ist (z. B. Geburtsdatum, Geburtsort).'); g.status = 'dokumentiert'; g.text = text; }
    else if (entscheidung === 'gemeldet') { g.status = 'gemeldet'; C.mail(S, { von: 'x:bbksank', betreff: `Eingangsbestätigung: Meldung eingefrorener Gelder (${p.v} ${p.n})`, text: `Sehr geehrte Damen und Herren,\n\nIhre Meldung nach Art. 8 der einschlägigen EU-Verordnung zu ${p.v} ${p.n} ist eingegangen. Wir prüfen den Sachverhalt und melden uns gegebenenfalls.\n\n${require('./behoerden.js').SIG.bbksank()}`, kat: 'GwG' }); }
    else return fehler('Unbekannte Entscheidung.');
    C.log(S, `Sanktionstreffer ${p.v} ${p.n}: ${g.status}`); return { ok: true };
  }
  if (entscheidung === 'dokumentiert') {
    text = String(text).trim(); if (text.length < 15) return fehler('Bitte die Herkunft konkret beschreiben (Nachweis, Beleg, Plausibilität).');
    g.status = 'dokumentiert'; g.text = text;
    // Mit leerer Floskel durchgewinkte Verdachtsfälle holen dich später ein
    if (g.verdacht) C.spaeter(S, C.R(S).int(60 * 24 * 12, 60 * 24 * 40), 'kunde', { art: 'gwgFolge', gwg: g.id, folge: 'ermittlung' });
  } else if (entscheidung === 'gemeldet') {
    g.status = 'gemeldet';
    C.mail(S, { von: 'x:fiu', betreff: `goAML: Eingangsbestätigung Verdachtsmeldung (Az. FIU-${String(g.id).padStart(6, '0')})`, text: `Sehr geehrte Damen und Herren,\n\nIhre Verdachtsmeldung nach § 43 GwG zu ${p.v} ${p.n} ist bei der Zentralstelle für Finanztransaktionsuntersuchungen eingegangen.\n\nBitte beachten Sie das Verbot der Informationsweitergabe (§ 47 GwG): Der Kunde darf von der Meldung nichts erfahren. Die Transaktion darf frühestens nach Ablauf des dritten Werktages ausgeführt werden, sofern keine Untersagung erfolgt.\n\nGeneralzolldirektion – FIU\nKöln`, kat: 'Aufsicht' });
    C.spaeter(S, C.R(S).int(60 * 24 * 6, 60 * 24 * 20), 'kunde', { art: 'gwgFolge', gwg: g.id, folge: g.verdacht ? 'treffer' : 'leer' });
    // Liegt ein Zahlungsauftrag des Kunden vor, wird er jetzt angehalten (Fristfall § 46 GwG)
    if (g.verdacht && C.R(S).chance(0.55) && B.giroVon(S, g.kunde) && B.giroVon(S, g.kunde).saldo > 2000 && !(S.faelle || []).some(f => f.typ === 'fristfall' && f.status === 'offen')) require('./faelle.js').starte(S, 'fristfall', { gwg: g.id });
  } else return fehler('Unbekannte Entscheidung.');
  C.log(S, `GwG-Fall ${p.v} ${p.n}: ${g.status}`); return { ok: true };
}
function gwgFolge(S, d) {
  const g = (S.gwg || []).find(x => x.id === d.gwg); if (!g) return; const p = C.buerger(S, g.kunde);
  if (d.folge === 'ermittlung') {
    C.mail(S, { von: 'x:fiu', betreff: `Auskunftsersuchen nach § 30 Abs. 3 GwG – ${p.v} ${p.n}`, wichtig: true, kat: 'Aufsicht', text: `Sehr geehrte Damen und Herren,\n\nim Rahmen eines Ermittlungsverfahrens der Staatsanwaltschaft Bonn wegen Geldwäsche (§ 261 StGB) ist eine Bareinzahlung über ${g.betrag.toLocaleString('de-DE')} EUR am ${K.datum(g.z)} auf ein Konto Ihres Hauses aufgefallen.\n\nNach unseren Unterlagen ist hierzu keine Verdachtsmeldung Ihres Instituts eingegangen. Ihre Dokumentation lautet: „${g.text}“.\n\nWir haben die Bankenaufsicht informiert.\n\nGeneralzolldirektion – FIU` });
    C.mail(S, { von: 'x:bafin', betreff: 'Anhörung: unterlassene Verdachtsmeldung (§ 56 GwG)', wichtig: true, kat: 'Aufsicht', text: `Sehr geehrter Herr Milovanovic,\n\nuns liegt ein Hinweis der FIU vor, wonach Ihr Institut eine meldepflichtige Bareinzahlung (${g.betrag.toLocaleString('de-DE')} EUR, ${p.v} ${p.n}) nicht gemeldet hat. Wir prüfen die Einleitung eines Bußgeldverfahrens und werden die Geldwäscheprävention bei der nächsten Prüfung schwerpunktmäßig betrachten.\n\nMit freundlichen Grüßen\nDr. Reuter\nBaFin` });
    C.wert(S, { aufsicht: -12, ruf: -3 }, 'Unterlassene Verdachtsmeldung');
  } else if (d.folge === 'treffer') {
    C.mail(S, { von: 'x:fiu', betreff: `Rückmeldung zu Ihrer Verdachtsmeldung FIU-${String(g.id).padStart(6, '0')}`, kat: 'Aufsicht', text: `Sehr geehrte Damen und Herren,\n\nIhre Meldung wurde an die Staatsanwaltschaft Bonn abgegeben und hat zu Ermittlungen geführt. Vielen Dank für die sorgfältige Prüfung.\n\nGeneralzolldirektion – FIU` });
    C.wert(S, { aufsicht: 4 }, 'Berechtigte Verdachtsmeldung');
  } else {
    C.wert(S, { aufsicht: 1 }, 'Verdachtsmeldung (kein Befund)');
    if (C.R(S).chance(0.5)) C.wert(S, { kunden: -1 }, 'Kunde merkt Rückfragen der Behörden');
  }
}
module.exports = { gwg, kundeAnlegen, kontoEroeffnen, termin, kasse, bargeldBestellen, prosegur, service };
