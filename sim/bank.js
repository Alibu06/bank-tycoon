'use strict';
// Bank-Kern: Konten, Kredite, Bilanz, GuV, Aufsichtskennzahlen. Jede Geldbewegung läuft über diese Funktionen,
// damit die Bilanz immer aufgeht (Aktiva = Passiva).
const K = require('./kalender.js');
const D = require('./daten.js');
const C = require('./kern.js');

const r2 = x => Math.round(x * 100) / 100;
const GUV_ARTEN = { zinsertrag: 'Zinserträge', zinsaufwand: 'Zinsaufwendungen', provision: 'Provisionserträge', provAufwand: 'Provisionsaufwendungen', personal: 'Personalaufwand', sach: 'Andere Verwaltungsaufwendungen', afa: 'Abschreibungen', risiko: 'Risikovorsorge', sonstErtrag: 'Sonstige Erträge', sonstAufwand: 'Sonstige Aufwendungen', steuer: 'Steuern vom Einkommen' };
const ERTRAG = new Set(['zinsertrag', 'provision', 'sonstErtrag']);

function B(S) { return S.bank; }
function neueBank(S) {
  S.bank = {
    kapital: 1000000, ruecklage: 0, bundesbank: 922000, kasse: 0, sach: 78000, sachAfaMonate: 60, anleihen: [], refi: [],
    konten: [], kredite: [], rv: 0, guv: leer(), guvJahr: leer(), monate: [], jahre: [], nr: { konto: 0, kredit: 0 },
    mindestreserveSatz: 0.01, ausfaelle: [], meldeStand: {},
  };
  S.produkte = JSON.parse(JSON.stringify(D.PRODUKTE));
  return S.bank;
}
const leer = () => Object.fromEntries(Object.keys(GUV_ARTEN).map(k => [k, 0]));

// ---------- Buchen
function guv(S, art, betrag, text) {
  if (!betrag) return; const b = B(S); b.guv[art] = r2(b.guv[art] + betrag); b.guvJahr[art] = r2(b.guvJahr[art] + betrag);
  if (text) { b.journal = b.journal || []; b.journal.push({ z: S.zeit, art, betrag: r2(betrag), text }); if (b.journal.length > 400) b.journal.shift(); }
}
// Aufwand bezahlen (über das Bundesbankkonto)
function zahlen(S, art, betrag, text) { B(S).bundesbank = r2(B(S).bundesbank - betrag); guv(S, art, betrag, text); }
function ertrag(S, art, betrag, text) { B(S).bundesbank = r2(B(S).bundesbank + betrag); guv(S, art, betrag, text); }

// ---------- Konten
function iban(S, nr) { const bban = '37071200' + String(nr).padStart(10, '0'); const n = BigInt(bban + '131400'); const pz = String(98n - n % 97n).padStart(2, '0'); return `DE${pz} ${bban.slice(0, 4)} ${bban.slice(4, 8)} ${bban.slice(8, 12)} ${bban.slice(12, 16)} ${bban.slice(16)}`; }
function kontoEroeffnen(S, { kunde, produkt, zins, gebuehr, dispo, filiale = 'siegburg', online }) {
  const p = S.produkte[produkt]; if (!p || p.art !== 'einlage') return { fehler: 'Produkt unbekannt' };
  const b = B(S); const nr = 1000000 + (++b.nr.konto) * 7;
  const k = { id: C.nid(S), nr, iban: iban(S, nr), kunde, produkt, zins: zins != null ? +zins : p.zins, gebuehr: gebuehr != null ? +gebuehr : (p.gebuehr || 0), dispo: +dispo || 0, saldo: 0, zinsAuf: 0, eroeffnet: S.zeit, faellig: p.lz ? S.zeit + p.lz * 30 * K.TAG : null, status: 'aktiv', umsaetze: [], filiale, online: !!online };
  b.konten.push(k);
  return { konto: k };
}
const konto = (S, id) => B(S).konten.find(k => k.id === +id || k.nr === +id);
function umsatz(S, k, betrag, text, art = 'extern', meta = null) {
  // art: extern (Überweisung über Bundesbank), bar (Kasse), intern (Umbuchung, Gegenbuchung macht der Aufrufer)
  k.saldo = r2(k.saldo + betrag);
  if (art === 'extern') B(S).bundesbank = r2(B(S).bundesbank + betrag);
  if (art === 'bar') B(S).kasse = r2(B(S).kasse + betrag);
  const u = { id: C.nid(S), z: S.zeit, betrag: r2(betrag), text, saldo: k.saldo }; if (meta) Object.assign(u, meta); k.umsaetze.push(u); if (k.umsaetze.length > (k.zv ? 220 : 60)) k.umsaetze.shift();
  return u;
}
function kontenVon(S, kunde) { return B(S).konten.filter(k => k.kunde === kunde && k.status === 'aktiv'); }
function giroVon(S, kunde) { return B(S).konten.find(k => k.kunde === kunde && k.produkt === 'giro' && k.status === 'aktiv'); }

