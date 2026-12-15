'use strict';
// Aufsicht: BaFin (MVP-Portal) und Bundesbank (ExtraNet-Meldewesen). Du reichst selbst ein, die Prüfung vergleicht mit deinen echten Zahlen.
const K = require('./kalender.js');
const C = require('./kern.js');
const B = require('./bank.js');

const fehler = t => ({ fehler: t });
const r2 = x => Math.round(x * 100) / 100;
const eur = x => Math.round(x).toLocaleString('de-DE') + ' €';
function A(S) { return S.aufsicht || (S.aufsicht = { meldungen: [], mvp: { kapitalplanung: null }, massnahmen: [], sperre: {}, warnungen: {} }); }

const FELDER = {
  bista: [['bilanzsumme', 'Bilanzsumme (Summe der Aktiva)'], ['barreserve', 'Barreserve (Kasse + Guthaben Bundesbank)'], ['forderungenKunden', 'Forderungen an Kunden (netto nach Risikovorsorge)'], ['wertpapiere', 'Schuldverschreibungen'], ['verbKunden', 'Verbindlichkeiten gegenüber Kunden'], ['verbBanken', 'Verbindlichkeiten gegenüber Kreditinstituten'], ['eigenkapital', 'Eigenkapital (inkl. lfd. Ergebnis)']],
  corep: [['kernkapital', 'Hartes Kernkapital (CET1)'], ['rwa', 'Gesamtrisikobetrag (RWA)'], ['quote', 'Gesamtkapitalquote in %']],
  lcr: [['hqla', 'Liquiditätspuffer (HQLA)'], ['abfluss', 'Netto-Liquiditätsabflüsse (30 Tage)'], ['lcr', 'LCR in %']],
};
const NAME = { bista: 'Monatliche Bilanzstatistik (BISTA)', corep: 'COREP Eigenmittel (Quartal)', lcr: 'LCR Liquiditätsdeckung (Monat)' };

