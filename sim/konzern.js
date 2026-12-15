'use strict';
// Konzern & Strategie (Phase 2–4): Onlinebank mit App, AML-System (§ 25h KWG), Börsengang mit Hauptversammlung,
// Auslandstöchter und Übernahmen, EZB-Aufsicht ab bedeutendem Institut. Geschäft der Einheiten verdichtet über S.agg.
const K = require('./kalender.js');
const C = require('./kern.js');
const B = require('./bank.js');
const M = require('./markt.js');

const fehler = t => ({ fehler: t });
const r2 = x => Math.round(x * 100) / 100;
const eur = x => Math.round(x).toLocaleString('de-DE') + ' €';
const mio = x => (x / 1e6).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' Mio. €';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tagH = (t, k) => `<span class="bo-tag ${k}">${esc(t)}</span>`;

const ONLINE = {
  lindner: { name: 'BankOS Digital (Lindner Banksoftware)', kosten: 1800000, monate: 7, laufend: 38000, risiko: 0.08, qualitaet: 0.75, text: 'Fertiges Modul zum Kernbanksystem, solide, wenig Spielraum beim Design.' },
  eigen: { name: 'Eigenentwicklung mit Agentur (Köln)', kosten: 3200000, monate: 11, laufend: 55000, risiko: 0.35, qualitaet: 0.95, text: 'Beste App am Markt, wenn es klappt. Verzögerungen und Mehrkosten sind wahrscheinlich.' },
  whitelabel: { name: 'White-Label-Plattform (Banking-as-a-Service)', kosten: 650000, monate: 4, laufend: 22000, risiko: 0.12, qualitaet: 0.55, text: 'Schnell und günstig, dafür 0,90 € je Konto und Monat und austauschbar.' },
};
const AML = {
  siron: { name: 'FICO Siron AML (Szenario-Monitoring)', kosten: 450000, laufend: 9000, treffer: 0.7, fehlalarm: 0.35, text: 'Marktstandard bei Banken, gute Trefferquote, weniger Fehlalarme.' },
  regeln: { name: 'Eigene Regeln im BankOS (Schwellenwerte)', kosten: 120000, laufend: 2500, treffer: 0.45, fehlalarm: 1, text: 'Günstig, aber viele Fehlalarme und Lücken bei Mustern (Smurfing).' },
};
const LAENDER = {
  at: { name: 'Österreich', tochter: 'MKB Bank Österreich AG', sitz: 'Wien', aufsicht: 'FMA', potenzial: 90000, kk: 1.05, zins: 0 },
  nl: { name: 'Niederlande', tochter: 'MKB Bank Nederland N.V.', sitz: 'Amsterdam', aufsicht: 'De Nederlandsche Bank', potenzial: 140000, kk: 1.1, zins: 0.1 },
  pl: { name: 'Polen', tochter: 'MKB Bank Polska S.A.', sitz: 'Warschau', aufsicht: 'KNF', potenzial: 260000, kk: 0.7, zins: 2.5 },
  es: { name: 'Spanien', tochter: 'MKB Banco España S.A.', sitz: 'Madrid', aufsicht: 'Banco de España', potenzial: 300000, kk: 0.9, zins: 0.2 },
  uk: { name: 'Vereinigtes Königreich', tochter: 'MKB Bank (UK) plc', sitz: 'London', aufsicht: 'PRA/FCA', potenzial: 350000, kk: 1.15, zins: 1.5 },
};
// Übernahmekandidaten: kleine Banken mit Problemen oder Nachfolgeproblem
const ZIELE = [
  { id: 'bergbank', name: 'Bergische Privatbank AG', bilanz: 380e6, kunden: 21000, ek: 34e6, npl: 0.06, preisF: 0.8, text: 'Familienbank, Nachfolger fehlt, Kreditbuch mit Altlasten im Gewerbe.' },
  { id: 'eifel', name: 'Eifeler Volksbank eG (Teilgeschäft)', bilanz: 610e6, kunden: 38000, ek: 52e6, npl: 0.03, preisF: 1.0, text: 'Genossenschaft verkauft das Privatkundengeschäft, solide.' },
  { id: 'nordfin', name: 'NordFinanz Direktbank AG', bilanz: 1.9e9, kunden: 160000, ek: 140e6, npl: 0.045, preisF: 1.15, text: 'Direktbank aus Hamburg, starke App, teure Einlagen.' },
];

function KZ(S) { const k = S.konzern || (S.konzern = { anteilEigen: 1, runden: [] }); k.projekte = k.projekte || []; k.einheiten = k.einheiten || []; return k; }