// ---------- Kredite
function annuitaet(betrag, zinsPa, monate) { const i = zinsPa / 100 / 12; if (!i) return r2(betrag / monate); return r2(betrag * i / (1 - Math.pow(1 + i, -monate))); }
function kreditAnlegen(S, { kunde, art, betrag, zins, lz, rating, pdWahr, sicherheit, antrag, filiale = 'siegburg', bereitstellung = 0 }) {
  const b = B(S); const nr = 6000000 + (++b.nr.kredit) * 11;
  const rate = art === 'kontokorrent' ? 0 : annuitaet(betrag, zins, lz);
  const k = { id: C.nid(S), nr, kunde, art, betrag, rest: 0, zins: +zins, lz: +lz, rate, rating, pdWahr, sicherheit: sicherheit || null, antrag: antrag || null, filiale, beginn: S.zeit, status: 'zugesagt', rueckstand: 0, rueckBetrag: 0, mahnstufe: 0, ewb: 0, ausgezahlt: 0, bereitstellung };
  b.kredite.push(k); return k;
}
function auszahlen(S, kr) {
  if (kr.status !== 'zugesagt') return { fehler: 'Kredit ist nicht zur Auszahlung bereit.' };
  const g = giroVon(S, kr.kunde);
  kr.rest = kr.betrag; kr.ausgezahlt = S.zeit; kr.status = 'laufend'; kr.naechsteRate = K.zeitVon(K.iso(S.zeit).slice(0, 7) + '-01') + 31 * K.TAG + 0; kr.naechsteRate = K.zeitVon(K.iso(kr.naechsteRate).slice(0, 7) + '-01');
  if (kr.art === 'kontokorrent') { kr.rest = 0; kr.linie = kr.betrag; return { ok: true }; }
  if (g) umsatz(S, g, kr.betrag, `Auszahlung Darlehen ${kr.nr}`, 'intern'); else B(S).bundesbank = r2(B(S).bundesbank - kr.betrag);
  if (kr.art === 'baufi' && g) umsatz(S, g, -kr.betrag, 'Überweisung Kaufpreis an Notaranderkonto', 'extern');
  return { ok: true };
}
const kredit = (S, id) => B(S).kredite.find(k => k.id === +id || k.nr === +id);
const kreditLaufend = k => ['laufend', 'rueckstand', 'gekuendigt'].includes(k.status);