function sollWerte(S, art, snap) {
  const kz = snap.kz; const bil = snap.bilanz;
  if (art === 'bista') return { bilanzsumme: kz.aktiva, barreserve: r2(bil.aktiva[0][1] + bil.aktiva[1][1]), forderungenKunden: r2(kz.kredite - kz.rv), wertpapiere: kz.anleihen, verbKunden: kz.einlagen, verbBanken: kz.refi, eigenkapital: kz.ek };
  if (art === 'corep') return { kernkapital: kz.kernkapital, rwa: kz.rwa, quote: r2(kz.quote * 100) };
  if (art === 'lcr') return { hqla: kz.hqla, abfluss: kz.abfluss, lcr: r2(Math.min(9.99, kz.lcr) * 100) };
}
// nach jedem Monatsabschluss: Meldungen fällig stellen
function nachMonatsabschluss(S, snap) {
  const a = A(S); const tag1 = K.zeitVon(K.iso(S.zeit).slice(0, 7) + '-01');
  const arten = ['bista', 'lcr']; if ([3, 6, 9, 12].includes(snap.monat)) arten.push('corep');
  for (const art of arten) {
    const frist = K.inDiensttagen(tag1 - K.TAG, art === 'bista' ? 5 : art === 'lcr' ? 10 : 30) + 23 * 60;
    a.meldungen.push({ id: C.nid(S), art, stichtag: snap.iso, faellig: frist, status: 'offen', soll: sollWerte(S, art, snap), versuche: 0 });
  }
  if (a.meldungen.length > 200) a.meldungen.splice(0, a.meldungen.length - 200);
  C.mail(S, { von: 'x:meldewesen', betreff: `Meldepflichten zum Stichtag ${K.datum(K.zeitVon(snap.iso))}`, text: `Sehr geehrte Damen und Herren,\n\nfür den Stichtag ${K.datum(K.zeitVon(snap.iso))} sind folgende Meldungen über das ExtraNet einzureichen:\n\n${arten.map(x => `- ${NAME[x]}`).join('\n')}\n\nDie Fristen finden Sie im ExtraNet unter „Meldungen“. Die Werte entnehmen Sie Ihrem Kernbanksystem (BankOS › Meldewesen).\n\nDeutsche Bundesbank\nZentralbereich Statistik`, kat: 'Aufsicht', still: true });
}
function einreichen(S, { id, werte }) {
  const m = A(S).meldungen.find(x => x.id === +id); if (!m || m.status === 'angenommen') return fehler('Meldung nicht offen.');
  const fehlerListe = []; const w = {};
  for (const [k, label] of FELDER[m.art]) {
    const x = typeof werte[k] === 'number' ? werte[k] : +String(werte[k] ?? '').trim().replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'); if (!isFinite(x) || String(werte[k] ?? '').trim() === '') { fehlerListe.push(`${label}: Pflichtfeld`); continue; }
    w[k] = x; const s = m.soll[k]; const tol = k === 'quote' || k === 'lcr' ? 0.15 : Math.max(50, Math.abs(s) * 0.002);
    if (Math.abs(x - s) > tol) fehlerListe.push(label);
  }
  m.versuche++; m.eingereicht = S.zeit; m.werte = w;
  if (fehlerListe.some(f => f.includes('Pflichtfeld'))) return fehler('Formale Prüfung fehlgeschlagen: ' + fehlerListe.join('; '));
  // Plausibilitätsprüfung der Bundesbank: Abweichung zur Buchhaltung fällt beim Abgleich auf (mit Verzögerung)
  m.status = 'eingereicht'; m.abweichung = fehlerListe;
  C.spaeter(S, C.R(S).int(60 * 20, 60 * 60), 'aufsicht', { pruefen: m.id });
  return { ok: true, meldung: `Datei MKB_${m.art.toUpperCase()}_${m.stichtag}.xml übermittelt. Eingangsbestätigung folgt.` };
}
function termin(S, d) {
  const a = A(S);
  if (d.pruefen) {
    const m = a.meldungen.find(x => x.id === d.pruefen); if (!m || m.status !== 'eingereicht') return;
    if (!m.abweichung.length) { m.status = 'angenommen'; C.wert(S, { aufsicht: S.zeit <= m.faellig ? 0.8 : 0.2 }, `Meldung ${m.art} angenommen`); C.mail(S, { von: 'x:meldewesen', betreff: `Eingangsbestätigung ${NAME[m.art]} ${m.stichtag}`, text: `Ihre Meldung wurde angenommen. Validierungsstatus: OK.\n\nDeutsche Bundesbank`, still: true, kat: 'Aufsicht' }); return; }
    m.status = 'rueckfrage'; C.wert(S, { aufsicht: -2 }, `Meldung ${m.art} fehlerhaft`);
    C.mail(S, { von: 'x:buba', betreff: `Rückfrage zu Ihrer Meldung ${NAME[m.art]}, Stichtag ${K.datum(K.zeitVon(m.stichtag))}`, text: `Sehr geehrter Herr Milovanovic,\n\nbei der Plausibilisierung Ihrer Meldung sind uns Abweichungen aufgefallen, die nicht zu Ihren übrigen Angaben passen:\n\n${m.abweichung.map(x => '- ' + x).join('\n')}\n\nBitte prüfen Sie die Werte und reichen Sie eine korrigierte Meldung im ExtraNet ein.\n\nMit freundlichen Grüßen\nKlaus Albers\nDeutsche Bundesbank, Hauptverwaltung in Nordrhein-Westfalen`, kat: 'Aufsicht', wichtig: true });
  }
}
function tagesabschluss(S) {
  const a = A(S);
  for (const m of a.meldungen.filter(m => ['offen', 'rueckfrage'].includes(m.status) && S.zeit > m.faellig)) {
    const tage = Math.floor((S.zeit - m.faellig) / K.TAG);
    if (!m.gemahnt) { m.gemahnt = 1; C.wert(S, { aufsicht: -3 }, `Meldung ${m.art} verspätet`); C.mail(S, { von: 'x:buba', betreff: `Fristüberschreitung: ${NAME[m.art]} ${m.stichtag}`, text: `Sehr geehrter Herr Milovanovic,\n\ndie Meldung ${NAME[m.art]} zum Stichtag ${K.datum(K.zeitVon(m.stichtag))} liegt uns ${m.status === 'rueckfrage' ? 'noch nicht in korrigierter Form' : 'noch nicht'} vor. Die Frist ist abgelaufen. Bitte reichen Sie die Meldung umgehend ein.\n\nMit freundlichen Grüßen\nKlaus Albers`, wichtig: true, kat: 'Aufsicht' }); }
    else if (tage > 10 && m.gemahnt === 1) { m.gemahnt = 2; C.wert(S, { aufsicht: -6 }, 'Zwangsgeldandrohung'); C.mail(S, { von: 'x:bafin', betreff: `Androhung eines Zwangsgeldes (§ 17 FinDAG i. V. m. VwVG)`, text: `Sehr geehrter Herr Milovanovic,\n\ndie Milovanovic Kreditbank AG ist ihrer Meldepflicht (${NAME[m.art]}, Stichtag ${K.datum(K.zeitVon(m.stichtag))}) trotz Erinnerung nicht nachgekommen. Für den Fall, dass die Meldung nicht innerhalb von fünf Werktagen eingeht, drohe ich ein Zwangsgeld in Höhe von 25.000 € an.\n\nDr. Martina Reuter\nBundesanstalt für Finanzdienstleistungsaufsicht`, wichtig: true, kat: 'Aufsicht' }); }
    else if (tage > 18 && m.gemahnt === 2) { m.gemahnt = 3; B.zahlen(S, 'sonstAufwand', 25000, 'Zwangsgeld BaFin'); C.wert(S, { aufsicht: -8, ruf: -3 }, 'Zwangsgeld festgesetzt'); }
  }
  kennzahlenPruefen(S);
}
// Die Aufsicht schaut auf deine Quoten
function kennzahlenPruefen(S) {
  const a = A(S); const kz = B.kennzahlen(S); const w = a.warnungen;
  const melde = (key, betreff, text, wert) => { if (w[key] && S.zeit - w[key] < 20 * K.TAG) return; w[key] = S.zeit; C.wert(S, { aufsicht: wert }, betreff); C.mail(S, { von: 'x:bafin', betreff, text: text + '\n\nMit freundlichen Grüßen\nDr. Martina Reuter\nBaFin, Referat BA 52', wichtig: true, kat: 'Aufsicht' }); };
  if (kz.quote < 0.12) melde('quote', 'Unterschreitung der Kapitalanforderungen', `Sehr geehrter Herr Milovanovic,\n\nnach unseren Informationen liegt die Gesamtkapitalquote der MKB bei ${(kz.quote * 100).toFixed(1).replace('.', ',')} % und damit unter der Gesamtanforderung von 12 %. Bitte legen Sie binnen zwei Wochen einen Kapitalplan vor, wie die Anforderung wieder erfüllt wird (Kapitalzuführung, Abbau risikogewichteter Aktiva). Neugeschäft mit Risikogewicht ist bis dahin zu unterlassen.`, -5);
  a.sperre.kredit = kz.quote < 0.105;
  if (kz.lcr < 1) melde('lcr', 'Unterschreitung der Liquiditätsdeckungsquote (LCR)', `Sehr geehrter Herr Milovanovic,\n\ndie LCR der MKB liegt unter 100 %. Bitte erläutern Sie uns umgehend die Ursachen und Ihre Maßnahmen zur Wiederherstellung des Liquiditätspuffers.`, -4);
  if (kz.bundesbank < 0) melde('ueberzogen', 'Negativer Saldo auf dem Bundesbankkonto', `Sehr geehrter Herr Milovanovic,\n\nIhr Konto bei der Deutschen Bundesbank weist einen Sollsaldo aus. Innertägliche Überziehungen sind zum Tagesende auszugleichen (Spitzenrefinanzierungsfazilität wurde automatisch in Anspruch genommen).`, -6);
  if (kz.bundesbank < 0) { const x = -kz.bundesbank + 1000; B.B(S).refi.push({ id: C.nid(S), art: 'Spitzenrefinanzierungsfazilität (über Nacht)', betrag: x, zins: (S.markt.leitzins + 0.4), start: S.zeit, faellig: S.zeit + K.TAG }); B.B(S).bundesbank = r2(B.B(S).bundesbank + x); }
}

