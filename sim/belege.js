'use strict';
// Belege: was Kundinnen und Kunden abgeben (Ausweis, Gehaltsabrechnungen, Kontoauszüge, BWA …), SCHUFA-Auskünfte,
// Handelsregister. Fälschungen verraten sich nur, wenn man genau hinsieht.
const K = require('./kalender.js');
const D = require('./daten.js');
const C = require('./kern.js');
const W = require('./welt.js');

const r2 = x => Math.round(x * 100) / 100;
function L(S) { return S.belege || (S.belege = []); }
const beleg = (S, id) => L(S).find(b => b.id === +id);
function neu(S, kunde, art, titel, inhalt, meta, extra = {}) { const b = { id: C.nid(S), kunde, art, titel, z: S.zeit, inhalt, meta, ...extra }; L(S).push(b); if (L(S).length > 1500) L(S).splice(0, L(S).length - 1500); return b; }
const monatName = (S, n) => { const m = (K.monat(S.zeit) - 1 - n + 12) % 12; const y = K.jahr(S.zeit) - (K.monat(S.zeit) - 1 - n < 0 ? 1 : 0); return { text: `${K.MON[m]} ${y}`, m: m + 1, y }; };

function erzeugen(S, v, art) {
  const p = C.buerger(S, v.bid); const r = C.R(S);
  switch (art) {
    case 'ausweis': {
      const abgelaufen = r.chance(0.04);
      const gueltig = abgelaufen ? `${String(r.int(1, 28)).padStart(2, '0')}.${String(r.int(1, 12)).padStart(2, '0')}.${K.jahr(S.zeit) - 1}` : `${String(r.int(1, 28)).padStart(2, '0')}.${String(r.int(1, 12)).padStart(2, '0')}.${K.jahr(S.zeit) + r.int(1, 9)}`;
      return neu(S, p.id, 'ausweis', `Personalausweis ${p.v} ${p.n}`, { name: p.n.toUpperCase(), vorname: p.v.toUpperCase(), geb: p.geb, gebOrt: r.pick(['SIEGBURG', 'BONN', 'KÖLN', 'TROISDORF', 'HENNEF', 'BEOGRAD', 'ISTANBUL', 'DÜSSELDORF']), nr: p.ausweis, gueltig, adresse: (a => `${a.plz} ${a.ort.toUpperCase()}\n${a.strasse.toUpperCase()}`)(p.ausweisAdresse || p), staat: 'DEUTSCH' }, { producer: 'Scan Filiale Siegburg (Canon DR-C225)' }, { abgelaufen, besuch: v.id });
    }
    case 'gehalt': {
      const out = [];
      for (let i = 1; i <= 3; i++) {
        const mo = monatName(S, i);
        let lohn = W.brutto2netto(p.brutto || 0, p.stkl); let ag = p.ag; let meta = { producer: r.pick(['DATEV LODAS', 'SAP ERP HCM 6.0', 'Lexware lohn+gehalt 2025']), creator: 'Lohnabrechnung', erstellt: `${String(r.int(25, 28))}.${String(mo.m).padStart(2, '0')}.${mo.y}` };
        let fehler = null;
        if (p.fake) {
          const wieFalsch = (p.id % 3);
          ag = p.fakeAg ? p.fakeAg.n : p.ag;
          if (wieFalsch === 0) { lohn = { ...lohn, netto: p.fakeNetto }; fehler = 'netto passt nicht zu brutto minus Abzügen'; }
          else { const b2 = Math.round(p.fakeNetto / 0.66 / 10) * 10; lohn = W.brutto2netto(b2, p.stkl); fehler = 'Brutto erfunden, Rechnung stimmt'; }
          meta = { producer: r.pick(['Microsoft® Word für Microsoft 365', 'iLovePDF', 'Microsoft® Word 2016']), creator: r.pick(['Microsoft® Word für Microsoft 365', 'Canva']), erstellt: K.datum(S.zeit - r.int(1, 4) * K.TAG), geaendert: K.datum(S.zeit - r.int(0, 1) * K.TAG) };
        }
        const agDaten = D.ARBEITGEBER.find(a => a.n === ag) || D.ARBEITGEBER_FAKE.find(a => a.n === ag) || { ort: 'Bonn' };
        out.push(neu(S, p.id, 'gehalt', `Gehaltsabrechnung ${mo.text}`, { ag, agOrt: agDaten.ort, monat: mo.text, name: `${p.v} ${p.n}`, adresse: `${p.strasse}, ${p.plz} ${p.ort}`, persnr: 10000 + (p.id % 89999), stkl: p.stkl, eintritt: `01.${String(r.int(1, 12)).padStart(2, '0')}.${K.jahr(S.zeit) - p.seit}`, ...lohn, auszahlung: lohn.netto }, meta, { besuch: v.id, fehler }));
      }
      return out;
    }
    case 'gehalt2': { // Gehaltsabrechnungen der Partnerin / des Partners
      const q = p.partnerId && C.buerger(S, p.partnerId); if (!q || !q.brutto) return null;
      const l = erzeugen(S, { ...v, bid: q.id }, 'gehalt'); for (const b of l) b.titel += ` – ${q.v} ${q.n}`; return l;
    }
    case 'kontoauszug': {
      const bank = D.KONKURRENZ.find(k => k.id === p.hausbank) || D.KONKURRENZ[0]; const eintraege = [];
      for (let i = 3; i >= 1; i--) {
        const mo = monatName(S, i); const d = n => `${String(n).padStart(2, '0')}.${String(mo.m).padStart(2, '0')}.${mo.y}`;
        // Wiederkehrende Zahlungen aus dem „Leben“ der Person (dieselben, die die alte Bank beim Kontowechsel meldet)
        for (const x of require('./zahlungsverkehr.js').profil(S, p)) {
          if (x.rhythmus && x.rhythmus !== 'monat' && !(x.monate || []).includes(mo.m)) continue;
          if (x.gekuendigt && i === 1) continue;
          const tg = Math.min(28, x.tag);
          if (x.art === 'ein') eintraege.push([d(tg), `${x.zweck === 'Lohn/Gehalt' ? 'LOHN/GEHALT' : x.zweck.toUpperCase()} ${x.name.toUpperCase()}`, x.betrag]);
          else if (x.art === 'da') eintraege.push([d(tg), `DAUERAUFTRAG ${x.name.toUpperCase()} ${x.zweck.toUpperCase()}`, -x.betrag]);
          else eintraege.push([d(tg), `SEPA-LASTSCHRIFT ${x.name.toUpperCase()} MANDAT ${x.mref}`, -(x.schwankt ? Math.round(x.betrag * (0.5 + r()) * 100) / 100 : x.betrag)]);
        }
        eintraege.push([d(r.int(8, 25)), 'KARTENZAHLUNG REWE SAGT DANKE', -r.int(80, 160)], [d(r.int(8, 25)), 'KARTENZAHLUNG ALDI SUED', -r.int(40, 110)], [d(r.int(10, 20)), 'BARGELDAUSZAHLUNG GA', -r.pick([100, 200, 300])]);
        if (p.moral < 0.42 && r.chance(0.6)) eintraege.push([d(r.int(5, 15)), 'RUECKLASTSCHRIFT MANGELS DECKUNG ' + r.pick(['VODAFONE', 'ALLIANZ', 'OTTO']), r.int(20, 90)], [d(r.int(5, 15)), 'ENTGELT RUECKLASTSCHRIFT', -3.5]);
        if (p.moral < 0.35 && r.chance(0.5)) eintraege.push([d(r.int(1, 28)), 'TIPICO SPORTWETTEN MALTA', -r.int(50, 400)]);
        if (p.fake && i === 2) eintraege.push([d(r.int(12, 20)), 'BARGELDAUSZAHLUNG GA', -400]);
      }
      eintraege.sort((a, b) => a[0].split('.').reverse().join('').localeCompare(b[0].split('.').reverse().join('')));
      let saldo = r.int(-800, 2500); const z = eintraege.map(e => { saldo = r2(saldo + e[2]); return [...e, saldo]; });
      return neu(S, p.id, 'kontoauszug', `Kontoauszüge ${bank.name} (3 Monate)`, { bank: bank.name, inhaber: `${p.v} ${p.n}`, iban: require('./zahlungsverkehr.js').alt(S, p).iban, zeilen: z }, { producer: `${bank.name} Online-Banking`, creator: 'Kontoauszug PDF' }, { besuch: v.id });
    }
    case 'expose': {
      const w = v.wunsch; return neu(S, p.id, 'expose', `Exposé ${w.objekt}`, { objekt: w.objekt, kaufpreis: w.kp, wohnflaeche: Math.round(w.kp / r.int(2800, 4200)), baujahr: r.int(1962, 2019), grundstueck: r.int(180, 620), energie: r.pick(['B', 'C', 'D', 'E', 'F', 'G']), grundbuch: `Grundbuch von ${w.objekt.includes('Hennef') ? 'Hennef' : w.objekt.includes('Lohmar') ? 'Lohmar' : 'Siegburg'} Blatt ${r.int(1000, 9999)}, Abt. III: ${r.chance(0.85) ? 'keine Eintragungen' : 'Grundschuld 40.000 € (Kreissparkasse Köln), Löschungsbewilligung liegt vor'}`, wert: p.objektWert }, { producer: 'Immobilien Breuer · onOffice' }, { besuch: v.id });
    }
    case 'bwa':
    case 'jahresabschluss': {
      const j = art === 'bwa'; const fak = j ? (K.monat(S.zeit) + 10) / 12 : 1;
      const u = Math.round(p.umsatz * fak * (j ? 1.02 : 1)); const g = Math.round(p.gewinn * fak * (j ? 0.9 : 1)); const pers = Math.round(u * 0.32); const mat = Math.round(u * 0.34); const sonst = u - pers - mat - g - Math.round(u * 0.04);
      return neu(S, p.id, art, j ? `BWA ${K.MON[(K.monat(S.zeit) + 10) % 12]} ${K.jahr(S.zeit)}` : `Jahresabschluss ${K.jahr(S.zeit) - 1}`, { firma: p.firma, zeitraum: j ? `01–${String((K.monat(S.zeit) + 10) % 12 + 1).padStart(2, '0')}/${K.jahr(S.zeit)}` : `${K.jahr(S.zeit) - 1}`, umsatz: u, material: mat, personal: pers, afa: Math.round(u * 0.04), sonstige: sonst, ergebnis: g, bankschulden: p.schulden, ek: Math.round(u * 0.08 + g) }, { producer: 'DATEV Kanzlei-Rechnungswesen', creator: `Steuerberatung ${r.pick(['Schäfer & Partner', 'Dr. Linden', 'Kurth'])}` }, { besuch: v.id });
    }
    case 'bareinzahlung': return neu(S, p.id, 'bareinzahlung', `Bargeld zur Einzahlung (${(v.wunsch.betrag || 0).toLocaleString('de-DE')} €)`, { betrag: v.wunsch.betrag, stueckelung: '500-, 200- und 100-Euro-Scheine, in einer Plastiktüte' }, { producer: 'Kasse' }, { besuch: v.id });
  }
}