// ---------- Kennzahlen
function kennzahlen(S) {
  const b = B(S);
  const einlagen = b.konten.reduce((a, k) => a + Math.max(0, k.saldo), 0);
  const dispo = b.konten.reduce((a, k) => a + Math.max(0, -k.saldo), 0);
  const kr = b.kredite.filter(kreditLaufend);
  const kredite = kr.reduce((a, k) => a + k.rest, 0);
  const anl = b.anleihen.reduce((a, x) => a + x.buch, 0);
  const refi = b.refi.reduce((a, x) => a + x.betrag, 0);
  const sonst = (S.agg ? S.agg.aktiva : 0); const sonstP = (S.agg ? S.agg.passiva : 0);
  const aktiva = b.bundesbank + b.kasse + anl + kredite + dispo - b.rv + b.sach + sonst;
  const ergebnis = Object.entries(b.guvJahr).reduce((a, [k, v]) => a + (ERTRAG.has(k) ? v : -v), 0);
  const ek = b.kapital + b.ruecklage + ergebnis;
  const passiva = einlagen + refi + ek + sonstP;
  const rwaKredit = kr.reduce((a, k) => a + k.rest * (D.RW[k.art] ?? 1) * (k.rueckstand >= 3 ? 1.5 : 1), 0) + dispo * D.RW.dispo + (S.agg ? S.agg.rwa : 0);
  const bruttoJahr = Math.max(150000, (b.jahre.length ? b.jahre.slice(-3).reduce((a, j) => a + j.brutto, 0) / Math.min(3, b.jahre.length) : 0), hochrechnung(S));
  const rwaOp = bruttoJahr * 0.15 * 12.5;
  const rwa = rwaKredit + b.sach + rwaOp;
  const kernkapital = b.kapital + b.ruecklage + Math.min(0, ergebnis); // Gewinne zählen erst nach Feststellung, Verluste sofort
  const quote = rwa > 0 ? kernkapital / rwa : 9.99;
  const hqla = b.bundesbank + b.kasse + anl + (S.agg ? S.agg.hqla : 0);
  const sicht = b.konten.filter(k => !S.produkte[k.produkt].lz).reduce((a, k) => a + Math.max(0, k.saldo), 0) + (S.agg ? S.agg.sicht : 0);
  const termin30 = b.konten.filter(k => k.faellig && k.faellig - S.zeit < 30 * K.TAG).reduce((a, k) => a + Math.max(0, k.saldo), 0);
  const refi30 = b.refi.filter(x => x.faellig - S.zeit < 30 * K.TAG).reduce((a, x) => a + x.betrag, 0);
  const abfluss = sicht * 0.08 + termin30 * 0.25 + refi30 + (S.agg ? S.agg.abfluss : 0);
  const zufluss = kr.reduce((a, k) => a + (k.rate || 0), 0) * 0.5;
  const netto = Math.max(abfluss * 0.25, abfluss - Math.min(zufluss, abfluss * 0.75));
  const lcr = netto > 0 ? hqla / netto : 9.99;
  const gross = Math.max(0, ...Object.values(kr.reduce((m, k) => { m[k.kunde] = (m[k.kunde] || 0) + k.rest; return m; }, {})));
  const mr = einlagen * b.mindestreserveSatz;
  return {
    einlagen: r2(einlagen), kredite: r2(kredite + dispo), anleihen: r2(anl), refi: r2(refi), aktiva: r2(aktiva), passiva: r2(passiva), ek: r2(ek), kernkapital: r2(kernkapital), ergebnis: r2(ergebnis),
    rwa: Math.round(rwa), rwaKredit: Math.round(rwaKredit), rwaOp: Math.round(rwaOp), quote, leverage: aktiva > 0 ? kernkapital / aktiva : 1, lcr, hqla: r2(hqla), abfluss: r2(netto),
    grosskredit: gross, grossQuote: ek > 0 ? gross / ek : 0, mindestreserve: r2(mr), bundesbank: r2(b.bundesbank), kasse: r2(b.kasse), sach: r2(b.sach), rv: r2(b.rv),
    kunden: new Set(b.konten.filter(k => k.status === 'aktiv').map(k => k.kunde).concat(kr.map(k => k.kunde))).size + (S.agg ? S.agg.kunden : 0),
    ampel: { quote: quote >= 0.14 ? 'g' : quote >= 0.12 ? 'o' : 'r', lcr: lcr >= 1.2 ? 'g' : lcr >= 1 ? 'o' : 'r', leverage: (aktiva > 0 ? kernkapital / aktiva : 1) >= 0.035 ? 'g' : (aktiva > 0 ? kernkapital / aktiva : 1) >= 0.03 ? 'o' : 'r', gross: (ek > 0 ? gross / ek : 0) <= 0.2 ? 'g' : (ek > 0 ? gross / ek : 0) <= 0.25 ? 'o' : 'r', mr: b.bundesbank >= mr ? 'g' : 'r' },
  };
}
function hochrechnung(S) { const m = K.monat(S.zeit); const g = B(S).guvJahr; const brutto = g.zinsertrag - g.zinsaufwand + g.provision - g.provAufwand; return m > 2 ? brutto / (m - 1) * 12 : 0; }

// Was wäre, wenn: neuer Kredit -> Quote danach
function wasWaere(S, { art, betrag }) { const kz = kennzahlen(S); const rwa = kz.rwa + betrag * (D.RW[art] ?? 1); return { quoteVorher: kz.quote, quoteNachher: kz.kernkapital / rwa, lcrNachher: (kz.hqla - betrag) / Math.max(1, kz.abfluss), bundesbankNachher: kz.bundesbank - betrag }; }

