'use strict';
// Kreditgeschäft: Antrag, Prüfung (Belege, SCHUFA, Haushaltsrechnung), Rating, Votum, Zusage, Auszahlung, Mahnwesen.
const K = require('./kalender.js');
const D = require('./daten.js');
const C = require('./kern.js');
const B = require('./bank.js');
const W = require('./welt.js');
const BL = require('./belege.js');
const FI = require('./filiale.js');

const fehler = t => ({ fehler: t });
const eur = x => Math.round(x).toLocaleString('de-DE') + ' €';
const A = S => S.antraege || (S.antraege = []);
const antrag = (S, id) => A(S).find(a => a.id === +id);
const zahl = x => typeof x === 'number' ? x : +String(x ?? '').trim().replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');

function anlegen(S, { bid, art, betrag, lz, zweck }) {
  const p = C.buerger(S, bid); if (!p || !p.stamm) return fehler('Erst den Kunden anlegen (Stammdaten).');
  const pr = S.produkte[art]; if (!pr || pr.art !== 'kredit') return fehler('Kreditart wählen.');
  betrag = zahl(betrag); lz = +lz; if (!(betrag >= (pr.min || 1000))) return fehler(`Mindestbetrag ${eur(pr.min || 1000)}.`); if (pr.max && betrag > pr.max) return fehler(`Höchstbetrag ${eur(pr.max)}.`);
  if (art !== 'kontokorrent' && !(lz >= (pr.lzMin || 6) && lz <= (pr.lzMax || 360))) return fehler(`Laufzeit ${pr.lzMin}–${pr.lzMax} Monate.`);
  const v = FI.F(S).liste.slice().reverse().find(x => x.bid === p.id && ['kredit', 'baufi', 'firma'].includes(x.typ));
  const a = { id: C.nid(S), nr: `KA-${K.jahr(S.zeit)}-${String(A(S).length + 1).padStart(4, '0')}`, kunde: p.id, art, betrag, lz, zweck: zweck || (v && v.fakten.zweck && v.fakten.zweck.text) || '', status: 'in_pruefung', z: S.zeit, besuch: v ? v.id : null, hh: {}, rating: null, notizen: [], schufa: null, frist: K.inDiensttagen(S.zeit, art === 'baufi' ? 8 : 5) + 17 * 60, wunsch: v ? v.wunsch : {}, pruef: { hr: [], eig: [] } };
  A(S).push(a); if (v) v.erledigt = true;
  return { ok: true, id: a.id, nr: a.nr };
}
function belegeVon(S, a) { const p = C.buerger(S, a.kunde); const q = p && p.partnerId; return BL.L(S).filter(b => (b.kunde === a.kunde || (q && b.kunde === q)) && b.art !== 'schufa'); }
// Partner/in ist der Bank bekannt, wenn im Gespräch/per Mail danach gefragt wurde oder Unterlagen von ihr/ihm vorliegen
function partnerBekannt(S, p) {
  if (!p || !p.partnerId) return null; const q = C.buerger(S, p.partnerId);
  const gefragt = FI.F(S).liste.some(v => v.bid === p.id && v.fragen.some(k => k === 'partner' || k.startsWith('p_')));
  const docs = BL.L(S).some(b => b.kunde === q.id);
  return gefragt || docs ? q : null;
}
function mitantrag(S, { id, mit }) {
  const a = antrag(S, id); if (!a || a.status !== 'in_pruefung') return fehler('Antrag ist nicht in Prüfung.');
  const p = C.buerger(S, a.kunde); const q = partnerBekannt(S, p);
  if (!mit) { a.mit = null; p.mitAntrag = false; a.notizen.push({ z: S.zeit, text: 'Mitantragsteller/in entfernt.' }); return { ok: true }; }
  if (!q || q.id !== +mit) return fehler('Diese Person ist nicht bekannt.');
  a.mit = q.id; p.mitAntrag = true; a.notizen.push({ z: S.zeit, text: `Mitantragsteller/in: ${q.v} ${q.n} (gesamtschuldnerische Haftung).` });
  return { ok: true };
}

