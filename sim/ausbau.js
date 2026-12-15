'use strict';
// Ausbau: Phasenziele, weitere Filialen (erst Rhein-Sieg, dann NRW/Region, dann ganz Deutschland),
// Geschäft der Filialen als verdichtete Zahlen (S.agg), Jahresabschlussprüfung durch den Wirtschaftsprüfer.
const K = require('./kalender.js');
const C = require('./kern.js');
const B = require('./bank.js');
const M = require('./markt.js');

const fehler = t => ({ fehler: t });
const r2 = x => Math.round(x * 100) / 100;
const eur = x => Math.round(x).toLocaleString('de-DE') + ' €';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const GEO = { siegburg: [7.2052, 50.7998], hennef: [7.2836, 50.7756], troisdorf: [7.1557, 50.816], staugustin: [7.1867, 50.77], lohmar: [7.2153, 50.8395], koenigswinter: [7.192, 50.683], badhonnef: [7.227, 50.645], niederkassel: [7.039, 50.815], bornheim: [6.999, 50.76], rheinbach: [6.949, 50.626], eitorf: [7.448, 50.77], much: [7.403, 50.905], beuel: [7.125, 50.737],
  bonn: [7.0982, 50.7374], koeln: [6.9583, 50.9375], duesseldorf: [6.7735, 51.2277], leverkusen: [6.984, 51.0459], bergischgladbach: [7.136, 50.992], aachen: [6.0839, 50.7753], koblenz: [7.589, 50.3569], neuwied: [7.461, 50.428], euskirchen: [6.787, 50.66], gummersbach: [7.563, 51.027], trier: [6.6413, 49.749], dortmund: [7.4653, 51.5136], essen: [7.0116, 51.4556],
  berlin: [13.388, 52.517], hamburg: [9.9937, 53.5511], muenchen: [11.582, 48.1351], frankfurt: [8.6821, 50.1109], stuttgart: [9.1829, 48.7758], leipzig: [12.3731, 51.3397], dresden: [13.7373, 51.0504], hannover: [9.732, 52.3759], nuernberg: [11.0767, 49.4521], bremen: [8.8017, 53.0793], mannheim: [8.466, 49.4875], karlsruhe: [8.4037, 49.0069], muenster: [7.6261, 51.9607],
  freiburg: [7.8421, 47.999], kiel: [10.1228, 54.3233], rostock: [12.0991, 54.0924], erfurt: [11.0299, 50.9848], magdeburg: [11.6276, 52.1205], augsburg: [10.8978, 48.3705], regensburg: [12.1016, 49.0134], potsdam: [13.0645, 52.3906] };
// gleiche Projektion wie web/img/de-karte.svg (600 × 800)
const proj = ([lon, lat]) => [((lon - 5.7) * 0.6266038 * 97.434185 + 10).toFixed(1), ((55.15 - lat) * 97.434185 + 10).toFixed(1)];
// Standorte: [id, Ort, Einwohner, Kaufkraftindex, Konkurrenzdichte 0..1, ab Phase, Bundesland]
const STANDORTE = [
  ['hennef', 'Hennef (Sieg)', 48000, 1.04, 0.5, 1, 'NRW'], ['troisdorf', 'Troisdorf', 77000, 1.0, 0.6, 1, 'NRW'], ['staugustin', 'Sankt Augustin', 56000, 1.02, 0.55, 1, 'NRW'],
  ['lohmar', 'Lohmar', 31000, 1.08, 0.4, 1, 'NRW'], ['koenigswinter', 'Königswinter', 41000, 1.12, 0.45, 1, 'NRW'], ['badhonnef', 'Bad Honnef', 26000, 1.15, 0.45, 1, 'NRW'],
  ['niederkassel', 'Niederkassel', 39000, 1.03, 0.35, 1, 'NRW'], ['bornheim', 'Bornheim', 49000, 1.05, 0.45, 1, 'NRW'], ['rheinbach', 'Rheinbach', 27000, 1.04, 0.4, 1, 'NRW'],
  ['eitorf', 'Eitorf', 19000, 0.92, 0.35, 1, 'NRW'], ['much', 'Much', 15000, 0.97, 0.25, 1, 'NRW'], ['beuel', 'Bonn-Beuel', 70000, 1.06, 0.6, 1, 'NRW'],
  ['bonn', 'Bonn (Innenstadt)', 335000, 1.12, 0.85, 2, 'NRW'], ['koeln', 'Köln', 1080000, 1.05, 0.9, 2, 'NRW'], ['duesseldorf', 'Düsseldorf', 630000, 1.13, 0.9, 2, 'NRW'],
  ['leverkusen', 'Leverkusen', 167000, 1.0, 0.7, 2, 'NRW'], ['bergischgladbach', 'Bergisch Gladbach', 112000, 1.09, 0.65, 2, 'NRW'], ['aachen', 'Aachen', 250000, 0.96, 0.75, 2, 'NRW'],
  ['koblenz', 'Koblenz', 115000, 0.98, 0.65, 2, 'RP'], ['neuwied', 'Neuwied', 65000, 0.95, 0.55, 2, 'RP'], ['euskirchen', 'Euskirchen', 59000, 0.98, 0.5, 2, 'NRW'],
  ['gummersbach', 'Gummersbach', 51000, 0.97, 0.5, 2, 'NRW'], ['trier', 'Trier', 112000, 0.92, 0.6, 2, 'RP'], ['dortmund', 'Dortmund', 595000, 0.92, 0.85, 2, 'NRW'], ['essen', 'Essen', 585000, 0.95, 0.85, 2, 'NRW'],
  ['berlin', 'Berlin', 3700000, 0.98, 0.95, 3, 'BE'], ['hamburg', 'Hamburg', 1900000, 1.12, 0.95, 3, 'HH'], ['muenchen', 'München', 1510000, 1.3, 0.95, 3, 'BY'],
  ['frankfurt', 'Frankfurt am Main', 775000, 1.15, 0.98, 3, 'HE'], ['stuttgart', 'Stuttgart', 630000, 1.15, 0.9, 3, 'BW'], ['leipzig', 'Leipzig', 620000, 0.9, 0.7, 3, 'SN'],
  ['dresden', 'Dresden', 565000, 0.9, 0.7, 3, 'SN'], ['hannover', 'Hannover', 545000, 1.0, 0.8, 3, 'NI'], ['nuernberg', 'Nürnberg', 525000, 1.02, 0.8, 3, 'BY'],
  ['bremen', 'Bremen', 570000, 0.95, 0.8, 3, 'HB'], ['mannheim', 'Mannheim', 315000, 1.0, 0.75, 3, 'BW'], ['karlsruhe', 'Karlsruhe', 308000, 1.04, 0.75, 3, 'BW'],
  ['muenster', 'Münster', 320000, 1.05, 0.75, 3, 'NRW'], ['freiburg', 'Freiburg im Breisgau', 236000, 1.0, 0.7, 3, 'BW'], ['kiel', 'Kiel', 247000, 0.92, 0.65, 3, 'SH'],
  ['rostock', 'Rostock', 210000, 0.85, 0.55, 3, 'MV'], ['erfurt', 'Erfurt', 215000, 0.87, 0.6, 3, 'TH'], ['magdeburg', 'Magdeburg', 240000, 0.86, 0.6, 3, 'ST'],
  ['augsburg', 'Augsburg', 300000, 1.0, 0.75, 3, 'BY'], ['regensburg', 'Regensburg', 155000, 1.08, 0.65, 3, 'BY'], ['potsdam', 'Potsdam', 185000, 1.02, 0.6, 3, 'BB'],
].map(([id, ort, einw, kk, konk, ab, land]) => ({ id, ort, einw, kk, konk, ab, land, geo: GEO[id] }));
const TYPEN = {
  klein: { name: 'SB-/Kleinfiliale (2 Plätze)', invest: 180000, flaeche: 90, mieteQm: 14, personal: 2, faktor: 0.55 },
  standard: { name: 'Beratungsfiliale (4–6 Plätze)', invest: 380000, flaeche: 220, mieteQm: 16, personal: 4, faktor: 1 },
  flagship: { name: 'Flagship mit Firmenkundencenter', invest: 950000, flaeche: 520, mieteQm: 22, personal: 9, faktor: 1.7 },
};
const POLITIK = { konservativ: { k: 0.6, pd: 0.008 }, normal: { k: 1, pd: 0.016 }, offensiv: { k: 1.5, pd: 0.034 } };
const PERSONAL_KOSTEN = 3900 * 1.21; // Durchschnitt je Filialkraft inkl. AG-Anteil

