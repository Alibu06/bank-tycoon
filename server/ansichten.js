'use strict';
// Daten für die Programme im Browser: jeweils nur das, was das Programm wirklich zeigt.
const K = require('../sim/kalender.js');
const D = require('../sim/daten.js');
const C = require('../sim/kern.js');

// Prüfsummen: das Programm lädt neu, wenn sich seine Summe ändert
function signaturen(S) {
  const FI = require('../sim/filiale.js'); const f = FI.F(S); const a = f.aktuell && FI.besuch(S, f.aktuell);
  const AU = require('../sim/aufsicht.js');
  return {
    mail: S.mails.filter(m => m.z <= S.zeit).length + ':' + S.mails.filter(m => !m.gelesen).length + ':' + S.mails.filter(m => m.optionen).length,
    teams: S.chats.reduce((x, c) => x + c.nachrichten.length, 0) + ':' + S.chats.filter(c => c.optionen).length,
    anruf: S.anrufe.slice(-6).map(x => x.id + x.status + x.dialog.length + (x.optionen || []).length + (x.dialog.length ? x.dialog[x.dialog.length - 1].text.length : 0)).join(','),
    filiale: f.warte.join('.') + ':' + (a ? a.id + '/' + a.dialog.length + '/' + a.uebergeben.length + (a.dialog.length ? a.dialog[a.dialog.length - 1].text.length : 0) : '') + ':' + f.liste.length + ':' + Math.floor(K.minDesTages(S.zeit) / 5),
    bankos: require('./bankansicht.js').signatur(S),
    extranet: AU.A(S).meldungen.map(m => m.status[0] + m.versuche).join('') + ':' + (AU.A(S).mvp.kapitalplanung ? 1 : 0) + ':' + K.tagIndex(S.zeit),
    dateien: (S.dokumente || []).map(d => d.id + (d.status || '')[0]).join('.') + ':' + require('../sim/belege.js').L(S).filter(b => b.export && !b.geloescht).map(b => b.id + '/' + (b.z || 0)).join('.') + ':' + require('../sim/excel.js').liste(S).map(x => x.id + '/' + x.geaendert).join('.'),
    word: (S.dokumente || []).length + ':' + (S.dokumente || []).filter(d => d.status === 'versendet').length,
    ausbau: (S.ausbauSig || 0) + ':' + S.phase + ':' + K.tagIndex(S.zeit),
  };
}

function sigDaten(S, key) {
  const p = C.person(S, key); if (!p || (p.typ !== 'kollege' && p.typ !== 'ich') || !p.mail) return null;
  if (key === 'MIL') return { n: D.ICH.name, r: 'Vorstand', einheit: D.BANK.name, dw: '02241 30871-' + D.ICH.dw, mail: D.ICH.mail };
  const b = p.b; return { n: `${b.v} ${b.n}`, r: b.rolle, einheit: D.BANK.name + (b.filiale && b.filiale !== 'siegburg' ? ' · Filiale ' + b.filialeName : ''), dw: b.dw ? '02241 30871-' + b.dw : null, mail: b.mail };
}
function personKarte(S, key) { const p = C.person(S, key); return { key, name: p.name, kurz: p.kurz, mail: p.mail, typ: p.typ, rolle: p.rolle || (p.typ === 'buerger' ? 'Bürger/in' : '') }; }