function schufaAbfragen(S, { id }) {
  const a = antrag(S, id); if (!a) return fehler('Antrag fehlt.');
  if (a.schufa) return fehler('Auskunft liegt schon vor.');
  const b = BL.schufa(S, a.kunde); a.schufa = b.id; require('./eigen.js').zaehlen(S, 'schufa', 1);
  return { ok: true, beleg: b.id };
}
function haushalt(S, { id, hh }) {
  const a = antrag(S, id); if (!a) return fehler('Antrag fehlt.');
  const x = {}; for (const k of ['netto', 'netto2', 'kindergeld', 'sonstEin', 'miete', 'leben', 'kredite', 'versicherung', 'sonstAus', 'umsatz', 'gewinn', 'kapitaldienst', 'wert', 'ek']) if (hh[k] !== undefined && hh[k] !== '') x[k] = zahl(hh[k]);
  a.hh = x; return { ok: true, auswertung: auswertung(S, a) };
}
function auswertung(S, a) {
  const h = a.hh; const pr = S.produkte[a.art]; const rate = a.art === 'kontokorrent' ? a.betrag * pr.zins / 100 / 12 : B.annuitaet(a.betrag, pr.zins, a.lz);
  if (a.art === 'firma' || a.art === 'kontokorrent') { const dienst = rate * 12 + (h.kapitaldienst || 0); const dscr = (h.gewinn || 0) / Math.max(1, dienst); return { rate: B.r2(rate), dscr: Math.round(dscr * 100) / 100, frei: null }; }
  const ein = (h.netto || 0) + (h.netto2 || 0) + (h.kindergeld || 0) + (h.sonstEin || 0); const aus = (h.miete || 0) + (h.leben || 0) + (h.kredite || 0) + (h.versicherung || 0) + (h.sonstAus || 0);
  const frei = ein - aus - (a.art === 'baufi' ? rate - (h.miete || 0) : rate);
  const bel = a.art === 'baufi' && h.wert ? a.betrag / h.wert : null;
  return { rate: B.r2(rate), ein, aus, frei: B.r2(frei), quote: ein ? B.r2((rate + (h.kredite || 0)) / ein * 100) : null, beleihung: bel ? Math.round(bel * 1000) / 10 : null };
}
// Ratingvorschlag aus DEN EINGEGEBENEN Daten (nicht der Wahrheit)
function ratingVorschlag(S, a) {
  const aw = auswertung(S, a); let pkt = 5;
  if (a.art === 'firma' || a.art === 'kontokorrent') { pkt = aw.dscr >= 2.5 ? 3 : aw.dscr >= 1.6 ? 4 : aw.dscr >= 1.2 ? 6 : aw.dscr >= 1 ? 8 : 10; }
  else { const q = aw.frei / Math.max(1, aw.ein || 1); pkt = aw.frei < 0 ? 10 : q > 0.35 ? 2 : q > 0.25 ? 3 : q > 0.15 ? 4 : q > 0.08 ? 6 : 8; if (aw.beleihung) pkt += aw.beleihung > 100 ? 2 : aw.beleihung > 80 ? 1 : -1; }
  const sch = a.schufa && BL.beleg(S, a.schufa); if (sch) { const sc = sch.inhalt.score; pkt += sc > 97 ? -1 : sc > 90 ? 0 : sc > 80 ? 2 : 4; if (sch.inhalt.eintraege.some(e => e[2] === 'negativ')) pkt += 3; } else pkt += 1;
  return Math.max(1, Math.min(10, pkt));
}
function notiz(S, { id, text }) { const a = antrag(S, id); if (!a || !String(text || '').trim()) return fehler('Text fehlt.'); a.notizen.push({ z: S.zeit, text: String(text).slice(0, 2000) }); return { ok: true }; }
function pruefVermerk(S, { id, art, wert, beleg, zeile, text }) { const a = antrag(S, id); if (!a) return {}; a.pruef = a.pruef || { eig: [], hr: [] };
  // Prüfstatus je Unterlage (vom Berater gesetzt) und markierte Kontoumsätze mit eigenem Hinweis
  if (art === 'status') { a.pruef.status = a.pruef.status || {}; if (!['geprueft', 'auffaellig', 'offen'].includes(wert)) return fehler('Status?'); a.pruef.status[+beleg] = wert; const b = BL.beleg(S, +beleg); if (b && wert !== 'offen') a.notizen.push({ z: S.zeit, text: `${b.titel}: ${wert === 'geprueft' ? 'geprüft, in Ordnung' : 'auffällig'}${text ? ' – ' + String(text).slice(0, 200) : ''}` }); return { ok: true }; }
  if (art === 'mark') { a.pruef.marks = (a.pruef.marks || []).filter(m => !(m.b === +beleg && m.i === +zeile)); const t = String(text || '').trim(); if (t) { a.pruef.marks.push({ b: +beleg, i: +zeile, text: t.slice(0, 120) }); const b = BL.beleg(S, +beleg); const z = b && b.inhalt.zeilen[+zeile]; if (z) a.notizen.push({ z: S.zeit, text: `Kontoumsatz ${z[0]} „${z[1]}“ (${String(z[2]).replace('.', ',')} €): ${t}` }); } return { ok: true }; } if (art === 'eig' && !a.pruef.eig.includes(+wert)) a.pruef.eig.push(+wert); if (art === 'hr' && wert) a.pruef.hr.push(String(wert).slice(0, 80)); return { ok: true }; }

