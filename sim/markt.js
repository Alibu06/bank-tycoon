'use strict';
// Markt: EZB-Leitzins, Zinskurve, Konjunktur, Konditionen der Konkurrenz und wie stark Kunden auf deine Konditionen reagieren.
const K = require('./kalender.js');
const D = require('./daten.js');
const C = require('./kern.js');

// EZB-Ratssitzungen (geldpolitisch) – ab 2026 grob alle sechs Wochen, Donnerstag
function sitzungen(jahr) { const t = []; let z = K.zeitVon(`${jahr}-01-29`); while (K.jahr(z) === jahr) { t.push(z); z += 6 * 7 * K.TAG; } return t; }

function neuerMarkt(S) {
  S.markt = { leitzins: 2.0, hrg: 2.15, konjunktur: 1.0, trend: 0, kapital: 2.75, historie: [{ z: S.zeit, leitzins: 2.0 }], konk: {}, werbung: 0, ruf: 25, zuege: [] };
  for (const k of D.KONKURRENZ) S.markt.konk[k.id] = { ...k.zinsAbstand, gebuehr: k.id === 'ksk' ? 8.95 : k.id === 'vrbank' ? 7.9 : k.id === 'deutsche' ? 11.9 : 4.95 };
  return S.markt;
}
// Basis je Produkt aus Leitzins und Kapitalmarkt
function basis(S, p) {
  const M = S.markt; const L = M.leitzins;
  return { tagesgeld: L, festgeld12: L + 0.1, festgeld36: Math.max(L, M.kapital - 0.25), raten: L + 4.3, baufi: M.kapital + 1.0, firma: L + 3.6, kontokorrent: L + 6.6 }[p];
}
function konkurrenzZins(S, id, p) { const a = S.markt.konk[id]; const x = a[p] ?? a[p.replace(/\d+/, '')] ?? (p.startsWith('festgeld') ? a.tagesgeld + 0.3 : 0.3); return Math.round((basis(S, p) + x) * 100) / 100; }
function bester(S, p) { const kredit = !['tagesgeld', 'festgeld12', 'festgeld36'].includes(p); const z = D.KONKURRENZ.map(k => konkurrenzZins(S, k.id, p)); return kredit ? Math.min(...z) : Math.max(...z); }
function bundRendite(S, jahre) { const M = S.markt; return Math.round((M.leitzins + (M.kapital - M.leitzins) * Math.min(1, jahre / 10) - 0.05) * 100) / 100; }
// Wie attraktiv ist dein Angebot? >0 = besser als der beste Wettbewerber (in Prozentpunkten)
function vorsprung(S, p) {
  const eig = S.produkte[p]; if (!eig) return 0;
  if (p === 'giro') return (Math.min(...Object.values(S.markt.konk).map(k => k.gebuehr)) - eig.gebuehr) / 3;
  const kredit = eig.art === 'kredit'; const b = bester(S, p); return kredit ? b - eig.zins : eig.zins - b;
}

// Täglich: EZB, Konjunktur, Konkurrenz reagiert
function jedenTag(S, heute) {
  const M = S.markt; const r = C.R(S);
  M.konjunktur = Math.max(0.6, Math.min(2.2, M.konjunktur + (r() - 0.5) * 0.01 + M.trend * 0.004));
  if (r.chance(1 / 200)) M.trend = r.pick([-1, 0, 0, 1, 2]);
  M.kapital = Math.max(0.5, Math.min(6, M.kapital + (r() - 0.5) * 0.04 + (M.leitzins + 0.8 - M.kapital) * 0.004));
  if (sitzungen(K.jahr(heute)).includes(heute + 3 * K.TAG)) {
    const druck = (M.konjunktur - 1) * 1.2 + M.trend * 0.3 + (r() - 0.5);
    let d = 0; if (druck > 0.55) d = 0.25; else if (druck < -0.6) d = -0.25;
    if (M.leitzins + d < 0 || M.leitzins + d > 5) d = 0;
    M.leitzins = Math.round((M.leitzins + d) * 100) / 100; M.hrg = M.leitzins + 0.15; M.historie.push({ z: heute + 3 * K.TAG, leitzins: M.leitzins, d });
    C.mail(S, { von: 'x:buba', betreff: `EZB-Rat: ${d ? (d > 0 ? 'Leitzinsen um 0,25 Prozentpunkte angehoben' : 'Leitzinsen um 0,25 Prozentpunkte gesenkt') : 'Leitzinsen unverändert'}`, text: `Rundschreiben der Deutschen Bundesbank (Hauptverwaltung in Nordrhein-Westfalen)\n\nDer EZB-Rat hat in seiner heutigen Sitzung beschlossen, die Zinssätze ${d ? 'zu ändern' : 'unverändert zu lassen'}:\n\nEinlagefazilität: ${fmtP(M.leitzins)}\nHauptrefinanzierungsgeschäfte: ${fmtP(M.hrg)}\nSpitzenrefinanzierungsfazilität: ${fmtP(M.leitzins + 0.4)}\n\nDie Änderungen gelten ab dem kommenden Mittwoch.\n\nMit freundlichen Grüßen\nDeutsche Bundesbank`, zeit: heute + 3 * K.TAG + 14 * 60 + 15, kat: 'Aufsicht' });
  }
  // Konkurrenz reagiert auf dich, wenn du ihnen spürbar Kunden abnimmst
  if (K.wochentag(heute) === 1) for (const k of D.KONKURRENZ) {
    const a = M.konk[k.id];
    for (const p of ['tagesgeld', 'raten', 'baufi']) {
      const v = vorsprung(S, p); const druck = (S.stat && S.stat.neu7 && S.stat.neu7[p]) || 0;
      if (v > 0.25 && druck > 3 && r.chance(k.id === 'targo' ? 0.45 : k.id === 'ksk' ? 0.12 : 0.25)) {
        const schritt = p === 'tagesgeld' ? 0.1 : -0.1; a[p] = Math.round((a[p] + schritt) * 100) / 100;
        M.zuege.push({ z: heute, bank: k.name, produkt: p, text: `${k.name} ${p === 'tagesgeld' ? 'erhöht Tagesgeldzins' : 'senkt ' + (p === 'raten' ? 'Ratenkreditzins' : 'Bauzins')} auf ${fmtP(konkurrenzZins(S, k.id, p))}` });
        if (M.zuege.length > 60) M.zuege.shift();
      } else if (r.chance(0.08)) a[p] = Math.round((a[p] + (D.KONKURRENZ.find(x => x.id === k.id).zinsAbstand[p] - a[p]) * 0.3) * 100) / 100;
    }
  }
}
const fmtP = x => x.toFixed(2).replace('.', ',') + ' %';

module.exports = { neuerMarkt, basis, konkurrenzZins, bester, bundRendite, vorsprung, jedenTag, sitzungen, fmtP };