// ---------- MVP-Portal: Kapitalplanung (Auflage aus der Erlaubnis)
function kapitalplanung(S, d) {
  const a = A(S); const kz = B.kennzahlen(S); const err = [];
  const jahre = [K.jahr(S.zeit), K.jahr(S.zeit) + 1, K.jahr(S.zeit) + 2]; const z = x => typeof x === 'number' ? x : +String(x ?? '').trim().replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
  const zeilen = jahre.map((j, i) => ({ j, kk: z(d['kk' + i]), rwa: z(d['rwa' + i]), q: z(d['q' + i]), kkA: z(d['kka' + i]), rwaA: z(d['rwaa' + i]), qA: z(d['qa' + i]) }));
  for (const x of zeilen) {
    for (const k of ['kk', 'rwa', 'q', 'kkA', 'rwaA', 'qA']) if (!isFinite(x[k]) || !x[k]) err.push(`${x.j}: Feld ${({ kk: 'Kernkapital Plan', rwa: 'RWA Plan', q: 'Quote Plan', kkA: 'Kernkapital advers', rwaA: 'RWA advers', qA: 'Quote advers' })[k]} fehlt`);
    if (x.kk && x.rwa && Math.abs(x.kk / x.rwa * 100 - x.q) > 0.2) err.push(`${x.j}: Quote Plan passt nicht zu Kernkapital/RWA (rechnerisch ${(x.kk / x.rwa * 100).toFixed(2).replace('.', ',')} %)`);
    if (x.kkA && x.rwaA && Math.abs(x.kkA / x.rwaA * 100 - x.qA) > 0.2) err.push(`${x.j}: Quote advers passt nicht zu Kernkapital/RWA (rechnerisch ${(x.kkA / x.rwaA * 100).toFixed(2).replace('.', ',')} %)`);
    if (x.q && x.q < 12) err.push(`${x.j}: Planquote unter 12 % (Gesamtkapitalanforderung)`);
    if (x.kkA > x.kk) err.push(`${x.j}: Im adversen Szenario kann das Kernkapital nicht höher sein als im Plan`);
  }
  if (zeilen[0].kk && Math.abs(zeilen[0].kk - kz.kernkapital) > kz.kernkapital * 0.25) err.push(`${jahre[0]}: Kernkapital weicht stark vom aktuellen Stand ab (laut Meldewesen ${eur(kz.kernkapital)})`);
  if (zeilen.some(x => x.qA && x.qA < 8) && String(d.massnahmen || '').length < 80) err.push('Advers unter 8 %: Handlungsmaßnahmen müssen beschrieben werden');
  if (String(d.erlaeuterung || '').trim().length < 150) err.push('Erläuterung der Annahmen fehlt (mindestens 150 Zeichen)');
  if (err.length) return { fehler: 'Validierung fehlgeschlagen', liste: err };
  a.mvp.kapitalplanung = { z: S.zeit, zeilen, erlaeuterung: d.erlaeuterung, massnahmen: d.massnahmen || '' };
  const f = S.faelle.find(f => f.typ === 'erlaubnis' && f.status === 'offen'); if (f) C.erledigt(S, f, 'Kapitalplanung eingereicht');
  C.wert(S, { aufsicht: 4 }, 'Kapitalplanung eingereicht');
  C.spaeter(S, C.R(S).int(60 * 24, 60 * 24 * 4), 'aufsicht', { kpOk: true });
  return { ok: true, az: `MVP-${K.jahr(S.zeit)}-${C.R(S).int(100000, 999999)}` };
}

module.exports = { A, FELDER, NAME, sollWerte, nachMonatsabschluss, einreichen, termin, tagesabschluss, kennzahlenPruefen, kapitalplanung };