// Votum: genehmigen (mit Konditionen) oder ablehnen
function votum(S, { id, entscheidung, zins, lz, betrag, rating, begruendung, sicherheit }) {
  const a = antrag(S, id); if (!a || a.status !== 'in_pruefung') return fehler('Antrag ist nicht in Prüfung.');
  const p = C.buerger(S, a.kunde); const txt = String(begruendung || '').trim(); if (txt.length < 20) return fehler('Begründung (Votum) fehlt oder ist zu kurz.');
  const vermerk = () => { a.votum = { entscheidung, z: S.zeit, begruendung: txt }; a.notizen.push({ z: S.zeit, text: 'Votum: ' + txt }); };
  if (entscheidung === 'ablehnen') {
    vermerk();
    a.status = 'abgelehnt'; a.ende = S.zeit;
    const erkannt = p.fake && /f[äa]lsch|manipul|word|ilovepdf|liquidation|gelöscht|betrug|passt nicht|stimmt nicht|abweich/i.test(txt);
    a.ergebnis = p.fake ? (erkannt ? 'betrug_erkannt' : 'abgelehnt_betrug') : (W.wahrePD(S, p, 0) < 0.03 ? 'guter_kunde_abgelehnt' : 'ok_abgelehnt');
    C.mail(S, { von: 'b:' + p.id, betreff: 'Ihre Absage', text: p.fake ? `Sehr geehrter Herr Milovanovic,\n\nschade. Dann versuche ich es woanders.\n\n${p.v} ${p.n}` : `Guten Tag Herr Milovanovic,\n\nich habe Ihre Absage bekommen. Das finde ich ehrlich gesagt enttäuschend.\n\nGruß\n${p.v || ''} ${p.n}`, zeit: S.zeit + C.R(S).int(60, 600), still: true });
    if (erkannt) { C.wert(S, { aufsicht: 0.6 }, 'Fälschung erkannt'); S.stat = S.stat || {}; S.stat.faelschungenErkannt = (S.stat.faelschungenErkannt || 0) + 1; }
    return { ok: true };
  }
  zins = zahl(zins); lz = +lz || a.lz; betrag = zahl(betrag) || a.betrag; rating = +rating; if (entscheidung !== 'ablehnen' && !(rating >= 1 && rating <= 10)) return fehler('Bitte ein Rating wählen (1 = beste, 10 = schlechteste Bonität).');
  if (S.phase >= 1 && betrag >= 50000 && !a.marktfolge) return fehler('Zweitvotum der Marktfolge fehlt (MaRisk: ab 50.000 € zwei Voten). Kreditsachbearbeitung einstellen oder kleineren Betrag votieren.');
  if (!(zins > 0 && zins < 20)) return fehler('Zinssatz angeben.');
  const ww = B.wasWaere(S, { art: a.art, betrag }); if (ww.quoteNachher < 0.12) return fehler(`Abgelehnt durch BankOS: Die Gesamtkapitalquote fiele auf ${(ww.quoteNachher * 100).toFixed(1).replace('.', ',')} % (Mindestanforderung 12 %). Erst Eigenkapital stärken.`);
  if (a.art !== 'kontokorrent' && ww.bundesbankNachher < B.kennzahlen(S).mindestreserve) return fehler('Nicht genug Liquidität für die Auszahlung (Mindestreserve). Refinanzierung aufnehmen oder Anleihen verkaufen.');
  const kz = B.kennzahlen(S); if (betrag > kz.ek * 0.25) return fehler(`Großkreditgrenze: Ein Kunde darf höchstens 25 % des Eigenkapitals (${eur(kz.ek * 0.25)}) bekommen.`);
  vermerk();
  if (a.marktfolge && a.marktfolge.votum === 'ablehnen') { a.notizen.push({ z: S.zeit, text: 'Vorstand überstimmt das ablehnende Votum der Marktfolge (Eskalation dokumentiert).' }); C.wert(S, { team: -1 }, 'Marktfolge überstimmt'); }
  a.status = 'zugesagt_angebot'; Object.assign(a.votum, { zins, lz, betrag, rating, sicherheit: sicherheit || '' });
  // Kunde entscheidet, ob er das Angebot annimmt
  const w = a.wunsch || {}; const r = C.R(S);
  const nimmt = (!w.maxZins || zins <= w.maxZins + 0.05) && betrag >= (w.betrag || betrag) * 0.85;
  C.spaeter(S, r.int(60 * 3, 60 * 40), 'kredit', { art: nimmt ? 'annahme' : 'absage', antrag: a.id });
  return { ok: true, rating };
}
function termin(S, d) {
  const a = d.antrag && antrag(S, d.antrag); const kr = d.kredit && B.kredit(S, d.kredit);
  if (d.art === 'annahme' && a && a.status === 'zugesagt_angebot') {
    const p = C.buerger(S, a.kunde); const v = a.votum; const pdW = W.wahrePD(S, p, B.annuitaet(v.betrag, v.zins, v.lz));
    const k = B.kreditAnlegen(S, { kunde: p.id, art: a.art, betrag: v.betrag, zins: v.zins, lz: v.lz, rating: v.rating, pdWahr: pdW, sicherheit: v.sicherheit, antrag: a.id });
    a.status = 'zugesagt'; a.kredit = k.id; a.ende = S.zeit;
    if (a.art === 'baufi') { k.grundschuld = false; C.um(S, K.inDiensttagen(S.zeit, C.R(S).int(8, 15)) + 11 * 60, 'kredit', { art: 'grundschuld', kredit: k.id }); }
    if (p.objektWert) k.wert = p.objektWert;
    const BLm = require('./belege.js'); const rate = B.annuitaet(v.betrag, v.zins, v.lz).toLocaleString('de-DE', { minimumFractionDigits: 2 });
    const vb = BLm.amtlich(S, p.id, `Darlehensvertrag ${k.nr}`, { behoerde: 'Milovanovic Kreditbank AG', adresse: 'Kaiserstraße 12 · 53721 Siegburg', kopfRechts: [`Darlehen ${k.nr}`, `Kunde ${p.stamm ? p.stamm.nr : ''}`], an: `${p.typ === 'firma' ? p.firma + '\n' : ''}${p.v} ${p.n}\n${(p.stamm || p).strasse}\n${(p.stamm || p).plz} ${(p.stamm || p).ort}`, titel: a.art === 'baufi' ? 'Immobiliar-Verbraucherdarlehensvertrag' : a.art === 'firma' || a.art === 'kontokorrent' ? 'Darlehensvertrag (gewerblich)' : 'Allgemein-Verbraucherdarlehensvertrag', absaetze: ['# § 1 Darlehen', `Nettodarlehensbetrag: ${v.betrag.toLocaleString('de-DE')} € · Sollzins ${String(v.zins).replace('.', ',')} % p. a., gebunden für die gesamte Laufzeit · Laufzeit ${v.lz} Monate`, `Monatliche Rate: ${rate} € (Annuität), erstmals am 1. des Folgemonats nach Auszahlung, Einzug vom Girokonto.`, '# § 2 Sicherheiten', v.sicherheit ? String(v.sicherheit) : (a.art === 'baufi' ? 'Buchgrundschuld in Höhe des Darlehens an erster Rangstelle.' : 'Keine.'), '# § 3 Widerrufsrecht', 'Der Darlehensnehmer kann seine Vertragserklärung innerhalb von 14 Tagen ohne Angabe von Gründen widerrufen (§ 495 BGB). Die Widerrufsinformation ist Bestandteil dieses Vertrags.', '# § 4 Kündigung', 'Es gelten die gesetzlichen Bestimmungen, insbesondere § 498 BGB (Gesamtfälligstellung bei Zahlungsverzug).'], ort: `Siegburg, ${K.datum(S.zeit)}`, unterschrift: `${p.v[0]}. ${p.n}`, zeichnung: `${p.v} ${p.n} (Darlehensnehmer)          Aleksandar Milovanovic (MKB)`, fuss: 'Milovanovic Kreditbank AG · Vorstand: Aleksandar Milovanovic · HRB 17702, AG Siegburg' }, { producer: 'BankOS Formularserver · gescannt mit Canon DR-C225', creator: 'BankOS' });
    C.mail(S, { anhBeleg: [vb.id], von: 'b:' + p.id, betreff: `Kreditvertrag ${k.nr} unterschrieben`, text: `Guten Tag Herr Milovanovic,\n\nvielen Dank für das Angebot. Den unterschriebenen Vertrag habe ich ${a.art === 'baufi' ? 'zusammen mit dem Notartermin ' : ''}zurückgeschickt.${a.art === 'baufi' ? '\n\nDer Notar (Dr. Jansen) meldet sich wegen der Grundschuld.' : ' Wann wird das Geld ausgezahlt?'}\n\nFreundliche Grüße\n${p.v} ${p.n}`, anh: [`Kreditvertrag ${k.nr} (unterschrieben).pdf`] });
    S.stat = S.stat || {}; S.stat.neu7 = S.stat.neu7 || {}; S.stat.neu7[a.art] = (S.stat.neu7[a.art] || 0) + 1;
    C.spaeter(S, 60 * 24 * 6, 'kredit', { art: 'auszahlungMahnen', kredit: k.id });
  }
  if (d.art === 'absage' && a && a.status === 'zugesagt_angebot') {
    const p = C.buerger(S, a.kunde); a.status = 'zurueckgezogen'; a.ende = S.zeit;
    C.mail(S, { von: 'b:' + p.id, betreff: 'Ihr Kreditangebot', text: `Guten Tag Herr Milovanovic,\n\ndanke für Ihr Angebot. ${a.wunsch && a.wunsch.angebotZins && a.votum && a.votum.zins > a.wunsch.angebotZins + 0.05 ? `In Ihrem Angebot standen ${String(a.wunsch.angebotZins.toFixed(2)).replace('.', ',')} %, jetzt sollen es ${String(a.votum.zins.toFixed(2)).replace('.', ',')} % sein. Das mache ich nicht mit.` : a.wunsch && a.wunsch.maxZins ? `Leider habe ich anderswo deutlich bessere Konditionen bekommen (${String(a.wunsch.maxZins.toFixed(2)).replace('.', ',')} %).` : 'Der Betrag reicht mir so leider nicht.'} Ich nehme das andere Angebot.\n\nMit freundlichen Grüßen\n${p.v} ${p.n}` });
  }
  if (d.art === 'grundschuld' && kr) { kr.grundschuld = true; const pk = C.buerger(S, kr.kunde); const gb = require('./belege.js').amtlich(S, kr.kunde, `Eintragungsnachricht Grundbuch ${kr.nr}`, { wappen: 'Grundbuchamt', behoerde: 'Amtsgericht Siegburg', adresse: 'Grundbuchamt · Neue Poststraße 16 · 53721 Siegburg', kopfRechts: [`Grundbuch von Siegburg Blatt ${C.R(S).int(1200, 9800)}`, K.datum(S.zeit)], an: 'Milovanovic Kreditbank AG\nKaiserstraße 12\n53721 Siegburg', titel: 'Eintragungsnachricht', absaetze: [`In das Grundbuch wurde in Abteilung III unter laufender Nummer 1 eingetragen:`, `| Buchgrundschuld ohne Brief über ${kr.betrag.toLocaleString('de-DE')} € nebst 15 % Jahreszinsen für die Milovanovic Kreditbank AG, Siegburg. Vollstreckbar nach § 800 ZPO. Unter Bezugnahme auf die Bewilligung vom ${K.datum(S.zeit - 14 * K.TAG)} (UR-Nr. ${C.R(S).int(100, 999)}/${K.jahr(S.zeit)} Notar Dr. Jansen) eingetragen am ${K.datum(S.zeit)}.`, `Eigentümer: ${pk ? pk.v + ' ' + pk.n : ''}`], ort: `Siegburg, ${K.datum(S.zeit)}`, zeichnung: 'Wagner\nRechtspflegerin', siegel: 'Amtsgericht Siegburg', fuss: 'Maschinell erstellt, ohne Unterschrift gültig.' }, { producer: 'SolumSTAR (Grundbuch NRW)', creator: 'SolumSTAR' }); C.mail(S, { anhBeleg: [gb.id], von: 'x:notar', betreff: `Grundschuldbestellung zugunsten der MKB – Darlehen ${kr.nr}`, text: `Sehr geehrter Herr Milovanovic,\n\ndie Grundschuld über ${eur(kr.betrag)} zugunsten der Milovanovic Kreditbank AG ist heute im Grundbuch in Abteilung III an erster Rangstelle eingetragen worden. Die Eintragungsnachricht liegt bei.\n\nDamit liegen die Auszahlungsvoraussetzungen vor.\n\nMit freundlichen Grüßen\nDr. Peter Jansen, Notar`, anh: ['Eintragungsnachricht Grundbuch.pdf'] }); }
  if (d.art === 'auszahlungMahnen' && kr && kr.status === 'zugesagt') { const p = C.buerger(S, kr.kunde); C.anruf(S, { von: 'b:' + p.id, start: `Ja, hallo, ${p.n} hier. Ich habe den Kreditvertrag ${kr.nr} doch längst unterschrieben. Wann kommt denn das Geld? Ich muss ${kr.art === 'baufi' ? 'den Kaufpreis zahlen' : 'die Rechnung bezahlen'}.` }); C.wert(S, { kunden: -1 }, 'Auszahlung verzögert'); }
  if (d.art === 'inkasso' && kr) { const erl = B.r2(kr.rest * (1 - (kr.lgd ?? D.LGD[kr.art] ?? 0.45)) * (0.6 + C.R(S)() * 0.5)); B.abschreiben(S, kr, erl); C.mail(S, { von: 'x:inkasso', betreff: `Abschlussbericht Inkasso ${kr.nr}`, text: `Sehr geehrte Damen und Herren,\n\nim Inkassoverfahren zum Darlehen ${kr.nr} konnten nach Vergleich ${eur(erl)} realisiert werden. Weitere Beitreibung ist nicht wirtschaftlich. Der Betrag wurde Ihrem Bundesbankkonto gutgeschrieben.\n\nCreditreform Bonn` }); }
  if (d.art === 'versteigerung' && kr) { const erl = Math.min(kr.rest, Math.round((kr.wert || kr.betrag) * (0.7 + C.R(S)() * 0.2))); B.abschreiben(S, kr, erl); C.mail(S, { von: 'x:notar', betreff: `Zwangsversteigerung – Erlös Darlehen ${kr.nr}`, text: `Sehr geehrter Herr Milovanovic,\n\ndas Amtsgericht Siegburg hat das Objekt zugeschlagen. Auf Ihre erstrangige Grundschuld entfallen ${eur(erl)}.\n\nMit freundlichen Grüßen\nDr. Peter Jansen` }); }
}
function auszahlen(S, { kredit }) {
  const kr = B.kredit(S, kredit); if (!kr) return fehler('Kredit nicht gefunden.');
  if (kr.art === 'baufi' && !kr.grundschuld) return fehler('Auszahlungsvoraussetzung fehlt: Grundschuld ist noch nicht eingetragen.');
  const ww = B.wasWaere(S, { art: kr.art, betrag: kr.betrag }); if (kr.art !== 'kontokorrent' && ww.bundesbankNachher < 0) return fehler('Nicht genug Liquidität auf dem Bundesbankkonto.');
  return B.auszahlen(S, kr);
}

