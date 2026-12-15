'use strict';
// Personal ab Phase 1: Stellenanzeige (StepStone), Bewerbungen mit Lebenslauf und Zeugnis, Telefoninterview,
// Einstellung, Lohnlauf mit Bewegungsdaten (Überstunden, Krankheit), Urlaub, Zufriedenheit, Kündigung.
// Mitarbeitende übernehmen echte Arbeit: Service, Marktfolge (zweites Votum), Rechnungswesen (Vier-Augen), GwG.
const K = require('./kalender.js');
const D = require('./daten.js');
const C = require('./kern.js');
const B = require('./bank.js');
const W = require('./welt.js');

const fehler = t => ({ fehler: t });
const r2 = x => Math.round(x * 100) / 100;
const eur = x => Number(x).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';

const ROLLEN = {
  service: { titel: 'Bankkauffrau/-mann Service und Kasse', kurz: 'Service & Kasse', spanne: [3000, 3700], text: 'übernimmt Service-Anliegen am Schalter (Bargeld, Karten, Adressänderungen)' },
  berater: { titel: 'Kundenberater/in Privatkunden', kurz: 'Kundenberatung', spanne: [3500, 4400], text: 'eröffnet selbst Konten und Geldanlagen für Laufkundschaft' },
  kredit: { titel: 'Kreditsachbearbeiter/in Marktfolge', kurz: 'Marktfolge Kredit', spanne: [3900, 4900], text: 'gibt bei jedem Kreditantrag ein zweites Votum ab (Pflicht ab 50.000 €)' },
  rewe: { titel: 'Sachbearbeiter/in Rechnungswesen und Meldewesen', kurz: 'Rechnungswesen', spanne: [3800, 4700], text: 'prüft Eingangsrechnungen (Vier-Augen) und bereitet Meldungen vor' },
  gwb: { titel: 'Geldwäschebeauftragte/r', kurz: 'Geldwäschebeauftragte/r', spanne: [4600, 5800], text: 'bewertet GwG-Fälle vor und hält die Risikoanalyse aktuell' },
  filialleiter: { titel: 'Filialleiter/in', kurz: 'Filialleitung', spanne: [4800, 6200], text: 'leitet eine weitere Filiale' },
};
// Arbeitszeugnis-Sprache: wer sie lesen kann, erkennt die Note
const ZEUGNIS = [
  [0.85, 'Sie/Er erledigte die übertragenen Aufgaben stets zu unserer vollsten Zufriedenheit. Ihr/Sein Verhalten gegenüber Vorgesetzten, Kollegen und Kunden war stets vorbildlich.'],
  [0.68, 'Sie/Er erledigte die übertragenen Aufgaben stets zu unserer vollen Zufriedenheit. Ihr/Sein Verhalten gegenüber Vorgesetzten, Kollegen und Kunden war einwandfrei.'],
  [0.5, 'Sie/Er erledigte die übertragenen Aufgaben zu unserer vollen Zufriedenheit. Ihr/Sein Verhalten war einwandfrei.'],
  [0.32, 'Sie/Er erledigte die übertragenen Aufgaben zu unserer Zufriedenheit. Ihr/Sein Verhalten gegenüber Kunden war einwandfrei.'],
  [0, 'Sie/Er hat sich bemüht, die übertragenen Aufgaben zu unserer Zufriedenheit zu erledigen. Sie/Er trug durch ihre/seine Geselligkeit zur Verbesserung des Betriebsklimas bei.'],
];
const ARBEITGEBER_ALT = ['Kreissparkasse Köln', 'VR-Bank Bonn Rhein-Sieg eG', 'Commerzbank AG', 'Postbank (DB Privat- und Firmenkundenbank)', 'Sparkasse KölnBonn', 'Raiffeisenbank Much-Ruppichteroth eG', 'TARGOBANK AG', 'Volksbank Köln Bonn eG', 'Santander Consumer Bank AG', 'Deutsche Bank AG'];

function P(S) { return S.personal || (S.personal = { anzeigen: [], bewerber: [], lohnlaeufe: [], bewegung: {} }); }
const MA = S => (S.welt.ma || []).filter(m => m.status !== 'ausgeschieden');
const aktiv = (S, rolle) => MA(S).filter(m => m.rolle === rolle && m.eintritt <= S.zeit && !(m.krankBis > S.zeit) && !(m.urlaubBis > S.zeit));
const zeugnisText = (q, g) => ZEUGNIS.find(([s]) => q >= s)[1].replace(/Sie\/Er/g, g === 'w' ? 'Sie' : 'Er').replace(/Ihr\/Sein/g, g === 'w' ? 'Ihr' : 'Sein').replace(/ihre\/seine/g, g === 'w' ? 'ihre' : 'seine');

// Team-Flags, die andere Module lesen (Filiale, Eigenbetrieb, Kredit)
function teamFlags(S) {
  S.team = S.team || {};
  S.team.service = aktiv(S, 'service').length > 0;
  S.team.vierAugen = aktiv(S, 'rewe').length > 0; // mit Rechnungswesen: Vier-Augen bei Zahlungen
  S.team.rewe = aktiv(S, 'rewe')[0] ? aktiv(S, 'rewe')[0].id : null;
  S.team.kredit = aktiv(S, 'kredit')[0] ? aktiv(S, 'kredit')[0].id : null;
  S.team.gwb = aktiv(S, 'gwb')[0] ? aktiv(S, 'gwb')[0].id : null;
}