// ---------- Täglich: Fälligkeiten Festgeld, Tageszinsen (nur Anzeige), Kasse
function jedenTag(S, heute) {
  const b = B(S); const L = S.markt ? S.markt.leitzins : 2;
  for (const k of b.konten) if (k.status === 'aktiv' && k.saldo > 0 && k.zins) k.zinsAuf = r2(k.zinsAuf + k.saldo * k.zins / 100 / 365);
  for (const k of b.konten.filter(k => k.faellig && k.faellig <= heute && k.status === 'aktiv')) {
    // Festgeld fällig: Zinsen gutschreiben, auf das Girokonto oder zurück an die Hausbank
    zinsGutschrift(S, k); const g = giroVon(S, k.kunde); const betrag = k.saldo;
    if (g) { umsatz(S, k, -betrag, 'Fälligkeit, Übertrag auf Girokonto', 'intern'); umsatz(S, g, betrag, `Festgeld ${k.nr} fällig`, 'intern'); }
    else umsatz(S, k, -betrag, 'Fälligkeit, Auszahlung an Referenzkonto', 'extern');
    k.status = 'aufgeloest'; k.aufgeloest = heute;
    const p = C.buerger(S, k.kunde); if (p) p.festgeldFaellig = (p.festgeldFaellig || 0) + betrag;
  }
  for (const x of b.refi.filter(x => x.faellig <= heute)) { b.bundesbank = r2(b.bundesbank - x.betrag); x.erledigt = true; }
  b.refi = b.refi.filter(x => !x.erledigt);
  for (const a of b.anleihen.filter(a => a.faellig <= heute)) { b.bundesbank = r2(b.bundesbank + a.nominal); a.weg = true; }
  b.anleihen = b.anleihen.filter(a => !a.weg);
  b.zinsAufBuba = r2((b.zinsAufBuba || 0) + Math.max(0, b.bundesbank) * L / 100 / 365);
}
function zinsGutschrift(S, k) { if (!k.zinsAuf) return; const z = k.zinsAuf; k.zinsAuf = 0; const kest = r2(z * 0.26375); umsatz(S, k, z, 'Zinsgutschrift', 'intern'); guv(S, 'zinsaufwand', z); if (kest > 1) umsatz(S, k, -kest, 'Kapitalertragsteuer inkl. Soli (an Finanzamt)', 'extern'); }