// SCHUFA-B2B-Auskunft (kostet, braucht Einwilligung)
function schufa(S, kunde) {
  const p = C.buerger(S, kunde); const r = C.R(S); const e = [];
  if (p.typ === 'firma') e.push(['Firmenauskunft', `Gründung ${p.gegruendet}, ${p.hrb}`, 'neutral']);
  e.push(['Girokonto', `${(D.KONKURRENZ.find(k => k.id === p.hausbank) || D.KONKURRENZ[0]).name}, seit ${K.jahr(S.zeit) - r.int(2, 20)}`, 'positiv']);
  if (p.schulden) e.push(['Ratenkredit', `${r.pick(['TARGOBANK AG', 'Consors Finanz', 'Santander Consumer Bank'])}, Rate ${p.schulden.toLocaleString('de-DE')} €/Monat, Restschuld ca. ${(p.schulden * r.int(12, 48)).toLocaleString('de-DE')} €`, 'neutral']);
  if (r.chance(0.4)) e.push(['Kreditkarte', 'Mastercard, Limit 2.000 €', 'positiv']);
  if (r.chance(0.3)) e.push(['Mobilfunkvertrag', r.pick(['Telekom', 'Vodafone', 'o2']), 'positiv']);
  if (p.moral < 0.3) e.push(['Zahlungsstörung', `Forderung ${r.int(300, 2400)} € fällig seit ${K.datum(S.zeit - r.int(60, 400) * K.TAG)}, ${r.pick(['Otto GmbH', 'Vodafone GmbH', 'EOS Investment'])}`, 'negativ']);
  if (p.moral < 0.18) e.push(['Inkasso/Titel', `Vollstreckungsbescheid ${K.datum(S.zeit - r.int(200, 900) * K.TAG)}`, 'negativ']);
  const anfragen = r.int(0, 2) + (p.fake ? r.int(2, 4) : 0); for (let i = 0; i < anfragen; i++) e.push(['Anfrage Kredit', `${r.pick(['Kreissparkasse Köln', 'TARGOBANK', 'ING', 'Consorsbank'])}, ${K.datum(S.zeit - r.int(3, 80) * K.TAG)}`, 'neutral']);
  return neu(S, kunde, 'schufa', `SCHUFA-Auskunft ${p.typ === 'firma' ? p.firma : p.v + ' ' + p.n}`, { score: p.schufa, quote: Math.max(55, Math.min(99.9, p.schufa + (r() - 0.5) * 2)), stufe: p.schufa > 97.5 ? 'A' : p.schufa > 95 ? 'B' : p.schufa > 92.5 ? 'C' : p.schufa > 90 ? 'D' : p.schufa > 85 ? 'E' : p.schufa > 80 ? 'F' : p.schufa > 75 ? 'H' : 'M', eintraege: e, name: p.typ === 'firma' ? p.firma : `${p.v} ${p.n}`, geb: p.geb, adresse: `${p.strasse}, ${p.plz} ${p.ort}` }, { producer: 'SCHUFA B2B Auskunftsportal' });
}

