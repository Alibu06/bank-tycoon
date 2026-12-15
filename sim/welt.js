'use strict';
// Welt: Menschen und Firmen in Siegburg und Umgebung. Jede Person hat eine verdeckte Wahrheit
// (echtes Einkommen, Ausgaben, Schulden, Zahlungsmoral), die der Spieler nur über Gespräch und Unterlagen erfährt.
const D = require('./daten.js');
const C = require('./kern.js');
const K = require('./kalender.js');

const ART = ['freundlich, gesprächig', 'knapp, sachlich', 'misstrauisch gegenüber Banken', 'ungeduldig', 'unsicher, fragt viel nach', 'selbstbewusst, verhandelt gern', 'herzlich, rheinisch', 'gestresst, wenig Zeit'];
// [männlich, weiblich, Brutto, beamtet, passende Branchen der Arbeitgeber]
const BERUFE = [
  ['Pflegefachmann', 'Pflegefachfrau', 3900, 0, ['Krankenhaus', 'Pflege']], ['Verwaltungsangestellter', 'Verwaltungsangestellte', 3600, 0, ['Verwaltung']],
  ['Erzieher', 'Erzieherin', 3500, 0, ['Kita']], ['Lagerist', 'Lageristin', 2900, 0, ['Logistik', 'Einzelhandel']], ['Elektroniker', 'Elektronikerin', 3700, 0, ['Handwerk Elektro', 'Industrie']],
  ['Kfz-Mechatroniker', 'Kfz-Mechatronikerin', 3300, 0, ['Autohandel']], ['Bürokaufmann', 'Bürokauffrau', 3200, 0, ['Handwerk', 'Handwerk Elektro', 'Logistik', 'Autohandel', 'Industrie', 'Versicherung']],
  ['Softwareentwickler', 'Softwareentwicklerin', 5600, 0, ['IT']], ['Lehrer', 'Lehrerin', 5200, 1, ['Schule']], ['Verkäufer', 'Verkäuferin', 2700, 0, ['Einzelhandel', 'Autohandel']],
  ['Berufskraftfahrer', 'Berufskraftfahrerin', 3100, 0, ['Logistik']], ['Ingenieur', 'Ingenieurin', 5900, 0, ['Industrie', 'IT']], ['Sachbearbeiter', 'Sachbearbeiterin', 4100, 0, ['Versicherung']],
  ['Polizeibeamter', 'Polizeibeamtin', 4300, 1, ['Polizei']], ['Medizinischer Fachangestellter', 'Medizinische Fachangestellte', 2900, 0, ['Arztpraxis', 'Krankenhaus']],
  ['Produktionshelfer', 'Produktionshelferin', 2600, 0, ['Zeitarbeit']], ['Metallbauer', 'Metallbauerin', 3400, 0, ['Handwerk']], ['Automobilkaufmann', 'Automobilkauffrau', 3500, 0, ['Autohandel']],
];
const BEAMT_AG = { Schule: ['Land NRW (Gesamtschule Siegburg)', 'Land NRW (Anno-Gymnasium Siegburg)'], Polizei: ['Polizeipräsidium Bonn', 'Kreispolizeibehörde Rhein-Sieg-Kreis'] };

function brutto2netto(brutto, stkl = 1) {
  // grob, aber konsistent: Steuer + SV wie in einer echten Abrechnung
  const sv = Math.round(brutto * 0.2075 * 100) / 100; // KV 8,55 + PV 1,8 + RV 9,3 + AV 1,3 (AN-Anteil, 2026 gerundet)
  const zve = Math.max(0, brutto * 12 - sv * 12 * 0.75 - 1230 - 36);
  const st = stkl === 3 ? 0.62 : stkl === 5 ? 1.35 : 1;
  let est = zve <= 12348 ? 0 : zve <= 17799 ? (zve - 12348) * 0.16 : zve <= 69878 ? 870 + (zve - 17799) * 0.27 : 14930 + (zve - 69878) * 0.42;
  est = Math.round(est * st / 12 * 100) / 100; const soli = 0;
  return { brutto, lst: est, soli, kv: Math.round(brutto * 0.0855 * 100) / 100, pv: Math.round(brutto * 0.018 * 100) / 100, rv: Math.round(brutto * 0.093 * 100) / 100, av: Math.round(brutto * 0.013 * 100) / 100, netto: Math.round((brutto - est - sv) * 100) / 100 };
}