// ---------- Stellenanzeige
function anzeige(S, { rolle, gehalt, portal = 'stepstone', text = '' }) {
  if (S.phase < 1) return fehler('Personal einstellen kannst du ab Phase 1 (Kleinstadtbank).');
  const R = ROLLEN[rolle]; if (!R) return fehler('Stelle wählen.');
  gehalt = Math.round(+String(gehalt).replace(/\./g, '').replace(',', '.')); if (!(gehalt >= 2000 && gehalt <= 15000)) return fehler('Monatsgehalt brutto angeben (z. B. 3.600).');
  const p = P(S); if (p.anzeigen.some(a => a.rolle === rolle && a.status === 'aktiv')) return fehler('Für diese Stelle läuft schon eine Anzeige.');
  const preis = portal === 'agentur' ? 0 : portal === 'premium' ? 2190 : 1290;
  const a = { id: C.nid(S), rolle, gehalt, portal, z: S.zeit, bis: S.zeit + 30 * K.TAG, status: 'aktiv', text: String(text).slice(0, 800) };
  p.anzeigen.push(a);
  if (preis) require('./eigen.js').rechnung(S, 'stelle', { betrag: preis * 1.19, text: `Stellenanzeige „${R.titel}“, Laufzeit 30 Tage (${portal === 'premium' ? 'Premium' : 'Standard'})` });
  // Wie viele bewerben sich? Gehalt im Marktvergleich, Ruf der Bank, Portal, Text mit Inhalt
  const pos = (gehalt - R.spanne[0]) / (R.spanne[1] - R.spanne[0]);
  const r = C.R(S); let n = Math.round(1 + pos * 3.2 + (S.markt.ruf || 30) / 35 + (portal === 'premium' ? 2 : portal === 'agentur' ? -1 : 0) + (String(text).length > 120 ? 1 : 0) + r.int(-1, 1));
  n = Math.max(portal === 'agentur' ? 0 : 1, Math.min(9, n));
  for (let i = 0; i < n; i++) C.um(S, K.inDiensttagen(S.zeit, r.int(1, 9)) + r.int(8 * 60, 20 * 60), 'personal', { art: 'bewerbung', anzeige: a.id, pos });
  if (portal === 'agentur') C.mail(S, { von: 'x:stelle', betreff: 'Ihre Stellenmeldung bei der Agentur für Arbeit', text: `Sehr geehrte Damen und Herren,\n\nIhre Stelle „${R.titel}“ ist in der Jobbörse der Bundesagentur für Arbeit veröffentlicht. Erfahrungsgemäß bewerben sich auf kaufmännische Bankstellen über die Jobbörse nur wenige Fachkräfte.\n\nAgentur für Arbeit Bonn, Arbeitgeber-Service` });
  return { ok: true, text: preis ? `Anzeige geschaltet (${eur(preis * 1.19)}). Bewerbungen kommen in den nächsten Tagen per Mail.` : 'Stelle bei der Agentur für Arbeit gemeldet.' };
}