function A(S) { return S.ausbau || (S.ausbau = { filialen: [], pruefungen: [], phasenLog: [] }); }
const filialen = S => A(S).filialen;
const offen = S => filialen(S).filter(f => f.status === 'offen');

// ---------- Phasen
const PHASEN = ['Ein-Mann-Bank', 'Kleinstadtbank', 'Regionalbank', 'Bundesweite Bank', 'Internationaler Konzern'];
function ziele(S) {
  const kz = B.kennzahlen(S); const ph = S.phase || 0; const au = require('./aufsicht.js').A(S);
  const ma = require('./personal.js').MA(S).filter(m => m.eintritt <= S.zeit).length;
  const L = {
    0: [['Kapitalplanung bei der BaFin eingereicht', !S.faelle.some(f => f.typ === 'erlaubnis' && f.status === 'offen')], ['80 Kundinnen und Kunden', kz.kunden >= 80, `${kz.kunden}/80`], ['2 Meldungen von der Bundesbank angenommen', au.meldungen.filter(m => m.status === 'angenommen').length >= 2]],
    1: [['3 Filialen geöffnet (inkl. Siegburg)', offen(S).length + 1 >= 3, `${offen(S).length + 1}/3`], ['4 Mitarbeitende', ma >= 4, `${ma}/4`], ['Bilanzsumme 40 Mio. €', kz.aktiva >= 40e6, eur(kz.aktiva)], ['Testat des Wirtschaftsprüfers', A(S).pruefungen.some(p => p.testat === 'uneingeschränkt')]],
    2: [['12 Filialen', offen(S).length + 1 >= 12, `${offen(S).length + 1}/12`], ['Bilanzsumme 400 Mio. €', kz.aktiva >= 4e8, eur(kz.aktiva)], ['Onlinebank live', !!(S.konzern && S.konzern.online === 'live')]],
    3: [['Börsengang', !!(S.konzern && S.konzern.boerse)], ['Bilanzsumme 3 Mrd. €', kz.aktiva >= 3e9, eur(kz.aktiva)]],
    4: [],
  }[ph] || [];
  return { phase: ph, name: PHASEN[ph], naechste: PHASEN[ph + 1] || null, ziele: L.map(([text, ok, stand]) => ({ text, ok: !!ok, stand: stand || '' })) };
}
function phasePruefen(S) {
  const z = ziele(S); if (!z.naechste || !z.ziele.length || !z.ziele.every(x => x.ok)) return;
  S.phase = (S.phase || 0) + 1; A(S).phasenLog.push({ z: S.zeit, phase: S.phase });
  const texte = {
    1: 'Die MKB ist keine Ein-Mann-Bank mehr: Du kannst jetzt Personal einstellen (BankOS › Personal) und weitere Filialen im Rhein-Sieg-Kreis eröffnen (BankOS › Filialen). Ab 50.000 € verlangt die MaRisk ein zweites Votum der Marktfolge.',
    2: 'Regionalbank: Standorte in ganz NRW und Rheinland-Pfalz, Konzern & Strategie (Onlinebank, AML-System).',
    3: 'Bundesweite Bank: Standorte in ganz Deutschland, Vorbereitung Börsengang.',
    4: 'Internationaler Konzern: Auslandstöchter und Übernahmen.',
  };
  C.mail(S, { von: 'x:investor', betreff: `Glückwunsch: Phase ${S.phase} – ${PHASEN[S.phase]}`, text: `Lieber Herr Milovanovic,\n\nich habe die Zahlen gesehen. Respekt!\n\n${texte[S.phase]}\n\nHerzliche Grüße\nFelix Strack`, kat: 'Sonstiges', wichtig: true });
  C.toast(S, 'bankos', `Phase ${S.phase}: ${PHASEN[S.phase]}`, texte[S.phase]);
  require('./personal.js').teamFlags(S);
}

