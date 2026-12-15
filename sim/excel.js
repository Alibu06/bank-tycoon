'use strict';
// Excel: eigene Arbeitsmappen (S.xl), Daten abrufen aus den Schulprogrammen, Auswertungsaufträge mit Zahlenprüfung.
const K = require('./kalender.js');
const C = require('./kern.js');
const D = require('./daten.js');
const F = require('../web/js/formel.js');
const { rng } = require('./rng.js');

const fehler = t => ({ fehler: t });
const xl = S => S.xl || (S.xl = { dateien: [], n: 0 });
const isoZuText = iso => { const [y, m, d] = iso.split('-'); return `${d}.${m}.${y}`; };
const textZuIso = t => { const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(String(t || '').trim()); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null; };

// ---------- Dateien
function liste(S) { return xl(S).dateien.map(d => ({ id: d.id, name: d.name, geaendert: d.geaendert, geaendertText: K.datum(d.geaendert) + ' ' + K.uhr(d.geaendert), blaetter: d.blaetter.length })).sort((a, b) => b.geaendert - a.geaendert); }
function datei(S, id) { return xl(S).dateien.find(d => d.id === +id) || null; }
function saeubern(blaetter) {
  if (!Array.isArray(blaetter) || !blaetter.length) return null;
  return blaetter.slice(0, 20).map((b, i) => {
    const z = {}; for (const [k, v] of Object.entries(b.z || {})) if (F.adr(k) && v !== '' && v != null) z[k.toUpperCase()] = typeof v === 'number' ? v : String(v).slice(0, 2000);
    const fmt = {}; for (const [k, v] of Object.entries(b.fmt || {})) if (F.adr(k) && typeof v === 'string') fmt[k.toUpperCase()] = v.slice(0, 10);
    const fett = {}; for (const [k, v] of Object.entries(b.fett || {})) if (F.adr(k) && v) fett[k.toUpperCase()] = 1;
    const breite = {}; for (const [k, v] of Object.entries(b.breite || {})) if (/^\d+$/.test(k)) breite[k] = Math.max(20, Math.min(600, +v || 90));
    return { name: String(b.name || 'Tabelle' + (i + 1)).slice(0, 31), z, fmt, fett, breite, filter: b.filter || null, dia: Array.isArray(b.dia) ? b.dia.slice(0, 10) : [] };
  });
}
function speichern(S, { id, name, blaetter }) {
  const bl = saeubern(blaetter); if (!bl) return fehler('Leere Arbeitsmappe');
  if (JSON.stringify(bl).length > 3e6) return fehler('Die Datei ist zu groß.');
  const x = xl(S); let d = id ? datei(S, id) : null;
  const nm = String(name || 'Mappe').replace(/[\\/:*?"<>|]/g, '').trim().slice(0, 80) || 'Mappe';
  if (!d) { x.n++; d = { id: 7000 + x.n, name: nm, angelegt: S.zeit }; x.dateien.push(d); }
  d.name = nm; d.blaetter = bl; d.geaendert = S.zeit;
  return { id: d.id, name: d.name };
}
function loeschen(S, { id }) { const x = xl(S); const i = x.dateien.findIndex(d => d.id === +id); if (i >= 0) x.dateien.splice(i, 1); return {}; }
const dateiName = n => /\.xlsx$/i.test(n) ? n : n + '.xlsx';
// beim Versand eine Kopie einfrieren (spätere Änderungen gehen nicht mit)
function anhaengen(S, ids) { return (ids || []).map(id => datei(S, id)).filter(Boolean).slice(0, 5).map(d => ({ name: dateiName(d.name), blaetter: JSON.parse(JSON.stringify(d.blaetter)) })); }

// ---------- Datenquellen (Navigator: Daten abrufen)
const QUELLEN = [
  { id: 'konten', gruppe: 'BankOS', name: 'Kontenliste (Einlagen)' },
  { id: 'kredite', gruppe: 'BankOS', name: 'Kreditbestand' },
  { id: 'kunden', gruppe: 'BankOS', name: 'Kundenstamm' },
  { id: 'monate', gruppe: 'BankOS', name: 'Monatsabschlüsse (GuV und Kennzahlen)' },
  { id: 'rechnungen', gruppe: 'BankOS', name: 'Eingangsrechnungen', zeitraum: true },
  { id: 'markt', gruppe: 'Markt', name: 'Konditionen Wettbewerb' },
];
const tageIm = (a, von, bis) => { let t = 0; for (let z = Math.max(a.von, K.zeitVon(von)); z < Math.min(a.bis, K.zeitVon(bis) + K.TAG); z += K.TAG) t++; return t; };
function quelle(S, q = {}) {
  const def = QUELLEN.find(x => x.id === q.q); if (!def) return fehler('Unbekannte Quelle');
  const heuteIso = K.iso(S.zeit);
  const von = textZuIso(q.von) || (def.zeitraum ? `${K.jahr(S.zeit)}-01-01` : null); const bis = textZuIso(q.bis) || heuteIso;
  const name = id => { const b = C.beamter(S, id); return b ? `${b.n}, ${b.v}` : id; };
  let spalten = [], zeilen = [];
  const B = require('./bank.js'); const prod = k => (S.produkte[k] || {}).name || k;
  const kname = id => { const p = C.buerger(S, id); return p ? (p.typ === 'firma' ? p.firma : `${p.n}, ${p.v}`) : String(id); };
  switch (def.id) {
    case 'konten': spalten = ['Konto', 'Kunde', 'Produkt', 'Zins %', 'Saldo', 'Eröffnet', 'Status']; zeilen = B.B(S).konten.map(k => [k.nr, kname(k.kunde), prod(k.produkt), k.zins, k.saldo, K.datum(k.eroeffnet), k.status]); break;
    case 'kredite': spalten = ['Darlehen', 'Kunde', 'Art', 'Betrag', 'Restschuld', 'Zins %', 'Laufzeit (Mon.)', 'Rate', 'Rating', 'Status', 'Rückstand (Raten)']; zeilen = B.B(S).kredite.filter(k => k.status !== 'zugesagt').map(k => [k.nr, kname(k.kunde), prod(k.art), k.betrag, k.rest, k.zins, k.lz, k.rate, k.rating, k.status, k.rueckstand]); break;
    case 'kunden': spalten = ['Kundennummer', 'Name', 'Art', 'PLZ', 'Ort', 'Kunde seit', 'Legitimiert']; zeilen = S.buerger.filter(p => p.stamm).map(p => [p.stamm.nr, kname(p.id), p.typ === 'firma' ? 'Firma' : 'Privat', p.stamm.plz, p.stamm.ort, K.datum(p.stamm.angelegt), p.stamm.legitimiert ? 'ja' : 'nein']); break;
    case 'monate': spalten = ['Monat', 'Zinserträge', 'Zinsaufwand', 'Provisionen', 'Personal', 'Sachaufwand', 'Risikovorsorge', 'Bilanzsumme', 'Einlagen', 'Kredite', 'Kapitalquote %', 'LCR %']; zeilen = B.B(S).monate.map(m => [isoZuText(m.iso), m.guv.zinsertrag, m.guv.zinsaufwand, m.guv.provision, m.guv.personal, m.guv.sach, m.guv.risiko, m.kz.aktiva, m.kz.einlagen, m.kz.kredite, Math.round(m.kz.quote * 1000) / 10, Math.round(Math.min(9.99, m.kz.lcr) * 1000) / 10]); break;
    case 'rechnungen': spalten = ['Datum', 'Rechnungsnr.', 'Lieferant', 'Text', 'Betrag brutto', 'Status']; zeilen = require('./eigen.js').E(S).rechnungen.filter(x => K.iso(x.datum) >= von && K.iso(x.datum) <= bis).map(x => [K.datum(x.datum), x.nr, C.person(S, 'x:' + x.von).name, x.text, x.betrag, x.status]); break;
    case 'markt': { const M = require('./markt.js'); spalten = ['Bank', 'Tagesgeld %', 'Festgeld 12 M %', 'Ratenkredit %', 'Baufinanzierung %', 'Kontoführung €']; zeilen = D.KONKURRENZ.map(k => [k.name, M.konkurrenzZins(S, k.id, 'tagesgeld'), M.konkurrenzZins(S, k.id, 'festgeld12'), M.konkurrenzZins(S, k.id, 'raten'), M.konkurrenzZins(S, k.id, 'baufi'), S.markt.konk[k.id].gebuehr]); zeilen.push(['MKB', S.produkte.tagesgeld.zins, S.produkte.festgeld12.zins, S.produkte.raten.zins, S.produkte.baufi.zins, S.produkte.giro.gebuehr]); break; }
  }
  return { id: def.id, name: def.name, spalten, zeilen, von: von ? isoZuText(von) : null, bis: isoZuText(bis) };
}
function quellenAnsicht(S) { return { quellen: QUELLEN, klassen: [], jahrgaenge: [], sjBeginn: `01.01.${K.jahr(S.zeit)}`, heute: K.datum(S.zeit) }; }

// ---------- Statistikaufträge der Wachleitung (erwartete Zeilen: label + Zahlen)
const quartalsBeginn = z => K.zeitVon(`${K.jahr(z)}-${String((K.quartal(z) - 1) * 3 + 1).padStart(2, '0')}-01`);
const ARTEN = {
  kredit_art: {
    titel: () => 'Kreditbestand je Kreditart',
    text: () => 'für die Aufsichtsratssitzung brauche ich den Kreditbestand je Kreditart (Privatkredit, Baufinanzierung, Firmenkredit): Anzahl der laufenden Darlehen und Summe der Restschuld. Am liebsten als kleine Excel-Tabelle, die Zahlen nehmen Sie aus BankOS.',
    moeglich: (S) => require('./bank.js').B(S).kredite.filter(k => require('./bank.js').kreditLaufend(k)).length >= 3 ? {} : null,
    erwartet: (S) => { const B = require('./bank.js'); return ['raten', 'baufi', 'firma'].map(a => { const l = B.B(S).kredite.filter(k => k.art === a && B.kreditLaufend(k)); return { label: S.produkte[a].name, alias: [{ raten: 'Privatkredit', baufi: 'Baufinanzierung', firma: 'Firmenkredit' }[a]], werte: [l.length, Math.round(l.reduce((x, k) => x + k.rest, 0))], toleranz: 1 }; }).filter(e => e.werte[0] > 0); },
  },
  einlagen_produkt: {
    titel: () => 'Einlagen je Produkt',
    text: () => 'Herr Milovanovic, mich interessiert, wie sich die Einlagen verteilen. Bitte je Produkt (Girokonto, Tagesgeld, Festgeld 12 und 36 Monate) die Anzahl der Konten und die Summe der Guthaben als Excel-Datei.',
    moeglich: (S) => require('./bank.js').B(S).konten.filter(k => k.status === 'aktiv').length >= 5 ? {} : null,
    erwartet: (S) => { const B = require('./bank.js'); return ['giro', 'tagesgeld', 'festgeld12', 'festgeld36'].map(a => { const l = B.B(S).konten.filter(k => k.produkt === a && k.status === 'aktiv'); return { label: S.produkte[a].name, alias: [{ giro: 'Girokonto', tagesgeld: 'Tagesgeld', festgeld12: 'Festgeld 12', festgeld36: 'Festgeld 36' }[a]], werte: [l.length, Math.round(l.reduce((x, k) => x + Math.max(0, k.saldo), 0))], toleranz: 1 }; }).filter(e => e.werte[0] > 0); },
  },
};

const norm = s => String(s == null ? '' : s).trim().toLowerCase().replace(/\s+/g, ' ');
// Prüft die Arbeitsmappen gegen die erwarteten Zeilen. Gesucht wird je Zeile eine Tabellenzeile mit dem Namen und allen Zahlen.
function pruefen(S, erwartet, mappen) {
  const zeilen = [];
  for (const m of mappen) {
    const M = new F.Mappe({ blaetter: m.blaetter });
    m.blaetter.forEach((b, i) => { for (const z of M.raster(i)) zeilen.push(z); });
  }
  const ergebnis = { richtig: [], falsch: [], fehlt: [] };
  for (const e of erwartet) {
    const namen = [e.label, ...(e.alias || [])].map(norm);
    const kand = zeilen.filter(z => z.some(v => typeof v === 'string' && namen.includes(norm(v))));
    if (!kand.length) { ergebnis.fehlt.push(e.label); continue; }
    const tol = e.toleranz != null ? e.toleranz : 0.001;
    const passt = z => e.werte.filter(w => z.some(v => typeof v === 'number' && Math.abs(v - w) <= tol)).length;
    // mehrfach gleiche Werte (z. B. 12 Mädchen und 12 Jungen) zählen nur einmal, das genügt hier
    const best = Math.max(...kand.map(passt));
    if (best === e.werte.length) ergebnis.richtig.push(e.label); else ergebnis.falsch.push(e.label);
  }
  return ergebnis;
}

// ---------- Fall-Modul
const offen = S => S.faelle.find(f => f.typ === 'auswertung' && f.status === 'offen');
function auftragStarten(S, art, p) {
  const A = ARTEN[art]; const titel = 'Auswertung: ' + A.titel(p);
  const f = C.neuerFall(S, 'auswertung', titel, { art, p, versuche: 0, nachgefragt: 0 }, 'statistik');
  const frist = K.inDiensttagen(S.zeit, 3);
  f.daten.frist = frist + 12 * 60;
  C.mail(S, { von: 'x:investor', betreff: titel, fall: f.id, kat: 'Statistik', text: `Herr Milovanovic,\n\n${A.text(p)}\n\nBis ${K.WT_LANG[K.wochentag(frist)]}, ${K.datumKurz(frist)}, 12 Uhr. Bitte als Excel-Datei im Anhang.\n\nFelix Strack` });
  C.um(S, f.daten.frist, 'fall', { fall: f.id, typ: 'auswertung', schritt: 'frist' });
  return f;
}
const MODUL = {
  typ: 'auswertung', kat: 'allgemein',
  start(S, h, args = {}) {
    const r = C.R(S); const arten = args.art ? [args.art] : Object.keys(ARTEN);
    for (const a of r.shuffle ? r.shuffle(arten.slice()) : arten) { const p = args.p || ARTEN[a].moeglich(S, r); if (p) return auftragStarten(S, a, p); }
    return null;
  },
  tagesstart(S, h, heute, erster) {
    if (erster || S.ohneExcel || offen(S)) return;
    const R = rng(Math.imul((S.seed || 1) * 53 + heute, 2654435761));
    R(); if (R() > 0.1) return;
    const arten = Object.keys(ARTEN); const a = arten[Math.floor(R() * arten.length)];
    const loc = { pick: l => l[Math.floor(R() * l.length)] };
    const p = ARTEN[a].moeglich(S, loc); if (!p) return;
    C.um(S, heute + 8 * 60 + Math.floor(R() * 300), 'fall', { typ: 'auswertung', schritt: 'neu', art: a, p });
  },
  ereignis(S, f, h, ev) {
    if (ev.typ !== 'mail_an' || ev.an !== 'x:investor') return;
    if (!ev.xl || !ev.xl.length) {
      if (/auswert|tabelle|excel|anhang|datei/i.test(`${ev.betreff || ''} ${ev.text || ''}`) && !f.daten.ohneAnhang) { f.daten.ohneAnhang = true; h.spaeter(15, 'ohneAnhang'); }
      return;
    }
    const erg = pruefen(S, ARTEN[f.daten.art].erwartet(S, f.daten.p), ev.xl);
    f.daten.versuche++; f.daten.letztes = erg; f.daten.ohneAnhang = false;
    h.log(`Auswertung geschickt: ${erg.richtig.length} richtig, ${erg.falsch.length} abweichend, ${erg.fehlt.length} fehlen`);
    h.spaeter(20 + (f.id * 7 + f.daten.versuche * 13) % 41, 'rueckmeldung', { erg });
  },
  schritte: {
    neu: (S, f, h, d) => { if (!offen(S)) auftragStarten(S, d.art, d.p); },
    ohneAnhang: (S, f, h) => { C.mail(S, { von: 'x:investor', betreff: 'AW: ' + f.titel, fall: f.id, text: 'Herr Milovanovic,\n\nda war keine Datei dran. Bitte noch einmal mit Anhang.\n\nStrack' }); },
    rueckmeldung: (S, f, h, d) => {
      const e = d.erg; const ok = !e.falsch.length && !e.fehlt.length;
      if (ok) {
        C.mail(S, { von: 'x:investor', betreff: 'AW: ' + f.titel, fall: f.id, text: `Herr Milovanovic,\n\ndanke, passt. Ich habe stichprobenartig in den Monatszahlen nachgesehen, die Zahlen stimmen.\n\nFelix Strack` });
        h.wert({ ruf: f.daten.versuche === 1 ? 1.5 : 0.5 }, 'Auswertung sauber geliefert'); h.erledigt('Auswertung abgegeben');
        return;
      }
      const teile = [];
      if (e.falsch.length) teile.push(`Bei ${e.falsch.slice(0, 4).join(', ')}${e.falsch.length > 4 ? ' und weiteren' : ''} komme ich auf andere Zahlen.`);
      if (e.fehlt.length) teile.push(`Es fehlen: ${e.fehlt.slice(0, 6).join(', ')}${e.fehlt.length > 6 ? ' …' : ''}.`);
      if (f.daten.versuche >= 3) {
        C.mail(S, { von: 'x:investor', betreff: 'AW: ' + f.titel, fall: f.id, text: `Herr Milovanovic,\n\n${teile.join(' ')} Ich nehme dann die Zahlen aus dem Monatsbericht, das muss reichen.\n\nFelix Strack` });
        h.wert({ ruf: -1.5 }, 'Auswertung mehrfach fehlerhaft'); h.eskaliert('Wachleitung hat die Auswertung abgegeben');
        return;
      }
      C.mail(S, { von: 'x:investor', betreff: 'AW: ' + f.titel, fall: f.id, text: `Herr Milovanovic,\n\n${teile.join(' ')} Bitte prüfen Sie Zeitraum und Formeln und schicken Sie mir eine korrigierte Fassung.\n\nFelix Strack` });
      h.wert({ ruf: -0.3 }, 'Auswertung mit Fehlern');
    },
    frist: (S, f, h) => {
      if (f.daten.nachgefragt >= 1) { C.teams(S, { von: 'x:investor', fall: f.id, text: `Die Statistik „${f.titel.replace('Auswertung: ', '')}“ ist jetzt überfällig. Ich habe dem Aufsichtsrat gesagt, dass sie später kommt. Das ist ärgerlich.` }); h.wert({ ruf: -1.5 }, 'Auswertung nicht geliefert'); h.eskaliert('Frist verstrichen'); return; }
      f.daten.nachgefragt++;
      C.teams(S, { von: 'x:investor', fall: f.id, text: `Wie weit sind Sie mit der Statistik „${f.titel.replace('Auswertung: ', '')}“? Ich brauche sie spätestens morgen Mittag.` });
      h.naechsterTag(12 * 60, 'frist');
    },
  },
};

// Für den Testroboter: eine Mappe mit den richtigen Zahlen
function loesungMappe(S, f) {
  const e = ARTEN[f.daten.art].erwartet(S, f.daten.p); const z = { A1: 'Bezeichnung' };
  e.forEach((x, i) => { z['A' + (i + 2)] = x.label; x.werte.forEach((w, j) => { z[F.name(j + 1, i + 1)] = w; }); });
  return speichern(S, { name: f.titel.replace(/[:]/g, ''), blaetter: [{ name: 'Auswertung', z }] });
}

module.exports = { liste, datei, speichern, loeschen, anhaengen, dateiName, quelle, quellenAnsicht, QUELLEN, ARTEN, pruefen, MODUL, loesungMappe, auftragStarten };