function neuePerson(S, o = {}) {
  const r = C.R(S); S.buerger = S.buerger || [];
  const g = o.g || (r.chance(0.5) ? 'w' : 'm');
  const v = o.v || r.pick(g === 'w' ? D.VORNAMEN_W : D.VORNAMEN_M); const n = o.n || r.pick(D.NACHNAMEN);
  const alter = o.alter || r.int(21, 72);
  const umland = r.chance(0.3);
  const [str, teil] = r.pick(D.STRASSEN); const [plz, ort] = umland ? r.pick(D.ORTE_UMLAND) : ['53721', 'Siegburg'];
  const rente = alter >= 66;
  const bz = rente ? null : r.pick(BERUFE);
  const beruf = rente ? [g === 'w' ? 'Rentnerin' : 'Rentner', 0, 0] : [g === 'w' ? bz[1] : bz[0], bz[2], bz[3]];
  const passt = bz ? D.ARBEITGEBER.filter(a => bz[4].includes(a.branche)) : [];
  const ag = rente ? { n: 'Deutsche Rentenversicherung', sicher: 0.99, oeff: true } : beruf[2] ? { n: r.pick(BEAMT_AG[bz[4][0]] || ['Land NRW']), sicher: 0.99, oeff: true, beamt: true } : r.pick(passt.length ? passt : D.ARBEITGEBER.filter(a => !a.oeff));
  const brutto = rente ? 0 : Math.round(beruf[1] * (0.8 + r() * 0.45) / 10) * 10;
  const stkl = r.weighted([[1, 5], [3, 2], [4, 3], [5, 1]]);
  const lohn = rente ? null : brutto2netto(brutto, stkl);
  const netto = rente ? r.int(1150, 2300) : beruf[2] ? Math.round(brutto * 0.78) : lohn.netto;
  const haushalt = r.weighted([[1, 4], [2, 4], [3, 2], [4, 2]]);
  const miete = r.chance(0.35) ? 0 : Math.round((380 + haushalt * 180 + r.int(0, 300)) / 10) * 10;
  const moral = Math.max(0.05, Math.min(0.99, 0.62 + (r() - 0.5) * 0.7 + (ag.sicher - 0.75) * 0.4));
  const schulden = r.chance(0.35) ? Math.round(r.int(80, 520) / 10) * 10 : 0; // bestehende Raten anderswo
  const p = {
    id: C.nid(S), typ: 'privat', g, v, n, alter, geb: geburtstag(S, r, alter), strasse: `${str} ${r.int(1, 88)}`, stadtteil: umland ? ort : teil, plz, ort,
    tel: `0${r.pick(['151', '160', '170', '176', '2241', '2242'])} ${r.int(1000000, 9999999)}`, mail: `${v.toLowerCase().replace(/[^a-z]/g, '')}.${n.toLowerCase().replace(/ü/g, 'ue').replace(/ö/g, 'oe').replace(/ä/g, 'ae').replace(/ß/g, 'ss').replace(/[^a-z]/g, '')}@${r.pick(['gmx.de', 'web.de', 't-online.de', 'gmail.com'])}`,
    art: r.pick(ART), beruf: beruf[0], ag: ag.n, agSicher: ag.sicher, seit: Math.max(0, Math.min(alter - 18, r.int(0, 25))), brutto, stkl, netto, haushalt, miete,
    lebenshaltung: 520 + (haushalt - 1) * 260, schulden, moral, vermoegen: Math.round(Math.max(0, r() * r() * (alter * 2200)) / 100) * 100,
    ausweis: `L${r.int(10, 99)}${String.fromCharCode(65 + r.int(0, 25))}${r.int(100, 999)}${String.fromCharCode(70 + r.int(0, 15))}${r.int(1, 9)}`,
    hausbank: r.weighted(D.KONKURRENZ.map(k => [k.id, k.marktanteil])), kunde: false, bekannt: false,
  };
  // SCHUFA-Score aus der Wahrheit (mit Rauschen)
  p.schufa = Math.round(Math.max(55, Math.min(99.4, 80 + moral * 18 + (r() - 0.5) * 8 - (schulden > 300 ? 4 : 0))) * 100) / 100;
  Object.assign(p, o.wahr || {});
  S.buerger.push(p);
  return p;
}
function geburtstag(S, r, alter) { const y = K.jahr(S.zeit) - alter - (r.chance(0.5) ? 1 : 0); return `${String(r.int(1, 28)).padStart(2, '0')}.${String(r.int(1, 12)).padStart(2, '0')}.${y}`; }