// ---------- Filialen
function angebote(S) {
  // Immobilienangebote: je Standort ein Objekt, Miete schwankt mit Lage; neue Angebote jeden Monat
  const ph = S.phase || 0; const seed = K.monat(S.zeit) * 31 + K.jahr(S.zeit);
  return STANDORTE.filter(s => s.ab <= Math.max(1, ph) && !filialen(S).some(f => f.standort === s.id && f.status !== 'geschlossen')).map((s, i) => {
    const x = ((seed * 9301 + i * 49297) % 233280) / 233280; const lage = x < 0.33 ? 'Nebenstraße' : x < 0.75 ? 'Einkaufsstraße' : '1a-Lage Fußgängerzone';
    const mieteFaktor = (0.75 + x * 0.7) * (s.einw > 500000 ? 1.8 : s.einw > 150000 ? 1.35 : 1) * s.kk;
    return { ...s, lage, lageFaktor: 0.8 + x * 0.45, mieteFaktor: r2(mieteFaktor), potenzial: Math.round(s.einw * 0.04 * s.kk * (1 - s.konk * 0.55)) };
  });
}
function eroeffnen(S, { standort, typ = 'standard', leiter, politik = 'normal' }) {
  if (S.phase < 1) return fehler('Weitere Filialen gibt es ab Phase 1.');
  const a = angebote(S).find(x => x.id === standort); if (!a) return fehler('Standort nicht verfügbar.');
  const T = TYPEN[typ]; if (!T) return fehler('Filialtyp wählen.');
  const PE = require('./personal.js');
  const l = (S.welt.ma || []).find(m => m.id === leiter && m.rolle === 'filialleiter' && m.status !== 'ausgeschieden'); if (!l) return fehler('Jede Filiale braucht eine Filialleitung (Stelle „Filialleiter/in“ besetzen).');
  if (filialen(S).some(f => f.leiter === l.id && f.status !== 'geschlossen')) return fehler(`${l.v} ${l.n} leitet schon eine Filiale.`);
  const kz = B.kennzahlen(S); if (B.B(S).bundesbank - T.invest < kz.mindestreserve + 50000) return fehler('Nicht genug Liquidität für den Ausbau.');
  B.B(S).bundesbank = r2(B.B(S).bundesbank - T.invest); B.B(S).sach = r2(B.B(S).sach + T.invest); B.B(S).sachZugang = (B.B(S).sachZugang || 0) + T.invest;
  const miete = Math.round(T.flaeche * T.mieteQm * a.mieteFaktor * 1.19 / 10) * 10;
  const f = { id: 'f' + C.nid(S), standort: a.id, ort: a.ort, land: a.land, typ, lage: a.lage, lageFaktor: a.lageFaktor, potenzial: Math.round(a.potenzial * T.faktor), miete, leiter: l.id, politik, personal: T.personal, status: 'umbau', start: S.zeit, eroeffnung: K.inDiensttagen(S.zeit, 30 + C.R(S).int(0, 15)), kunden: 0, einlagen: 0, kredite: 0, ergebnis: [], risiko: 0 };
  l.filiale = f.id; filialen(S).push(f);
  C.um(S, f.eroeffnung + 9 * 60, 'ausbau', { art: 'eroeffnung', filiale: f.id });
  C.mail(S, { von: 'x:makler', betreff: `Mietvertrag ${a.ort}, ${a.lage}`, text: `Sehr geehrter Herr Milovanovic,\n\nanbei der unterschriebene Gewerbemietvertrag für ${a.ort} (${T.flaeche} m², ${a.lage}). Miete ${eur(miete)} monatlich inkl. USt, Laufzeit 10 Jahre.\n\nDie Umbauarbeiten (Tresor, Beratungsräume, SB-Bereich) beginnen nächste Woche. Geplante Eröffnung: ${K.datum(f.eroeffnung)}.\n\nMit freundlichen Grüßen\nImmobilien Breuer`, kat: 'Sonstiges' });
  return { ok: true, text: `Filiale ${a.ort} im Umbau (Investition ${eur(T.invest)}), Eröffnung am ${K.datum(f.eroeffnung)}.` };
}
function aendern(S, { filiale, politik, personal }) {
  const f = filialen(S).find(x => x.id === filiale); if (!f || f.status === 'geschlossen') return fehler('Filiale nicht gefunden.');
  if (politik && POLITIK[politik]) f.politik = politik;
  if (personal != null && personal !== '') { const n = Math.round(+personal); if (!(n >= 1 && n <= 40)) return fehler('Personal 1–40.'); f.personal = n; }
  return { ok: true, text: `Filiale ${f.ort} angepasst.` };
}
function schliessen(S, { filiale }) {
  const f = filialen(S).find(x => x.id === filiale); if (!f || f.status === 'geschlossen') return fehler('Filiale nicht gefunden.');
  f.status = 'geschlossen'; f.ende = S.zeit;
  // Ein Teil der Kundschaft geht mit dem Geld: Einlagen fließen ab, Kredite laufen weiter (als Bestand der Zentrale)
  const abfluss = f.einlagen * 0.35; aggBuchen(S, -abfluss, 0); f.einlagen = 0; f.kunden = 0;
  const l = (S.welt.ma || []).find(m => m.id === f.leiter); if (l) l.filiale = null;
  C.wert(S, { ruf: -2, team: -3 }, 'Filialschließung ' + f.ort);
  return { ok: true, text: `Filiale ${f.ort} geschlossen. ${eur(abfluss)} Einlagen abgezogen.` };
}
// Verdichtete Bilanzwirkung der Filialen: Einlagen (Passiva) und Kredite (Aktiva), Differenz über Bundesbankkonto
function aggBuchen(S, dE, dK) {
  const g = S.agg || (S.agg = { aktiva: 0, passiva: 0, rwa: 0, hqla: 0, sicht: 0, abfluss: 0, kunden: 0, konten: 0 });
  g.passiva = r2(g.passiva + dE); g.aktiva = r2(g.aktiva + dK); B.B(S).bundesbank = r2(B.B(S).bundesbank + dE - dK);
}
function aggNeu(S) {
  const g = S.agg || (S.agg = { aktiva: 0, passiva: 0, rwa: 0, hqla: 0, sicht: 0, abfluss: 0, kunden: 0, konten: 0 });
  g.rwa = r2(g.aktiva * 0.75); g.sicht = r2(g.passiva * 0.6); g.abfluss = r2(g.sicht * 0.08 + g.passiva * 0.4 * 0.05);
  g.kunden = filialen(S).reduce((a, f) => a + Math.round(f.kunden), 0); g.konten = Math.round(g.kunden * 1.4);
  require('./konzern.js').einheitenAgg(S);
}
function filialMonat(S) {
  const r = C.R(S); const kz = B.kennzahlen(S);
  const vors = (M.vorsprung(S, 'tagesgeld') + M.vorsprung(S, 'raten')) / 2; const ruf = S.werte.ruf || 30;
  const zinsK = S.produkte.raten.zins * 0.6 + S.produkte.baufi.zins * 0.4; const zinsE = S.produkte.tagesgeld.zins * 0.45;
  let ertragZ = 0, aufwandZ = 0, prov = 0, risiko = 0, pers = 0, miete = 0;
  for (const f of offen(S)) {
    const l = (S.welt.ma || []).find(m => m.id === f.leiter && m.status !== 'ausgeschieden');
    const skill = l ? l.skill : 0.15; const P = POLITIK[f.politik];
    const besetzung = Math.min(1.2, f.personal / TYPEN[f.typ].personal);
    const rate = Math.max(0.005, (0.025 + skill * 0.05 + vors * 0.025 + (ruf - 40) / 1500) * besetzung * f.lageFaktor);
    const dKunden = Math.max(-f.kunden * 0.03, (f.potenzial - f.kunden) * rate + r.int(-3, 3));
    f.kunden = Math.max(0, f.kunden + dKunden);
    const zielE = f.kunden * 14000 * (1 + vors * 0.15); const zielK = f.kunden * 9000 * P.k;
    let dE = (zielE - f.einlagen) * 0.35; let dK = (zielK - f.kredite) * 0.3;
    // Kapital- und Liquiditätsbremse: wenn die Quote knapp wird, vergeben die Filialen keine neuen Kredite
    if (kz.quote < 0.13 && dK > 0) { dK = 0; f.bremse = true; } else f.bremse = false;
    if (B.B(S).bundesbank + dE - dK < kz.mindestreserve + 100000 && dK > 0) dK = Math.max(0, B.B(S).bundesbank + dE - kz.mindestreserve - 100000);
    aggBuchen(S, dE, dK); f.einlagen = r2(f.einlagen + dE); f.kredite = r2(f.kredite + dK);
    const zE = f.kredite * zinsK / 100 / 12, zA = f.einlagen * zinsE / 100 / 12, pv = f.kunden * 0.62 * S.produkte.giro.gebuehr; const ftp = Math.max(0, f.einlagen - f.kredite) * S.markt.leitzins / 100 / 12; // Überschuss liegt bei der Bundesbank (Zins bucht die Zentrale)
    const ausfall = f.kredite * (P.pd * (1.3 - skill * 0.6) * (S.markt.konjunktur || 1)) / 12 * 0.45;
    const pk = f.personal * PERSONAL_KOSTEN; const me = f.miete + TYPEN[f.typ].flaeche * 4.5; // Miete + Strom/Reinigung
    ertragZ += zE; aufwandZ += zA; prov += pv; risiko += ausfall; pers += pk; miete += me;
    f.kredite = r2(f.kredite - ausfall); S.agg.aktiva = r2(S.agg.aktiva - ausfall);
    f.ergebnis.push({ iso: K.iso(S.zeit).slice(0, 7), e: Math.round(zE - zA + pv + ftp - ausfall - pk - me) }); if (f.ergebnis.length > 24) f.ergebnis.shift();
  }
  if (offen(S).length) {
    B.ertrag(S, 'zinsertrag', r2(ertragZ), 'Zinserträge Filialen'); B.zahlen(S, 'zinsaufwand', r2(aufwandZ), 'Zinsaufwand Filialen'); B.ertrag(S, 'provision', r2(prov), 'Kontoführung Filialen');
    B.guv(S, 'risiko', r2(risiko), 'Kreditausfälle Filialen (verdichtet)');
    B.zahlen(S, 'personal', r2(pers), 'Personal Filialen (verdichtet)'); B.zahlen(S, 'sach', r2(miete), 'Miete und Betrieb Filialen');
  }
  aggNeu(S);
}