function bewerbungEingang(S, d) {
  const a = P(S).anzeigen.find(x => x.id === d.anzeige); if (!a || a.status !== 'aktiv') return;
  const r = C.R(S); const R = ROLLEN[a.rolle];
  const pers = W.neuePerson(S, { alter: r.int(22, 58) }); pers.typ = 'bewerber';
  // verdeckte Eigenschaften
  const skill = Math.max(0.05, Math.min(0.98, 0.35 + d.pos * 0.18 + (r() - 0.5) * 0.7));
  const zuverl = Math.max(0.05, Math.min(0.98, 0.55 + (r() - 0.5) * 0.8));
  const zeugnisQ = Math.max(0, Math.min(1, skill + (r() - 0.5) * 0.25));
  const wunsch = Math.round((R.spanne[0] + (R.spanne[1] - R.spanne[0]) * (0.2 + skill * 0.8) + r.int(-150, 250)) / 50) * 50;
  const jahre = Math.max(0, Math.min(pers.alter - 21, Math.round((pers.alter - 22) * (0.5 + r() * 0.5))));
  const luecke = r.chance(0.22) ? r.int(8, 30) : 0; const wechsel = r.weighted([['neu', 3], ['umzug', 2], ['entwicklung', 3], ['streit', zuverl < 0.35 ? 3 : 0.4], ['gekuendigt', skill < 0.3 ? 3 : 0.3]]);
  const frist = r.pick([1, 3, 3, 3, 6]); const altAG = r.pick(ARBEITGEBER_ALT);
  const b = { id: C.nid(S), bid: pers.id, anzeige: a.id, rolle: a.rolle, z: S.zeit, status: 'neu', skill, zuverl, wunsch, jahre, luecke, wechsel, frist, altAG, zeugnisQ, interview: [] };
  P(S).bewerber.push(b);
  const sie = pers.g === 'w';
  const stationen = [];
  let jahr = K.jahr(S.zeit) - jahre; stationen.push([`${jahr - 3}–${jahr}`, `Ausbildung Bankkauf${sie ? 'frau' : 'mann'}, ${r.pick(ARBEITGEBER_ALT)}`]);
  if (jahre > 6) { stationen.push([`${jahr}–${jahr + Math.round(jahre / 2)}`, `${a.rolle === 'kredit' ? 'Kreditsachbearbeiter' + (sie ? 'in' : '') : a.rolle === 'rewe' ? 'Sachbearbeiter' + (sie ? 'in' : '') + ' Rechnungswesen' : 'Kundenberater' + (sie ? 'in' : '')}, ${r.pick(ARBEITGEBER_ALT)}`]); jahr += Math.round(jahre / 2); }
  if (luecke) stationen.push([`${jahr}`, '—']), jahr += 1;
  stationen.push([`${jahr}–heute`, `${R.kurz}, ${altAG}`]);
  const L = require('./belege.js').L(S);
  const lebenslauf = { id: C.nid(S), kunde: pers.id, art: 'lebenslauf', titel: `Lebenslauf ${pers.v} ${pers.n}`, z: S.zeit, inhalt: { name: `${pers.v} ${pers.n}`, geb: pers.geb, adresse: `${pers.strasse}, ${pers.plz} ${pers.ort}`, stationen, weiterbildung: skill > 0.6 && r.chance(0.6) ? r.pick(['Bankfachwirt/in (IHK)', 'Bankbetriebswirt/in (Frankfurt School)', 'Zertifikat Geldwäsche-Compliance']) : '', anschreiben: `Sehr geehrter Herr Milovanovic,\n\nmit großem Interesse habe ich Ihre Anzeige „${R.titel}“ gelesen. ${wechsel === 'umzug' ? 'Da ich mit meiner Familie in den Rhein-Sieg-Kreis ziehe, suche ich eine neue Aufgabe in der Nähe.' : wechsel === 'entwicklung' ? 'Ich möchte mehr Verantwortung übernehmen, als es in einer großen Bank möglich ist.' : wechsel === 'neu' ? 'Eine neu gegründete Bank mit kurzen Wegen reizt mich sehr.' : 'Ich suche eine neue berufliche Herausforderung.'}\n\nMeine Gehaltsvorstellung liegt bei ${wunsch.toLocaleString('de-DE')} € brutto im Monat. Ich kann ${frist === 1 ? 'kurzfristig' : `mit einer Kündigungsfrist von ${frist} Monaten`} beginnen.\n\nMit freundlichen Grüßen\n${pers.v} ${pers.n}` }, meta: { producer: r.pick(['Microsoft® Word für Microsoft 365', 'LibreOffice 24.8', 'Canva']), creator: `${pers.v} ${pers.n}` } };
  const zeugnis = { id: C.nid(S), kunde: pers.id, art: 'zeugnis', titel: `Arbeitszeugnis ${altAG}`, z: S.zeit, inhalt: { ag: altAG, name: `${sie ? 'Frau' : 'Herr'} ${pers.v} ${pers.n}`, taetigkeit: R.kurz, text: zeugnisText(zeugnisQ, pers.g) + (wechsel === 'gekuendigt' ? ` Das Arbeitsverhältnis endete am ${K.datum(S.zeit - 40 * K.TAG)}.` : ` ${sie ? 'Sie' : 'Er'} verlässt uns auf eigenen Wunsch. Wir bedauern dies sehr und wünschen ${sie ? 'ihr' : 'ihm'} für die Zukunft alles Gute.`) }, meta: { producer: 'Personalabteilung', creator: altAG } };
  L.push(lebenslauf, zeugnis); b.belege = [lebenslauf.id, zeugnis.id];
  C.mail(S, { von: 'x:stelle', betreff: `Neue Bewerbung: ${R.titel} – ${pers.v} ${pers.n}`, text: `Guten Tag,\n\nauf Ihre Anzeige „${R.titel}“ ist eine neue Bewerbung eingegangen.\n\nBewerber/in: ${pers.v} ${pers.n}, ${pers.ort}\nUnterlagen: Lebenslauf, Anschreiben, Arbeitszeugnis\n\nSie finden die Unterlagen in BankOS › Personal › Bewerbungen.\n\nStepStone Recruiting`, kat: 'Personal' });
}