// ---------- Projekte
function projektStarten(S, { art, wahl }) {
  const k = KZ(S); const kz = B.kennzahlen(S);
  if (art === 'online') {
    if (S.phase < 2) return fehler('Die Onlinebank ist ein Projekt für die Regionalbank (Phase 2).');
    if (k.projekte.some(p => p.art === 'online' && p.status !== 'abgebrochen')) return fehler('Das Onlinebank-Projekt läuft schon.');
    const o = ONLINE[wahl]; if (!o) return fehler('Umsetzung wählen.');
    if (B.B(S).bundesbank - o.kosten < kz.mindestreserve + 200000) return fehler('Nicht genug Liquidität.');
    const r = C.R(S); const verzug = r.chance(o.risiko) ? r.int(2, 5) : 0; const mehr = verzug ? o.kosten * (0.15 + r() * 0.35) : 0;
    const p = { id: C.nid(S), art, wahl, start: S.zeit, status: 'laufend', ende: K.inDiensttagen(S.zeit, (o.monate + verzug) * 21), verzug, mehr, kosten: o.kosten };
    k.projekte.push(p); investieren(S, o.kosten);
    C.um(S, K.inDiensttagen(S.zeit, Math.round(o.monate * 21 * 0.5)), 'konzern', { art: 'meilenstein', projekt: p.id });
    C.um(S, p.ende + 9 * 60, 'konzern', { art: 'golive', projekt: p.id });
    return { ok: true, text: `Projekt gestartet: ${o.name}. Geplanter Go-live ${K.datum(K.inDiensttagen(S.zeit, o.monate * 21))}.` };
  }
  if (art === 'aml') {
    const a = AML[wahl]; if (!a) return fehler('System wählen.'); if (k.aml) return fehler('AML-System ist schon eingeführt.');
    if (B.B(S).bundesbank - a.kosten < kz.mindestreserve + 100000) return fehler('Nicht genug Liquidität.');
    investieren(S, a.kosten); k.aml = { wahl, seit: K.inDiensttagen(S.zeit, 40) };
    const f = S.faelle.find(f => f.typ === 'amlpflicht' && f.status === 'offen'); if (f) C.erledigt(S, f, 'AML-System beauftragt');
    return { ok: true, text: `${a.name} beauftragt, produktiv ab ${K.datum(k.aml.seit)}.` };
  }
  if (art === 'ipo') {
    if (S.phase < 3) return fehler('Börsengang erst als bundesweite Bank (Phase 3).');
    if (k.boerse || k.projekte.some(p => p.art === 'ipo' && p.status === 'laufend')) return fehler('Börsengang läuft schon oder ist erfolgt.');
    const segment = wahl === 'prime' ? 'Prime Standard' : 'General Standard';
    const p = { id: C.nid(S), art, wahl: segment, start: S.zeit, status: 'laufend', ende: K.inDiensttagen(S.zeit, 5 * 21) };
    k.projekte.push(p); B.zahlen(S, 'sonstAufwand', wahl === 'prime' ? 3.8e6 : 2.4e6, `Börsengang ${segment}: Konsortialbanken, Anwälte, Prospekt`);
    C.mail(S, { von: 'x:bafin', betreff: 'Wertpapierprospekt – Eingang zur Billigung', kat: 'Aufsicht', text: `Sehr geehrter Herr Milovanovic,\n\nder Prospektentwurf für die Zulassung Ihrer Aktien zum ${segment} ist eingegangen. Die Prüfungsfrist beträgt 20 Arbeitstage (Art. 20 Prospekt-VO). Rückfragen erhalten Sie über das MVP-Portal.\n\nMit freundlichen Grüßen\nDr. Reuter` });
    C.um(S, p.ende + 9 * 60, 'konzern', { art: 'ipo', projekt: p.id });
    return { ok: true, text: `Börsengang (${segment}) vorbereitet. Erstnotiz geplant am ${K.datum(p.ende)}.` };
  }
  if (art === 'ausland') {
    if (S.phase < 4) return fehler('Auslandstöchter erst als internationaler Konzern (Phase 4).');
    const l = LAENDER[wahl]; if (!l) return fehler('Land wählen.'); if (k.einheiten.some(e => e.land === wahl)) return fehler('Dort gibt es schon eine Tochter.');
    const kapital = 60e6; if (B.B(S).bundesbank - kapital < kz.mindestreserve + 1e6) return fehler('Nicht genug Liquidität für das Stammkapital der Tochter (60 Mio. €).');
    // Kapital der Tochter wird konsolidiert: bleibt Konzernvermögen, aber gebunden (als Kredite/Anlagen der Tochter)
    const e = { id: 'e' + C.nid(S), art: 'tochter', land: wahl, name: l.tochter, sitz: l.sitz, status: 'lizenz', start: S.zeit, kunden: 0, einlagen: 0, kredite: 0, potenzial: l.potenzial, kk: l.kk, zinsAufschlag: l.zins, personal: 40, ergebnis: [] };
    k.einheiten.push(e); B.zahlen(S, 'sonstAufwand', 1.2e6, `Gründung ${l.tochter}: Lizenzantrag ${l.aufsicht}, Beratung`);
    C.um(S, K.inDiensttagen(S.zeit, 6 * 21) + 9 * 60, 'konzern', { art: 'lizenz', einheit: e.id });
    C.mail(S, { von: 'x:fca', betreff: `Licence application ${l.tochter}`, text: `Dear Mr Milovanovic,\n\nwe confirm receipt of the licence application for ${l.tochter} (${l.sitz}). The national supervisor (${l.aufsicht}) and the ECB will assess fit and proper, business plan and capital. Expected decision: within six months.\n\nKind regards\nAuthorisations`, kat: 'Aufsicht' });
    return { ok: true, text: `Tochter ${l.tochter} gegründet, Lizenzverfahren bei ${l.aufsicht} läuft (ca. 6 Monate).` };
  }
  if (art === 'uebernahme') {
    if (S.phase < 3) return fehler('Übernahmen ab Phase 3.');
    const z = ZIELE.find(x => x.id === wahl); if (!z) return fehler('Ziel wählen.'); if (k.einheiten.some(e => e.ziel === z.id)) return fehler('Schon übernommen.');
    const preis = Math.round(z.ek * z.preisF); if (B.B(S).bundesbank - preis < kz.mindestreserve + 2e6) return fehler(`Kaufpreis ${mio(preis)} übersteigt die freie Liquidität.`);
    // Übernahme: Aktiva und Passiva der Zielbank kommen dazu, Kaufpreis fließt ab, Differenz zum EK ist Goodwill (sofort abgeschrieben)
    const ausbau = require('./ausbau.js'); const kredite = z.bilanz * 0.62, einlagen = z.bilanz - z.ek;
    // Zielbank: Aktiva = Kredite + Liquidität, Passiva = Einlagen + EK. Wir zahlen den Preis aus der Liquidität.
    ausbau.aggBuchen(S, einlagen, kredite); B.B(S).bundesbank = r2(B.B(S).bundesbank + z.ek - preis);
    if (preis > z.ek) B.guv(S, 'sonstAufwand', preis - z.ek, `Goodwill ${z.name} (sofort abgeschrieben)`); else B.guv(S, 'sonstErtrag', z.ek - preis, `Badwill ${z.name}`);
    const e = { id: 'e' + C.nid(S), art: 'uebernahme', ziel: z.id, name: z.name, status: 'offen', start: S.zeit, kunden: z.kunden, einlagen, kredite, potenzial: Math.round(z.kunden * 1.05), kk: 1, zinsAufschlag: 0, personal: Math.round(z.bilanz / 4e6), npl: z.npl, ergebnis: [] };
    k.einheiten.push(e); einheitenAgg(S);
    C.mail(S, { von: 'x:presse', betreff: `MKB übernimmt ${z.name}`, text: `Guten Tag Herr Milovanovic,\n\nHandelsblatt und Börsen-Zeitung melden die Übernahme der ${z.name} durch die MKB. Kaufpreis laut Kreisen: ${mio(preis)}. Dürfen wir Sie zitieren?\n\nRhein-Sieg-Anzeiger, Wirtschaftsredaktion`, kat: 'Sonstiges' });
    return { ok: true, text: `${z.name} übernommen (${mio(preis)}). ${(z.kunden).toLocaleString('de-DE')} Kunden, ${mio(z.bilanz)} Bilanzsumme kommen dazu.` };
  }
  return fehler('Unbekanntes Projekt.');
}
function investieren(S, betrag) { const b = B.B(S); b.bundesbank = r2(b.bundesbank - betrag); b.sach = r2(b.sach + betrag); b.sachZugang = (b.sachZugang || 0) + betrag; }