// ---------- Kapitalerhöhung: frisches Eigenkapital gegen Anteile
function K_(S) { return S.konzern || (S.konzern = { anteilEigen: 1, runden: [] }); }
function bewertung(S) { const kz = B.kennzahlen(S); const monate = B.B(S).monate.slice(-3); const trend = monate.length ? monate.reduce((a, m) => a + (m.guv ? m.guv.zinsertrag - m.guv.zinsaufwand + m.guv.provision - m.guv.personal - m.guv.sach : 0), 0) / monate.length : 0; return Math.round(Math.max(kz.ek, kz.ek * (1.15 + (S.werte.ruf || 30) / 150) + Math.max(0, trend) * 24 + kz.kunden * 120 + offen(S).length * 150000) / 1000) * 1000; }
function kapitalerhoehung(S, { betrag }) {
  if (S.phase < 1) return fehler('Investoren steigen erst bei einer wachsenden Bank ein (ab Phase 1).');
  betrag = Math.round(+String(betrag).replace(/\./g, '').replace(',', '.')); const kz = B.kennzahlen(S);
  if (!(betrag >= 100000)) return fehler('Mindestens 100.000 €.'); if (betrag > Math.max(2e6, kz.ek * 2)) return fehler(`Mehr als ${eur(Math.max(2e6, kz.ek * 2))} bekommst du in einer Runde nicht zusammen.`);
  const k = K_(S); const pre = bewertung(S); const anteil = betrag / (pre + betrag);
  k.anteilEigen = r2(k.anteilEigen * (1 - anteil) * 10000) / 10000; k.runden.push({ z: S.zeit, betrag, pre, anteil: Math.round(anteil * 10000) / 100 });
  B.B(S).kapital = r2(B.B(S).kapital + betrag); B.B(S).bundesbank = r2(B.B(S).bundesbank + betrag);
  B.zahlen(S, 'sonstAufwand', r2(betrag * 0.015), 'Notar, Handelsregister, Beratung Kapitalerhöhung');
  C.mail(S, { von: 'x:investor', betreff: 'Kapitalerhöhung – Einzahlung erfolgt', text: `Lieber Herr Milovanovic,\n\ndie ${eur(betrag)} sind heute auf Ihrem Bundesbankkonto eingegangen. Wir halten damit ${(anteil * 100).toFixed(1).replace('.', ',')} % an der MKB (Bewertung vor Geld: ${eur(pre)}).\n\nIch freue mich auf die Zusammenarbeit – und auf die Quartalszahlen.\n\nFelix Strack`, kat: 'Sonstiges' });
  const fremd = 1 - k.anteilEigen;
  if (anteil >= 0.1 || fremd >= 0.1 && !k.inhaber) { k.inhaber = true; C.mail(S, { von: 'x:bafin', betreff: 'Inhaberkontrollverfahren § 2c KWG', kat: 'Aufsicht', text: `Sehr geehrter Herr Milovanovic,\n\ndurch die Kapitalerhöhung hält die Rheinland Family Office GmbH eine bedeutende Beteiligung (≥ 10 %) an Ihrem Institut. Wir führen das Inhaberkontrollverfahren nach § 2c KWG durch. Bitte stellen Sie sicher, dass die Anzeige über das MVP-Portal erfolgt.\n\nMit freundlichen Grüßen\nDr. Reuter` }); }
  if (k.anteilEigen < 0.5 && !k.mehrheitWeg) { k.mehrheitWeg = true; C.mail(S, { von: 'x:investor', betreff: 'Mehrheit', wichtig: true, kat: 'Sonstiges', text: 'Lieber Herr Milovanovic,\n\nmit dieser Runde halten Sie keine Mehrheit mehr. Wir wollen künftig bei Filialeröffnungen und größeren Krediten mitreden – ein Aufsichtsrat wäre angebracht.\n\nFelix Strack' }); }
  return { ok: true, text: `${eur(betrag)} Eigenkapital eingeworben (${(anteil * 100).toFixed(1).replace('.', ',')} % Anteile abgegeben). Du hältst noch ${(k.anteilEigen * 100).toFixed(1).replace('.', ',')} %.` };
}

