'use strict';
// Spielablauf: neues Spiel, Uhr, Tages- und Monatswechsel, Ansicht für die Taskleiste.
const K = require('./kalender.js');
const C = require('./kern.js');
const F = require('./faelle.js');
const B = require('./bank.js');
const M = require('./markt.js');
const FI = require('./filiale.js');

const VERSION = 1;
const START = K.zeitVon('2026-01-02') + 7 * 60 + 45;
const DIENST_BEGINN = 8 * 60, DIENST_ENDE = 17 * 60 + 30;

function neuesSpiel(seed = 20260102, opt = {}) {
  const S = {
    version: VERSION, seed, rng: (seed * 7919) >>> 0, zeit: START, tempo: 1 / 60, pause: true, nextId: 1000,
    welt: { ma: [], seed }, buerger: [], mails: [], chats: [], anrufe: [], faelle: [], termine: [], protokoll: [], toasts: [], wertLog: [], kalender: [],
    werte: { kunden: 60, ruf: 30, aufsicht: 65, team: 60 }, phase: 0, ziele: {},
    cooldown: {}, tage: 0, ki: { anfragen: 0 }, gedaechtnis: {}, stat: { neu7: {} }, ...opt,
  };
  B.neueBank(S); M.neuerMarkt(S);
  F.spielstart(S);
  require('./eigen.js').monatsanfang(S);
  F.tag(S, K.tagBeginn(START)); B.jedenTag(S, K.tagBeginn(START));
  S.letzterKalendertag = K.tagBeginn(START);
  tagesstart(S, true);
  faellige(S);
  return S;
}

function faellige(S) { const f = S.termine.filter(t => t.z <= S.zeit).sort((a, b) => a.z - b.z || a.id - b.id); S.termine = S.termine.filter(t => t.z > S.zeit); for (const t of f) F.termin(S, t); }

function vorspulen(S, minuten) { const ziel = S.zeit + minuten; while (S.zeit < ziel) { S.zeit++; schritt(S); } }
function kalendertag(S, heute) {
  if (K.iso(heute).endsWith('-01')) {
    const snap = B.monatsabschluss(S, heute);
    require('./kredit.js').monat(S);
    require('./aufsicht.js').nachMonatsabschluss(S, snap);
    S.monatsanfangOffen = true;
    if (S.phase >= 1) require('./personal.js').monat(S);
    require('./ausbau.js').monat(S);
    require('./digital.js').monat(S);
    require('./karten.js').monat(S);
  }
  B.jedenTag(S, heute); require('./zahlungsverkehr.js').tag(S, heute); M.jedenTag(S, heute); F.tag(S, heute);
  require('./personal.js').tag(S, heute); require('./behoerden.js').pruefen(S); require('./digital.js').tag(S); require('./ausbau.js').tag(S, heute);
  if (K.wochentag(heute) === 1 && S.stat) { for (const k in S.stat.neu7) S.stat.neu7[k] = Math.round(S.stat.neu7[k] * 0.5); }
}
function schritt(S) {
  const m = K.minDesTages(S.zeit); const heute = K.tagBeginn(S.zeit);
  if (m === 0 && S.letzterKalendertag !== heute) { S.letzterKalendertag = heute; kalendertag(S, heute); }
  if (S.termine.length) { const fl = S.termine.filter(t => t.z <= S.zeit); if (fl.length) { S.termine = S.termine.filter(t => t.z > S.zeit); fl.sort((a, b) => a.z - b.z || a.id - b.id); for (const t of fl) F.termin(S, t); } }
  if (m === DIENST_BEGINN - 20 && K.istDiensttag(S.zeit)) tagesstart(S, false);
  for (const a of S.anrufe) if (a.status === 'klingelt' && S.zeit - a.z >= 2) { a.status = 'verpasst'; F.anrufVerpasst(S, a); }
  FI.tick(S);
  if (m === DIENST_ENDE && K.istDiensttag(S.zeit)) tagesabschluss(S);
}