// ---------- Mahnwesen
const GRUENDE = { betrug: 'Der Kunde ist nicht erreichbar, Post kommt zurück. Die Angaben im Antrag waren offenbar falsch.', job: 'Ich habe meinen Job verloren. Ich suche, aber das dauert.', krank: 'Ich bin seit Wochen krankgeschrieben, das Krankengeld ist weniger. Ab nächstem Monat geht es wieder.', trennung: 'Wir haben uns getrennt, ich muss jetzt alles allein zahlen.', unwillig: 'Ich sehe gar nicht ein, warum ich das jetzt zahlen soll. Schreiben Sie mir einen Brief.', firma: 'Ein großer Kunde hat nicht bezahlt, wir sind knapp. Wir brauchen zwei, drei Monate Luft.' };
function grund(S, kr) { if (kr.grund) return kr.grund; const p = C.buerger(S, kr.kunde); const r = C.R(S); kr.grund = p.fake ? 'betrug' : p.typ === 'firma' ? r.weighted([['firma', 3], ['unwillig', 1]]) : r.weighted([['job', 3], ['krank', 3], ['trennung', 2], ['unwillig', 1]]); return kr.grund; }
function mahnen(S, { kredit, aktion }) {
  const kr = B.kredit(S, kredit); if (!kr || !B.kreditLaufend(kr)) return fehler('Kredit nicht gefunden.');
  const p = C.buerger(S, kr.kunde); const g = grund(S, kr); const r = C.R(S);
  if (aktion === 'mahnung') { if (!kr.rueckstand) return fehler('Kein Rückstand.'); kr.mahnstufe = Math.min(3, kr.mahnstufe + 1); kr.letzteMahnung = S.zeit; if (['krank', 'trennung'].includes(g) && kr.mahnstufe <= 2 && r.chance(0.35)) heilen(S, kr); return { ok: true, stufe: kr.mahnstufe }; }
  if (aktion === 'anrufen') { if (g === 'betrug') { C.anruf(S, { von: 'x:portal', start: 'Kein Anschluss unter dieser Nummer.' }); return { ok: true }; } const a = C.anruf(S, { von: 'b:' + p.id, start: `${p.n}, ja? … Ach, die Bank. ${GRUENDE[g]}` }); a.status = 'aktiv'; a.ausgehend = true; a.beginn = S.zeit; kr.grundBekannt = true; return { ok: true }; }
  if (aktion === 'ratenpause') { if (kr.ratenpauseGenutzt) return fehler('Eine Ratenpause gab es schon.'); kr.ratenpause = 3; kr.ratenpauseGenutzt = true; if (['krank', 'firma'].includes(g) || (g === 'job' && r.chance(0.4)) || (g === 'trennung' && r.chance(0.5))) { kr.heiltNach = true; } return { ok: true }; }
  if (aktion === 'streckung') { if (kr.gestreckt) return fehler('Schon gestreckt.'); kr.gestreckt = true; kr.lz += 24; kr.rate = B.annuitaet(kr.rest, kr.zins, Math.max(12, kr.lz - Math.round((S.zeit - kr.ausgezahlt) / 30 / K.TAG))); if (['job', 'trennung', 'firma'].includes(g) && r.chance(0.55)) heilen(S, kr); return { ok: true, rate: kr.rate }; }
  if (aktion === 'kuendigen') { if (kr.rueckstand < 2) return fehler('Kündigung erst ab zwei Raten Rückstand (§ 498 BGB).'); kr.status = 'gekuendigt'; kr.gekuendigt = S.zeit; return { ok: true }; }
  if (aktion === 'inkasso') { if (kr.status !== 'gekuendigt') return fehler('Erst kündigen.'); kr.inkasso = true; C.spaeter(S, 60 * 24 * r.int(40, 90), 'kredit', { art: kr.art === 'baufi' ? 'versteigerung' : 'inkasso', kredit: kr.id }); return { ok: true }; }
  return fehler('Unbekannt');
}
function heilen(S, kr) {
  const g = B.giroVon(S, kr.kunde); kr.ausfall = false; kr.status = 'laufend'; const nach = kr.rueckBetrag;
  if (g && !(g.sperren && g.sperren.length)) B.umsatz(S, g, -nach, `Nachzahlung Rückstand ${kr.nr}`, 'intern'); else B.B(S).bundesbank = B.r2(B.B(S).bundesbank + nach);
  kr.rest = B.r2(kr.rest - nach); kr.rueckstand = 0; kr.rueckBetrag = 0; kr.mahnstufe = 0;
}
// monatlich nach dem Einzug: geplante Heilungen nach Ratenpause
function monat(S) { for (const kr of B.B(S).kredite.filter(k => k.heiltNach && !k.ratenpause && k.ausfall)) { kr.heiltNach = false; heilen(S, kr); } }