// ---------- Jahresabschlussprüfung (jedes Jahr im Februar für das Vorjahr)
function pruefungStarten(S) {
  const jahr = K.jahr(S.zeit) - 1; if (A(S).pruefungen.some(p => p.jahr === jahr)) return;
  const p = { jahr, start: S.zeit, status: 'laufend' }; A(S).pruefungen.push(p);
  C.mail(S, { von: 'x:pruefer', betreff: `Prüfung des Jahresabschlusses ${jahr} (§ 340k HGB) – Prüfungsbeginn`, text: `Sehr geehrter Herr Milovanovic,\n\nwie vereinbart beginnen wir am ${K.datum(K.inDiensttagen(S.zeit, 2))} mit der Prüfung des Jahresabschlusses ${jahr}. Neben dem Abschluss prüfen wir nach § 29 KWG die Einhaltung der Anzeige- und Meldepflichten, die Kreditvergabe (Stichprobe), die Geldwäscheprävention (§ 27 Abs. 2 GwG) und die Ordnungsmäßigkeit der Geschäftsorganisation.\n\nBitte halten Sie Kundenakten, Kreditakten und Belege bereit. Den Prüfungsbericht erhalten Sie in etwa drei Wochen.\n\nMit freundlichen Grüßen\nRheinland Revision GmbH WPG`, kat: 'Aufsicht' });
  C.um(S, K.inDiensttagen(S.zeit, 15) + 10 * 60, 'ausbau', { art: 'pruefungEnde', jahr });
}
function pruefungEnde(S, jahr) {
  const p = A(S).pruefungen.find(x => x.jahr === jahr); if (!p || p.status !== 'laufend') return;
  const r = C.R(S); const bef = [];
  const kunden = S.buerger.filter(x => x.stamm && K.jahr(x.stamm.angelegt) <= jahr);
  const stamm = kunden.filter(x => (x.stamm.abweichungen || []).length || !x.stamm.legitimiert || (x.typ !== 'firma' && !x.stamm.ausweis)); if (stamm.length) bef.push([stamm.length > 5 ? 'wesentlich' : 'gering', `Kundenstammdaten: In ${stamm.length} von ${kunden.length} Kundenakten weichen Daten vom Ausweis ab oder die Ausweiskopie fehlt (§ 8 GwG).`]);
  const gwg = (S.gwg || []).filter(g => K.jahr(g.z) <= jahr && (g.status === 'offen' || (g.status === 'dokumentiert' && g.verdacht))); if (gwg.length) bef.push(['wesentlich', `Geldwäsche: ${gwg.length} Bareinzahlung(en) ab 10.000 € ohne ausreichende Klärung der Mittelherkunft bzw. ohne Verdachtsmeldung.`]);
  const KR = require('./kredit.js'); const ohneSchufa = KR.A(S).filter(a => K.jahr(a.z) <= jahr && a.votum && a.votum.entscheidung !== 'ablehnen' && !a.schufa); if (ohneSchufa.length) bef.push([ohneSchufa.length > 3 ? 'wesentlich' : 'gering', `Kreditvergabe: ${ohneSchufa.length} Kredit(e) ohne Bonitätsauskunft genehmigt (Art. 18 Abs. 1 Verbraucherkreditrichtlinie / § 18a KWG).`]);
  const ohneHH = KR.A(S).filter(a => K.jahr(a.z) <= jahr && a.votum && a.votum.entscheidung !== 'ablehnen' && !a.hh); if (ohneHH.length) bef.push(['gering', `Kreditvergabe: ${ohneHH.length} Kredit(e) ohne dokumentierte Haushalts- bzw. Kapitaldienstrechnung.`]);
  const falsch = require('./eigen.js').E(S).rechnungen.filter(x => K.jahr(x.datum) <= jahr && x.fehlerBezahlt); if (falsch.length) bef.push(['gering', `Eigenbetrieb: ${falsch.length} fehlerhafte Eingangsrechnung(en) bezahlt (Betrag abweichend, doppelt oder nicht bestellt).`]);
  const meld = require('./aufsicht.js').A(S).meldungen.filter(m => m.versuche > 2 || m.zwangsgeld); if (meld.length) bef.push(['gering', `Meldewesen: ${meld.length} Meldung(en) erst nach mehreren Korrekturen oder verspätet.`]);
  const wes = bef.filter(b => b[0] === 'wesentlich').length;
  p.befunde = bef; p.status = 'fertig'; p.testat = wes >= 2 ? 'eingeschränkt' : 'uneingeschränkt';
  const kz = B.kennzahlen(S); const honorar = Math.round(Math.max(24000, kz.aktiva * 0.00045) / 100) * 100;
  require('./eigen.js').rechnung(S, 'pruefer', { betrag: honorar * 1.19, text: `Prüfung Jahresabschluss ${jahr} gemäß § 340k HGB, Honorar laut Auftragsbestätigung`, faelligTage: 30 });
  const pb = require('./belege.js').amtlich(S, null, `Prüfungsbericht ${jahr}`, { behoerde: 'Rheinland Revision GmbH Wirtschaftsprüfungsgesellschaft', adresse: 'Adenauerallee 136 · 53113 Bonn', kopfRechts: ['Vertraulich', K.datum(S.zeit)], titel: `Bericht über die Prüfung des Jahresabschlusses zum 31.12.${jahr}`, untertitel: 'Milovanovic Kreditbank AG, Siegburg', absaetze: ['# Prüfungsauftrag', `Wir wurden gewählt, den Jahresabschluss zum 31.12.${jahr} unter Einbeziehung der Buchführung und den Lagebericht zu prüfen (§ 340k HGB) sowie die Einhaltung der Pflichten nach dem Geldwäschegesetz (§ 27 Abs. 2 KWG).`, '# Feststellungen', ...(bef.length ? bef.map((b, i) => `| ${i + 1}. [${b[0]}] ${b[1]}`) : ['| Wesentliche Feststellungen haben sich nicht ergeben.']), '# Bestätigungsvermerk', p.testat === 'uneingeschränkt' ? 'Nach unserer Beurteilung entspricht der Jahresabschluss in allen wesentlichen Belangen den deutschen handelsrechtlichen Vorschriften. Wir erteilen einen uneingeschränkten Bestätigungsvermerk.' : 'Mit Ausnahme der oben genannten wesentlichen Feststellungen entspricht der Jahresabschluss den Vorschriften. Wir erteilen einen EINGESCHRÄNKTEN Bestätigungsvermerk.'], ort: `Bonn, ${K.datum(S.zeit)}`, unterschrift: 'Dr. Brandt', zeichnung: 'Dr. Jörg Brandt, Wirtschaftsprüfer          Lena Hoss, Wirtschaftsprüferin', siegel: 'Wirtschaftsprüfer · Rheinland Revision' });
  C.mail(S, { anhBeleg: [pb.id], von: 'x:pruefer', betreff: `Prüfungsbericht Jahresabschluss ${jahr}`, wichtig: true, kat: 'Aufsicht', text: `Sehr geehrter Herr Milovanovic,\n\nwir haben die Prüfung abgeschlossen. ${p.testat === 'uneingeschränkt' ? 'Wir erteilen dem Jahresabschluss einen uneingeschränkten Bestätigungsvermerk.' : 'Wir können den Bestätigungsvermerk nur EINGESCHRÄNKT erteilen.'}\n\n${bef.length ? 'Feststellungen:\n' + bef.map((b, i) => `${i + 1}. [${b[0]}] ${b[1]}`).join('\n') : 'Wesentliche Feststellungen haben sich nicht ergeben.'}\n\nDer Bericht geht gemäß § 26 KWG auch an die BaFin und die Deutsche Bundesbank.\n\nMit freundlichen Grüßen\nRheinland Revision GmbH WPG`, anh: [`Pruefungsbericht_${jahr}.pdf`] });
  C.wert(S, { aufsicht: p.testat === 'uneingeschränkt' ? 4 - bef.length : -10 - wes * 2 }, `Jahresabschlussprüfung ${jahr}`);
}

// ---------- Hooks
function tag(S, heute) {
  if (K.monat(heute) === 2 && K.istDiensttag(heute) && K.jahr(heute) >= 2027) pruefungStarten(S);
  if (K.istDiensttag(heute)) phasePruefen(S);
  require('./konzern.js').tag(S, heute);
}
function monat(S) { filialMonat(S); require('./konzern.js').monat(S); }
function termin(S, d) {
  if (d.art === 'eroeffnung') { const f = filialen(S).find(x => x.id === d.filiale); if (!f || f.status !== 'umbau') return; f.status = 'offen'; f.eroeffnet = S.zeit; C.toast(S, 'bankos', 'Filiale eröffnet', `Die MKB-Filiale ${f.ort} ist geöffnet.`); C.wert(S, { ruf: 2 }, 'Neue Filiale ' + f.ort); C.mail(S, { von: 'x:presse', betreff: `MKB eröffnet in ${f.ort}`, text: `Guten Tag Herr Milovanovic,\n\nzur Eröffnung in ${f.ort} bringen wir morgen einen kurzen Bericht mit Foto. Viel Erfolg!\n\nRhein-Sieg-Anzeiger`, kat: 'Sonstiges' }); }
  if (d.art === 'pruefungEnde') pruefungEnde(S, d.jahr);
}
function aktion(S, d) {
  switch (d.was) {
    case 'eroeffnen': return eroeffnen(S, d);
    case 'aendern': return aendern(S, d);
    case 'schliessen': return schliessen(S, d);
    case 'kapital': return kapitalerhoehung(S, d);
    case 'projekt': return require('./konzern.js').projektStarten(S, d);
  }
  return fehler('Unbekannt.');
}