const FIRMEN = [
  ['Bäckerei', 'Bäckerei & Café', 'Handwerk', 420000], ['Elektro', 'Elektrotechnik', 'Handwerk', 680000], ['Physio', 'Physiotherapie', 'Gesundheit', 310000], ['Kfz', 'Kfz-Werkstatt', 'Handwerk', 540000],
  ['IT', 'IT-Service', 'Dienstleistung', 390000], ['Gastro', 'Restaurant', 'Gastronomie', 460000], ['Bau', 'Bauunternehmung', 'Bau', 1900000], ['Spedition', 'Spedition', 'Logistik', 2600000],
  ['Friseur', 'Friseursalon', 'Handwerk', 190000], ['Blumen', 'Blumenhaus', 'Einzelhandel', 240000], ['Steuer', 'Steuerberatung', 'Freie Berufe', 520000], ['Zahnarzt', 'Zahnarztpraxis', 'Gesundheit', 880000],
];
function neueFirma(S, o = {}) {
  const r = C.R(S); const [k, art, branche, umsatzBasis] = o.art ? FIRMEN.find(f => f[0] === o.art) : r.pick(FIRMEN);
  const inh = neuePerson(S, { alter: r.int(32, 63) });
  const rf = umsatzBasis > 1500000 ? 'GmbH' : r.pick(['e.K.', 'GmbH', 'GmbH', 'UG (haftungsbeschränkt)']);
  const name = `${art} ${inh.n}${rf === 'e.K.' ? ' e.K.' : ' ' + rf}`;
  const umsatz = Math.round(umsatzBasis * (0.6 + r() * 0.9) / 1000) * 1000;
  const marge = 0.03 + r() * 0.12 - (r.chance(0.2) ? 0.08 : 0);
  const f = {
    id: C.nid(S), typ: 'firma', firma: name, rf, branche, art: inh.art, v: inh.v, n: inh.n, g: inh.g, inhaber: inh.id, geb: inh.geb, ausweis: inh.ausweis, strasse: inh.strasse, plz: inh.plz, ort: inh.ort, stadtteil: inh.stadtteil,
    tel: `02241 ${r.int(10000, 99999)}`, mail: `info@${inh.n.toLowerCase().replace(/[^a-z]/g, '')}-${k.toLowerCase()}.de`, hrb: rf === 'e.K.' ? `HRA ${r.int(3000, 6999)}` : `HRB ${r.int(9000, 21999)}`,
    gegruendet: K.jahr(S.zeit) - r.int(1, 30), umsatz, gewinn: Math.round(umsatz * marge), ma: Math.max(1, Math.round(umsatz / 85000)), moral: Math.max(0.1, Math.min(0.97, 0.55 + marge * 3 + (r() - 0.5) * 0.4)),
    schulden: r.chance(0.5) ? Math.round(umsatz * r() * 0.3 / 1000) * 1000 : 0, hausbank: inh.hausbank, kunde: false, bekannt: false,
  };
  f.schufa = Math.round(Math.max(40, Math.min(98, 70 + f.moral * 25)) * 100) / 100;
  S.buerger.push(f);
  return f;
}

// Wahre jährliche Ausfallwahrscheinlichkeit einer Person/Firma für eine neue Rate
function wahrePD(S, p, rate = 0) {
  if (p.typ === 'firma') { const dienst = rate * 12; const dscr = (p.gewinn + p.umsatz * 0.02) / Math.max(1, dienst + p.schulden * 0.12); return clamp(0.006 + (1 - p.moral) * 0.08 + (dscr < 1.2 ? 0.08 : dscr < 2 ? 0.02 : 0) + (p.fake ? 0.35 : 0), 0.002, 0.6); }
  // Mitantragsteller/in: dann haftet das zweite Einkommen mit
  const q = p.mitAntrag && p.partnerId ? (S.buerger || []).find(x => x.id === p.partnerId) : null; const netto = p.netto + (q ? q.netto : 0);
  const frei = netto - p.miete - p.lebenshaltung - p.schulden - rate;
  const quote = frei / Math.max(1, netto);
  let pd = 0.004 + (1 - p.moral) * 0.07 + (quote < 0 ? 0.22 : quote < 0.08 ? 0.08 : quote < 0.15 ? 0.03 : 0) + (1 - p.agSicher) * 0.03;
  if (p.fake) pd += 0.35;
  return clamp(pd, 0.002, 0.7);
}
// Partner/in im selben Haushalt (eigene Person mit Beruf und Einkommen, gleiche Anschrift)
function partner(S, p, o = {}) {
  if (p.partnerId) return S.buerger.find(x => x.id === p.partnerId) || null;
  if (p.typ !== 'privat' || p.partnerGeprueft) return null;
  const r = C.R(S); p.partnerGeprueft = true;
  if (!o.erzwingen && !(p.haushalt >= 2 && r.chance(0.78))) return null;
  if (p.haushalt < 2) { p.haushalt = 2; p.lebenshaltung = 520 + 260; }
  const g = r.chance(0.92) ? (p.g === 'w' ? 'm' : 'w') : p.g;
  const verh = r.chance(0.6);
  const q = neuePerson(S, { g, n: verh && r.chance(0.8) ? p.n : undefined, alter: Math.max(20, p.alter + r.int(-6, 6)), wahr: { strasse: p.strasse, plz: p.plz, ort: p.ort, stadtteil: p.stadtteil, haushalt: p.haushalt, miete: p.miete, lebenshaltung: p.lebenshaltung, schulden: 0, hausbank: p.hausbank, partnerId: p.id, partnerGeprueft: true, verheiratet: verh } });
  p.partnerId = q.id; p.verheiratet = verh; return q;
}
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

module.exports = { neuePerson, neueFirma, wahrePD, partner, brutto2netto, BERUFE, FIRMEN };