// ---------- Interview am Telefon (Fall mit Fragen)
function einladen(S, { id }) {
  const b = P(S).bewerber.find(x => x.id === +id); if (!b || !['neu', 'gesehen'].includes(b.status)) return fehler('Bewerbung nicht offen.');
  b.status = 'eingeladen'; const r = C.R(S);
  C.um(S, K.inDiensttagen(S.zeit, r.int(1, 3)) + r.int(9 * 60, 16 * 60), 'personal', { art: 'interview', bew: b.id });
  return { ok: true, text: 'Telefoninterview vereinbart. Sie/Er ruft zum vereinbarten Termin an.' };
}
function absagen(S, { id }) {
  const b = P(S).bewerber.find(x => x.id === +id); if (!b || ['abgesagt', 'eingestellt', 'zurueckgezogen'].includes(b.status)) return fehler('Bewerbung nicht offen.');
  b.status = 'abgesagt'; const p = C.buerger(S, b.bid);
  C.gesendet(S, { an: 'b:' + p.id, betreff: 'Ihre Bewerbung bei der MKB', text: `${p.g === 'w' ? 'Sehr geehrte Frau' : 'Sehr geehrter Herr'} ${p.n},\n\nvielen Dank für Ihr Interesse. Leider müssen wir Ihnen mitteilen, dass wir uns für eine andere Bewerbung entschieden haben.\n\nMit freundlichen Grüßen\nAleksandar Milovanovic` });
  return { ok: true, text: 'Absage verschickt.' };
}
const FRAGEN_IV = [['erfahrung', 'Was haben Sie bisher konkret gemacht?'], ['wechsel', 'Warum möchten Sie wechseln?'], ['luecke', 'Was war in der Lücke im Lebenslauf?'], ['fall', 'Fachfrage: Woran erkennen Sie eine gefälschte Gehaltsabrechnung?'], ['gehalt', 'Was sind Ihre Gehaltsvorstellungen?'], ['beginn', 'Wann könnten Sie anfangen?']];
function ivOptionen(b) { const { opt } = require('./faelle.js'); return FRAGEN_IV.filter(([k]) => !b.interview.includes(k) && (k !== 'luecke' || b.luecke)).map(([k, t]) => opt('f_' + k, t, t)).concat([opt('ende', 'Gespräch beenden', 'Vielen Dank für das Gespräch, wir melden uns zeitnah bei Ihnen.')]); }
function ivAntwort(S, b, k) {
  const p = C.buerger(S, b.bid); const s = b.skill; const r = C.R(S);
  switch (k) {
    case 'erfahrung': return s > 0.7 ? `Ich bin seit ${b.jahre} Jahren im Bankgeschäft, zuletzt bei der ${b.altAG}. Ich habe eigenständig ${b.rolle === 'kredit' ? 'Kredite bis 250.000 € votiert, inklusive Kapitaldienstrechnung und Sicherheitenbewertung' : b.rolle === 'rewe' ? 'die Monatsabschlüsse und die BISTA-Meldung vorbereitet' : 'einen eigenen Kundenstamm betreut'}.` : s > 0.4 ? `Ich war ${b.jahre} Jahre bei verschiedenen Banken, zuletzt bei der ${b.altAG}. ${b.rolle === 'kredit' ? 'Votiert hat am Ende immer der Teamleiter, ich habe zugearbeitet.' : 'Ich kenne die Abläufe gut.'}` : `Ähm, ich war bei der ${b.altAG}, da habe ich so … alles Mögliche gemacht. Was genau, das hing immer vom Tag ab.`;
    case 'wechsel': return { neu: 'Mich reizt eine kleine, neue Bank. Da kann man noch etwas aufbauen.', umzug: 'Wir ziehen gerade in die Gegend, mein Partner hat hier eine Stelle bekommen.', entwicklung: 'Ich möchte mehr Verantwortung. In der großen Bank bin ich nur ein Rädchen.', streit: 'Ehrlich gesagt komme ich mit meiner Teamleitung nicht klar. Die hat mich auf dem Kieker, seit ich einmal widersprochen habe.', gekuendigt: 'Das … war eine betriebsbedingte Sache. Also, so ungefähr.' }[b.wechsel];
    case 'luecke': return b.zuverl > 0.5 ? 'Da habe ich meine Mutter gepflegt. Das war eine schwere Zeit, aber jetzt bin ich wieder voll da.' : r.chance(0.5) ? 'Da habe ich eine Weltreise gemacht. Sozusagen eine Auszeit.' : 'Das war … privat. Darüber möchte ich nicht sprechen.';
    case 'fall': return s > 0.65 ? 'Ich rechne nach: Brutto minus Steuern und Sozialversicherung muss das Netto ergeben, und das Netto muss auf dem Kontoauszug ankommen. Dann die Dokumenteigenschaften: Lohnabrechnungen kommen aus DATEV oder SAP, nicht aus Word. Und den Arbeitgeber schaue ich im Handelsregister nach.' : s > 0.4 ? 'Ich vergleiche das Netto mit dem Kontoauszug. Wenn das passt, ist es meistens in Ordnung.' : 'Meistens sieht man das ja, wenn das Logo verpixelt ist oder so.';
    case 'gehalt': return `Ich hatte an ${b.wunsch.toLocaleString('de-DE')} € brutto im Monat gedacht.${s > 0.7 ? ' Darunter würde ich ungern wechseln.' : ''}`;
    case 'beginn': return b.frist === 1 ? 'Ich könnte zum nächsten Monatsersten anfangen.' : `Ich habe ${b.frist} Monate Kündigungsfrist zum Monatsende.`;
  }
  return '';
}
const interviewFall = {
  typ: 'interview', kat: 'personal',
  start(S, h, { bew }) {
    const b = P(S).bewerber.find(x => x.id === bew); if (!b) return null; const p = C.buerger(S, b.bid);
    const f = C.neuerFall(S, 'interview', `Telefoninterview ${p.v} ${p.n} (${ROLLEN[b.rolle].kurz})`, { bew }, 'personal'); h = h.mit(f);
    h.inTagen(1, 8 * 60, 'aufraeumen');
    h.anruf('b:' + p.id, `Guten Tag, ${p.v} ${p.n} hier. Wir sind für ein Telefoninterview verabredet, wegen der Stelle als ${ROLLEN[b.rolle].titel}.`, ivOptionen(b));
    return f;
  },
  optionen: Object.fromEntries(FRAGEN_IV.map(([k]) => ['f_' + k, (S, f, h, ctx) => { const b = P(S).bewerber.find(x => x.id === f.daten.bew); b.interview.push(k); if (ctx.anruf) h.sag(ctx.anruf, ivAntwort(S, b, k), ivOptionen(b)); }]).concat([['ende', (S, f, h, ctx) => { const b = P(S).bewerber.find(x => x.id === f.daten.bew); b.status = 'interviewt'; if (ctx.anruf) { h.sag(ctx.anruf, 'Vielen Dank, ich freue mich auf Ihre Rückmeldung. Auf Wiederhören!'); ctx.anruf.status = 'beendet'; } h.erledigt('Interview geführt'); }]])),
  schritte: { aufraeumen(S, f, h) { const b = P(S).bewerber.find(x => x.id === f.daten.bew); if (b && b.status === 'eingeladen') b.status = 'interviewt'; h.erledigt('Interview beendet'); } },
  verpasst(S, f, h) { const b = P(S).bewerber.find(x => x.id === f.daten.bew); if (b) { b.status = 'zurueckgezogen'; const p = C.buerger(S, b.bid); h.mail('b:' + p.id, 'Ihre Stelle', `Guten Tag Herr Milovanovic,\n\nich hatte zum vereinbarten Termin angerufen, aber niemanden erreicht. Ich habe inzwischen ein anderes Angebot angenommen und ziehe meine Bewerbung zurück.\n\nViele Grüße\n${p.v} ${p.n}`); } h.eskaliert('Interview verpasst'); },
};