// ---------- Ansichten für BankOS (Personal, Filialen, Konzern) als HTML
const tagH = (t, k) => `<span class="bo-tag ${k}">${esc(t)}</span>`;
function ansicht(S, bereich, q = {}) {
  if (bereich === 'personal') return { html: personalHtml(S, q) };
  if (bereich === 'filialen') return { html: filialenHtml(S, q) };
  if (bereich === 'konzern') return { html: konzernHtml(S) };
  return { html: '<div class="bo-card bo-mu">Noch nicht verfügbar.</div>' };
}
function personalHtml(S, q) {
  const PE = require('./personal.js'); const P = PE.P(S); const ma = (S.welt.ma || []);
  const zuf = z => z >= 65 ? tagH('zufrieden', 'g') : z >= 40 ? tagH('geht so', 'o') : tagH('unzufrieden', 'r');
  const team = `<div class="bo-card"><h3>Team <small>${PE.MA(S).length} Mitarbeitende</small></h3><table class="bo-t"><tr><th>Name</th><th>Stelle</th><th>Eintritt</th><th class="r">Gehalt</th><th>Urlaub</th><th>Stimmung</th><th>Status</th><th></th></tr>${ma.filter(m => m.status !== 'ausgeschieden').map(m => `<tr><td><b>${esc(m.v + ' ' + m.n)}</b><br><small class="bo-mu">${esc(m.mail)}</small></td><td>${esc(m.rolleText)}${m.filiale && m.filiale !== 'siegburg' ? `<br><small>${esc((filialen(S).find(f => f.id === m.filiale) || {}).ort || '')}</small>` : ''}</td><td>${K.datum(m.eintritt)}</td><td class="r">${eur(m.gehalt)}</td><td>${m.urlaub} Tage</td><td>${zuf(m.zufrieden)}</td><td>${m.eintritt > S.zeit ? tagH('beginnt bald', 'b') : m.krankBis > S.zeit ? tagH('krank', 'r') : m.urlaubBis > S.zeit && m.urlaubVon <= S.zeit ? tagH('Urlaub', 'n') : m.kuendigt ? tagH('gekündigt', 'r') : tagH('da', 'g')}</td><td style="white-space:nowrap"><input data-k="g_${m.id}" placeholder="neues Gehalt" style="width:100px"> <button class="bo-btn" data-a="personal" data-v="gehalt" data-d='{"ma":"${m.id}"}' data-felder="g_${m.id}">Gehalt ändern</button> <button class="bo-btn rot" data-a="personal" data-v="kuendigen" data-d='{"ma":"${m.id}"}'>Kündigen</button></td></tr>`).join('') || '<tr><td colspan="8" class="bo-mu">Noch niemand eingestellt. Du machst alles allein.</td></tr>'}</table></div>`;
  const rollen = Object.entries(PE.ROLLEN).map(([k, R]) => `<option value="${k}">${esc(R.titel)} (Markt ${R.spanne[0].toLocaleString('de-DE')}–${R.spanne[1].toLocaleString('de-DE')} €)</option>`).join('');
  const anz = `<div class="bo-card"><h3>Stellenanzeige schalten <small>StepStone · erscheint sofort</small></h3><div class="bo-f"><label>Stelle</label><select data-k="pa_rolle">${rollen}</select><label>Monatsgehalt brutto (€)</label><input data-k="pa_gehalt" placeholder="z. B. 3.600"><label>Portal</label><select data-k="pa_portal"><option value="stepstone">StepStone Standard (1.290 € netto)</option><option value="premium">StepStone Premium, Top-Platzierung (2.190 € netto)</option><option value="agentur">Jobbörse der Agentur für Arbeit (kostenlos)</option></select><label>Anzeigentext</label><textarea data-k="pa_text" style="height:70px" placeholder="Was erwartet die Leute bei der MKB? Ein guter Text bringt mehr Bewerbungen."></textarea></div><div style="margin-top:8px"><button class="bo-btn pri" data-a="personal" data-v="anzeige" data-felder="pa_rolle,pa_gehalt,pa_portal,pa_text" data-map="rolle,gehalt,portal,text">Anzeige schalten</button></div>
    ${P.anzeigen.length ? `<table class="bo-t" style="margin-top:10px"><tr><th>Stelle</th><th>Gehalt</th><th>Portal</th><th>seit</th><th>Status</th></tr>${P.anzeigen.slice().reverse().map(a => `<tr><td>${esc(PE.ROLLEN[a.rolle].titel)}</td><td>${eur(a.gehalt)}</td><td>${a.portal}</td><td>${K.datum(a.z)}</td><td>${a.status === 'aktiv' && S.zeit < a.bis ? tagH('aktiv', 'b') : tagH(a.status === 'besetzt' ? 'besetzt' : 'abgelaufen', 'n')}</td></tr>`).join('')}</table>` : ''}</div>`;
  const st = { neu: ['neu', 'b'], gesehen: ['gesichtet', 'n'], eingeladen: ['Interview vereinbart', 'o'], interviewt: ['Interview geführt', 'o'], eingestellt: ['eingestellt', 'g'], abgesagt: ['abgesagt', 'n'], zurueckgezogen: ['zurückgezogen', 'r'] };
  const bew = `<div class="bo-card"><h3>Bewerbungen <small>${P.bewerber.filter(b => ['neu', 'gesehen', 'eingeladen', 'interviewt'].includes(b.status)).length} offen</small></h3><table class="bo-t"><tr><th>Name</th><th>Stelle</th><th>Eingang</th><th>Unterlagen</th><th>Interview</th><th>Status</th><th></th></tr>${P.bewerber.slice().reverse().slice(0, 40).map(b => { const p = C.buerger(S, b.bid); const offenB = ['neu', 'gesehen', 'eingeladen', 'interviewt'].includes(b.status); return `<tr><td><b>${esc(p.v + ' ' + p.n)}</b><br><small class="bo-mu">${esc(p.ort)}, ${p.alter} J.</small></td><td>${esc(PE.ROLLEN[b.rolle].kurz)}</td><td>${K.datum(b.z)}</td><td>${(b.belege || []).map((id, i) => `<span class="bo-beleg" style="display:inline-flex;padding:2px 8px;margin:0 4px 2px 0" data-a="beleg" data-v="${id}"><span class="pdf">PDF</span>${i ? 'Zeugnis' : 'Lebenslauf'}</span>`).join('')}</td><td>${b.interview.length ? `<small>${b.interview.length} Fragen</small>` : '—'}</td><td>${tagH(...st[b.status])}</td><td style="white-space:nowrap">${offenB ? `${['neu', 'gesehen'].includes(b.status) ? `<button class="bo-btn" data-a="personal" data-v="einladen" data-d='{"id":${b.id}}'>Zum Interview einladen</button> ` : ''}<input data-k="eg_${b.id}" placeholder="Gehalt €" style="width:90px"> <button class="bo-btn pri" data-a="personal" data-v="einstellen" data-d='{"id":${b.id}}' data-felder="eg_${b.id}" data-map="gehalt">Angebot</button> <button class="bo-btn rot" data-a="personal" data-v="absagen" data-d='{"id":${b.id}}'>Absage</button>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="7" class="bo-mu">Noch keine Bewerbungen.</td></tr>'}</table><div class="bo-hint" style="margin-top:8px">Arbeitszeugnisse sind verschlüsselt: „stets zu unserer vollsten Zufriedenheit“ ist sehr gut, „hat sich bemüht“ ist mangelhaft. Im Telefoninterview erfährst du mehr – aber nur, wenn du fragst.</div></div>`;
  const lohn = `<div class="bo-card"><h3>Lohn und Gehalt <small>Bewegungsdaten aus Teams (Überstunden) selbst erfassen, dann freigeben</small></h3>${P.lohnlaeufe.slice().reverse().slice(0, 6).map(l => `<div style="margin-bottom:10px"><b>${K.MON[+l.monat.slice(5) - 1]} ${l.monat.slice(0, 4)}</b> ${l.status === 'offen' ? tagH('offen, Frist ' + K.datum(l.frist), S.zeit > l.frist ? 'r' : 'o') : tagH('bezahlt ' + eur(l.summe), 'g')}<table class="bo-t"><tr><th>Mitarbeiter/in</th><th class="r">Grundgehalt</th><th>Überstunden (h)</th><th class="r">Auszahlung brutto</th></tr>${l.positionen.map(pos => { const m = ma.find(x => x.id === pos.ma) || { v: '?', n: '' }; return `<tr><td>${esc(m.v + ' ' + m.n)}</td><td class="r">${eur(pos.brutto)}</td><td>${l.status === 'offen' ? `<input data-k="ue_${l.id}_${pos.ma}" value="0" style="width:70px">` : (pos.ist ? pos.ist.ueberstunden : 0)}</td><td class="r">${pos.betrag ? eur(pos.betrag) : '—'}</td></tr>`; }).join('')}</table>${l.status === 'offen' ? `<button class="bo-btn pri" style="margin-top:6px" data-a="personal" data-v="lohn" data-d='{"id":${l.id}}' data-felder="${l.positionen.map(pos => `ue_${l.id}_${pos.ma}`).join(',')}">Abrechnen und Sammelüberweisung freigeben</button>` : ''}</div>`).join('') || '<div class="bo-mu">Der erste Lohnlauf erscheint ab dem 18. des Monats, sobald jemand eingestellt ist.</div>'}</div>`;
  return `<div class="bo-h1">Personal <small>Phase ${S.phase}: ${PHASEN[S.phase]}</small></div>${team}<div class="bo-g2">${anz}${lohn}</div>${bew}`;
}
function filialenHtml(S) {
  const ma = (S.welt.ma || []).filter(m => m.rolle === 'filialleiter' && m.status !== 'ausgeschieden' && !filialen(S).some(f => f.leiter === m.id && f.status !== 'geschlossen'));
  const liste = `<div class="bo-card"><h3>Filialnetz <small>${offen(S).length + 1} geöffnet</small></h3><table class="bo-t"><tr><th>Filiale</th><th>Typ</th><th>Leitung</th><th class="r">Kunden</th><th class="r">Einlagen</th><th class="r">Kredite</th><th class="r">Ergebnis Vormonat</th><th>Kreditpolitik</th><th>Personal</th><th></th></tr>
    <tr><td><b>Siegburg</b> (Zentrale)</td><td>Stammhaus</td><td>Du</td><td class="r" colspan="3"><small class="bo-mu">siehe Kunden / Kreditbestand</small></td><td></td><td></td><td></td><td></td></tr>
    ${filialen(S).filter(f => f.status !== 'geschlossen').map(f => { const l = (S.welt.ma || []).find(m => m.id === f.leiter); const e = f.ergebnis[f.ergebnis.length - 1]; return `<tr><td><b>${esc(f.ort)}</b><br><small class="bo-mu">${esc(f.lage)} · Miete ${eur(f.miete)}</small></td><td>${esc(TYPEN[f.typ].name)}</td><td>${l ? esc(l.v + ' ' + l.n) : tagH('unbesetzt', 'r')}</td><td class="r">${f.status === 'umbau' ? tagH('Umbau bis ' + K.datum(f.eroeffnung), 'o') : Math.round(f.kunden).toLocaleString('de-DE')}</td><td class="r">${eur(f.einlagen)}</td><td class="r">${eur(f.kredite)}${f.bremse ? '<br>' + tagH('Kreditstopp (Quote)', 'r') : ''}</td><td class="r" style="color:${e && e.e < 0 ? '#c01f1f' : '#24813a'}">${e ? eur(e.e) : '—'}</td><td><select data-k="fp_${f.id}">${Object.keys(POLITIK).map(p => `<option ${p === f.politik ? 'selected' : ''}>${p}</option>`).join('')}</select></td><td><input data-k="fn_${f.id}" value="${f.personal}" style="width:50px"></td><td style="white-space:nowrap"><button class="bo-btn" data-a="ausbau" data-v="aendern" data-d='{"filiale":"${f.id}"}' data-felder="fp_${f.id},fn_${f.id}" data-map="politik,personal">Übernehmen</button> <button class="bo-btn rot" data-a="ausbau" data-v="schliessen" data-d='{"filiale":"${f.id}"}'>Schließen</button></td></tr>`; }).join('')}</table>
    <div class="bo-hint" style="margin-top:8px">Filialen wachsen je nach Standortpotenzial, Leitung, Personal, Konditionen und Ruf. Offensive Kreditpolitik bringt Wachstum, aber mehr Ausfälle. Fällt die Gesamtkapitalquote unter 13 %, stoppen die Filialen neue Kredite.</div></div>`;
  const ang = angebote(S);
  const neu = `<div class="bo-card"><h3>Standortangebote <small>${S.phase >= 3 ? 'ganz Deutschland' : S.phase >= 2 ? 'NRW und Rheinland-Pfalz' : 'Rhein-Sieg-Kreis und Bonn-Beuel'}</small></h3>${ma.length ? '' : '<div class="bo-hint" style="margin-bottom:8px">Für jede Filiale brauchst du eine Filialleitung. Schalte unter Personal eine Anzeige „Filialleiter/in“.</div>'}<table class="bo-t"><tr><th>Ort</th><th>Land</th><th class="r">Einwohner</th><th>Kaufkraft</th><th>Wettbewerb</th><th>Objekt</th><th class="r">Potenzial (Kunden)</th><th></th></tr>${ang.map(a => `<tr><td><b>${esc(a.ort)}</b></td><td>${a.land}</td><td class="r">${a.einw.toLocaleString('de-DE')}</td><td>${Math.round(a.kk * 100)}</td><td>${a.konk > 0.8 ? tagH('sehr hoch', 'r') : a.konk > 0.55 ? tagH('hoch', 'o') : tagH('mittel', 'g')}</td><td>${esc(a.lage)}<br><small class="bo-mu">Miete ca. ${eur(TYPEN.standard.flaeche * TYPEN.standard.mieteQm * a.mieteFaktor * 1.19)} (Standard)</small></td><td class="r">${a.potenzial.toLocaleString('de-DE')}</td><td style="white-space:nowrap"><select data-k="ft_${a.id}">${Object.entries(TYPEN).map(([k, t]) => `<option value="${k}" ${k === 'standard' ? 'selected' : ''}>${esc(t.name)} – ${eur(t.invest)}</option>`).join('')}</select> <select data-k="fl_${a.id}"><option value="">Leitung …</option>${ma.map(m => `<option value="${m.id}">${esc(m.v + ' ' + m.n)}</option>`).join('')}</select> <button class="bo-btn pri" data-a="ausbau" data-v="eroeffnen" data-d='{"standort":"${a.id}"}' data-felder="ft_${a.id},fl_${a.id}" data-map="typ,leiter">Mieten und umbauen</button></td></tr>`).join('')}</table></div>`;
  return `<div class="bo-h1">Filialen <small>Phase ${S.phase}: ${PHASEN[S.phase]}</small></div>${liste}${karteHtml(S, ang)}${S.phase >= 1 ? neu : ''}`;
}
function karteHtml(S, ang) {
  const vb = S.phase >= 3 ? [0, 0, 600, 800] : S.phase >= 2 ? [20, 330, 210, 280] : [112, 382, 42, 56]; const k = vb[3] / 520 / 3.2; // Symbolgröße in Bildschirmpixeln (Karte ist 520 px hoch)
  const dot = (id, farbe, r, rand, titel) => { const [x, y] = proj(GEO[id]); return `<circle cx="${x}" cy="${y}" r="${r * k * 6}" fill="${farbe}" stroke="${rand}" stroke-width="${1.4 * k * 6}"><title>${esc(titel)}</title></circle>`; };
  const lab = (id, t, links) => { const [x, y] = proj(GEO[id]); return `<text text-anchor="${links ? 'end' : 'start'}" x="${+x + (links ? -6 : 6) * k * 6}" y="${+y + 3 * k * 6}" font-size="${10 * k * 6}" font-family="Source Sans 3,Segoe UI" font-weight="600" fill="#0b2447" stroke="#fff" stroke-width="${2.5 * k * 6}" paint-order="stroke">${esc(t)}</text>`; };
  const fl = filialen(S).filter(f => f.status !== 'geschlossen');
  const belegt = [proj(GEO.siegburg).map(Number)]; // Beschriftungen nicht übereinander setzen
  const frei = id => { const p = proj(GEO[id]).map(Number); const min = 14 * k * 6; if (belegt.some(q => Math.abs(q[0] - p[0]) < min * 4 && Math.abs(q[1] - p[1]) < min)) return false; belegt.push(p); return true; };
  return `<div class="bo-card"><h3>Karte <small>blau = Filiale · gelber Ring = Standortangebot · rot = Zentrale Siegburg</small></h3><svg viewBox="${vb.join(' ')}" style="width:100%;height:520px;display:block;background:#e4e6e9;border-radius:6px"><image href="img/de-karte.svg" x="0" y="0" width="600" height="800"/>
    ${ang.filter(a => GEO[a.id]).map(a => dot(a.id, '#ffffff', 3, '#c99a00', `${a.ort}: Potenzial ${a.potenzial} Kunden`)).join('')}
    ${fl.filter(f => GEO[f.standort]).map(f => dot(f.standort, f.status === 'umbau' ? '#ffcc00' : '#002b5c', 4, '#ffcc00', `${f.ort}: ${Math.round(f.kunden)} Kunden`) + (frei(f.standort) ? lab(f.standort, f.ort, +proj(GEO[f.standort])[0] <= +proj(GEO.siegburg)[0]) : '')).join('')}
    ${dot('siegburg', '#d70000', 5, '#ffffff', 'Siegburg (Zentrale)')}${lab('siegburg', 'Siegburg')}</svg></div>`;
}
function konzernHtml(S) {
  const z = ziele(S);
  return `<div class="bo-h1">Konzern &amp; Strategie</div><div class="bo-card"><h3>Phase ${z.phase}: ${esc(z.name)}</h3>${z.naechste ? `<p>Ziele für „${esc(z.naechste)}“:</p><ul>${z.ziele.map(x => `<li>${x.ok ? '✅' : '⬜'} ${esc(x.text)} ${x.stand ? `<small class="bo-mu">(${esc(x.stand)})</small>` : ''}</li>`).join('')}</ul>` : '<p>Du hast die letzte Phase erreicht.</p>'}</div>
  ${S.phase >= 1 ? `<div class="bo-card"><h3>Eigenkapital und Eigentümer <small>Du hältst ${(K_(S).anteilEigen * 100).toFixed(1).replace('.', ',')} %</small></h3><p>Mehr Kredite brauchen mehr Eigenkapital (mindestens 12 % der Risikoaktiva). Das Rheinland Family Office würde einsteigen. Aktuelle Bewertung vor Geld: <b>${eur(bewertung(S))}</b>.</p><div class="bo-f"><label>Kapitalerhöhung (€)</label><input data-k="ke_b" placeholder="z. B. 1.000.000"></div><div style="margin-top:8px"><button class="bo-btn pri" data-a="ausbau" data-v="kapital" data-felder="ke_b" data-map="betrag">Kapitalerhöhung durchführen</button></div>${K_(S).runden.length ? `<table class="bo-t" style="margin-top:10px"><tr><th>Datum</th><th class="r">Betrag</th><th class="r">Bewertung vorher</th><th class="r">abgegeben</th></tr>${K_(S).runden.map(x => `<tr><td>${K.datum(x.z)}</td><td class="r">${eur(x.betrag)}</td><td class="r">${eur(x.pre)}</td><td class="r">${String(x.anteil).replace('.', ',')} %</td></tr>`).join('')}</table>` : ''}</div>` : ''}
  ${require('./konzern.js').html(S)}
  <div class="bo-card"><h3>Prüfungen</h3><table class="bo-t"><tr><th>Jahr</th><th>Status</th><th>Testat</th><th>Feststellungen</th></tr>${A(S).pruefungen.map(p => `<tr><td>${p.jahr}</td><td>${p.status}</td><td>${p.testat ? tagH(p.testat, p.testat === 'uneingeschränkt' ? 'g' : 'r') : '—'}</td><td>${(p.befunde || []).map(b => esc(b[1])).join('<br>') || '—'}</td></tr>`).join('') || '<tr><td colspan="4" class="bo-mu">Die erste Jahresabschlussprüfung (für 2026) beginnt im Februar 2027.</td></tr>'}</table></div>`;
}

module.exports = { kapitalerhoehung, bewertung, STANDORTE, TYPEN, POLITIK, PHASEN, A, filialen, offen, ziele, phasePruefen, angebote, eroeffnen, aendern, schliessen, aggBuchen, filialMonat, pruefungStarten, pruefungEnde, tag, monat, termin, aktion, ansicht };