// ---------- Monatsabschluss (am 1. des Folgemonats um 0 Uhr)
function monatsabschluss(S, stichtag) {
  const b = B(S); const r = C.R(S);
  // Kontoführung, Zinsen, Kunden-Geldfluss
  for (const k of b.konten.filter(k => k.status === 'aktiv')) {
    if (k.produkt === 'giro') {
      if (k.gebuehr) { umsatz(S, k, -k.gebuehr, 'Kontoführungsentgelt', 'intern'); guv(S, 'provision', k.gebuehr); }
      if (k.saldo < 0) { const z = r2(-k.saldo * (S.produkte.giro.dispo || 11.9) / 100 / 12); umsatz(S, k, -z, 'Sollzinsen Dispositionskredit', 'intern'); guv(S, 'zinsertrag', z); }
      kundenMonat(S, k, r);
    }
    else zinsGutschrift(S, k); // Tages- und Festgeld: monatliche Zinsgutschrift
  }
  // Kredite: Raten einziehen
  for (const kr of b.kredite.filter(kreditLaufend)) rateEinziehen(S, kr, r);
  // Bundesbank: Guthaben über der Mindestreserve wird mit dem Einlagesatz verzinst
  if (b.zinsAufBuba) { const mrAnteil = Math.min(1, kennzahlen(S).mindestreserve / Math.max(1, b.bundesbank)); ertrag(S, 'zinsertrag', r2(b.zinsAufBuba * (1 - mrAnteil)), 'Zinsen Einlagefazilität / Guthaben Bundesbank'); b.zinsAufBuba = 0; }
  for (const a of b.anleihen) ertrag(S, 'zinsertrag', r2(a.nominal * a.kupon / 100 / 12), `Kupon ${a.name}`);
  for (const x of b.refi) zahlen(S, 'zinsaufwand', r2(x.betrag * x.zins / 100 / 12), `Zinsen ${x.art}`);
  // Abschreibung Betriebs- und Geschäftsausstattung
  const afa = r2(Math.min(b.sach, 78000 / 60 + (b.sachZugang || 0) / 60)); b.sach = r2(b.sach - afa); guv(S, 'afa', afa);
  risikovorsorge(S);
  const kz = kennzahlen(S);
  const snap = { iso: K.iso(stichtag - 1), monat: K.monat(stichtag - 1), jahr: K.jahr(stichtag - 1), guv: { ...b.guv }, kz, bilanz: bilanz(S, kz) };
  b.monate.push(snap); if (b.monate.length > 120) b.monate.shift();
  b.guv = leer();
  if (K.monat(stichtag) === 1) jahresabschluss(S, snap);
  return snap;
}
function kundenMonat(S, k, r) {
  // Gehalt rein, Ausgaben raus: das Konto lebt (Überweisungen über die Bundesbank)
  const p = C.buerger(S, k.kunde); if (!p) return;
  if (k.zv) return; // Konten mit Zahlungsverkehr (nach Kontowechsel) buchen täglich einzeln (zahlungsverkehr.js)
  if (p.gehaltHier === false) return; // Zweitkonto ohne Kontowechsel: kein Gehalt, keine Lastschriften
  // Gesperrte Konten: Lastschriften gehen zurück, soweit die Sperre greift
  const raus = (soll, text) => { const BH = require('./behoerden.js'); if (!(k.sperren && k.sperren.length)) return umsatz(S, k, -soll, text, 'extern'); const x = Math.min(soll, BH.verfuegbar(k)); if (x > 0) umsatz(S, k, -Math.round(x * 100) / 100, text, 'extern'); if (x < soll - 1) C.log(S, `Konto ${k.nr}: Lastschriften über ${Math.round(soll - x)} € zurückgegeben (Sperre)`); };
  if (p.typ === 'firma') { const u = Math.round(p.umsatz / 12 * (0.8 + r() * 0.4)); umsatz(S, k, u, 'Zahlungseingänge Kunden (Sammel)', 'extern'); raus(Math.round(u * (0.97 + r() * 0.05)), 'Lieferanten, Löhne, Steuern (Sammel)'); return; }
  if (p.gehaltHier !== false && !p.verstorben) umsatz(S, k, p.netto, p.brutto ? `Lohn/Gehalt ${K.MON[(K.monat(S.zeit) + 10) % 12]} ${p.ag}` : 'Rente DRV Bund', 'extern');
  const aus = Math.round((p.verstorben ? p.miete + 60 : p.miete + p.lebenshaltung + p.schulden) * (0.9 + r() * 0.2));
  raus(aus, p.verstorben ? 'Miete, Daueraufträge, Lastschriften' : 'Miete, Lastschriften, Kartenzahlungen (Sammel)');
  // Sparneigung: Überschuss bleibt teilweise stehen
}
function rateEinziehen(S, kr, r) {
  if (kr.art === 'kontokorrent') { const p = C.buerger(S, kr.kunde); if (!kr.linie) return; const ziel = Math.round(kr.linie * (0.2 + r() * 0.6)); const delta = ziel - kr.rest; kr.rest = ziel; B(S).bundesbank = r2(B(S).bundesbank - delta); const z = r2(kr.rest * kr.zins / 100 / 12); guv(S, 'zinsertrag', z); B(S).bundesbank = r2(B(S).bundesbank + z); if (p && kr.ausfall) { kr.rueckstand++; } return; }
  const zins = r2(kr.rest * kr.zins / 100 / 12); let rate = Math.min(kr.rate, r2(kr.rest + zins));
  // Ausfallereignis nach wahrer PD (Konjunktur wirkt mit)
  const konj = S.markt ? S.markt.konjunktur : 1;
  if (!kr.ausfall && r.chance(kr.pdWahr / 12 * konj)) { kr.ausfall = true; kr.ausfallSeit = S.zeit; }
  if (kr.ausfall && !kr.ratenpause) { kr.rueckstand++; kr.rueckBetrag = r2(kr.rueckBetrag + rate); kr.status = kr.status === 'gekuendigt' ? 'gekuendigt' : 'rueckstand'; guv(S, 'zinsertrag', zins); kr.rest = r2(kr.rest + zins); C.toast(S, 'bankos', 'Rückstand', `Darlehen ${kr.nr}: Rate ${rate.toLocaleString('de-DE')} € nicht eingegangen (${kr.rueckstand}. Rate)`, { kredit: kr.id }); return; }
  if (kr.ratenpause) { kr.ratenpause--; guv(S, 'zinsertrag', zins); kr.rest = r2(kr.rest + zins); return; }
  const g = giroVon(S, kr.kunde);
  // Gesperrtes Girokonto: die Rate geht nur aus dem verfügbaren Betrag, sonst Rückstand
  if (g && g.sperren && g.sperren.length && require('./behoerden.js').verfuegbar(g) < rate) { kr.rueckstand++; kr.rueckBetrag = r2(kr.rueckBetrag + rate); if (kr.status === 'laufend') kr.status = 'rueckstand'; guv(S, 'zinsertrag', zins); kr.rest = r2(kr.rest + zins); return; }
  if (g) umsatz(S, g, -rate, `Rate Darlehen ${kr.nr}`, 'intern'); else B(S).bundesbank = r2(B(S).bundesbank + rate);
  guv(S, 'zinsertrag', zins); kr.rest = r2(kr.rest + zins - rate);
  if (kr.rest <= 0.5) { kr.rest = 0; kr.status = 'getilgt'; kr.ende = S.zeit; }
}
function risikovorsorge(S) {
  const b = B(S); let soll = 0;
  for (const kr of b.kredite.filter(kreditLaufend)) { const lgd = kr.lgd ?? D.LGD[kr.art] ?? 0.45; kr.ewb = kr.rueckstand >= 3 || kr.status === 'gekuendigt' ? r2(kr.rest * lgd) : kr.rueckstand ? r2(kr.rest * lgd * 0.3) : r2(kr.rest * (D.RATING_PD[kr.rating] || 0.02) * lgd); soll += kr.ewb; }
  const delta = r2(soll - b.rv); b.rv = r2(soll); guv(S, 'risiko', delta, delta ? 'Zuführung/Auflösung Risikovorsorge' : null);
}
// Abschreiben (Ausfall endgültig): Rest gegen Risikovorsorge, Verwertungserlös rein
function abschreiben(S, kr, erloes = 0) {
  const b = B(S); const verlust = r2(kr.rest - erloes);
  b.bundesbank = r2(b.bundesbank + erloes); b.rv = r2(b.rv - kr.ewb); guv(S, 'risiko', r2(verlust - kr.ewb), `Ausfall Darlehen ${kr.nr}`);
  b.ausfaelle.push({ z: S.zeit, nr: kr.nr, kunde: kr.kunde, art: kr.art, rest: kr.rest, erloes, verlust }); kr.rest = 0; kr.ewb = 0; kr.status = 'abgeschrieben'; kr.ende = S.zeit;
}
function jahresabschluss(S, snap) {
  const b = B(S); const g = b.guvJahr;
  const brutto = g.zinsertrag - g.zinsaufwand + g.provision - g.provAufwand;
  let ergebnis = Object.entries(g).reduce((a, [k, v]) => a + (ERTRAG.has(k) ? v : -v), 0);
  const vortrag = b.verlustvortrag || 0; let steuer = 0;
  if (ergebnis > 0) { const bem = Math.max(0, ergebnis - vortrag); b.verlustvortrag = Math.max(0, vortrag - ergebnis); steuer = r2(bem * 0.3); } else b.verlustvortrag = vortrag - ergebnis;
  if (steuer) { b.steuerSchuld = r2((b.steuerSchuld || 0) + steuer); }
  const nachSteuer = r2(ergebnis - steuer);
  b.jahre.push({ jahr: snap.jahr, guv: { ...g, steuer }, ergebnis: r2(ergebnis), nachSteuer, brutto: r2(brutto), kz: snap.kz });
  b.ruecklage = r2(b.ruecklage + nachSteuer); b.guvJahr = leer();
  if (steuer) { b.bundesbank = r2(b.bundesbank - steuer); b.steuerSchuld = 0; }
}
function bilanz(S, kz = kennzahlen(S)) {
  const b = B(S);
  return {
    aktiva: [['Barreserve: Kassenbestand', b.kasse], ['Barreserve: Guthaben bei der Deutschen Bundesbank', b.bundesbank], ['Schuldverschreibungen (Bund)', kz.anleihen], ['Forderungen an Kunden', r2(kz.kredite - b.rv)], ['Sachanlagen', b.sach], ...(S.agg && S.agg.aktiva ? [['Forderungen Filialen/Tochtergesellschaften', S.agg.aktiva]] : [])],
    passiva: [['Verbindlichkeiten gegenüber Kunden (Einlagen)', kz.einlagen], ['Verbindlichkeiten gegenüber Kreditinstituten', kz.refi], ...(S.agg && S.agg.passiva ? [['Einlagen Filialen/Tochtergesellschaften', S.agg.passiva]] : []), ['Gezeichnetes Kapital', b.kapital], ['Gewinnrücklagen', b.ruecklage], ['Jahresüberschuss/-fehlbetrag (lfd.)', kz.ergebnis]],
    summe: kz.aktiva,
  };
}