// ---------- Monatslauf der Einheiten (Onlinebank, Töchter, übernommene Banken)
function monat(S) {
  const k = KZ(S); const ausbau = require('./ausbau.js'); const kz = B.kennzahlen(S); const r = C.R(S);
  const vTG = M.vorsprung(S, 'tagesgeld'); const vR = M.vorsprung(S, 'raten');
  let zE = 0, zA = 0, prov = 0, risiko = 0, kosten = 0, pers = 0;
  for (const e of k.einheiten.filter(e => e.status === 'offen')) {
    const online = e.art === 'online'; const q = online ? ONLINE[e.wahl].qualitaet : 0.6;
    const rate = online ? Math.max(0.001, 0.003 + Math.max(0, vTG) * 0.022 + q * 0.004 + ((S.werte.ruf || 30) - 50) / 6000) * require('./digital.js').appFaktor(S) : e.art === 'tochter' ? 0.03 : 0.004;
    e.kunden = Math.max(0, e.kunden + (e.potenzial - e.kunden) * rate * (0.8 + r() * 0.4));
    const proKopfE = online ? 11000 * (1 + vTG * 0.4) : 13000 * e.kk; const proKopfK = online ? 2500 * (1 + vR * 0.3) : 8000 * e.kk;
    let dE = (e.kunden * proKopfE - e.einlagen) * 0.3, dK = (e.kunden * proKopfK - e.kredite) * 0.25;
    if (kz.quote < 0.13 && dK > 0) { dK = 0; e.bremse = true; } else e.bremse = false;
    if (B.B(S).bundesbank + dE - dK < kz.mindestreserve + 1e6 && dK > 0) dK = Math.max(0, B.B(S).bundesbank + dE - kz.mindestreserve - 1e6);
    // Online: Einlagen sind zinsempfindlich – bei schlechten Konditionen ziehen sie schnell ab
    if (online && vTG < -0.3) dE = Math.min(dE, -e.einlagen * 0.06);
    ausbau.aggBuchen(S, dE, dK); e.einlagen = r2(e.einlagen + dE); e.kredite = r2(e.kredite + dK);
    const zinsK = (S.produkte.raten.zins * 0.5 + S.produkte.baufi.zins * 0.5 + e.zinsAufschlag) / 100, zinsE = (online ? S.produkte.tagesgeld.zins * 0.85 : S.produkte.tagesgeld.zins * 0.45 + e.zinsAufschlag * 0.6) / 100;
    const ze = e.kredite * zinsK / 12, za = e.einlagen * zinsE / 12, pv = e.kunden * (online ? 0.5 : 0.65) * S.produkte.giro.gebuehr;
    const pd = (e.npl ? e.npl * 0.35 : (online ? 0.018 : 0.015)) * (S.markt.konjunktur || 1); const ausfall = e.kredite * pd / 12 * 0.45;
    const lauf = online ? ONLINE[e.wahl].laufend + (e.wahl === 'whitelabel' ? e.kunden * 1.3 * 0.9 : 0) : 0; const pk = (online ? 6 + e.kunden / 8000 : e.personal) * 4700 * 1.21;
    e.kredite = r2(e.kredite - ausfall); S.agg.aktiva = r2(S.agg.aktiva - ausfall);
    zE += ze; zA += za; prov += pv; risiko += ausfall; kosten += lauf + (online ? 0 : e.personal * 900); pers += pk;
    const ftp = Math.max(0, e.einlagen - e.kredite) * S.markt.leitzins / 100 / 12;
    e.ergebnis.push({ iso: K.iso(S.zeit).slice(0, 7), e: Math.round(ze - za + pv + ftp - ausfall - lauf - pk) }); if (e.ergebnis.length > 24) e.ergebnis.shift();
  }
  if (k.einheiten.some(e => e.status === 'offen')) {
    B.ertrag(S, 'zinsertrag', r2(zE), 'Zinserträge Online/Töchter'); B.zahlen(S, 'zinsaufwand', r2(zA), 'Zinsaufwand Online/Töchter'); B.ertrag(S, 'provision', r2(prov), 'Provisionen Online/Töchter');
    B.guv(S, 'risiko', r2(risiko), 'Kreditausfälle Online/Töchter'); B.zahlen(S, 'sach', r2(kosten), 'IT und Betrieb Online/Töchter'); B.zahlen(S, 'personal', r2(pers), 'Personal Online/Töchter');
  }
  if (k.aml && S.zeit >= k.aml.seit) { B.zahlen(S, 'sach', AML[k.aml.wahl].laufend, 'Wartung AML-System'); amlAlarme(S); }
  einheitenAgg(S);
  if (k.boerse) boerseMonat(S);
}
function einheitenAgg(S) {
  const k = KZ(S); const g = S.agg; if (!g) return;
  g.kunden = (S.ausbau ? S.ausbau.filialen : []).reduce((a, f) => a + Math.round(f.kunden), 0) + k.einheiten.reduce((a, e) => a + Math.round(e.kunden), 0); g.konten = Math.round(g.kunden * 1.4);
  g.rwa = r2(g.aktiva * 0.75); g.sicht = r2(g.passiva * 0.6); g.abfluss = r2(g.sicht * 0.08 + g.passiva * 0.4 * 0.05 + k.einheiten.filter(e => e.art === 'online').reduce((a, e) => a + e.einlagen * 0.1, 0));
}
// AML-Monitoring: Alarme landen als GwG-Fälle (mit Vorbewertung der/des Geldwäschebeauftragten)
function amlAlarme(S) {
  const k = KZ(S); const a = AML[k.aml.wahl]; const r = C.R(S); const kunden = (S.agg ? S.agg.kunden : 0) + S.buerger.filter(p => p.kunde).length;
  const echte = Math.round(kunden / 25000 + r() * 1.5); const falsch = Math.round(echte * 3 * a.fehlalarm + r.int(0, 2));
  const pool = S.buerger.filter(p => p.kunde); if (!pool.length) return;
  for (let i = 0; i < echte + falsch; i++) {
    const verdacht = i < echte && r.chance(a.treffer); const p = r.pick(pool);
    S.gwg = S.gwg || []; S.gwg.push({ id: C.nid(S), z: S.zeit, kunde: p.id, betrag: r.int(9, 95) * 1000, art: r.pick(verdacht ? ['Smurfing: viele Bareinzahlungen knapp unter 10.000 €', 'Durchlaufkonto: Eingänge aus mehreren Ländern, sofortige Weiterleitung', 'Hochrisikoland: Überweisungen nach Drittstaat'] : ['Ungewöhnlich hoher Zahlungseingang (Erbschaft?)', 'Neue Zahlungsart: Krypto-Börse', 'Umsatzsprung Geschäftskonto']), status: 'offen', verdacht, aml: true });
  }
}
// ---------- Börse
function boerseMonat(S) {
  const k = KZ(S); const b = k.boerse; const r = C.R(S); const kz = B.kennzahlen(S);
  const monate = B.B(S).monate.slice(-3); const gewinn = monate.reduce((a, m) => a + (m.guv ? m.guv.zinsertrag - m.guv.zinsaufwand + m.guv.provision - m.guv.personal - m.guv.sach - m.guv.risiko : 0), 0) * 4;
  const fair = Math.max(kz.ek * 0.6, gewinn * 11 + kz.ek * 0.4) / b.aktien;
  b.kurs = Math.max(0.5, r2(b.kurs + (fair - b.kurs) * 0.25 + b.kurs * (r() - 0.5) * 0.12)); b.historie.push({ iso: K.iso(S.zeit).slice(0, 7), kurs: b.kurs }); if (b.historie.length > 48) b.historie.shift();
  if (K.monat(S.zeit) === 6 && !b.hv[K.jahr(S.zeit)]) hauptversammlung(S);
}
function hauptversammlung(S) {
  const b = KZ(S).boerse; const jahr = K.jahr(S.zeit); b.hv[jahr] = { offen: true };
  require('./faelle.js').starte(S, 'hv', { jahr });
}
const hvFall = {
  typ: 'hv', kat: 'konzern',
  start(S, h, { jahr }) {
    const f = C.neuerFall(S, 'hv', `Hauptversammlung ${jahr}: Dividendenvorschlag`, { jahr }, 'konzern'); h = h.mit(f);
    const j = (B.B(S).jahre || []).slice(-1)[0]; const gewinn = j ? (j.nachSteuer ?? j.ergebnis ?? 0) : 0;
    const { opt } = require('./faelle.js');
    h.mail('x:investor', `Hauptversammlung ${jahr} – Ihr Dividendenvorschlag`, `Lieber Herr Milovanovic,\n\ndie Einladung zur Hauptversammlung muss raus. Wir brauchen Ihren Vorschlag zur Gewinnverwendung (Jahresergebnis laut Abschluss: ${eur(gewinn)}).\n\nDie Fonds erwarten eine Dividende, die Aufsicht schaut auf die Kapitalquote.\n\nFelix Strack (Aufsichtsratsvorsitzender)`, [opt('keine', 'Keine Dividende, alles thesaurieren', 'Wir schlagen vor, den Gewinn vollständig in die Rücklagen einzustellen.'), opt('mittel', 'Ausschüttung 30 % des Gewinns', 'Wir schlagen eine Ausschüttung von 30 % des Jahresergebnisses vor.'), opt('hoch', 'Ausschüttung 60 % des Gewinns', 'Wir schlagen eine Ausschüttung von 60 % des Jahresergebnisses vor.')], { kat: 'Sonstiges' });
    f.daten.gewinn = gewinn; return f;
  },
  optionen: Object.fromEntries([['keine', 0], ['mittel', 0.3], ['hoch', 0.6]].map(([k, q]) => [k, (S, f, h) => {
    const b = KZ(S).boerse; const betrag = Math.max(0, f.daten.gewinn * q); const kz = B.kennzahlen(S);
    if (betrag > 0) { B.B(S).ruecklage = r2(B.B(S).ruecklage - betrag); B.B(S).bundesbank = r2(B.B(S).bundesbank - betrag); }
    b.kurs = r2(b.kurs * (q === 0 ? 0.94 : q > 0.5 ? 1.06 : 1.02)); b.hv[f.daten.jahr] = { dividende: betrag };
    if (q > 0.5 && kz.quote < 0.15) C.mail(S, { von: 'x:ezb', betreff: 'Dividend policy', kat: 'Aufsicht', text: 'Dear Mr Milovanovic,\n\nin light of your capital ratio we expect a prudent dividend policy. We will discuss this in the next SREP dialogue.\n\nJoint Supervisory Team' });
    C.wert(S, { ruf: q ? 1 : -1, aufsicht: q > 0.5 ? -3 : 1 }, 'Hauptversammlung');
    h.erledigt(`Dividende ${eur(betrag)} beschlossen`);
  }])),
};

