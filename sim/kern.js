'use strict';
// Kern: Personen, Nachrichten (Outlook, Teams, Telefon), Termine, Vorgänge (Fälle), Werte.
const K = require('./kalender.js');
const D = require('./daten.js');
const { rng } = require('./rng.js');

function R(S) { const r = rng(1); r.set(S.rng); const wrap = (fn) => (...a) => { r.set(S.rng); const v = fn(...a); S.rng = r.state(); return v; }; const o = wrap(r); for (const k of ['int', 'pick', 'chance', 'shuffle', 'weighted']) o[k] = wrap(r[k]); return o; }

// ---------- Personen
// Schlüssel: Mitarbeitende per id, Kunden/Einwohner/Firmen "b:<id>", extern "x:<id>", ich "MIL"
const EXTERN = {
  ...D.EXTERN,
  ag: { name: 'Amtsgericht Siegburg', kurz: 'AG', mail: 'poststelle@ag-siegburg.nrw.de', art: 'förmlich' },
  anwalt: { name: 'RA Dr. Hendrik Vossberg (Siegburg)', kurz: 'RA', mail: 'vossberg@vossberg-partner.de', art: 'förmlich, fordernd' },
  telekom: { name: 'Telekom Deutschland GmbH (Geschäftskunden)', kurz: 'TK', mail: 'rechnung-geschaeftskunden@telekom.de', art: 'System' },
  reinigung: { name: 'Gebäudereinigung Sauber & Co.', kurz: 'GR', mail: 'buero@sauber-co-siegburg.de', art: 'freundlich' },
  karten: { name: 'Kartenservice (Girocard-Herstellung)', kurz: 'KS', mail: 'abrechnung@kartenservice-beispiel.de', art: 'System' },
  branchenbuch: { name: 'Branchenbuch Rhein-Sieg Online GmbH', kurz: 'BR', mail: 'rechnung@branchenbuch-rs-online.com', art: 'unseriös, drängend' },
  werbung: { name: 'Rhein-Sieg-Anzeiger, Anzeigenabteilung', kurz: 'AZ', mail: 'anzeigen@ksta-beispiel.de', art: 'freundlich' },
  buchhaltung: { name: 'MKB Buchhaltung (Verteiler)', kurz: 'BH', mail: 'buchhaltung@mkb.de', art: 'Verteiler' },
  sta: { name: 'Staatsanwaltschaft Bonn (Dr. Katrin Esser)', kurz: 'SB', mail: 'poststelle@sta-bonn.nrw.de', tel: '0228 7111-2417', art: 'förmlich, knapp, juristisch genau', vname: 'Frau Dr. Esser' },
  sta_fake: { name: 'Staatsanwaltschaft Bonn – Ermittlungsgruppe Finanzen', kurz: 'SB', mail: 'ermittlung@sta-bonn-justiz.de', tel: '0157 3328 1904', art: 'drängend, förmlich wirkend' },
  polizei: { name: 'KPB Rhein-Sieg-Kreis, KK 22 (KOK Tobias Brenner)', kurz: 'PB', mail: 'kk22.rhein-sieg@polizei.nrw.de', tel: '02241 541-3221', art: 'sachlich, freundlich, in Eile', vname: 'Herr Brenner' },
  bbksank: { name: 'Deutsche Bundesbank – Servicezentrum Finanzsanktionen', kurz: 'BB', mail: 'finanzsanktionen@bundesbank.de', tel: '089 2889-3800', art: 'förmlich' },
  nachlass: { name: 'Amtsgericht Siegburg – Nachlassgericht', kurz: 'AG', mail: 'nachlass@ag-siegburg.nrw.de', tel: '02241 305-412', art: 'förmlich' },
  sparkasse: { name: 'Sparkasse KölnBonn – Zahlungsverkehr/Rückrufe', kurz: 'SK', mail: 'recall-zv@sparkasse-koelnbonn.de', tel: '0221 226-1', art: 'sachlich, routiniert' },
  screening: { name: 'BankOS Sanktionslisten-Screening', kurz: 'SL', mail: 'screening@bankos-software.de', art: 'System' },
  ionos: { name: 'IONOS SE (Kundenservice)', kurz: 'IO', mail: 'service@ionos.de', art: 'freundlich, System' },
  agentur: { name: 'Pixelwerk Köln – App-Entwicklung (Jonas Reimann)', kurz: 'PK', mail: 'j.reimann@pixelwerk-koeln.de', tel: '0221 9547-310', art: 'locker, technisch' },
  wettbewerb: { name: 'Wettbewerbszentrale – Büro Bad Homburg', kurz: 'WZ', mail: 'bad-homburg@wettbewerbszentrale.de', tel: '06172 1215-0', art: 'förmlich, juristisch' },
  vznrw: { name: 'Verbraucherzentrale NRW e. V. – Marktcheck', kurz: 'VZ', mail: 'recht@verbraucherzentrale.nrw', tel: '0211 3809-0', art: 'förmlich, bestimmt' },
  ldi: { name: 'Landesbeauftragte für Datenschutz und Informationsfreiheit NRW', kurz: 'LD', mail: 'poststelle@ldi.nrw.de', tel: '0211 38424-0', art: 'förmlich, behördlich' },
  alle: { name: 'MKB alle Mitarbeitenden', kurz: 'MKB', mail: 'alle@mkb.de', art: 'Verteiler' },
};