// ---------- Treasury: Anleihen kaufen, Refinanzierung aufnehmen, Kasse
function anleiheKaufen(S, { laufzeit, betrag }) {
  betrag = Math.round(+betrag); laufzeit = +laufzeit; if (!(betrag >= 10000)) return { fehler: 'Mindestens 10.000 €.' }; if (![1, 2, 5, 10].includes(laufzeit)) return { fehler: 'Laufzeit 1, 2, 5 oder 10 Jahre.' };
  const b = B(S); if (b.bundesbank - betrag < kennzahlen(S).mindestreserve) return { fehler: 'Nicht genug Guthaben bei der Bundesbank (Mindestreserve beachten).' };
  const kupon = require('./markt.js').bundRendite(S, laufzeit);
  b.bundesbank = r2(b.bundesbank - betrag); b.anleihen.push({ id: C.nid(S), name: `Bund ${kupon.toFixed(2).replace('.', ',')} % ${K.jahr(S.zeit) + laufzeit}`, nominal: betrag, buch: betrag, kupon, faellig: S.zeit + laufzeit * 365 * K.TAG, gekauft: S.zeit });
  return { ok: true };
}
function anleiheVerkaufen(S, { id }) {
  const b = B(S); const a = b.anleihen.find(x => x.id === +id); if (!a) return { fehler: 'Nicht gefunden' };
  const kursEffekt = (a.kupon - require('./markt.js').bundRendite(S, Math.max(1, Math.round((a.faellig - S.zeit) / 365 / K.TAG)))) * (a.faellig - S.zeit) / 365 / K.TAG / 100;
  const erloes = r2(a.nominal * (1 + kursEffekt)); b.bundesbank = r2(b.bundesbank + erloes); guv(S, erloes >= a.buch ? 'sonstErtrag' : 'sonstAufwand', Math.abs(erloes - a.buch), `Verkauf ${a.name}`);
  b.anleihen = b.anleihen.filter(x => x !== a); return { ok: true, erloes };
}
function refiAufnehmen(S, { betrag, tage = 90 }) {
  betrag = Math.round(+betrag); tage = +tage; if (!(betrag >= 100000)) return { fehler: 'Mindestens 100.000 €.' };
  const kz = kennzahlen(S); if (betrag > Math.max(2e6, kz.ek * 3)) return { fehler: 'So viel leiht dir am Geldmarkt niemand (Limit etwa das Dreifache des Eigenkapitals).' };
  const zins = r2((S.markt ? S.markt.leitzins : 2) + 0.35 + (kz.quote < 0.12 ? 1 : 0));
  B(S).refi.push({ id: C.nid(S), art: `Termingeld ${tage} Tage (Interbank)`, betrag, zins, start: S.zeit, faellig: S.zeit + tage * K.TAG });
  B(S).bundesbank = r2(B(S).bundesbank + betrag); return { ok: true, zins };
}

module.exports = { GUV_ARTEN, ERTRAG, B, neueBank, guv, zahlen, ertrag, iban, kontoEroeffnen, konto, umsatz, kontenVon, giroVon, annuitaet, kreditAnlegen, auszahlen, kredit, kreditLaufend, kennzahlen, wasWaere, jedenTag, monatsabschluss, risikovorsorge, abschreiben, bilanz, anleiheKaufen, anleiheVerkaufen, refiAufnehmen, zinsGutschrift, r2 };