// ---------- Termine
function termin(S, d) {
  const k = KZ(S); const p = d.projekt && k.projekte.find(x => x.id === d.projekt);
  if (d.art === 'meilenstein' && p && p.status === 'laufend') {
    if (p.verzug) C.mail(S, { von: 'x:bankos', betreff: 'Onlinebank-Projekt: Statusbericht (rot)', wichtig: true, kat: 'Sonstiges', text: `Hallo Herr Milovanovic,\n\nleider müssen wir den Go-live um ${p.verzug} Monate verschieben: Schnittstelle zum Kernbanksystem, PSD2-Zugänge und der Pentest haben mehr Aufwand gemacht als geplant. Mehrkosten: ${eur(p.mehr)}.\n\nNeuer Go-live: ${K.datum(p.ende)}\n\nViele Grüße\nProjektleitung Onlinebank` });
    else C.mail(S, { von: 'x:bankos', betreff: 'Onlinebank-Projekt: Statusbericht (grün)', kat: 'Sonstiges', text: 'Hallo Herr Milovanovic,\n\nHalbzeit: App-Design abgenommen, Schnittstellen stehen, der Pentest ist beauftragt. Wir liegen im Plan.\n\nViele Grüße\nProjektleitung Onlinebank' });
    if (p.mehr) { B.zahlen(S, 'sach', p.mehr, 'Mehrkosten Onlinebank-Projekt'); }
  }
  if (d.art === 'golive' && p && p.status === 'laufend') {
    p.status = 'fertig'; k.online = 'live';
    k.einheiten.push({ id: 'e' + C.nid(S), art: 'online', wahl: p.wahl, name: 'MKB Online & App', status: 'offen', start: S.zeit, kunden: 0, einlagen: 0, kredite: 0, potenzial: 450000, kk: 1, zinsAufschlag: 0, personal: 0, ergebnis: [] });
    C.toast(S, 'bankos', 'Onlinebank live', 'Die MKB-App ist in den Stores. Neukunden kommen jetzt bundesweit – je nach Tagesgeldzins.');
    C.mail(S, { von: 'x:presse', betreff: 'Neue App der MKB', text: 'Guten Tag Herr Milovanovic,\n\nwir haben die neue MKB-App getestet und berichten am Wochenende. Kurze Frage: Warum sollte man von einer Direktbank zu Ihnen wechseln?\n\nRhein-Sieg-Anzeiger', kat: 'Sonstiges' });
  }
  if (d.art === 'ipo' && p && p.status === 'laufend') {
    const kz = B.kennzahlen(S); const r = C.R(S); const markt = 0.85 + r() * 0.35; const aktien = 10e6;
    const mo = B.B(S).monate.slice(-3); const gewinnJahr = mo.reduce((a, m) => a + (m.guv ? m.guv.zinsertrag - m.guv.zinsaufwand + m.guv.provision - m.guv.personal - m.guv.sach - m.guv.risiko : 0), 0) * 4; const wert = Math.max(kz.ek * 1.1, (Math.max(0, gewinnJahr) * 10 + kz.ek * 0.6) * markt); const emission = Math.round(wert * 0.3); const kurs = r2(wert / aktien);
    p.status = 'fertig'; k.boerse = { start: S.zeit, aktien: aktien / 0.7, kurs, ausgabe: kurs, segment: p.wahl, historie: [{ iso: K.iso(S.zeit).slice(0, 7), kurs }], hv: {} };
    B.B(S).kapital = r2(B.B(S).kapital + emission); B.B(S).bundesbank = r2(B.B(S).bundesbank + emission); k.anteilEigen = r2(k.anteilEigen * 0.7 * 10000) / 10000;
    C.mail(S, { von: 'x:boerse', betreff: `Erstnotiz MKB Milovanovic Kreditbank AG (${p.wahl})`, text: `Sehr geehrter Herr Milovanovic,\n\nherzlichen Glückwunsch zur Erstnotiz! Ausgabepreis ${kurs.toLocaleString('de-DE')} €, Emissionsvolumen ${mio(emission)} (Kapitalerhöhung). Die Aktie wird ab heute im ${p.wahl} der Frankfurter Wertpapierbörse gehandelt.\n\nDeutsche Börse AG, Listing`, kat: 'Sonstiges', wichtig: true });
    C.wert(S, { ruf: 8 }, 'Börsengang');
  }
  if (d.art === 'lizenz') { const e = k.einheiten.find(x => x.id === d.einheit); if (e && e.status === 'lizenz') { e.status = 'offen'; const l = LAENDER[e.land]; C.toast(S, 'bankos', 'Banklizenz erteilt', `${e.name} darf in ${l.name} starten.`); C.mail(S, { von: 'x:ezb', betreff: `Authorisation granted: ${e.name}`, kat: 'Aufsicht', text: `Dear Mr Milovanovic,\n\nthe ECB, on a proposal of ${l.aufsicht}, has granted the authorisation to ${e.name}. Please note the reporting obligations (COREP/FINREP) on a consolidated basis.\n\nJoint Supervisory Team` }); } }
}
// ---------- Tageshooks: Pflichten der Aufsicht mit wachsender Größe
const amlPflicht = {
  typ: 'amlpflicht', kat: 'aufsicht',
  start(S, h) {
    const f = C.neuerFall(S, 'amlpflicht', 'BaFin: automatisiertes Monitoring (§ 25h KWG)', {}, 'aufsicht'); h = h.mit(f);
    h.mail('x:bafin', 'Datenverarbeitungssysteme zur Verhinderung von Geldwäsche (§ 25h Abs. 2 KWG)', `Sehr geehrter Herr Milovanovic,\n\nmit der Größe Ihres Instituts ist die manuelle Überwachung von Transaktionen nicht mehr angemessen. Nach § 25h Abs. 2 KWG müssen Sie Datenverarbeitungssysteme betreiben, mit denen Geschäftsbeziehungen und Transaktionen auf Auffälligkeiten überwacht werden.\n\nBitte teilen Sie uns bis zum ${K.datum(K.inDiensttagen(S.zeit, 60))} mit, welches System Sie einsetzen.\n\nMit freundlichen Grüßen\nDr. Reuter`, null, { kat: 'Aufsicht', wichtig: true });
    h.inTagen(60, 10 * 60, 'frist'); return f;
  },
  schritte: { frist(S, f, h) { C.wert(S, { aufsicht: -12 }, 'Kein AML-System'); h.mail('x:bafin', 'Anordnung einer Sonderprüfung nach § 44 KWG', 'Sehr geehrter Herr Milovanovic,\n\nda Sie trotz Fristablauf kein Monitoring-System eingeführt haben, ordnen wir eine Sonderprüfung der Geldwäscheprävention an. Die Kosten trägt Ihr Institut.\n\nDr. Reuter', null, { kat: 'Aufsicht', wichtig: true }); B.zahlen(S, 'sonstAufwand', 180000, 'Sonderprüfung § 44 KWG'); h.eskaliert('Frist verstrichen'); } },
};
function tag(S, heute) {
  const k = KZ(S); if (!K.istDiensttag(heute)) return;
  if (S.phase >= 2 && !k.aml && !k.amlAngefordert) { k.amlAngefordert = true; require('./faelle.js').starte(S, 'amlpflicht'); }
  const kz = B.kennzahlen(S);
  if (kz.aktiva > 30e9 && !k.ezb) { k.ezb = true; C.mail(S, { von: 'x:ezb', betreff: 'Classification as significant institution', kat: 'Aufsicht', wichtig: true, text: 'Dear Mr Milovanovic,\n\nyour total assets exceed EUR 30 billion. The MKB group is therefore classified as a significant institution and will be directly supervised by the ECB from the next quarter. A Joint Supervisory Team will contact you to schedule the first SREP dialogue.\n\nECB Banking Supervision' }); C.wert(S, { aufsicht: -3 }, 'EZB-Aufsicht'); }
}