function personStatus(S, p) {
  if (p.typ === 'kollege') {
    const b = p.b; if (b.abwesend && b.abwesend.bis > S.zeit) return { st: 'r', text: `Abwesend · ${b.abwesend.art}` };
    return K.istDiensttag(S.zeit) && K.minDesTages(S.zeit) >= 8 * 60 && K.minDesTages(S.zeit) < 17 * 60 + 30 ? { st: 'g', text: 'Verfügbar' } : { st: 'o', text: 'Offline' };
  }
  return { st: 'o', text: 'Status unbekannt' };
}
function kontaktKarte(S, key) {
  const p = C.person(S, key); if (!p || p.typ === 'unbekannt') return { fehler: 'Person nicht gefunden' };
  const k = { key, name: p.name, kurz: p.kurz, typ: p.typ, ...personStatus(S, p), titel: [], kontakt: [], org: [], extern: false, hinweis: '' };
  if (p.typ === 'kollege') {
    const b = p.b; k.titel.push(b.rolle);
    k.kontakt.push(['mail', 'E-Mail', b.mail, 1]); if (b.dw) k.kontakt.push(['phone', 'Telefon', '02241 30871-' + b.dw]);
    k.org = [{ key: 'MIL', name: D.ICH.name, kurz: 'AM', rolle: 'Vorstand', st: 'g' }, { key, name: p.name, kurz: p.kurz, rolle: b.rolle, st: k.st, ich: true }];
  } else if (p.typ === 'buerger') {
    k.extern = true; k.titel.push(p.firma ? p.firma : 'Privatkunde/Interessent'); if (p.mail) k.kontakt.push(['mail', 'E-Mail', p.mail, 1]); if (p.tel) k.kontakt.push(['mobile', 'Telefon', p.tel]);
    k.hinweis = 'Nicht in Ihrer Organisation.';
  } else if (p.typ === 'extern') {
    k.extern = true; k.titel.push(p.art === 'Verteiler' ? 'Verteilerliste' : 'Externe Stelle'); k.kontakt.push(['mail', 'E-Mail', p.mail, 1]); if (p.tel) k.kontakt.push(['phone', 'Telefon', p.tel]); if (p.vname) k.kontakt.push(['people', 'Ansprechperson', p.vname]);
    k.hinweis = p.art === 'Verteiler' ? 'Verteiler.' : 'Externe Stelle.';
  }
  return k;
}

