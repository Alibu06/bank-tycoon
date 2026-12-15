'use strict';
// Eigenbetrieb: Eingangsrechnungen (Miete, Strom, Kernbank, SCHUFA, Werttransport …) prüfen, freigeben, bezahlen.
// Banken können die Vorsteuer nicht abziehen (§ 4 Nr. 8 UStG): der Bruttobetrag ist Aufwand.
const K = require('./kalender.js');
const C = require('./kern.js');
const B = require('./bank.js');

const fehler = t => ({ fehler: t });
const r2 = x => Math.round(x * 100) / 100;
const eur = x => r2(x).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
function E(S) { return S.eigen || (S.eigen = { rechnungen: [], zaehler: {}, monatZaehler: {}, gesperrt: {} }); }

// Verträge (was vereinbart ist – damit prüfst du die Rechnungen)
const VERTRAEGE = [
  { id: 'vermieter', name: 'Gewerbemietvertrag Kaiserstraße 12 (EG, 186 m²)', partner: 'Siegburger Grundbesitz GmbH', konditionen: 'Miete 2.480,00 € + Nebenkosten-VZ 420,00 € zzgl. 19 % USt (Option § 9 UStG) = 3.451,00 € monatlich, fällig zum 3. Werktag', monat: 3451.0, art: 'sach' },
  { id: 'rhenag', name: 'Stromliefervertrag Gewerbe (Zähler 1ESY1160 4471 09)', partner: 'rhenag Rheinische Energie AG', konditionen: 'Abschlag 380,00 € brutto monatlich, Jahresverbrauch Prognose 14.800 kWh', monat: 380.0, art: 'sach' },
  { id: 'bankos', name: 'BankOS Kernbanklizenz inkl. Rechenzentrum', partner: 'Lindner Banksoftware GmbH', konditionen: 'Grundgebühr 2.900,00 € netto + 1,20 € netto je aktivem Konto/Monat, zzgl. USt', art: 'sach' },
  { id: 'schufa', name: 'SCHUFA B2B Rahmenvertrag', partner: 'SCHUFA Holding AG', konditionen: 'Grundgebühr 39,00 € netto/Monat + 4,50 € netto je Auskunft, zzgl. USt', art: 'sach' },
  { id: 'telekom', name: 'Geschäftsanschluss CompanyFlex', partner: 'Telekom Deutschland GmbH', konditionen: '89,90 € brutto monatlich', monat: 89.9, art: 'sach' },
  { id: 'reinigung', name: 'Unterhaltsreinigung Filiale', partner: 'Gebäudereinigung Sauber & Co.', konditionen: '200,00 € netto + USt = 238,00 € monatlich', monat: 238.0, art: 'sach' },
  { id: 'prosegur', name: 'Werttransport/Bargeldversorgung', partner: 'Prosegur Cash Services Germany GmbH', konditionen: '95,00 € netto je Transport + USt = 113,05 €', art: 'sach' },
  { id: 'karten', name: 'Girocard-Herstellung (Kartenservice)', partner: 'Deutscher Sparkassen Verlag (Karten)', konditionen: '7,50 € netto je Karte + USt', art: 'sach' },
];
const ABSENDER = { stelle: 'x:stelle', vermieter: 'x:vermieter', rhenag: 'x:rhenag', bankos: 'x:bankos', schufa: 'x:schufa', telekom: 'x:telekom', reinigung: 'x:reinigung', prosegur: 'x:prosegur', karten: 'x:karten', branchenbuch: 'x:branchenbuch', edb: 'x:edb', ihk: 'x:ihk', werbung: 'x:werbung', makler: 'x:makler', pruefer: 'x:pruefer', it: 'x:bankos', ionos: 'x:ionos', wettbewerb: 'x:wettbewerb', vznrw: 'x:vznrw' };
function zaehlen(S, art, n) { const e = E(S); e.monatZaehler[art] = (e.monatZaehler[art] || 0) + n; }