// ---------- Ansicht (Teil der Seite Konzern & Strategie)
function kursChart(b) {
  // Kursverlauf mit Achsen: Ausgabekurs gestrichelt, Monate unten
  const h = b.historie, W = 640, H = 150, L = 46, R = 22, T = 10, U = 24;
  const werte = h.map(x => x.kurs).concat(b.ausgabe); const mx = Math.max(...werte) * 1.05, mn = Math.min(...werte) * 0.95;
  const x = i => L + i * (W - L - R) / Math.max(1, h.length - 1), y = v => T + (mx - v) / Math.max(0.01, mx - mn) * (H - T - U);
  const fmt = v => v.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
  const stufen = [0, 1, 2, 3].map(i => mn + (mx - mn) * i / 3);
  const mon = iso => { const [j, m] = iso.split('-'); return m + '/' + j.slice(2); };
  const step = Math.max(1, Math.ceil(h.length / 8));
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:900px;height:auto;display:block;font-family:Source Sans 3,Segoe UI;font-size:10px">${stufen.map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#e3e7ee"/><text x="${L - 4}" y="${y(v) + 3}" text-anchor="end" fill="#667">${fmt(v)}</text>`).join('')}<line x1="${L}" x2="${W - R}" y1="${y(b.ausgabe)}" y2="${y(b.ausgabe)}" stroke="#c99a00" stroke-dasharray="4 3"/><text x="${W - R}" y="${y(b.ausgabe) - 3}" text-anchor="end" fill="#a07a00">Ausgabekurs</text>${h.map((p, i) => i % step === 0 || i === h.length - 1 ? `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" fill="#667">${mon(p.iso)}</text>` : '').join('')}<polyline fill="none" stroke="#1A5FAB" stroke-width="2" points="${h.map((p, i) => `${x(i).toFixed(1)},${y(p.kurs).toFixed(1)}`).join(' ')}"/><circle cx="${x(h.length - 1)}" cy="${y(h[h.length - 1].kurs)}" r="3" fill="#1A5FAB"/></svg>`;
}
function html(S) {
  const k = KZ(S); const op = k.projekte.find(p => p.art === 'online' && p.status !== 'abgebrochen');
  const teile = [];
  if (S.phase >= 2) {
    teile.push(`<div class="bo-card"><h3>Onlinebank und App ${k.online === 'live' ? tagH('live', 'g') : op ? tagH('im Projekt bis ' + K.datum(op.ende), 'o') : ''}</h3>${op ? `<p>${esc(ONLINE[op.wahl].name)} · Investition ${eur(op.kosten)}${op.mehr ? ` + Mehrkosten ${eur(op.mehr)}` : ''}</p>` : `<table class="bo-t">${Object.entries(ONLINE).map(([id, o]) => `<tr><td><b>${esc(o.name)}</b><br><small class="bo-mu">${esc(o.text)}</small></td><td class="r">${eur(o.kosten)}</td><td>${o.monate} Monate</td><td class="r">${eur(o.laufend)}/Monat</td><td><button class="bo-btn pri" data-a="ausbau" data-v="projekt" data-d='{"art":"online","wahl":"${id}"}'>Beauftragen</button></td></tr>`).join('')}</table>`}</div>`);
    teile.push(`<div class="bo-card"><h3>Geldwäsche-Monitoring (§ 25h KWG) ${k.aml ? tagH(AML[k.aml.wahl].name, 'g') : tagH('fehlt', 'r')}</h3>${k.aml ? `<p>Produktiv seit ${K.datum(k.aml.seit)}. Alarme erscheinen unter Geldwäsche (GwG) und müssen bewertet werden.</p>` : `<table class="bo-t">${Object.entries(AML).map(([id, a]) => `<tr><td><b>${esc(a.name)}</b><br><small class="bo-mu">${esc(a.text)}</small></td><td class="r">${eur(a.kosten)}</td><td class="r">${eur(a.laufend)}/Monat</td><td><button class="bo-btn pri" data-a="ausbau" data-v="projekt" data-d='{"art":"aml","wahl":"${id}"}'>Einführen</button></td></tr>`).join('')}</table>`}</div>`);
  }
  if (k.einheiten.length) teile.push(`<div class="bo-card"><h3>Einheiten</h3><table class="bo-t"><tr><th>Einheit</th><th>Status</th><th class="r">Kunden</th><th class="r">Einlagen</th><th class="r">Kredite</th><th class="r">Ergebnis Vormonat</th></tr>${k.einheiten.map(e => { const x = e.ergebnis[e.ergebnis.length - 1]; return `<tr><td><b>${esc(e.name)}</b>${e.sitz ? ` <small class="bo-mu">${esc(e.sitz)}</small>` : ''}</td><td>${e.status === 'offen' ? tagH('aktiv', 'g') : tagH('Lizenzverfahren', 'o')}</td><td class="r">${Math.round(e.kunden).toLocaleString('de-DE')}</td><td class="r">${mio(e.einlagen)}</td><td class="r">${mio(e.kredite)}${e.bremse ? '<br>' + tagH('Kreditstopp (Quote)', 'r') : ''}</td><td class="r" style="color:${x && x.e < 0 ? '#c01f1f' : '#24813a'}">${x ? eur(x.e) : '—'}</td></tr>`; }).join('')}</table></div>`);
  if (S.phase >= 3) {
    const ipo = k.projekte.find(p => p.art === 'ipo');
    teile.push(`<div class="bo-card"><h3>Börse ${k.boerse ? tagH(k.boerse.segment, 'g') : ipo ? tagH('Erstnotiz am ' + K.datum(ipo.ende), 'o') : ''}</h3>${k.boerse ? `<p>Aktienkurs <b>${k.boerse.kurs.toLocaleString('de-DE')} €</b> (Ausgabe ${k.boerse.ausgabe.toLocaleString('de-DE')} €) · Marktkapitalisierung ${mio(k.boerse.kurs * k.boerse.aktien)} · dein Anteil ${(k.anteilEigen * 100).toFixed(1).replace('.', ',')} %</p>${kursChart(k.boerse)}` : ipo ? '<p>Prospekt bei der BaFin, Roadshow läuft.</p>' : `<p>Ein Börsengang bringt viel frisches Eigenkapital (etwa 30 % des Unternehmenswerts), aber auch Quartalsberichte, Hauptversammlung und Dividendenerwartungen.</p><button class="bo-btn" data-a="ausbau" data-v="projekt" data-d='{"art":"ipo","wahl":"general"}'>General Standard (2,4 Mio. € Kosten)</button> <button class="bo-btn pri" data-a="ausbau" data-v="projekt" data-d='{"art":"ipo","wahl":"prime"}'>Prime Standard (3,8 Mio. €, mehr Investoren)</button>`}</div>`);
    teile.push(`<div class="bo-card"><h3>Übernahmen</h3><table class="bo-t">${ZIELE.map(z => `<tr><td><b>${esc(z.name)}</b><br><small class="bo-mu">${esc(z.text)}</small></td><td class="r">Bilanz ${mio(z.bilanz)}</td><td class="r">${z.kunden.toLocaleString('de-DE')} Kunden</td><td class="r">Preis ${mio(z.ek * z.preisF)}</td><td>${k.einheiten.some(e => e.ziel === z.id) ? tagH('übernommen', 'g') : `<button class="bo-btn" data-a="ausbau" data-v="projekt" data-d='{"art":"uebernahme","wahl":"${z.id}"}'>Kaufen</button>`}</td></tr>`).join('')}</table><div class="bo-hint" style="margin-top:8px">Im Kaufpreis über dem Eigenkapital steckt Goodwill – er wird sofort abgeschrieben. Faule Kredite (NPL) der Zielbank kosten danach Risikovorsorge.</div></div>`);
  }
  if (S.phase >= 4) teile.push(`<div class="bo-card"><h3>Ausland</h3><table class="bo-t">${Object.entries(LAENDER).map(([id, l]) => `<tr><td><b>${esc(l.tochter)}</b><br><small class="bo-mu">${esc(l.sitz)} · Aufsicht ${esc(l.aufsicht)}</small></td><td>${l.name}</td><td class="r">Potenzial ${l.potenzial.toLocaleString('de-DE')} Kunden</td><td>${k.einheiten.some(e => e.land === id) ? tagH('gegründet', 'g') : `<button class="bo-btn pri" data-a="ausbau" data-v="projekt" data-d='{"art":"ausland","wahl":"${id}"}'>Tochter gründen (60 Mio. € Kapital)</button>`}</td></tr>`).join('')}</table></div>`);
  return teile.join('');
}

module.exports = { ONLINE, AML, LAENDER, ZIELE, KZ, projektStarten, monat, termin, tag, html, hvFall, amlPflicht, einheitenAgg };
