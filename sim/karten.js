'use strict';
// Karten: girocard (Debit, über den Kartenservice hergestellt) und Visa-Kreditkarte über den Kartenpartner PAYONE.
// Die MKB gibt die Visa heraus (Lizenz über PAYONE), zieht die Monatsabrechnung per Lastschrift vom Girokonto ein und
// trägt das Ausfallrisiko. Erträge: Jahresentgelt und Interchange; Aufwand: Entgelt je Karte an PAYONE.
const K = require('./kalender.js');
const C = require('./kern.js');
const B = require('./bank.js');
const W = require('./welt.js');
const BL = require('./belege.js');

const fehler = t => ({ fehler: t });
const r2 = x => Math.round(x * 100) / 100;
const eur = x => (+x).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
const aktBesuch = (S, bid) => { const FI = require('./filiale.js'); const f = FI.F(S); const v = f.aktuell && FI.besuch(S, f.aktuell); return v && v.bid === +bid ? v : null; };
const L = k => k.karten || (k.karten = []);
const VISA = { classic: { name: 'MKB Visa Classic', gebuehr: 29, min: 500, max: 2500 }, gold: { name: 'MKB Visa Gold', gebuehr: 79, min: 2500, max: 10000 } };

function girocard(S, { konto, ersatz }) {
  const k = B.konto(S, konto); if (!k || k.produkt !== 'giro' || k.status !== 'aktiv') return fehler('Eine girocard gibt es nur zum aktiven Girokonto.');
  const offen = L(k).filter(c => c.art === 'giro' && ['bestellt', 'aktiv'].includes(c.status));
  if (offen.length && !ersatz) return fehler('Zu diesem Konto ist schon eine girocard bestellt bzw. aktiv. Bei Verlust: erst sperren, dann Ersatzkarte.');
  if (ersatz && L(k).some(c => c.art === 'giro' && c.status === 'aktiv')) return fehler('Die alte Karte ist noch aktiv: erst sperren.');
  const r = C.R(S); const p = C.buerger(S, k.kunde);
  const c = { id: C.nid(S), art: 'giro', nr: `${r.int(1000, 9999)}`, ablauf: `${String(K.monat(S.zeit)).padStart(2, '0')}/${String(K.jahr(S.zeit) + 4).slice(2)}`, status: 'bestellt', bestellt: S.zeit, name: `${p.v} ${p.n}` };
  L(k).push(c); require('./eigen.js').zaehlen(S, 'karte', 1);
  const tage = r.int(4, 6); c.ankunft = K.inDiensttagen(S.zeit, tage) + 10 * 60; c.pin = K.inDiensttagen(S.zeit, tage + r.int(1, 2)) + 10 * 60;
  C.um(S, c.pin, 'zv', { art: 'karteAktiv', konto: k.id, karte: c.id });
  const v = aktBesuch(S, k.kunde); if (v) { v.girocard = true; if (v.sub === 'karte' && k.karteGesperrt) v.dialog.push({ von: v.bid, text: 'Und die neue Karte kommt per Post? Prima.' }); }
  return { ok: true, ankunft: K.datum(c.ankunft) };
}
function visa(S, { konto, stufe, limit }) {
  const k = B.konto(S, konto); if (!k || k.produkt !== 'giro' || k.status !== 'aktiv') return fehler('Die Visa wird über das Girokonto abgerechnet: erst Girokonto eröffnen.');
  const p = C.buerger(S, k.kunde); if (p.typ === 'firma') return fehler('Firmenkreditkarten bietet PAYONE für die MKB noch nicht an.');
  if (L(k).some(c => c.art === 'visa' && ['beantragt', 'bestellt', 'aktiv'].includes(c.status))) return fehler('Es gibt schon eine Visa zu diesem Konto.');
  if (!aktBesuch(S, p.id)) return fehler('Den Kartenantrag unterschreibt die Kundin/der Kunde am Beratungsplatz.');
  const s = VISA[stufe]; if (!s) return fehler('Kartenart wählen.');
  const l = Math.round(+String(limit).replace(/\./g, '').replace(',', '.')); if (!(l >= s.min && l <= s.max)) return fehler(`${s.name}: Verfügungsrahmen ${s.min.toLocaleString('de-DE')} bis ${s.max.toLocaleString('de-DE')} €.`);
  const sch = BL.schufa(S, p.id); // SCHUFA-Abfrage gehört zum Antrag
  const c = { id: C.nid(S), art: 'visa', stufe, nr: `4${C.R(S).int(100, 999)} ${C.R(S).int(10, 99)}•• •••• ${C.R(S).int(1000, 9999)}`, limit: l, gebuehr: s.gebuehr, ablauf: `${String(K.monat(S.zeit)).padStart(2, '0')}/${String(K.jahr(S.zeit) + 4).slice(2)}`, status: 'beantragt', bestellt: S.zeit, name: `${p.v} ${p.n}`, schufa: sch.id, saldo: 0 };
  L(k).push(c); const v = aktBesuch(S, p.id); if (v) v.visa = true;
  C.um(S, K.inDiensttagen(S.zeit, 1) + 11 * 60, 'zv', { art: 'visaEntscheid', konto: k.id, karte: c.id });
  return { ok: true, schufa: sch.id };
}
// PAYONE prüft (Score, Einkommen gegen Limit). Ein zu hohes Limit genehmigt PAYONE – das Risiko trägt die MKB.
function entscheid(S, d) {
  const k = B.konto(S, d.konto); const c = k && L(k).find(x => x.id === d.karte); if (!c || c.status !== 'beantragt') return; const p = C.buerger(S, k.kunde);
  const hart = p.schufa < 90 || p.moral < 0.2;
  if (hart) { c.status = 'abgelehnt'; C.mail(S, { von: 'x:payone', betreff: `Kartenantrag ${c.name} – Ablehnung`, text: `Sehr geehrte Damen und Herren,\n\nden Antrag auf eine ${VISA[c.stufe].name} für ${c.name} können wir nach Prüfung der SCHUFA-Auskunft nicht annehmen.\n\nMit freundlichen Grüßen\nPAYONE GmbH · Issuing Services`, kat: 'Kunden' }); C.mail(S, { von: 'b:' + p.id, betreff: 'Kreditkarte?', text: `Guten Tag Herr Milovanovic,\n\nich habe Post bekommen, dass es mit der Kreditkarte nichts wird. Schade.\n\n${p.v} ${p.n}`, kat: 'Kunden' }); return; }
  c.status = 'bestellt'; c.ankunft = K.inDiensttagen(S.zeit, 5) + 10 * 60; c.pin = K.inDiensttagen(S.zeit, 7) + 10 * 60;
  C.mail(S, { von: 'x:payone', betreff: `Kartenantrag ${c.name} – Genehmigt`, text: `Sehr geehrte Damen und Herren,\n\ndie ${VISA[c.stufe].name} für ${c.name} (Verfügungsrahmen ${eur(c.limit)}) ist genehmigt und in Produktion. Karte und PIN gehen getrennt per Post an die Kundin/den Kunden.\n\nHinweis: Das Kreditrisiko aus dem Verfügungsrahmen trägt gemäß Kooperationsvertrag die kartenausgebende Bank.\n\nMit freundlichen Grüßen\nPAYONE GmbH · Issuing Services`, kat: 'Kunden' });
  C.um(S, c.pin, 'zv', { art: 'karteAktiv', konto: k.id, karte: c.id });
}
function aktiv(S, d) { const k = B.konto(S, d.konto); const c = k && L(k).find(x => x.id === d.karte); if (c && c.status === 'bestellt') { c.status = 'aktiv'; c.aktivZ = S.zeit; if (c.art === 'giro') k.karteGesperrt = null; } }
function sperren(S, { konto, karte, grund }) {
  const k = B.konto(S, konto); const c = k && L(k).find(x => x.id === +karte); if (!c) return fehler('Karte nicht gefunden.');
  if (c.status === 'gesperrt') return fehler('Schon gesperrt.'); c.status = 'gesperrt'; c.gesperrt = S.zeit; c.grund = grund || 'Verlust/Diebstahl';
  if (c.art === 'giro') { k.karteGesperrt = S.zeit; const v = aktBesuch(S, k.kunde); if (v && v.sub === 'karte') { v.erledigt = true; v.dialog.push({ von: v.bid, text: 'Puh, danke. Bekomme ich eine neue Karte?' }); } require('./eigen.js').zaehlen(S, 'karte', 0); }
  return { ok: true };
}
// Monatsabrechnung Visa: Umsätze des Monats per Lastschrift vom Girokonto, Erträge/Aufwand, Ausfälle
function monat(S) {
  const r = C.R(S);
  for (const k of B.B(S).konten.filter(k => k.status === 'aktiv' && k.karten)) {
    const p = C.buerger(S, k.kunde); if (!p) continue;
    for (const c of k.karten.filter(c => c.art === 'visa' && c.status === 'aktiv')) {
      B.zahlen(S, 'provAufwand', 1.5, 'PAYONE Kartenentgelt'); B.ertrag(S, 'provision', r2(c.gebuehr / 12), 'Jahresentgelt Visa (anteilig)');
      const umsatz = r2(c.limit * (0.04 + r() * 0.3)); if (umsatz < 5) continue;
      B.ertrag(S, 'provision', r2(umsatz * 0.003), 'Interchange Visa');
      // Fällt die Person aus, bleibt die Bank auf dem Kartenumsatz sitzen (bis zum Limit)
      const pd = Math.min(0.5, W.wahrePD(S, p, 0) / 12 * (0.6 + c.limit / Math.max(500, p.netto || 1000)));
      if (r.chance(pd)) { const verlust = r2(Math.min(c.limit, umsatz * r.int(2, 4))); B.zahlen(S, 'risiko', verlust, `Ausfall Visa ${c.nr}`); c.status = 'gesperrt'; c.grund = 'Zahlungsausfall'; c.verlust = verlust; C.wert(S, { aufsicht: -0.1 }, 'Ausfall Kreditkarte'); C.mail(S, { von: 'x:payone', betreff: `Visa ${c.nr}: Rücklastschrift, Karte gesperrt`, text: `Sehr geehrte Damen und Herren,\n\ndie Monatsabrechnung der Karte von ${c.name} (${eur(umsatz)}) konnte nicht eingezogen werden, offene Umsätze insgesamt ${eur(verlust)}. Wir haben die Karte gesperrt. Gemäß Kooperationsvertrag wurde der Betrag Ihrem Verrechnungskonto belastet.\n\nPAYONE GmbH · Issuing Services`, kat: 'Kunden' }); continue; }
      B.umsatz(S, k, -umsatz, `VISA-ABRECHNUNG ${c.nr.slice(-4)} · ${K.MON[(K.monat(S.zeit) + 10) % 12]}`, 'extern', { typ: 'visa', name: 'MKB Visa (PAYONE)' });
    }
  }
}
function ansicht(S, k) { return L(k).map(c => ({ ...c, bestelltText: K.datum(c.bestellt), ankunftText: c.ankunft ? K.datum(c.ankunft) : null, pinText: c.pin ? K.datum(c.pin) : null, stufeName: c.stufe ? VISA[c.stufe].name : 'girocard (Debit)' })); }
module.exports = { girocard, visa, entscheid, aktiv, sperren, monat, ansicht, VISA };