function outlook(S) {
  const OL = require('../sim/outlookneu.js');
  return S.mails.filter(m => m.z <= S.zeit).map(m => ({ m, x: OL.sicht(S, m) })).sort((a, b) => b.x.sortZ - a.x.sortZ || b.m.id - a.m.id).map(({ m, x }) => ({
    ...x, id: m.id, von: m.von, vonName: m.vonName, vonMail: m.vonMail, kurz: m.kurz, an: m.an, anName: m.ordner === 'gesendet' ? C.person(S, m.an).name : 'Milovanovic, Aleksandar', anMail: m.ordner === 'gesendet' ? C.person(S, m.an).mail : null, cc: m.cc, bezug: m.bezug || null,
    betreff: m.betreff, text: m.text, z: m.z, zeit: K.uhr(m.z), datum: K.datum(m.z), wt: K.WT[K.wochentag(m.z)], heute: K.tagBeginn(m.z) === K.tagBeginn(S.zeit), gestern: K.tagBeginn(m.z) === K.tagBeginn(S.zeit) - K.TAG,
    gelesen: m.gelesen, az: null, optionen: m.optionen, anh: (m.anh || []).map(a => typeof a === 'string' ? a : a.name), anhBeleg: m.anhBeleg || null, anhRechnung: m.anhRechnung || null, wichtig: m.wichtig, beantwortet: !!m.beantwortet, fall: m.fall, xlAnh: !!(m.xl && m.xl.length), verlauf: (m.verlauf || []).map(v => ({ ...v, zeit: K.uhr(v.z), datum: K.datum(v.z) })),
    sig: m.ohneSig ? null : (m.von === 'MIL' || (m.von && !String(m.von).includes(':'))) ? sigDaten(S, m.von) : null,
  }));
}
function teams(S) {
  return S.chats.slice().sort((a, b) => (b.letzte || 0) - (a.letzte || 0)).map(c => ({ ...c, karte: personKarte(S, c.mit), st: c.mit.startsWith('x:') ? 'o' : personStatus(S, C.person(S, c.mit)).st, nachrichten: c.nachrichten.map(n => ({ ...n, name: n.von === 'MIL' ? 'Sie' : C.person(S, n.von).name, uhr: K.uhr(n.z), datum: K.datum(n.z), heute: K.tagBeginn(n.z) === K.tagBeginn(S.zeit) })) }));
}
function anrufe(S) { return S.anrufe.filter(a => a.status === 'klingelt' || a.status === 'aktiv' || (S.zeit - a.z < 600)).map(a => ({ ...a, karte: personKarte(S, a.von), uhr: K.uhr(a.z) })); }
function anrufliste(S) { return S.anrufe.slice(-40).reverse().map(a => ({ id: a.id, name: a.name, status: a.status, uhr: K.uhr(a.z), datum: K.datum(a.z), ausgehend: !!a.ausgehend, von: a.von, nummer: a.nummer })); }
function personen(S) {
  const out = [];
  for (const b of S.welt.ma) if (!b.ausgetreten) out.push({ key: b.id, name: `${b.v} ${b.n}`, mail: b.mail, info: b.rolle, typ: 'kollege', anrede: b.g === 'w' ? 'Frau' : 'Herr' });
  for (const [id, x] of Object.entries(C.EXTERN)) out.push({ key: 'x:' + id, name: x.name, mail: x.mail, info: 'extern', typ: 'extern' });
  for (const b of (S.buerger || []).filter(b => b.bekannt || b.stamm).slice(-500)) out.push({ key: 'b:' + b.id, name: b.typ === 'firma' ? `${b.v} ${b.n} (${b.firma})` : `${b.v} ${b.n}`, mail: b.mail, tel: b.tel, info: b.stamm ? 'Kunde ' + b.stamm.nr : 'Interessent', typ: 'buerger', anrede: b.g === 'w' ? 'Frau' : 'Herr', anschrift: `${b.strasse}, ${b.plz} ${b.ort}` });
  return out;
}
function kalender(S, von) {
  von = +von || K.montagDerWoche(S.zeit);
  const tage = [0, 1, 2, 3, 4, 5, 6].map(i => { const z = von + i * K.TAG; const fe = K.feiertag(z); return { z, wt: K.WT[K.wochentag(z)], datum: K.datumKurz(z), tag: +K.iso(z).slice(8, 10), frei: !K.istDiensttag(z), ganztag: [fe && { titel: fe, art: 'feiertag' }].filter(Boolean) }; });
  return { von, bis: von + 7 * K.TAG, jetzt: S.zeit, heute: K.tagBeginn(S.zeit), eintraege: require('../sim/buero.js').kalenderAnsicht(S, von, von + 7 * K.TAG), brenner: [], tage };
}
function word(S) { return { dokumente: (S.dokumente || []).slice().reverse().map(d => ({ ...d, datum: K.datum(d.z) + ' ' + K.uhr(d.z) })), bank: D.BANK, ich: D.ICH, heute: K.datum(S.zeit), heuteLang: K.datumLang(S.zeit).replace(/^\w+, /, '') }; }

// Explorer: eigene Dateien (Word-Dokumente, als PDF gespeicherte Dokumente, Excel-Mappen)
function dateien(S) {
  const BL = require('../sim/belege.js'); const XL = require('../sim/excel.js'); const out = [];
  for (const d of S.dokumente || []) out.push({ id: 'd' + d.id, name: d.titel + '.docx', typ: 'docx', z: d.z, ref: { dok: d.id }, groesse: Math.round(String(d.inhalt || '').length / 40 + 18) });
  for (const b of BL.L(S)) if (b.export && !b.geloescht) out.push({ id: 'b' + b.id, name: b.titel + '.pdf', typ: 'pdf', z: b.z, ref: { beleg: b.id }, groesse: Math.round(String(b.inhalt.html || '').length / 30 + 60) });
  for (const x of XL.liste(S)) out.push({ id: 'x' + x.id, name: x.name + '.xlsx', typ: 'xlsx', z: x.geaendert, ref: { xl: x.id }, groesse: 12 + x.blaetter * 6 });
  return { dateien: out.sort((a, b) => b.z - a.z).map(x => ({ ...x, datum: K.datum(x.z) + ' ' + K.uhr(x.z) })) };
}
module.exports = { signaturen, sigDaten, personKarte, personStatus, kontaktKarte, outlook, teams, anrufe, anrufliste, personen, kalender, word, dateien };
