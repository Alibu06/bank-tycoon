'use strict';
// Alles, was der Spieler in den Programmen tut, läuft hier durch.
const K = require('./kalender.js');
const C = require('./kern.js');
const F = require('./faelle.js');
const G = require('./spiel.js');
const FI = require('./filiale.js');
const KU = require('./kunden.js');
const KR = require('./kredit.js');
const BK = require('./bank.js');
const B = require('./buero.js');
const OL = require('./outlookneu.js');

const fehler = t => ({ fehler: t });
function antwortVermerken(S, quelle, ref) {
  if (quelle === 'mail') { const m = S.mails.find(x => x.id === ref); if (m) { m.optionen = null; m.beantwortet = S.zeit; } }
  if (quelle === 'teams') { const c = S.chats.find(x => x.id === ref); if (c) c.optionen = null; }
  if (quelle === 'anruf') { const a = S.anrufe.find(x => x.id === ref); if (a) a.optionen = []; }
}
// Kundin/Kunde am Telefon: woher kennt die Person ihren Fall?
function buergerFall(S, bid) {
  const v = FI.F(S).liste.slice().reverse().find(x => x.bid === bid);
  return v ? { fakten: v.fakten, quelle: v } : null;
}

const AKTIONEN = {
  // ---------- Zeit
  tempo(S, { tempo, pause }) { if (tempo != null) S.tempo = Math.max(1 / 60, Math.min(30, +tempo)); if (pause != null) S.pause = !!pause; return {}; },
  warten(S, { min }) { G.vorspulen(S, Math.max(1, Math.min(240, +min || 1))); return {}; },
  feierabend(S) { if (K.istDiensttag(S.zeit) && K.minDesTages(S.zeit) < 17 * 60 && K.minDesTages(S.zeit) >= 7 * 60 + 30) return fehler('Die Filiale hat bis 17:00 Uhr geöffnet. Feierabend frühestens um 17:00 Uhr.'); if (FI.F(S).aktuell) return fehler('Am Beratungsplatz läuft noch ein Gespräch.'); G.feierabend(S); return {}; },

  // ---------- Outlook
  mail_gelesen(S, { id, gelesen = true }) { const m = S.mails.find(x => x.id === id); if (m) m.gelesen = gelesen; return {}; },
  mail_ordner(S, { id, ordner }) { const m = S.mails.find(x => x.id === id); if (m) m.ordner = ordner; return {}; },
  mail_markieren(S, d) { return OL.markieren(S, d); },
  mail_regel(S, d) { return OL.regel(S, d); },
  mail_kategorien(S, d) { return OL.kategorien(S, d); },
  mail_antwort(S, { id, text, opt, anh, cc, wichtig, kat, sig, dateien }) {
    const m = S.mails.find(x => x.id === id); if (!m) return fehler('Mail nicht gefunden');
    const xl = require('./excel.js').anhaengen(S, anh);
    const belege = pdfAnhaenge(S, dateien);
    const g = C.gesendet(S, { an: m.von, betreff: 'AW: ' + m.betreff.replace(/^(AW: )+/, ''), text, fall: m.fall, bezug: m.id, xl, belege });
    OL.zusatz(S, g, { cc, wichtig, kat }); if (sig === false) g.ohneSig = true;
    m.verlauf.push({ von: 'MIL', text, z: S.zeit }); m.beantwortet = S.zeit;
    const optionen = m.optionen; antwortVermerken(S, 'mail', id);
    if (opt && m.fall) F.option(S, m.fall, opt, { quelle: 'mail', ref: id, text });
    else if (optionen && !opt) m.optionen = optionen;
    F.ereignis(S, { typ: 'mail_an', an: m.von, text, betreff: m.betreff, bezug: m.id, opt: opt || null, xl, belege: belege.map(b => b.id) });
    OL.ccEreignisse(S, g, { text, betreff: m.betreff, xl });
    return { gesendet: g.id };
  },
  mail_neu(S, { an, betreff, text, anh, cc, wichtig, kat, sig, dateien }) {
    if (!an) return fehler('Kein Empfänger');
    // Kundinnen und Kunden erreicht man nur über die Adresse, die in BankOS steht (es sei denn, sie haben selbst geschrieben)
    let unzustellbar = null;
    if (String(an).startsWith('b:')) { const p = C.buerger(S, an.slice(2)); const selbst = (S.mails || []).some(m => m.von === an); if (p && p.stamm && !selbst) { if (!p.stamm.mail) return fehler(`Für ${p.v} ${p.n} ist keine E-Mail-Adresse hinterlegt. Im Gespräch erfragen und in der Kundenakte eintragen.`); if (p.stamm.mail.trim().toLowerCase() !== String(p.mail).toLowerCase()) unzustellbar = p.stamm.mail; } }
    const xl = require('./excel.js').anhaengen(S, anh);
    const belege = pdfAnhaenge(S, dateien);
    const g = C.gesendet(S, { an, betreff, text, xl, belege }); OL.zusatz(S, g, { cc, wichtig, kat }); if (sig === false) g.ohneSig = true;
    if (unzustellbar) { C.mail(S, { von: 'x:postmaster', betreff: `Unzustellbar: ${betreff || ''}`, text: `Die Nachricht konnte nicht zugestellt werden.\n\nEmpfänger: ${unzustellbar}\nGrund: 550 5.1.1 Mailbox unknown – Adresse existiert nicht.\n\nBitte prüfen Sie die E-Mail-Adresse in der Kundenakte.`, zeit: S.zeit + 2 }); return { gesendet: g.id }; }
    F.ereignis(S, { typ: 'mail_an', an, text, betreff, xl, belege: belege.map(b => b.id) });
    OL.ccEreignisse(S, g, { text, betreff, xl });
    return { gesendet: g.id };
  },
  mail_weiterleiten(S, d) { return B.weiterleiten(S, d); },
  geplant_loeschen() { return {}; },
  kalender_neu(S, d) { return B.kalenderNeu(S, d); },
  kalender_notiz(S, d) { return B.kalenderNotiz(S, d); },

  // ---------- Teams
  teams_gelesen(S, { chat }) { const c = S.chats.find(x => x.id === chat); if (c) c.ungelesen = 0; return {}; },
  teams_senden(S, { chat, an, text, opt }) {
    const c = chat ? S.chats.find(x => x.id === chat) : C.chat(S, an); if (!c) return fehler('Chat nicht gefunden');
    C.teamsIch(S, c.mit, text); c.ungelesen = 0;
    if (opt && c.optionen && c.optionen.some(o => o.id === opt)) { const fall = c.fall; antwortVermerken(S, 'teams', c.id); if (fall) F.option(S, fall, opt, { quelle: 'teams', ref: c.id, text }); }
    F.ereignis(S, { typ: 'teams_an', an: c.mit, text });
    return { chat: c.id };
  },

  // ---------- Telefon
  anruf_annehmen(S, { id }) { const a = S.anrufe.find(x => x.id === id); if (!a || a.status !== 'klingelt') return fehler('Kein Anruf'); a.status = 'aktiv'; a.beginn = S.zeit; return {}; },
  anruf_ablehnen(S, { id }) { const a = S.anrufe.find(x => x.id === id); if (a && a.status === 'klingelt') { a.status = 'verpasst'; F.anrufVerpasst(S, a); } return {}; },
  anruf_sagen(S, { id, text, opt }) {
    const a = S.anrufe.find(x => x.id === id); if (!a || a.status !== 'aktiv') return fehler('Kein aktives Gespräch');
    a.dialog.push({ von: 'MIL', text, z: S.zeit }); C.gedaechtnis(S, a.von, `Telefonat, du sagtest: ${text}`);
    F.ereignis(S, { typ: 'anruf_sagen', an: a.von, text, anruf: a.id });
    if (opt && a.optionen.some(o => o.id === opt) && a.fall) { a.optionen = []; F.option(S, a.fall, opt, { quelle: 'anruf', ref: a.id, anruf: a, text }); return {}; }
    // Bürgerinnen und Bürger antworten aus ihrem Fall (Fakten), die Formulierung macht ggf. die KI
    if (a.von.startsWith('b:')) {
      const bf = buergerFall(S, +a.von.slice(2));
      if (bf) { const keys = FI.zuordnen(text); const ant = []; for (const k of keys) { const f = bf.fakten[k]; if (f) { f.bekannt = true; ant.push(f.text); } } if (ant.length) { a.dialog.push({ von: a.von, text: ant.join(' '), z: S.zeit, fakt: true }); a.skript = true; return { fakt: true }; } }
      a.skript = false;
    }
    return {};
  },
  anruf_beenden(S, { id }) { const a = S.anrufe.find(x => x.id === id); if (a) { a.status = 'beendet'; a.ende = S.zeit; F.ereignis(S, { typ: 'anruf_ende', an: a.von, anruf: a.id }); } return {}; },
  anruf_starten(S, { an }) {
    const p = C.person(S, an); if (!p || !p.name || p.typ === 'unbekannt') return fehler('Unbekannt');
    const handled = F.ereignis(S, { typ: 'anruf_an', an, text: '' });
    const vorher = S.anrufe.find(a => a.von === an && a.status === 'aktiv' && a.ausgehend); if (vorher) return { anruf: vorher.id };
    if (an.startsWith('b:') && p.b && p.b.stamm) { const nt = x => String(x || '').replace(/[^\d]/g, ''); if (!p.b.stamm.tel) return fehler(`Für ${p.name} ist keine Telefonnummer hinterlegt.`); if (nt(p.b.stamm.tel) !== nt(p.b.tel)) { const a = { id: C.nid(S), von: an, name: p.name, nummer: p.b.stamm.tel, z: S.zeit, beginn: S.zeit, status: 'beendet', ausgehend: true, fall: null, art: 'telefon', dialog: [{ von: an, text: '(Ansage) Kein Anschluss unter dieser Nummer.', z: S.zeit }], optionen: [] }; S.anrufe.push(a); return { anruf: a.id }; } }
    let erreichbar = C.R(S).chance(p.typ === 'buerger' ? 0.75 : 0.9);
    if (p.typ === 'kollege' && p.b.abwesend) erreichbar = C.R(S).chance(0.3);
    const melde = p.typ === 'extern' ? `${p.vname ? p.vname.replace(/^(Herr|Frau) /, '') + ', ' : ''}${p.name.replace(/^.*\((.*)\)$/, '$1')}, guten Tag?` : p.typ === 'buerger' ? `${p.nachname}?` : `${p.vorname || p.name}, hallo?`;
    const a = { id: C.nid(S), von: an, name: p.name, nummer: p.tel || '', z: S.zeit, beginn: S.zeit, status: erreichbar ? 'aktiv' : 'beendet', ausgehend: true, fall: null, art: 'telefon', dialog: [{ von: an, text: erreichbar ? melde : '(Mailbox) Der Teilnehmer ist zurzeit nicht erreichbar.', z: S.zeit }], optionen: [] };
    S.anrufe.push(a);
    return { anruf: a.id };
  },

  // ---------- Filiale (Beratungsplatz)
  filiale_ansprechen(S, d) { return FI.ansprechen(S, d); },
  filiale_fragen(S, d) { return FI.fragen(S, d); },
  filiale_unterlagen(S, d) { return FI.unterlagenAnfordern(S, d); },
  filiale_ende(S, d) { return FI.verabschieden(S, d); },

  // ---------- BankOS
  kunde_kuendigen(S, d) { return KU.beziehungKuendigen(S, d); },
  kunde_kontakt(S, d) { return KU.kontaktAendern(S, d); },
  kunde_notiz(S, d) { return KU.notiz(S, d); },
  kunde_anlegen(S, d) { return KU.kundeAnlegen(S, d); },
  konto_eroeffnen(S, d) { return KU.kontoEroeffnen(S, d); },
  kasse(S, d) { return KU.kasse(S, d); },
  gwg(S, d) { return KU.gwg(S, d); },
  sperre_setzen(S, d) { return require('./behoerden.js').sperreSetzen(S, d); },
  sperre_aufheben(S, d) { return require('./behoerden.js').sperreAufheben(S, d); },
  pkonto(S, d) { return require('./behoerden.js').pkonto(S, d); },
  ueberweisung(S, d) { return require('./behoerden.js').ueberweisung(S, d); },
  bargeld(S, d) { return KU.bargeldBestellen(S, d); },
  service(S, d) { return KU.service(S, d); },
  produkt(S, { id, zins, gebuehr, dispo }) {
    const p = S.produkte[id]; if (!p) return fehler('Produkt unbekannt');
    const z = x => +String(x).replace(',', '.');
    if (zins != null && zins !== '') { const x = z(zins); if (!(x >= 0 && x < 20)) return fehler('Zins unplausibel'); p.zins = Math.round(x * 100) / 100; }
    if (gebuehr != null && gebuehr !== '') { const x = z(gebuehr); if (!(x >= 0 && x < 30)) return fehler('Entgelt unplausibel'); p.gebuehr = Math.round(x * 100) / 100; }
    if (dispo != null && dispo !== '') { const x = z(dispo); if (!(x >= 0 && x < 25)) return fehler('Dispozins unplausibel'); p.dispo = Math.round(x * 100) / 100; }
    (S.produktLog = S.produktLog || []).push({ z: S.zeit, id, zins: p.zins, gebuehr: p.gebuehr });
    return {};
  },
  antrag_neu(S, d) { return KR.anlegen(S, d); },
  antrag_mit(S, d) { return KR.mitantrag(S, d); },
  antrag_schufa(S, d) { return KR.schufaAbfragen(S, d); },
  antrag_haushalt(S, d) { return KR.haushalt(S, d); },
  antrag_notiz(S, d) { return KR.notiz(S, d); },
  antrag_pruef(S, d) { return KR.pruefVermerk(S, d); },
  antrag_votum(S, d) { if (S.aufsicht && S.aufsicht.sperre.kredit && d.entscheidung !== 'ablehnen') return fehler('Die BaFin hat Neugeschäft mit Risikogewicht untersagt, bis die Kapitalquote wieder über 10,5 % liegt.'); return KR.votum(S, d); },
  kredit_auszahlen(S, d) { return KR.auszahlen(S, d); },
  kredit_mahnen(S, d) { return KR.mahnen(S, d); },
  anleihe_kaufen(S, d) { return BK.anleiheKaufen(S, d); },
  anleihe_verkaufen(S, d) { return BK.anleiheVerkaufen(S, d); },
  refi(S, d) { return BK.refiAufnehmen(S, d); },
  rechnung_freigeben(S, d) { return require('./eigen.js').freigeben(S, d); },
  rechnung_reklamieren(S, d) { return require('./eigen.js').reklamieren(S, d); },
  rechnung_weiter(S, d) { return require('./eigen.js').weiterleiten(S, d); },
  meldung(S, d) { return require('./aufsicht.js').einreichen(S, d); },
  kapitalplanung(S, d) { return require('./aufsicht.js').kapitalplanung(S, d); },
  ausbau(S, d) { return require('./ausbau.js').aktion(S, d); },
  digital(S, d) { return require('./digital.js').aktion(S, d); },
  personal(S, d) { return require('./personal.js').aktion(S, d); },

  // ---------- Excel / Word
  xl_speichern(S, d) { return require('./excel.js').speichern(S, d); },
  xl_loeschen(S, d) { return require('./excel.js').loeschen(S, d); },
  // Word-Dokument als PDF speichern (landet im Explorer unter Dokumente, kann an Mails gehängt werden)
  dokument_pdf(S, { id, name }) {
    const d = (S.dokumente || []).find(x => x.id === +id); if (!d) return fehler('Erst speichern.');
    const kunde = /^b:(\d+)$/.test(d.an || '') ? +d.an.slice(2) : null;
    const nm = String(name || d.titel).replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|]/g, '-').slice(0, 80) || 'Dokument';
    const b = require('./belege.js'); const alt = b.L(S).find(x => x.art === 'dokument' && x.dok === d.id && x.titel === nm && !x.geloescht);
    const html = String(d.inhalt || '').replace(/ contenteditable="true"/g, '').replace(/ spellcheck="true"/g, '');
    if (alt) { alt.inhalt = { html }; alt.z = S.zeit; return { ok: true, id: alt.id, name: nm + '.pdf' }; }
    const n = b.L(S); const x = { id: C.nid(S), kunde, art: 'dokument', titel: nm, z: S.zeit, inhalt: { html }, meta: { producer: 'Microsoft® Word für Microsoft 365', creator: 'Microsoft® Word für Microsoft 365', erstellt: require('./kalender.js').datum(S.zeit) }, dok: d.id, export: true };
    n.push(x); return { ok: true, id: x.id, name: nm + '.pdf' };
  },
  // Zahlungsverkehr und Kontowechselhilfe (zahlungsverkehr.js)
  zkg_erfassen(S, d) { return ZV().erfassen(S, d); },
  zkg_anfordern(S, d) { return ZV().anfordern(S, d); },
  zkg_korrigieren(S, d) { return ZV().korrigieren(S, d); },
  zkg_umsetzen(S, d) { return ZV().umsetzen(S, d); },
  zv_rueckgabe(S, d) { return ZV().rueckgabe(S, d); },
  zv_sperren(S, d) { return ZV().sperren(S, d); },
  zv_entsperren(S, d) { return ZV().entsperren(S, d); },
  zv_ablehnen(S, d) { return ZV().ablehnen(S, d); },
  zv_dauerauftrag(S, d) { return ZV().dauerauftrag(S, d); },
  zv_auszug(S, d) { return ZV().auszug(S, d); },
  karte_giro(S, d) { return require('./karten.js').girocard(S, d); },
  karte_visa(S, d) { return require('./karten.js').visa(S, d); },
  karte_sperren(S, d) { return require('./karten.js').sperren(S, d); },
  datei_loeschen(S, { id }) {
    const t = String(id || ''); const n = +t.slice(1);
    if (t[0] === 'b') { const b = require('./belege.js').beleg(S, n); if (b && b.export) b.geloescht = true; }
    if (t[0] === 'd') S.dokumente = (S.dokumente || []).filter(d => d.id !== n || d.status === 'versendet');
    if (t[0] === 'x') require('./excel.js').loeschen(S, { id: n });
    return { ok: true };
  },
  dokument(S, { id, titel, vorlage, an, inhalt, senden, vorgang }) {
    S.dokumente = S.dokumente || [];
    let d = id && S.dokumente.find(x => x.id === id);
    if (!d) { d = { id: C.nid(S), titel, vorlage, an: an || null, inhalt, z: S.zeit, status: 'entwurf', vorgang: vorgang || null }; S.dokumente.push(d); }
    else Object.assign(d, { titel, inhalt, an: an || d.an });
    if (senden && d.status !== 'versendet') { d.status = 'versendet'; d.gesendet = S.zeit; F.ereignis(S, { typ: 'brief', vorlage: d.vorlage, an: d.an, dok: d.id, text: String(inhalt || '').replace(/<[^>]+>/g, ' ') }); }
    return { id: d.id };
  },

  // Freitext wurde (KI oder Stichworte) einer Option zugeordnet
  ki_option(S, { quelle, ref, opt, text }) {
    let fall = null, optionen = null, anruf = null;
    if (quelle === 'mail') { const m = S.mails.find(x => x.id === ref); if (m) { fall = m.fall; optionen = m.optionen; } }
    if (quelle === 'teams') { const c = S.chats.find(x => x.id === ref); if (c) { fall = c.fall; optionen = c.optionen; } }
    if (quelle === 'anruf') { anruf = S.anrufe.find(x => x.id === ref); if (anruf) { fall = anruf.fall; optionen = anruf.optionen; } }
    if (!optionen || !optionen.some(o => o.id === opt)) return {};
    antwortVermerken(S, quelle, ref);
    if (fall) F.option(S, fall, opt, { quelle, ref, anruf, text });
    return {};
  },
  npc_antwort(S, { kanal, ref, text }) {
    if (kanal === 'teams') { const c = S.chats.find(x => x.id === ref); if (c) C.spaeter(S, C.R(S).int(1, 6), 'teams', { von: c.mit, text }); }
    if (kanal === 'mail') { const m = S.mails.find(x => x.id === ref); if (m) C.spaeter(S, C.R(S).int(8, 40), 'mail', { von: m.von, betreff: 'AW: ' + m.betreff.replace(/^(AW: )+/, ''), text, fall: m.fall }); }
    if (kanal === 'anruf') { const a = S.anrufe.find(x => x.id === ref); if (a) a.dialog.push({ von: a.von, text, z: S.zeit }); }
    if (kanal === 'filiale') { const v = FI.besuch(S, ref.id); if (v && v.dialog[ref.i]) v.dialog[ref.i].text = text; }
    return {};
  },
};

function aktion(S, typ, daten = {}) {
  const fn = AKTIONEN[typ]; if (!fn) return fehler('Unbekannte Aktion ' + typ);
  return fn(S, daten) || {};
}
// Exportierte PDFs (eigene Dokumente) als Mail-Anhang
const ZV = () => require('./zahlungsverkehr.js');
function pdfAnhaenge(S, ids) { const BL = require('./belege.js'); return (ids || []).map(id => BL.beleg(S, id)).filter(b => b && b.export && !b.geloescht).slice(0, 5); }
module.exports = { aktion, AKTIONEN, buergerFall };