function beamter(S, id) { return (S.welt.ma || []).find(b => b.id === id); }
function buerger(S, id) { return (S.buerger || []).find(b => b.id === +id); }
function person(S, key) {
  if (!key) return null;
  if (key === 'MIL') return { key, name: D.ICH.name, anrede: 'Herr', nachname: D.ICH.n, mail: D.ICH.mail, typ: 'ich', kurz: 'AM', rolle: D.ICH.rolle };
  if (key.startsWith('x:')) { const x = EXTERN[key.slice(2)]; if (!x) return { key, name: key, typ: 'unbekannt', kurz: '?' }; return { key, name: x.name, mail: x.mail, tel: x.tel, art: x.art, typ: 'extern', kurz: x.kurz, vname: x.vname }; }
  if (key.startsWith('b:')) { const b = buerger(S, key.slice(2)); if (!b) return { key, name: key, typ: 'unbekannt', kurz: '?' }; return { key, name: b.typ === 'firma' ? `${b.v} ${b.n} (${b.firma})` : `${b.v} ${b.n}`, anrede: b.g === 'w' ? 'Frau' : 'Herr', nachname: b.n, vorname: b.v, mail: b.stamm && b.stamm.mail ? b.stamm.mail : b.mail, tel: b.stamm && b.stamm.tel ? b.stamm.tel : b.tel, art: b.art, typ: 'buerger', kurz: (b.v[0] + b.n[0]).toUpperCase(), b, firma: b.firma || null }; }
  const b = beamter(S, key);
  if (b) return { key, name: `${b.v} ${b.n}`, anzeige: `${b.n}, ${b.v}`, anrede: b.g === 'w' ? 'Frau' : 'Herr', nachname: b.n, vorname: b.v, mail: b.mail, art: b.art, typ: 'kollege', kurz: (b.v[0] + b.n[0]).toUpperCase(), rolle: b.rolleText || b.rolle, b };
  return { key, name: key, mail: '', typ: 'unbekannt', kurz: '?' };
}
const anredeZeile = p => p.typ === 'buerger' || p.typ === 'kollege' ? `${p.anrede === 'Frau' ? 'Sehr geehrte Frau' : 'Sehr geehrter Herr'} ${p.nachname}` : 'Sehr geehrte Damen und Herren';

// ---------- IDs, Protokoll, Werte
const nid = S => ++S.nextId;
function log(S, text, fall) { S.protokoll.push({ z: S.zeit, text, fall: fall || null }); if (S.protokoll.length > 600) S.protokoll.splice(0, S.protokoll.length - 600); }
// Werte 0..100: kunden (Zufriedenheit), ruf (Bekanntheit/Ansehen), aufsicht (Vertrauen BaFin/Bundesbank), team (Stimmung)
function wert(S, delta, grund) {
  for (const [k, v] of Object.entries(delta)) { if (!(k in S.werte) || !v) continue; const x = S.werte[k]; const f = v > 0 ? Math.min(1, (100 - x) / 45) : Math.min(1, x / 45); S.werte[k] = Math.round(Math.max(0, Math.min(100, x + v * f)) * 10) / 10; }
  S.wertLog.push({ z: S.zeit, delta, grund }); if (S.wertLog.length > 800) S.wertLog.shift();
}
function toast(S, app, titel, text, ref) { S.toasts.push({ id: nid(S), z: S.zeit, app, titel, text: text.length > 160 ? text.slice(0, 157) + '…' : text, ref }); if (S.toasts.length > 40) S.toasts.shift(); }

// ---------- Nachrichten
function mail(S, { von, an = 'MIL', cc = [], betreff, text, fall, optionen, anh, anhBeleg, anhRechnung, ordner = 'posteingang', zeit, wichtig, still, kat }) {
  const p = person(S, von);
  const m = { id: nid(S), ordner, von, vonName: p.name, vonMail: p.mail, kurz: p.kurz, an, cc, betreff, text, z: zeit != null ? zeit : S.zeit, gelesen: false, fall: fall || null, optionen: optionen || null, anh: anh || [], wichtig: !!wichtig, verlauf: [] };
  if (kat) m.kat = [].concat(kat);
  if (anhBeleg) m.anhBeleg = anhBeleg;
  if (anhRechnung) m.anhRechnung = anhRechnung;
  S.mails.push(m);
  if (m.fall) akteEintrag(S, m.fall, { art: 'eingang', von, titel: betreff, text, mail: m.id });
  if (!still && m.z <= S.zeit + 1) toast(S, 'outlook', p.name, `${betreff}\n${text.replace(/<[^>]+>/g, ' ').slice(0, 120)}`, { mail: m.id });
  return m;
}
function gesendet(S, { an, betreff, text, fall, bezug, xl, belege }) { const m = { id: nid(S), ordner: 'gesendet', von: 'MIL', vonName: D.ICH.name, vonMail: D.ICH.mail, an, cc: [], betreff, text, z: S.zeit, gelesen: true, fall: fall || null, bezug: bezug || null, verlauf: [] }; if (xl && xl.length) { m.xl = xl; m.anh = xl.map(x => x.name); }
  if (belege && belege.length) { const xs = m.anh || []; m.anh = [...xs, ...belege.map(b => b.titel + '.pdf')]; m.anhBeleg = [...xs.map(() => null), ...belege.map(b => b.id)]; } S.mails.push(m); if (fall) akteEintrag(S, fall, { art: 'ausgang', von: 'MIL', titel: betreff, text, mail: m.id }); gedaechtnis(S, an, `Mail von dir: ${betreff}`); return m; }