// Feierabend: springt zum nächsten Arbeitstag 07:45. Die Bank läuft im Hintergrund weiter (Zinsen, Raten, Post).
function feierabend(S) {
  const m = K.minDesTages(S.zeit);
  if (K.istDiensttag(S.zeit) && m < DIENST_BEGINN - 15) { vorspulen(S, DIENST_BEGINN - 15 - m); return; }
  if (K.istDiensttag(S.zeit) && m < DIENST_ENDE) vorspulen(S, DIENST_ENDE - m + 1);
  const ziel = K.naechsterDiensttag(S.zeit) + DIENST_BEGINN - 15;
  while (S.zeit < ziel) {
    const naechst = Math.min(ziel, S.termine.reduce((a, t) => Math.min(a, t.z), Infinity), K.tagBeginn(S.zeit) + K.TAG);
    S.zeit = Math.max(S.zeit + 1, naechst);
    schritt(S);
  }
  tagesstart(S, false);
}

function tagesstart(S, erster) {
  const heute = K.tagBeginn(S.zeit);
  if (S.letzterDiensttag === heute) return; S.letzterDiensttag = heute; S.tage++;
  for (const c of S.chats) if (c.nachrichten.length > 60) c.nachrichten.splice(0, c.nachrichten.length - 60);
  if (S.monatsanfangOffen && !erster) { S.monatsanfangOffen = false; require('./eigen.js').monatsanfang(S); }
  FI.tagPlanen(S, heute);
  F.tagesstart(S, heute, erster);
}
function tagesabschluss(S) {
  const heute = K.tagBeginn(S.zeit);
  F.tagesabschluss(S, heute);
  require('./kredit.js').tagesabschluss(S); require('./eigen.js').tagesabschluss(S); require('./aufsicht.js').tagesabschluss(S);
  for (const k in S.werte) S.werte[k] = Math.round((S.werte[k] + (55 - S.werte[k]) * 0.01) * 10) / 10;
  for (const b of S.welt.ma) b.stimmung = Math.min(85, (b.stimmung || 60) + 0.3);
  S.markt.ruf = Math.max(5, Math.min(100, (S.markt.ruf || 20) + (S.werte.kunden - 55) * 0.01 + (S.werte.ruf - 50) * 0.01));
}

function imDienst(S) { const m = K.minDesTages(S.zeit); return K.istDiensttag(S.zeit) && m >= DIENST_BEGINN - 20 && m < DIENST_ENDE; }

function sicht(S) {
  const f = FI.F(S); const kz = B.kennzahlen(S);
  const bankos = (S.antraege || []).filter(a => a.status === 'in_pruefung').length + B.B(S).kredite.filter(k => k.rueckstand && B.kreditLaufend(k) && !k.inkasso).length + B.B(S).kredite.filter(k => k.status === 'zugesagt').length + (S.eigen ? S.eigen.rechnungen.filter(x => x.status === 'offen' && x.faellig - S.zeit < 3 * K.TAG).length : 0);
  return {
    zeit: S.zeit, uhr: K.uhr(S.zeit), datum: K.datum(S.zeit), datumLang: K.datumLang(S.zeit), iso: K.iso(S.zeit), wt: K.wochentag(S.zeit), kw: K.kw(S.zeit),
    diensttag: K.istDiensttag(S.zeit), feiertag: K.feiertag(S.zeit), imDienst: imDienst(S), tempo: S.tempo, pause: S.pause, phase: S.phase,
    zaehler: {
      mails: S.mails.filter(m => m.ordner === 'posteingang' && !m.gelesen && m.z <= S.zeit).length,
      teams: S.chats.reduce((a, c) => a + c.ungelesen, 0),
      anruf: S.anrufe.find(a => a.status === 'klingelt' || a.status === 'aktiv') || null,
      filiale: f.warte.length, gespraech: f.aktuell || null, bankos,
      extranet: (S.aufsicht ? S.aufsicht.meldungen.filter(m => ['offen', 'rueckfrage'].includes(m.status)).length : 0),
      faelle: S.faelle.filter(f => f.status === 'offen').length,
    },
    kz: { quote: kz.quote, lcr: kz.lcr, aktiva: kz.aktiva, ek: kz.ek, ergebnis: kz.ergebnis, kunden: kz.kunden, ampel: kz.ampel, bundesbank: kz.bundesbank, kasse: kz.kasse },
    toasts: S.toasts.filter(t => t.z >= S.zeit - 3),
    werte: S.werte,
  };
}

function migriere(S) { S.kalender = S.kalender || []; S.gedaechtnis = S.gedaechtnis || {}; if (S.version === VERSION) return S; S.version = VERSION; return S; }

module.exports = { VERSION, START, DIENST_BEGINN, DIENST_ENDE, neuesSpiel, migriere, vorspulen, feierabend, sicht, tagesstart, imDienst };