function rechnung(S, von, { betrag, text, positionen, fehlerArt = null, soll = null, faelligTage = 14, still }) {
  const e = E(S); const r = C.R(S);
  const nr = `${von.slice(0, 2).toUpperCase()}-${K.jahr(S.zeit)}-${r.int(10000, 99999)}`;
  const brutto = r2(betrag); const netto = von === 'telekom' || von === 'rhenag' ? r2(brutto / 1.19) : r2(brutto / 1.19);
  const x = { id: C.nid(S), von, nr, datum: S.zeit, faellig: S.zeit + faelligTage * K.TAG, betrag: brutto, netto, ust: r2(brutto - netto), text, positionen: positionen || [[text, 1, netto]], status: 'offen', fehlerArt, soll: soll != null ? r2(soll) : brutto, mahnstufe: 0 };
  e.rechnungen.push(x); if (e.rechnungen.length > 600) e.rechnungen.splice(0, e.rechnungen.length - 600);
  if (!still) C.mail(S, { von: ABSENDER[von] || 'x:portal', betreff: `Rechnung ${nr}`, text: `Sehr geehrte Damen und Herren,\n\nanbei erhalten Sie unsere Rechnung ${nr} über ${eur(brutto)}.\n${text}\n\nZahlbar bis ${K.datum(x.faellig)} ohne Abzug.\n\nMit freundlichen Grüßen`, anh: [`Rechnung_${nr}.pdf`], anhRechnung: [x.id], kat: 'Eingangsrechnung' });
  return x;
}

// Monatsanfang: wiederkehrende Rechnungen (mit gelegentlichen Fehlern)
function monatsanfang(S) {
  const e = E(S); const r = C.R(S); const kz = B.kennzahlen(S);
  const fehlerJa = () => r.chance(0.1);
  const mon = `${K.MON[K.monat(S.zeit) - 1]} ${K.jahr(S.zeit)}`;
  const filialen = (S.filialen || []).filter(f => f.status === 'offen' && f.id !== 'siegburg');
  rechnung(S, 'vermieter', { betrag: 3451, text: `Miete und Nebenkostenvorauszahlung ${mon}, Kaiserstraße 12`, positionen: [['Grundmiete Gewerbe', 1, 2480], ['Nebenkostenvorauszahlung', 1, 420]] });
  { const f = fehlerJa(); const b = f ? 465 : 380; rechnung(S, 'rhenag', { betrag: b, text: `Abschlag Strom ${mon}${f ? ' (Anpassung aufgrund gestiegener Beschaffungskosten)' : ''}`, fehlerArt: f ? 'falscher_betrag' : null, soll: 380, positionen: [['Abschlag Strom Gewerbe', 1, r2(b / 1.19)]] }); }
  const konten = B.B(S).konten.filter(k => k.status === 'aktiv').length + (S.agg ? S.agg.konten || 0 : 0);
  { const f = fehlerJa() && konten > 5; const n = f ? Math.round(konten * 1.4 + 20) : konten; const netto = 2900 + n * 1.2; rechnung(S, 'bankos', { betrag: netto * 1.19, text: `BankOS Lizenz ${mon}: Grundgebühr + ${n} aktive Konten`, fehlerArt: f ? 'falscher_betrag' : null, soll: (2900 + konten * 1.2) * 1.19, positionen: [['Grundgebühr Kernbanklizenz', 1, 2900], ['Aktive Konten (Stichtag Monatsende)', n, 1.2]] }); }
  { const n = e.monatZaehler.schufa || 0; if (n || true) rechnung(S, 'schufa', { betrag: (39 + n * 4.5) * 1.19, text: `SCHUFA-Auskünfte Vormonat: ${n}`, positionen: [['Grundgebühr', 1, 39], ['Auskünfte', n, 4.5]] }); }
  rechnung(S, 'telekom', { betrag: 89.9, text: `CompanyFlex ${mon}` });
  rechnung(S, 'reinigung', { betrag: 238, text: `Unterhaltsreinigung ${mon}` });
  if (e.monatZaehler.karte) rechnung(S, 'karten', { betrag: e.monatZaehler.karte * 7.5 * 1.19, text: `Girocard-Neuausstellungen: ${e.monatZaehler.karte}`, positionen: [['Girocard', e.monatZaehler.karte, 7.5]] });
  // Mieten der weiteren Filialen laufen per Dauerauftrag (ausbau.js)
  if (r.chance(0.18)) rechnung(S, 'branchenbuch', { betrag: 698.11, text: 'Eintrag Gewerbeverzeichnis „Branchenbuch Rhein-Sieg Online“, Laufzeit 12 Monate (laut Auftragsformular)', fehlerArt: 'nicht_bestellt', soll: 0 });
  if (r.chance(0.08) && e.rechnungen.length > 8) { const alt = r.pick(e.rechnungen.filter(x => x.status === 'bezahlt' && S.zeit - x.datum < 40 * K.TAG)); if (alt) { const d = rechnung(S, alt.von, { betrag: alt.betrag, text: alt.text + ' (erneut gesendet)', fehlerArt: 'doppelt', soll: 0 }); d.nr = alt.nr; } }
  if (K.monat(S.zeit) === 5) rechnung(S, 'edb', { betrag: Math.max(1500, kz.einlagen * 0.0012), text: 'Jahresbeitrag Entschädigungseinrichtung deutscher Banken (Einlagensicherung)', faelligTage: 30 });
  if (K.monat(S.zeit) === 4) rechnung(S, 'ihk', { betrag: Math.max(320, kz.ergebnis * 0.004), text: 'IHK-Beitrag Grundbeitrag + Umlage', faelligTage: 30 });
  e.monatZaehler = {};
}