// Handelsregister (gemeinsames Registerportal der Länder)
function handelsregister(S, suche) {
  const q = String(suche || '').toLowerCase().trim(); if (q.length < 3) return [];
  const out = [];
  for (const a of D.ARBEITGEBER) if (a.hrb && a.n.toLowerCase().includes(q)) out.push({ name: a.n, sitz: a.ort, register: `Amtsgericht ${a.ort === 'Bonn' ? 'Bonn' : 'Siegburg'} ${a.hrb}`, status: 'aktuell', eingetragen: '—' });
  for (const a of D.ARBEITGEBER_FAKE) if (a.n.toLowerCase().includes(q) && a.hrb) out.push({ name: a.n, sitz: a.ort, register: `Amtsgericht ${a.ort === 'Bonn' ? 'Bonn' : 'Siegburg'} ${a.hrb}`, status: a.status, eingetragen: '—' });
  for (const f of (S.buerger || []).filter(f => f.typ === 'firma' && f.rf !== 'e.K.')) if (f.firma.toLowerCase().includes(q)) out.push({ name: f.firma, sitz: f.ort, register: `Amtsgericht Siegburg ${f.hrb}`, status: 'aktuell', eingetragen: String(f.gegruendet) });
  return out.slice(0, 20);
}

// Schriftstück im Stil „amtlich“ (Behörde, Notar, Prüfer, Vertrag), öffnet in Acrobat
function amtlich(S, kunde, titel, inhalt, meta = {}) { return neu(S, kunde, 'amtlich', titel, inhalt, { producer: 'Adobe PDF Library 23.1', creator: 'Microsoft® Word für Microsoft 365', erstellt: K.datum(S.zeit), geaendert: '—', ...meta }); }
module.exports = { L, beleg, erzeugen, schufa, handelsregister, amtlich };