// ---------- Einstellung
function einstellen(S, { id, gehalt }) {
  const b = P(S).bewerber.find(x => x.id === +id); if (!b || !['neu', 'gesehen', 'interviewt', 'eingeladen'].includes(b.status)) return fehler('Bewerbung nicht offen.');
  gehalt = Math.round(+String(gehalt || '').replace(/\./g, '').replace(',', '.')); if (!(gehalt >= 1500)) return fehler('Gehalt (brutto/Monat) eintragen.');
  const p = C.buerger(S, b.bid); const r = C.R(S);
  // Unterhalb des Wunschs: gute Leute sagen eher ab
  const quote = gehalt / b.wunsch; const zusage = quote >= 1 || r.chance(Math.max(0, (quote - 0.85) / 0.15) * (1 - b.skill * 0.5));
  if (!zusage) { b.status = 'zurueckgezogen'; C.spaeter(S, r.int(120, 60 * 20), 'personal', { art: 'absageBewerber', bew: b.id, gehalt }); return { ok: true, text: 'Angebot verschickt. Die Antwort kommt per Mail.' }; }
  b.status = 'eingestellt';
  let start = K.zeitVon(`${K.jahr(S.zeit)}-${String(K.monat(S.zeit)).padStart(2, '0')}-01`); for (let i = 0; i < b.frist; i++) start = K.zeitVon(K.iso(start + 32 * K.TAG).slice(0, 8) + '01');
  start = K.istDiensttag(start) ? start : K.naechsterDiensttag(start);
  const m = { id: 'm' + C.nid(S), v: p.v, n: p.n, g: p.g, mail: `${p.v.toLowerCase()}.${p.n.toLowerCase()}@mkb.de`.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss').replace(/\s/g, ''), art: b.skill > 0.6 ? 'kompetent, sachlich' : b.skill > 0.35 ? 'freundlich, manchmal unsicher' : 'nett, aber schludrig', rolle: ROLLEN[b.rolle].kurz, rollenId: b.rolle, gehalt, eintritt: start + 8 * 60, skill: b.skill, zuverl: b.zuverl, zufrieden: Math.min(90, 62 + (quote - 1) * 120), status: 'aktiv', urlaub: 30, bid: p.id, filiale: 'siegburg' };
  m.rolle = b.rolle; m.rolleText = ROLLEN[b.rolle].kurz;
  S.welt.ma = S.welt.ma || []; S.welt.ma.push(m);
  C.spaeter(S, r.int(60, 60 * 8), 'personal', { art: 'zusageBewerber', ma: m.id });
  // laufende Anzeige der Rolle schließen
  for (const a of P(S).anzeigen.filter(a => a.rolle === b.rolle && a.status === 'aktiv')) a.status = 'besetzt';
  return { ok: true, text: `Angebot über ${gehalt.toLocaleString('de-DE')} € verschickt.` };
}

// ---------- Lohnlauf (DATEV-artig): Bewegungsdaten selbst erfassen, dann freigeben
const AG_ANTEIL = 0.21; // Arbeitgeberanteil Sozialversicherung (gerundet)
function lohnlaufAnlegen(S) {
  const ma = MA(S).filter(m => m.eintritt <= S.zeit + 20 * K.TAG); if (!ma.length) return;
  const mon = `${K.jahr(S.zeit)}-${String(K.monat(S.zeit)).padStart(2, '0')}`; if (P(S).lohnlaeufe.some(l => l.monat === mon)) return;
  const bw = P(S).bewegung[mon] || {};
  const ende = K.vorigerDiensttag(K.zeitVon(K.iso(S.zeit + 32 * K.TAG).slice(0, 8) + '01'));
  P(S).lohnlaeufe.push({ id: C.nid(S), monat: mon, frist: ende + 12 * 60, status: 'offen', positionen: ma.map(m => ({ ma: m.id, brutto: m.gehalt, soll: { ueberstunden: (bw[m.id] && bw[m.id].ueberstunden) || 0, krank: (bw[m.id] && bw[m.id].krank) || 0 } })) });
  C.toast(S, 'bankos', 'Lohnlauf', `Lohnabrechnung ${K.MON[K.monat(S.zeit) - 1]} vorbereiten: Bewegungsdaten erfassen und freigeben.`);
}
function lohnFreigeben(S, d) {
  const { id } = d; const l = P(S).lohnlaeufe.find(x => x.id === +id); if (!l || l.status !== 'offen') return fehler('Lohnlauf nicht offen.');
  const werte = d.werte || Object.fromEntries(l.positionen.map(pos => [pos.ma, { ueberstunden: d[`ue_${l.id}_${pos.ma}`] }]));
  let summe = 0; const falsch = [];
  for (const pos of l.positionen) {
    const m = (S.welt.ma || []).find(x => x.id === pos.ma); const w = werte[pos.ma] || {};
    const ue = +String(w.ueberstunden || 0).replace(',', '.') || 0; pos.ist = { ueberstunden: ue };
    const stdLohn = pos.brutto / 169; pos.betrag = r2(pos.brutto + ue * stdLohn * 1.25); summe += pos.betrag;
    if (Math.abs(ue - pos.soll.ueberstunden) > 0.01 && m) falsch.push([m, ue < pos.soll.ueberstunden]);
  }
  l.status = 'bezahlt'; l.bezahlt = S.zeit; l.summe = r2(summe);
  B.zahlen(S, 'personal', r2(summe * (1 + AG_ANTEIL)), `Gehälter ${l.monat} inkl. Arbeitgeberanteil SV (${l.positionen.length} MA)`);
  for (const [m, zuWenig] of falsch) {
    if (zuWenig) { m.zufrieden -= 12; C.teams(S, { von: m.id, text: `Hallo Herr Milovanovic, auf meiner Abrechnung fehlen die Überstunden, die ich Ihnen gemeldet hatte. Können Sie das bitte korrigieren?` }); C.wert(S, { team: -2 }, 'Lohnabrechnung fehlerhaft'); }
    else C.wert(S, { aufsicht: -0.3 }, 'Überstunden ohne Nachweis ausgezahlt');
  }
  if (S.zeit > l.frist) C.wert(S, { team: -3 }, 'Gehalt zu spät');
  return { ok: true, text: `Lohnlauf freigegeben: ${eur(summe)} brutto, Überweisung per Sammelauftrag.` };
}

// ---------- Alltag der Mitarbeitenden
function tag(S, heute) {
  teamFlags(S);
  if (!K.istDiensttag(heute)) return;
  const r = C.R(S); const mon = K.iso(heute).slice(0, 7); const bw = P(S).bewegung[mon] = P(S).bewegung[mon] || {};
  for (const m of MA(S).filter(m => m.eintritt <= heute + 12 * 60)) {
    if (K.tagBeginn(m.eintritt) === heute) { C.teams(S, { von: m.id, text: `Guten Morgen Herr Milovanovic! Ich bin da – erster Tag. Wo ist mein Schreibtisch? 😊` }); C.log(S, `${m.v} ${m.n} beginnt als ${m.rolleText}.`); }
    if (m.krankBis > heute) continue;
    if (r.chance(0.012 + (1 - m.zuverl) * 0.012)) { const tage = r.int(1, 5); m.krankBis = K.inDiensttagen(heute, tage); bw[m.id] = bw[m.id] || {}; bw[m.id].krank = (bw[m.id].krank || 0) + tage; C.um(S, heute + 7 * 60 + r.int(0, 50), 'personal', { art: 'krank', ma: m.id, tage }); continue; }
    // Überstunden, wenn viel los ist
    const last = m.rolle === 'service' ? S.buerger.filter(p => p.kunde).length / Math.max(1, aktiv(S, 'service').length) : 300;
    if (last > 260 && r.chance(0.05)) { bw[m.id] = bw[m.id] || {}; const h = r.int(2, 6); bw[m.id].ueberstunden = (bw[m.id].ueberstunden || 0) + h; C.um(S, heute + 16 * 60 + r.int(0, 60), 'personal', { art: 'ueberstunden', ma: m.id, h }); }
    if (r.chance(0.006) && m.urlaub > 0) C.um(S, heute + 10 * 60 + r.int(0, 300), 'personal', { art: 'urlaub', ma: m.id, tage: r.int(3, 10) });
    arbeit(S, m, heute, r);
  }
  if (K.dateOf(heute).getUTCDate() >= 18) lohnlaufAnlegen(S);
  for (const l of P(S).lohnlaeufe.filter(l => l.status === 'offen' && heute > l.frist)) { for (const pos of l.positionen) { const m = (S.welt.ma || []).find(x => x.id === pos.ma); if (m) m.zufrieden -= 4; } C.wert(S, { team: -2 }, 'Gehalt nicht gezahlt'); if (!l.gemahnt) { l.gemahnt = true; const m = MA(S)[0]; if (m) C.teams(S, { von: m.id, text: 'Herr Milovanovic, das Gehalt ist noch nicht auf dem Konto. Ist da was schiefgelaufen? Ich habe Miete und Daueraufträge …' }); } }
}
// Was Mitarbeitende pro Tag tun (Qualität hängt von skill ab)
function arbeit(S, m, heute, r) {
  if (m.rolle === 'kredit') {
    for (const a of require('./kredit.js').A(S).filter(a => a.status === 'in_pruefung' && !a.marktfolge && S.zeit - a.z > 60 * 6)) {
      const p = C.buerger(S, a.kunde); const erkannt = p.fake && r.chance(0.35 + m.skill * 0.6);
      a.marktfolge = { ma: m.id, z: S.zeit, votum: erkannt ? 'ablehnen' : 'zustimmen', text: erkannt ? `Marktfolge: Bedenken. ${r.pick(['Die Gehaltsabrechnung wurde laut Dokumenteigenschaften mit Word erstellt.', 'Das Netto auf der Abrechnung passt nicht zum Gehaltseingang auf dem Kontoauszug.', 'Arbeitgeber im Handelsregister nicht auffindbar bzw. in Liquidation.'])} Ich empfehle Ablehnung.` : `Marktfolge: Unterlagen gesichtet, Kapitaldienst ${p.netto ? 'rechnerisch tragfähig' : 'laut Unterlagen tragfähig'}. Zustimmung.` };
      a.notizen.push({ z: S.zeit, text: a.marktfolge.text, von: `${m.v} ${m.n}` });
    }
  }
  if (m.rolle === 'rewe') {
    for (const x of require('./eigen.js').E(S).rechnungen.filter(x => x.status === 'offen' && x.weiter && !x.zweite)) {
      x.zweite = { ma: m.id, z: S.zeit }; const sieht = x.fehlerArt && r.chance(0.3 + m.skill * 0.65);
      x.zweiteText = sieht ? `${m.v} ${m.n}: Achtung, ${x.fehlerArt === 'falscher_betrag' ? 'der Betrag weicht vom Vertrag ab' : x.fehlerArt === 'doppelt' ? 'die Rechnung haben wir schon bezahlt' : 'das haben wir nie bestellt'}. Bitte reklamieren.` : `${m.v} ${m.n}: sachlich und rechnerisch geprüft.`;
    }
  }
  if (m.rolle === 'gwb') for (const g of (S.gwg || []).filter(g => g.status === 'offen' && !g.gwb)) {
    const erkannt = g.verdacht && r.chance(0.4 + m.skill * 0.55);
    g.gwb = { ma: m.id, text: erkannt ? (g.aml ? 'GwB: Muster passt zu Geldwäsche, Kunde konnte die Herkunft nicht belegen. Ich empfehle eine Verdachtsmeldung.' : 'GwB: Herkunft nicht plausibel (Bargeld in Tüte, keine Belege). Ich empfehle eine Verdachtsmeldung.') : 'GwB: keine Auffälligkeiten erkennbar.' };
    // Monitoring-Alarme, die die/der GwB für harmlos hält, schließt sie/er selbst mit Vermerk. Übersehene echte Fälle fallen erst bei Prüfung oder FIU auf.
    if (g.aml && !erkannt && r.chance(0.5 + m.skill * 0.45)) { g.status = 'dokumentiert'; g.text = `Vom GwB ${m.v} ${m.n} geprüft und als unauffällig dokumentiert.`; g.durchGwb = true; if (g.verdacht) C.spaeter(S, r.int(60 * 24 * 12, 60 * 24 * 40), 'kunde', { art: 'gwgFolge', gwg: g.id, folge: 'ermittlung' }); }
  }
  if (m.rolle === 'berater') {
    // eigenständige Kontoeröffnungen für Laufkundschaft (echte Konten, echtes Geld)
    const n = r.chance(0.5 + m.skill * 0.4) ? r.int(1, 2) : 0;
    for (let i = 0; i < n; i++) {
      const p = W.neuePerson(S, {}); p.kunde = true; p.stamm = { nr: 2000000 + p.id, angelegt: S.zeit, name: p.n, vorname: p.v, geb: p.geb, strasse: p.strasse, plz: p.plz, ort: p.ort, ausweis: r.chance(0.04 * (1.5 - m.skill)) ? '' : p.ausweis, legitimiert: true, durch: m.id, abweichungen: r.chance(0.08 * (1.3 - m.skill)) ? ['Geburtsdatum'] : [] };
      const giro = B.kontoEroeffnen(S, { kunde: p.id, produkt: 'giro' }).konto; if (giro) B.umsatz(S, giro, Math.round(Math.max(200, (p.netto || 800) * 0.6)), 'Kontowechselservice: Übertrag Restguthaben', 'extern');
      if (r.chance(0.35)) { const tg = B.kontoEroeffnen(S, { kunde: p.id, produkt: 'tagesgeld' }).konto; if (tg) B.umsatz(S, tg, r.int(3, 40) * 1000, 'Überweisung Referenzkonto', 'extern'); }
    }
  }
}
function monat(S) {
  // Zufriedenheit: Gehalt, Arbeitslast, Team-Klima
  const r = C.R(S);
  for (const m of MA(S).filter(m => m.eintritt <= S.zeit)) {
    const R = ROLLEN[m.rolle]; const pos = (m.gehalt - R.spanne[0]) / (R.spanne[1] - R.spanne[0]);
    m.zufrieden = Math.max(0, Math.min(100, m.zufrieden + (pos - 0.4) * 4 + (S.werte.team - 55) / 15 + r.int(-3, 2)));
    m.urlaub = Math.min(30, m.urlaub);
    if (m.zufrieden < 28 && !m.kuendigt && r.chance(0.5)) { m.kuendigt = K.zeitVon(K.iso(S.zeit + 32 * K.TAG).slice(0, 8) + '01') + 32 * K.TAG; C.mail(S, { von: m.id, betreff: 'Kündigung meines Arbeitsverhältnisses', text: `Sehr geehrter Herr Milovanovic,\n\nhiermit kündige ich mein Arbeitsverhältnis fristgerecht zum ${K.datum(m.kuendigt - K.TAG)}.\n\nIch bedanke mich für die Zusammenarbeit.\n\nMit freundlichen Grüßen\n${m.v} ${m.n}`, kat: 'Personal', wichtig: true }); C.wert(S, { team: -4 }, 'Kündigung ' + m.v + ' ' + m.n); }
    if (m.kuendigt && S.zeit >= m.kuendigt) { m.status = 'ausgeschieden'; C.log(S, `${m.v} ${m.n} hat die Bank verlassen.`); }
  }
  teamFlags(S);
}
function termin(S, d) {
  const m = d.ma && (S.welt.ma || []).find(x => x.id === d.ma);
  if (d.art === 'bewerbung') return bewerbungEingang(S, d);
  if (d.art === 'interview') { const b = P(S).bewerber.find(x => x.id === d.bew); if (b && b.status === 'eingeladen') require('./faelle.js').starte(S, 'interview', { bew: b.id }); return; }
  if (d.art === 'absageBewerber') { const b = P(S).bewerber.find(x => x.id === d.bew); const p = C.buerger(S, b.bid); C.mail(S, { von: 'b:' + p.id, betreff: 'Ihr Angebot', text: `Sehr geehrter Herr Milovanovic,\n\nvielen Dank für Ihr Angebot über ${d.gehalt.toLocaleString('de-DE')} €. Leider liegt das deutlich unter meiner Vorstellung von ${b.wunsch.toLocaleString('de-DE')} €, und ich habe ein besseres Angebot erhalten. Ich muss daher absagen.\n\nMit freundlichen Grüßen\n${p.v} ${p.n}`, kat: 'Personal' }); return; }
  if (!m) return;
  if (d.art === 'zusageBewerber') { C.mail(S, { von: 'b:' + m.bid, betreff: 'Zusage – ich freue mich!', text: `Sehr geehrter Herr Milovanovic,\n\nvielen Dank für Ihr Angebot. Ich sage sehr gern zu und beginne am ${K.datum(m.eintritt)}.\n\nMit freundlichen Grüßen\n${m.v} ${m.n}`, kat: 'Personal' }); return; }
  if (d.art === 'krank') { C.teams(S, { von: m.id, text: `Guten Morgen, ich bin leider krank und bleibe ${d.tage === 1 ? 'heute' : d.tage + ' Tage'} zu Hause. Die AU schicke ich über die Krankenkasse (eAU).` }); teamFlags(S); return; }
  if (d.art === 'ueberstunden') { C.teams(S, { von: m.id, text: `Kurze Info: Ich habe heute ${d.h} Überstunden gemacht, war viel los. Bitte für die Abrechnung notieren.` }); return; }
  if (d.art === 'urlaub') { if (!m.urlaubsantrag) require('./faelle.js').starte(S, 'urlaub', { ma: m.id, tage: d.tage }); return; }
}
// Urlaubsantrag per Teams (Fall mit Optionen)
const urlaubFall = {
  typ: 'urlaub', kat: 'personal',
  start(S, h, { ma, tage }) {
    const m = (S.welt.ma || []).find(x => x.id === ma); if (!m) return null; const ab = K.inDiensttagen(S.zeit, 10); m.urlaubsantrag = { tage, ab };
    const f = C.neuerFall(S, 'urlaub', `Urlaubsantrag ${m.v} ${m.n} (${tage} Tage)`, { ma }, 'personal'); h = h.mit(f);
    const { opt } = require('./faelle.js');
    h.inTagen(3, 9 * 60, 'stille');
    h.teams(m.id, `Herr Milovanovic, darf ich ab ${K.datum(ab)} ${tage} Tage Urlaub nehmen? Ich habe noch ${m.urlaub} Tage.${aktiv(S, m.rolle).length < 2 ? ' Ich weiß, ich bin allein in meinem Bereich – Sie müssten dann vertreten.' : ''}`, [opt('ja', 'Genehmigen', 'Ja, das passt. Schönen Urlaub!'), opt('nein', 'Ablehnen', 'Das passt gerade leider nicht, wir sind zu knapp besetzt.')]);
    return f;
  },
  optionen: {
    ja(S, f, h) { const m = (S.welt.ma || []).find(x => x.id === f.daten.ma); const u = m.urlaubsantrag; m.urlaubsantrag = null; m.urlaub -= u.tage; m.urlaubVon = u.ab; m.urlaubBis = K.inDiensttagen(u.ab, u.tage); m.zufrieden = Math.min(100, m.zufrieden + 3); h.teams(m.id, 'Super, danke! 🙂'); h.erledigt('Urlaub genehmigt'); },
    nein(S, f, h) { const m = (S.welt.ma || []).find(x => x.id === f.daten.ma); m.urlaubsantrag = null; m.zufrieden -= 7; h.teams(m.id, 'Okay … schade. Ich hatte schon etwas gebucht.'); h.erledigt('Urlaub abgelehnt'); },
  },
  schritte: { stille(S, f, h) { const m = (S.welt.ma || []).find(x => x.id === f.daten.ma); if (!m) return; m.urlaubsantrag = null; m.zufrieden -= 5; h.teams(m.id, 'Ich habe auf meinen Urlaubsantrag keine Antwort bekommen. Dann nehme ich das als Nein …'); h.eskaliert('Urlaubsantrag nicht beantwortet'); } },
};
function gehaltAendern(S, { ma, gehalt }) {
  const m = (S.welt.ma || []).find(x => x.id === ma); if (!m) return fehler('Mitarbeiter/in nicht gefunden.');
  gehalt = Math.round(+String(gehalt).replace(/\./g, '').replace(',', '.')); if (!(gehalt > 0)) return fehler('Gehalt angeben.');
  const diff = (gehalt - m.gehalt) / m.gehalt; m.zufrieden = Math.max(0, Math.min(100, m.zufrieden + diff * 150)); m.gehalt = gehalt;
  if (diff > 0) C.teams(S, { von: m.id, text: 'Vielen Dank für die Gehaltserhöhung! Das freut mich wirklich.' });
  return { ok: true, text: `Neues Gehalt ab nächster Abrechnung: ${gehalt.toLocaleString('de-DE')} €.` };
}
function kuendigen(S, { ma }) {
  const m = (S.welt.ma || []).find(x => x.id === ma); if (!m || m.kuendigt) return fehler('Nicht möglich.');
  const probezeit = S.zeit - m.eintritt < 180 * K.TAG;
  m.kuendigt = probezeit ? K.inDiensttagen(S.zeit, 10) : K.zeitVon(K.iso(S.zeit + 32 * K.TAG * 3).slice(0, 8) + '01');
  C.wert(S, { team: -5 }, 'Kündigung durch Arbeitgeber');
  return { ok: true, text: `Kündigung ausgesprochen${probezeit ? ' (Probezeit, 2 Wochen)' : ''}, letzter Arbeitstag ${K.datum(m.kuendigt - K.TAG)}.` };
}
function aktion(S, d) {
  switch (d.was) {
    case 'anzeige': return anzeige(S, d);
    case 'einladen': return einladen(S, d);
    case 'absagen': return absagen(S, d);
    case 'einstellen': return einstellen(S, d);
    case 'lohn': return lohnFreigeben(S, d);
    case 'gehalt': return gehaltAendern(S, d);
    case 'kuendigen': return kuendigen(S, d);
    case 'gesehen': { const b = P(S).bewerber.find(x => x.id === +d.id); if (b && b.status === 'neu') b.status = 'gesehen'; return { ok: true }; }
  }
  return fehler('Unbekannte Personalaktion.');
}

module.exports = { urlaubFall, ROLLEN, P, MA, aktiv, teamFlags, anzeige, einladen, einstellen, lohnlaufAnlegen, lohnFreigeben, tag, monat, termin, aktion, interviewFall, AG_ANTEIL };