function freigeben(S, { id }) {
  const x = E(S).rechnungen.find(r => r.id === +id); if (!x || x.status !== 'offen') return fehler('Rechnung ist nicht offen.');
  if (S.team && S.team.vierAugen && !x.zweite) return fehler(x.weiter ? 'Die Rechnung liegt noch beim Rechnungswesen zur Prüfung.' : 'Vier-Augen-Prinzip: erst an das Rechnungswesen zur Prüfung weiterleiten.');
  x.status = 'bezahlt'; x.bezahlt = S.zeit; B.zahlen(S, x.filiale ? 'sach' : (VERTRAEGE.find(v => v.id === x.von) || { art: 'sach' }).art, x.betrag + (x.mahngebuehr || 0), `${x.nr} ${x.text}`);
  if (x.fehlerArt) { x.fehlerBezahlt = true; if (x.fehlerArt !== 'falscher_betrag') C.wert(S, { aufsicht: -0.3 }, 'Falsche Rechnung bezahlt'); }
  return { ok: true };
}
function weiterleiten(S, { id }) { const x = E(S).rechnungen.find(r => r.id === +id); if (!x || x.status !== 'offen') return fehler('Rechnung ist nicht offen.'); if (!S.team || !S.team.rewe) return fehler('Niemand im Rechnungswesen, der prüfen könnte.'); x.weiter = S.zeit; return { ok: true }; }
function reklamieren(S, { id, text }) {
  const x = E(S).rechnungen.find(r => r.id === +id); if (!x || x.status !== 'offen') return fehler('Rechnung ist nicht offen.');
  if (String(text || '').trim().length < 15) return fehler('Begründung für die Reklamation fehlt.');
  C.gesendet(S, { an: ABSENDER[x.von] || 'x:portal', betreff: `Reklamation Rechnung ${x.nr}`, text });
  x.status = 'reklamiert'; x.rekl = S.zeit; C.spaeter(S, C.R(S).int(60 * 4, 60 * 40), 'eigen', { rekl: x.id });
  return { ok: true };
}
function termin(S, d) {
  const x = d.rekl && E(S).rechnungen.find(r => r.id === d.rekl); if (!x) return;
  const von = ABSENDER[x.von] || 'x:portal';
  if (x.fehlerArt === 'nicht_bestellt') { x.status = 'storniert'; C.mail(S, { von, betreff: `AW: Reklamation Rechnung ${x.nr}`, text: 'Sehr geehrte Damen und Herren,\n\nwir haben den Vorgang geprüft und die Rechnung storniert.\n\nMit freundlichen Grüßen' }); return; }
  if (x.fehlerArt === 'doppelt') { x.status = 'storniert'; C.mail(S, { von, betreff: `AW: Reklamation Rechnung ${x.nr}`, text: 'Sehr geehrte Damen und Herren,\n\nSie haben recht, die Rechnung wurde versehentlich doppelt versandt und ist bereits beglichen. Bitte betrachten Sie das zweite Exemplar als gegenstandslos.\n\nMit freundlichen Grüßen' }); return; }
  if (x.fehlerArt === 'falscher_betrag') { x.status = 'storniert'; const n = rechnung(S, x.von, { betrag: x.soll, text: x.text.replace(/ \(Anpassung.*\)/, '') + ' – korrigierte Rechnung', still: true }); C.mail(S, { von, betreff: `Korrigierte Rechnung ${n.nr} (ersetzt ${x.nr})`, text: `Sehr geehrte Damen und Herren,\n\nvielen Dank für Ihren Hinweis. Die Rechnung ${x.nr} war fehlerhaft und wird storniert. Anbei die korrigierte Rechnung ${n.nr} über ${eur(n.betrag)}.\n\nMit freundlichen Grüßen`, anh: [`Rechnung_${n.nr}.pdf`] }); return; }
  x.status = 'offen'; C.mail(S, { von, betreff: `AW: Reklamation Rechnung ${x.nr}`, text: `Sehr geehrte Damen und Herren,\n\nwir haben Ihre Reklamation geprüft. Die Rechnung entspricht den vertraglichen Vereinbarungen. Wir bitten um Ausgleich bis ${K.datum(x.faellig)}.\n\nMit freundlichen Grüßen` });
}
function tagesabschluss(S) {
  for (const x of E(S).rechnungen.filter(x => x.status === 'offen' && x.soll > 0)) {
    const ueber = (S.zeit - x.faellig) / K.TAG;
    if (ueber > 7 && x.mahnstufe === 0) { x.mahnstufe = 1; x.mahngebuehr = 5; C.mail(S, { von: ABSENDER[x.von] || 'x:portal', betreff: `Zahlungserinnerung ${x.nr}`, text: `Sehr geehrte Damen und Herren,\n\nsicher haben Sie übersehen, dass unsere Rechnung ${x.nr} über ${eur(x.betrag)} am ${K.datum(x.faellig)} fällig war. Bitte überweisen Sie den Betrag zzgl. 5,00 € Mahngebühr innerhalb von 7 Tagen.\n\nMit freundlichen Grüßen`, wichtig: true }); }
    else if (ueber > 21 && x.mahnstufe === 1) { x.mahnstufe = 2; x.mahngebuehr = 15; C.wert(S, { ruf: -1, aufsicht: -0.4 }, 'Rechnung angemahnt'); C.mail(S, { von: ABSENDER[x.von] || 'x:portal', betreff: `2. Mahnung ${x.nr}${x.von === 'rhenag' ? ' – Androhung der Versorgungsunterbrechung' : ''}`, text: x.von === 'rhenag' ? `Sehr geehrte Damen und Herren,\n\ntrotz Erinnerung ist unsere Forderung über ${eur(x.betrag)} offen. Sollte der Betrag nicht binnen 8 Tagen eingehen, werden wir die Unterbrechung der Stromversorgung beim Netzbetreiber beauftragen.\n\nrhenag` : `Sehr geehrte Damen und Herren,\n\nunsere Forderung ${x.nr} ist weiterhin offen. Wir fordern Sie letztmalig auf, ${eur(x.betrag + 15)} innerhalb von 7 Tagen zu zahlen, andernfalls übergeben wir die Angelegenheit unserem Inkassodienst.\n\nMit freundlichen Grüßen`, wichtig: true }); }
    else if (ueber > 32 && x.mahnstufe === 2) { x.mahnstufe = 3; C.wert(S, { ruf: -3, kunden: -2 }, 'Inkasso/Sperre'); if (x.von === 'rhenag') { E(S).gesperrt.strom = S.zeit; C.mail(S, { von: 'x:rhenag', betreff: 'Unterbrechung der Stromversorgung', text: 'Die Stromversorgung Ihrer Abnahmestelle Kaiserstraße 12 wird morgen um 8:00 Uhr unterbrochen.' }); } }
  }
}
function ansicht(S) { const e = E(S); return { rechnungen: e.rechnungen.slice().reverse().map(x => ({ ...x, datumText: K.datum(x.datum), faelligText: K.datum(x.faellig), ueberfaellig: x.status === 'offen' && S.zeit > x.faellig })), vertraege: VERTRAEGE, konten: B.B(S).konten.filter(k => k.status === 'aktiv').length + (S.agg ? S.agg.konten || 0 : 0), zaehler: e.monatZaehler }; }

module.exports = { E, VERTRAEGE, weiterleiten, rechnung, monatsanfang, freigeben, reklamieren, termin, tagesabschluss, zaehlen, ansicht };