function tagesabschluss(S) {
  // Kunden ziehen Anträge zurück, wenn zu lange nichts passiert
  for (const a of A(S).filter(a => a.status === 'in_pruefung' && S.zeit > a.frist)) {
    a.status = 'zurueckgezogen'; a.ende = S.zeit; const p = C.buerger(S, a.kunde);
    C.mail(S, { von: 'b:' + p.id, betreff: `Kreditanfrage ${a.nr}`, text: `Guten Tag,\n\nich habe jetzt lange genug gewartet und meinen Kredit bei einer anderen Bank abgeschlossen. Die Anfrage bei Ihnen hat sich erledigt.\n\n${p.v || ''} ${p.n}` });
    C.wert(S, { kunden: -2, ruf: -0.6 }, 'Kreditanfrage liegen gelassen');
  }
}

function ansicht(S, id) {
  const a = antrag(S, id); if (!a) return null; const p = C.buerger(S, a.kunde);
  const sch = a.schufa && BL.beleg(S, a.schufa);
  const q = partnerBekannt(S, p); const mq = a.mit && C.buerger(S, a.mit);
  return { ...a, partner: q ? { id: q.id, name: `${q.v} ${q.n}`, beruf: q.brutto ? `${q.beruf} bei ${q.ag}` : 'Rente' } : null, mitName: mq ? `${mq.v} ${mq.n}` : null, kundeName: p.typ === 'firma' ? p.firma : `${p.stamm ? p.stamm.vorname + ' ' + p.stamm.name : p.v + ' ' + p.n}`, stamm: p.stamm, firma: p.typ === 'firma', belege: belegeVon(S, a).map(b => ({ id: b.id, art: b.art, titel: b.titel, z: b.z })), schufaBeleg: sch ? { id: sch.id, ...sch.inhalt } : null, auswertung: auswertung(S, a), vorschlag: ratingVorschlag(S, a), produkt: S.produkte[a.art], kundeNr: p.stamm ? p.stamm.nr : null, kontenAnz: B.kontenVon(S, p.id).length, datumText: K.datum(a.z), notizenL: a.notizen.map(n => ({ text: n.text, z: n.z != null ? K.datum(n.z) + ' ' + K.uhr(n.z) : '' })), pruefSt: (a.pruef && a.pruef.status) || {}, marks: (a.pruef && a.pruef.marks) || [], auszuege: belegeVon(S, a).filter(b => b.art === 'kontoauszug').map(b => ({ id: b.id, bank: b.inhalt.bank, iban: b.inhalt.iban, inhaber: b.inhalt.inhaber, zeilen: b.inhalt.zeilen })), pflicht: (p.typ === 'firma' ? ['ausweis', 'bwa', 'jahresabschluss'] : a.art === 'baufi' ? ['ausweis', 'gehalt', 'kontoauszug', 'expose'] : ['ausweis', 'gehalt', 'kontoauszug']), wasWaere: B.wasWaere(S, { art: a.art, betrag: a.betrag }), fristText: K.datum(a.frist) };
}

module.exports = { A, antrag, anlegen, mitantrag, partnerBekannt, schufaAbfragen, haushalt, auswertung, ratingVorschlag, notiz, pruefVermerk, votum, termin, auszahlen, mahnen, monat, tagesabschluss, ansicht, grund, GRUENDE };