function akteEintrag(S, fid, e) { const f = S.faelle.find(x => x.id === fid); if (!f) return; f.akte = f.akte || []; if (e.mail && f.akte.some(a => a.mail === e.mail)) return; f.akte.push({ z: S.zeit, ...e, text: (e.text || '').slice(0, 1500) }); }
function gedaechtnis(S, key, text) { if (!key || key === 'MIL') return; S.gedaechtnis = S.gedaechtnis || {}; const g = S.gedaechtnis[key] = S.gedaechtnis[key] || []; g.push({ z: S.zeit, text: String(text).slice(0, 200) }); if (g.length > 12) g.shift(); }

function chat(S, mit) { let c = S.chats.find(c => c.mit === mit); if (!c) { const p = person(S, mit); c = { id: nid(S), mit, name: p.name, kurz: p.kurz, nachrichten: [], ungelesen: 0, optionen: null, fall: null }; S.chats.push(c); } return c; }
function teams(S, { von, text, fall, optionen, gruppe }) {
  const c = chat(S, gruppe || von);
  c.nachrichten.push({ von, text, z: S.zeit }); c.ungelesen++; c.letzte = S.zeit;
  if (optionen) { c.optionen = optionen; c.fall = fall || c.fall; } else if (fall) c.fall = fall;
  if (fall) akteEintrag(S, fall, { art: 'teams', von, titel: 'Teams-Nachricht', text });
  toast(S, 'teams', gruppe ? `${person(S, von).name} in ${c.name}` : c.name, text, { chat: c.id });
  return c;
}
function teamsIch(S, mit, text) { const c = chat(S, mit); c.nachrichten.push({ von: 'MIL', text, z: S.zeit }); c.letzte = S.zeit; gedaechtnis(S, mit, `Teams von dir: ${text}`); return c; }

// Anruf: klingelt; wird nicht abgenommen -> nach 1 Minute verpasst (Anrufbeantworter/Rückrufbitte)
function anruf(S, { von, fall, start, optionen, nummer, fakten }) {
  const p = person(S, von);
  const a = { id: nid(S), von, name: p.name, nummer: nummer || p.tel || '', z: S.zeit, status: 'klingelt', art: 'telefon', fall: fall || null, dialog: [{ von, text: start, z: S.zeit }], optionen: optionen || [], fakten: fakten || null };
  S.anrufe.push(a); if (S.anrufe.length > 120) S.anrufe.splice(0, S.anrufe.length - 120);
  return a;
}

// ---------- Termine (zeitgesteuert, speicherbar)
function spaeter(S, minuten, typ, daten = {}) { S.termine.push({ id: nid(S), z: S.zeit + minuten, typ, daten }); }
function um(S, zeit, typ, daten = {}) { S.termine.push({ id: nid(S), z: zeit, typ, daten }); }

// ---------- Fälle (Aufgaben mit verdeckter Lösung)
function neuerFall(S, typ, titel, daten = {}, kat = 'allgemein') { const f = { id: nid(S), typ, titel, kat, status: 'offen', start: S.zeit, daten, gewaehlt: [], log: [], akte: [] }; S.faelle.push(f); log(S, `Neue Aufgabe: ${titel}`, f.id); return f; }
const fall = (S, id) => S.faelle.find(f => f.id === id);
function fallLog(S, f, text) { f.log.push({ z: S.zeit, text }); }
function erledigt(S, f, text) { if (f.status !== 'offen') return; f.status = 'erledigt'; f.ende = S.zeit; if (text) fallLog(S, f, text); log(S, `Erledigt: ${f.titel}`, f.id); }
function eskaliert(S, f, text) { if (f.status !== 'offen') return; f.status = 'eskaliert'; f.ende = S.zeit; if (text) fallLog(S, f, text); log(S, `Eskaliert: ${f.titel}`, f.id); }

module.exports = { R, EXTERN, beamter, buerger, person, anredeZeile, nid, log, wert, toast, mail, gesendet, akteEintrag, gedaechtnis, chat, teams, teamsIch, anruf, spaeter, um, neuerFall, fall, fallLog, erledigt, eskaliert };
