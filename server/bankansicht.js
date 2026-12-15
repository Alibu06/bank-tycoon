'use strict';
// Daten für BankOS, Acrobat und die Webseiten (ExtraNet, MVP, Handelsregister, Zinsvergleich).
const K = require('../sim/kalender.js');
const D = require('../sim/daten.js');
const C = require('../sim/kern.js');
const B = require('../sim/bank.js');
const M = require('../sim/markt.js');
const KR = require('../sim/kredit.js');
const BL = require('../sim/belege.js');
const AU = require('../sim/aufsicht.js');
const EI = require('../sim/eigen.js');
const FI = require('../sim/filiale.js');

const kname = (S, id) => { const p = C.buerger(S, id); if (!p) return '?'; if (p.typ === 'firma') return p.stamm && p.stamm.firma || p.firma; return p.stamm ? `${p.stamm.name}, ${p.stamm.vorname}` : `${p.n}, ${p.v}`; };

function lieferant(S, von) { const v = (require('../sim/eigen.js').VERTRAEGE || []).find(x => x.id === von); if (v) return v.partner; const n = C.person(S, 'x:' + von).name; const m = n.match(/\(([^,)]+)/); return m ? m[1] : n.split(' (')[0]; }
function cockpit(S) {
  const kz = B.kennzahlen(S); const b = B.B(S);
  const aufgaben = [];
  for (const a of KR.A(S).filter(a => a.status === 'in_pruefung')) aufgaben.push({ art: 'antrag', id: a.id, text: `Kreditantrag ${a.nr} ${kname(S, a.kunde)} (${(S.produkte[a.art] || {}).name}, ${a.betrag.toLocaleString('de-DE')} €)`, frist: K.datum(a.frist), dringend: a.frist - S.zeit < 2 * K.TAG });
  for (const k of b.kredite.filter(k => k.status === 'zugesagt')) aufgaben.push({ art: 'auszahlung', id: k.id, text: `Auszahlung Darlehen ${k.nr} ${kname(S, k.kunde)}${k.art === 'baufi' && !k.grundschuld ? ' (wartet auf Grundschuld)' : ''}`, dringend: S.zeit - k.beginn > 4 * K.TAG });
  for (const k of b.kredite.filter(k => k.rueckstand && B.kreditLaufend(k) && !k.inkasso)) aufgaben.push({ art: 'mahnung', id: k.id, text: `Rückstand Darlehen ${k.nr} ${kname(S, k.kunde)}: ${k.rueckstand} Rate(n), Mahnstufe ${k.mahnstufe}`, dringend: k.rueckstand >= 2 });
  for (const x of EI.E(S).rechnungen.filter(x => x.status === 'offen')) aufgaben.push({ art: 'rechnung', id: x.id, text: `Rechnung ${x.nr} ${lieferant(S, x.von)} ${x.betrag.toLocaleString('de-DE', { minimumFractionDigits: 2 })} €`, frist: K.datum(x.faellig), dringend: x.faellig - S.zeit < 2 * K.TAG });
  for (const m of AU.A(S).meldungen.filter(m => ['offen', 'rueckfrage'].includes(m.status))) aufgaben.push({ art: 'meldung', id: m.id, text: `${AU.NAME[m.art]} zum ${K.datum(K.zeitVon(m.stichtag))}${m.status === 'rueckfrage' ? ' – Rückfrage!' : ''}`, frist: K.datum(m.faellig), dringend: m.faellig - S.zeit < 2 * K.TAG || m.status === 'rueckfrage' });
  for (const f of S.faelle.filter(f => f.typ === 'erlaubnis' && f.status === 'offen')) aufgaben.push({ art: 'mvp', id: f.id, text: 'BaFin: Kapitalplanung im MVP-Portal nachreichen (Erlaubnisverfahren)', frist: '30.01.2026', dringend: false });
  for (const g of (S.gwg || []).filter(g => g.status === 'offen')) aufgaben.push({ art: 'gwg', id: g.id, text: `GwG: ${g.art} ${kname(S, g.kunde)} (${g.betrag.toLocaleString('de-DE')} €) – Herkunft dokumentieren`, dringend: true });
  const zz = require('../sim/ausbau.js').ziele(S); const ziele = zz.naechste ? { titel: `für Phase ${zz.phase + 1}: ${zz.naechste}`, liste: zz.ziele } : null;
  return { kz, leitzins: S.markt.leitzins, kapital: S.markt.kapital, zuege: S.markt.zuege.slice(-6).reverse().map(z => ({ ...z, datum: K.datum(z.z) })), aufgaben, monate: b.monate.slice(-12).map(m => ({ iso: m.iso, ergebnis: m.kz.ergebnis, aktiva: m.kz.aktiva, quote: m.kz.quote, guv: m.guv })), guvLfd: b.guv, guvJahr: b.guvJahr, werte: S.werte, phase: S.phase, ziele, ruf: S.markt.ruf };
}
function kunden(S, q = '') {
  q = String(q).toLowerCase();
  return S.buerger.filter(p => p.stamm && (!p.beziehung || q)).filter(p => !q || kname(S, p.id).toLowerCase().includes(q) || String(p.stamm.nr).includes(q) || B.kontenVon(S, p.id).some(k => String(k.nr).includes(q))).slice(-400).reverse().map(p => ({ id: p.id, nr: p.stamm.nr, name: kname(S, p.id), ort: `${p.stamm.plz} ${p.stamm.ort}`, firma: p.typ === 'firma', legit: p.stamm.legitimiert, gekuendigt: !!p.beziehung, seit: K.datum(p.stamm.angelegt), konten: B.kontenVon(S, p.id).length, saldo: B.kontenVon(S, p.id).reduce((a, k) => a + k.saldo, 0), kredite: B.B(S).kredite.filter(k => k.kunde === p.id && B.kreditLaufend(k)).length }));
}
function kunde(S, id) {
  const p = C.buerger(S, id); if (!p) return { fehler: 'Nicht gefunden' };
  const BH = require('../sim/behoerden.js'); const konten = B.B(S).konten.filter(k => k.kunde === p.id).map(k => ({ ...k, verfuegbar: BH.verfuegbar(k), sperrenListe: (k.sperren || []).map(s => ({ ...s, name: BH.SPERRARTEN[s.art], seitText: K.datum(s.seit) })), name: S.produkte[k.produkt].name, umsaetze: k.umsaetze.slice(-25).reverse().map(u => ({ ...u, datum: K.datum(u.z) })), eroeffnetText: K.datum(k.eroeffnet), faelligText: k.faellig ? K.datum(k.faellig) : null, zv: require('../sim/zahlungsverkehr.js').ansicht(S, k), karten: require('../sim/karten.js').ansicht(S, k) }));
  const kredite = B.B(S).kredite.filter(k => k.kunde === p.id).map(k => kreditZeile(S, k));
  const belege = BL.L(S).filter(b => b.kunde === p.id || (p.partnerId && b.kunde === p.partnerId)).map(b => ({ id: b.id, art: b.art, titel: b.titel, datum: K.datum(b.z) }));
  const antraege = KR.A(S).filter(a => a.kunde === p.id).map(a => ({ id: a.id, nr: a.nr, art: a.art, betrag: a.betrag, status: a.status }));
  const besuch = FI.F(S).aktuell && FI.besuch(S, FI.F(S).aktuell).bid === p.id;
  const vg = FI.F(S).liste.slice().reverse().find(v => v.bid === p.id && ['kredit', 'baufi', 'firma'].includes(v.typ)); const wunschArt = vg ? ({ kredit: 'raten', baufi: 'baufi', firma: 'firma' })[vg.typ] : (p.typ === 'firma' ? 'firma' : 'raten');
  const akte = kundenAkte(S, p, konten, kredite);
  return { ...akte, id: p.id, typ: p.typ, stamm: p.stamm ? { ...p.stamm, seit: K.datum(p.stamm.angelegt) } : null, verstorben: p.verstorben ? K.datum(p.verstorben) : null, beziehung: p.beziehung ? { art: p.beziehung.art, status: p.beziehung.status, wirksam: K.datum(p.beziehung.wirksam), beleg: p.beziehung.beleg, sperre: !!p.keineNeuaufnahme } : null, anzeige: kname(S, p.id), konten, kredite, belege, antraege, besuch, wunschArt, gwg: (S.gwg || []).filter(g => g.kunde === p.id) };
}
// Kundenakte: Profil aus Gesprächen, offene Vorgänge, Hinweise, Kontakthistorie
const TYPNAME = { konto: 'Girokonto', anlage: 'Geldanlage', kredit: 'Privatkredit', baufi: 'Baufinanzierung', firma: 'Firmenfinanzierung', service: 'Service' };
function kundenAkte(S, p, konten, kredite) {
  const key = 'b:' + p.id; const besuche = FI.F(S).liste.filter(v => v.bid === p.id);
  const fakt = k => { for (const v of besuche.slice().reverse()) { const f = v.fakten[k]; if (f && f.bekannt) return f.text; } return null; };
  const profil = { beruf: fakt('beruf'), netto: fakt('einkommen'), familie: fakt('familie'), wohnen: fakt('wohnen'), kontakt: fakt('kontakt') };
  const aus = BL.L(S).filter(b => b.kunde === p.id && b.art === 'ausweis').pop();
  const legit = aus ? { beleg: aus.id, nr: aus.inhalt && aus.inhalt.nr, gueltig: aus.inhalt && aus.inhalt.gueltig, adresse: aus.inhalt && aus.inhalt.adresse, inhalt: aus.inhalt, abgelaufen: !!aus.abgelaufen, datum: K.datum(aus.z) } : null;
  const vorgaenge = []; const hinweise = [];
  for (const k of konten) {
    const zv = k.zv; if (zv) {
      const w = zv.wechsel; if (w && !['fertig', 'gescheitert'].includes(w.status)) { const n = w.liste.length, e = w.liste.filter(x => x.erledigt || x.weg).length; vorgaenge.push({ titel: 'Kontowechsel', text: `von ${w.bankName}${n ? ` · Liste da, ${e} von ${n} umgesetzt` : ' · ' + w.status}`, st: w.status === 'erfasst' ? 'r' : 'o', stText: w.status === 'erfasst' ? `anfragen bis ${w.fristAnf}` : w.fristUmsetzung ? 'Frist ' + w.fristUmsetzung.slice(0, 6) : w.status, konto: k.id }); if (w.status === 'erfasst') hinweise.push({ w: 1, text: `Kontowechsel: Anfrage an die ${w.bankName} bis ${w.fristAnf} stellen` }); }
      for (const a of zv.anliegen) { vorgaenge.push({ titel: a.titel, text: `${a.text ? a.text.slice(0, 90) : ''} (${a.kanal === 'mail' ? 'Mail' : 'Filiale'} vom ${a.datum})`, st: 'r', stText: 'offen', konto: k.id }); hinweise.push({ w: 1, text: a.titel + ': ' + (a.text || '').slice(0, 80) }); }
    }
    for (const c of k.karten || []) if (['beantragt', 'bestellt'].includes(c.status)) vorgaenge.push({ titel: c.stufeName, text: c.status === 'beantragt' ? 'beantragt, PAYONE prüft' : `bestellt, kommt ca. ${c.ankunftText || ''}`, st: 'n', stText: 'wartet', konto: k.id });
    if (k.faellig && k.faellig - S.zeit < 60 * K.TAG && k.faellig > S.zeit) hinweise.push({ w: 0, text: `${k.name} wird am ${k.faelligText} fällig – Anschlussangebot machen` });
    if (k.sperrenListe && k.sperrenListe.length) hinweise.push({ w: 1, text: `Konto ${k.nr}: ${k.sperrenListe.map(x => x.name).join(', ')}` });
    if (k.produkt === 'giro' && k.saldo < -(k.dispo || 0)) hinweise.push({ w: 1, text: `Girokonto überzogen: ${k.saldo.toLocaleString('de-DE', { minimumFractionDigits: 2 })} €` });
  }
  for (const a of KR.A(S).filter(a => a.kunde === p.id && a.status === 'in_pruefung')) vorgaenge.push({ titel: 'Kreditantrag ' + a.nr, text: `${(S.produkte[a.art] || {}).name || a.art}, ${a.betrag.toLocaleString('de-DE')} €`, st: 'o', stText: 'bis ' + K.datum(a.frist), antrag: a.id });
  for (const k of kredite) if (k.rueckstand) hinweise.push({ w: 1, text: `Darlehen ${k.nr}: ${k.rueckstand} Rate(n) im Rückstand, Mahnstufe ${k.mahnstufe}` });
  if (p.stamm && !p.stamm.tel && !p.stamm.mail) hinweise.push({ w: 1, text: 'Keine Telefonnummer und keine E-Mail hinterlegt – beim nächsten Kontakt erfragen' });
  else if (p.stamm && !p.stamm.mail) hinweise.push({ w: 0, text: 'Keine E-Mail-Adresse hinterlegt' });
  if (legit && legit.abgelaufen) hinweise.push({ w: 1, text: 'Ausweis abgelaufen – neue Legitimation nötig' });
  const gm = String(p.geb || '').match(/^(\d\d)\.(\d\d)\./); if (gm) { const j = K.jahr(S.zeit); for (const jj of [j, j + 1]) { const z = K.zeitVon(`${jj}-${gm[2]}-${gm[1]}`); const t = Math.ceil((z - K.tagBeginn(S.zeit)) / K.TAG); if (t >= 0 && t <= 14) { hinweise.push({ w: 0, text: t === 0 ? 'Hat heute Geburtstag' : `Geburtstag in ${t} Tag${t === 1 ? '' : 'en'}` }); break; } } }
  const hist = [];
  for (const m of S.mails) { if (m.z > S.zeit) continue; if (m.von === key) hist.push({ z: m.z, art: 'Mail', text: `„${m.betreff}“`, mail: m.id }); else if (m.von === 'MIL' && m.an === key) hist.push({ z: m.z, art: 'Mail an Kunde', text: `„${m.betreff}“`, mail: m.id }); }
  for (const v of besuche) { if (v.status === 'wartet' || v.status === 'gegangen' && !v.dialog.length) continue; hist.push({ z: v.z, art: v.kanal === 'mail' ? 'Anfrage' : v.status === 'gegangen' ? 'Filiale (gegangen)' : 'Filiale', text: `${TYPNAME[v.typ] || v.typ}${v.fakten.anliegen && v.fakten.anliegen.bekannt ? ': ' + v.fakten.anliegen.text.slice(0, 90) : ''}` }); }
  for (const a of KR.A(S).filter(a => a.kunde === p.id)) hist.push({ z: a.z, art: 'Kreditakte', text: `Antrag ${a.nr} über ${a.betrag.toLocaleString('de-DE')} € angelegt (${a.status.replace('_', ' ')})`, antrag: a.id });
  for (const k of konten) hist.push({ z: k.eroeffnet, art: 'Konto', text: `${k.name} ${k.nr} eröffnet` });
  for (const n of p.notizen || []) hist.push({ z: n.z, art: n.auto ? 'System' : 'Notiz', text: n.text });
  for (const a of S.anrufe || []) if (a.von === key) hist.push({ z: a.z, art: a.ausgehend ? 'Anruf (ausgehend)' : 'Anruf', text: (a.dialog[0] && a.dialog[0].text || '').slice(0, 80) });
  hist.sort((a, b) => b.z - a.z);
  return { profil, legit, vorgaenge, hinweise, historie: hist.slice(0, 40).map(h => ({ ...h, datum: K.datum(h.z), uhr: K.uhr(h.z) })), alter: p.alter, geschlecht: p.g };
}
function kreditZeile(S, k) { return { id: k.id, nr: k.nr, kunde: k.kunde, kundeName: kname(S, k.kunde), art: k.art, artName: (S.produkte[k.art] || {}).name, betrag: k.betrag, rest: k.rest, zins: k.zins, lz: k.lz, rate: k.rate, rating: k.rating, status: k.status, rueckstand: k.rueckstand, rueckBetrag: k.rueckBetrag, mahnstufe: k.mahnstufe, grund: k.grundBekannt ? KR.GRUENDE[k.grund] : null, ratenpause: k.ratenpause || 0, ratenpauseGenutzt: !!k.ratenpauseGenutzt, gestreckt: !!k.gestreckt, inkasso: !!k.inkasso, grundschuld: k.grundschuld, ewb: k.ewb, beginn: K.datum(k.beginn), sicherheit: k.sicherheit, filiale: k.filiale }; }
function bestand(S) { return B.B(S).kredite.filter(k => k.status !== 'abgeschrieben' || S.zeit - k.ende < 90 * K.TAG).slice(-500).reverse().map(k => kreditZeile(S, k)); }
function antraege(S) { return KR.A(S).slice(-200).reverse().map(a => ({ id: a.id, nr: a.nr, kunde: kname(S, a.kunde), art: a.art, artName: S.produkte[a.art].name, betrag: a.betrag, lz: a.lz, status: a.status, datum: K.datum(a.z), frist: K.datum(a.frist), offen: a.status === 'in_pruefung' })); }
function treasury(S) { const b = B.B(S); const kz = B.kennzahlen(S); return { kz, anleihen: b.anleihen.map(a => ({ ...a, faelligText: K.datum(a.faellig) })), refi: b.refi.map(x => ({ ...x, faelligText: K.datum(x.faellig) })), rendite: [1, 2, 5, 10].map(j => [j, M.bundRendite(S, j)]), leitzins: S.markt.leitzins, refiZins: Math.round((S.markt.leitzins + 0.35) * 100) / 100, kasse: b.kasse }; }
function meldewesen(S) { const b = B.B(S); const kz = B.kennzahlen(S); return { aktuell: { bilanz: B.bilanz(S, kz), kz, datum: K.datum(S.zeit) }, stichtage: b.monate.slice(-14).reverse().map(m => ({ iso: m.iso, datum: K.datum(K.zeitVon(m.iso)), bilanz: m.bilanz, kz: m.kz, guv: m.guv })), jahre: b.jahre, guvArten: B.GUV_ARTEN, journal: (b.journal || []).slice(-60).reverse().map(j => ({ ...j, datum: K.datum(j.z) })) }; }
function produkte(S) { return { produkte: Object.entries(S.produkte).map(([id, p]) => ({ id, ...p, bester: ['giro'].includes(id) ? Math.min(...Object.values(S.markt.konk).map(k => k.gebuehr)) : M.bester(S, id), vorsprung: Math.round(M.vorsprung(S, id) * 100) / 100 })), konkurrenz: D.KONKURRENZ.map(k => ({ id: k.id, name: k.name, werte: Object.fromEntries(['tagesgeld', 'festgeld12', 'festgeld36', 'raten', 'baufi', 'firma', 'kontokorrent'].map(p => [p, M.konkurrenzZins(S, k.id, p)])), gebuehr: S.markt.konk[k.id].gebuehr })) }; }

function bankos(S, q = {}) {
  const out = { heute: K.datum(S.zeit), uhr: K.uhr(S.zeit), bereich: q.bereich || 'start', besuch: null, phase: S.phase, vierAugen: !!(S.team && S.team.vierAugen) };
  const f = FI.F(S); if (f.aktuell) { const v = FI.besuch(S, f.aktuell); const p = C.buerger(S, v.bid); out.besuch = { id: v.id, bid: v.bid, name: (v.fragen.includes('person') || p.kunde) ? (p.typ === 'firma' ? p.firma : `${p.v} ${p.n}`) : 'Kunde am Beratungsplatz', stamm: !!p.stamm, typ: v.typ, firma: p.typ === 'firma' }; }
  switch (out.bereich) {
    case 'start': out.cockpit = cockpit(S); break;
    case 'kunden': out.kunden = kunden(S, q.q); if (q.id) out.kunde = kunde(S, +q.id);
      out.produktListe = Object.entries(S.produkte).filter(([, p]) => p.art === 'einlage').map(([id, p]) => ({ id, name: p.name, zins: p.zins, gebuehr: p.gebuehr || 0, dispo: p.dispo || 0, lz: p.lz || 0, konk: id === 'giro' ? null : M.bester(S, id) }));
      out.konkGiro = D.KONKURRENZ.map(k => ({ name: k.name, gebuehr: S.markt.konk[k.id].gebuehr })); out.minDatum = K.datum(require('../sim/zahlungsverkehr.js').minDatum ? require('../sim/zahlungsverkehr.js').minDatum(S) : S.zeit + 18 * K.TAG); out.visa = require('../sim/karten.js').VISA; break;
    case 'kasse': out.kasse = B.B(S).kasse; out.letzte = B.B(S).konten.flatMap(k => k.umsaetze.filter(u => /Bar/.test(u.text)).map(u => ({ ...u, konto: k.nr, name: kname(S, k.kunde), datum: K.datum(u.z), uhr: K.uhr(u.z) }))).sort((a, b) => b.z - a.z).slice(0, 30); out.prosegur = S.termine.filter(t => t.typ === 'kunde' && t.daten.art === 'prosegur').map(t => ({ datum: K.datum(t.z), betrag: t.daten.betrag, richtung: t.daten.richtung })); break;
    case 'kredit': out.antraege = antraege(S); if (q.id) out.akte = KR.ansicht(S, +q.id); break;
    case 'bestand': out.bestand = bestand(S); break;
    case 'treasury': out.treasury = treasury(S); break;
    case 'meldewesen': out.meldewesen = meldewesen(S); break;
    case 'eigen': out.eigen = EI.ansicht(S); break;
    case 'produkte': out.produkte = produkte(S); out.produkte.markt = { leitzins: S.markt.leitzins, kapital: S.markt.kapital }; break;
    case 'gwg': out.gwg = (S.gwg || []).slice().reverse().map(g => ({ ...g, name: kname(S, g.kunde), datum: K.datum(g.z) })); out.gwgHinweis = (S.konzern && S.konzern.aml && !(S.team && S.team.gwb) && out.gwg.filter(g => g.status === 'offen').length > 5) ? 'Das Monitoring meldet jeden Monat neue Alarme. Eine/n Geldwäschebeauftragte/n (Personal › Stellenanzeige) bewertet sie vor und schließt Fehlalarme selbst.' : ''; break;
    default: { const extra = require('../sim/ausbau.js').ansicht; if (extra) out.ausbau = extra(S, out.bereich, q); }
  }
  return out;
}
function signatur(S) {
  const b = B.B(S); const f = FI.F(S);
  const zz = S.zv || { wechsel: [], anliegen: [] }; return [b.konten.length, b.konten.reduce((a, k) => a + (k.umsaetze.length ? k.umsaetze[k.umsaetze.length - 1].id || 1 : 0), 0) % 99991, zz.wechsel.map(w => w.status[0] + w.liste.filter(x => x.erledigt || x.weg).length).join(''), zz.anliegen.filter(a => a.status === 'offen').length, b.kredite.length, b.kredite.reduce((a, k) => a + k.rueckstand + (k.status === 'laufend' ? 1 : 0), 0), KR.A(S).map(a => a.status[0] + (a.schufa ? 's' : '') + (a.notizen.length)).join(''), BL.L(S).length, EI.E(S).rechnungen.map(x => x.status[0]).join('').slice(-80), AU.A(S).meldungen.map(m => m.status[0]).join('').slice(-30), Math.round(b.kasse), f.aktuell || 0, S.buerger.filter(p => p.stamm).length, (S.gwg || []).length, S.phase, b.monate.length, Math.floor(K.minDesTages(S.zeit) / 30)].join(':');
}
function beleg(S, id) {
  const b = BL.beleg(S, id); if (!b) return { fehler: 'Beleg nicht gefunden' };
  return { ...b, datum: K.datum(b.z), uhr: K.uhr(b.z), kundeName: kname(S, b.kunde) };
}
function rechnungBeleg(S, id) { const x = EI.E(S).rechnungen.find(r => r.id === +id); if (!x) return { fehler: 'nicht gefunden' }; const p = C.person(S, 'x:' + x.von); return { art: 'rechnung', titel: `Rechnung ${x.nr}`, inhalt: { ...x, datumText: K.datum(x.datum), faelligText: K.datum(x.faellig), absender: lieferant(S, x.von), absMail: p.mail, empf: D.BANK }, meta: { producer: 'Rechnungsprogramm des Lieferanten' }, datum: K.datum(x.datum) }; }

// ---------- Webseiten
function extranet(S) { return { meldungen: AU.A(S).meldungen.slice().reverse().map(m => ({ id: m.id, art: m.art, name: AU.NAME[m.art], stichtag: K.datum(K.zeitVon(m.stichtag)), faellig: K.datum(m.faellig), status: m.status, versuche: m.versuche, eingereicht: m.eingereicht ? K.datum(m.eingereicht) + ' ' + K.uhr(m.eingereicht) : null, felder: AU.FELDER[m.art], werte: m.werte || null, ueberfaellig: S.zeit > m.faellig && m.status !== 'angenommen' })), institut: D.BANK }; }
function mvp(S) { const a = AU.A(S); const kz = B.kennzahlen(S); return { kp: a.mvp.kapitalplanung, jahr: K.jahr(S.zeit), offen: S.faelle.some(f => f.typ === 'erlaubnis' && f.status === 'offen'), kz: { kernkapital: kz.kernkapital, rwa: kz.rwa }, institut: D.BANK, frist: '30.01.2026', anzeigen: (S.ausbauAnzeigen || []) }; }
function vergleich(S) { return { produkte: ['tagesgeld', 'festgeld12', 'festgeld36', 'raten', 'baufi'].map(p => ({ id: p, name: { tagesgeld: 'Tagesgeld', festgeld12: 'Festgeld 12 Monate', festgeld36: 'Festgeld 3 Jahre', raten: 'Ratenkredit 10.000 €, 60 Monate', baufi: 'Baufinanzierung 10 Jahre fest, 80 % Beleihung' }[p], kredit: ['raten', 'baufi'].includes(p), banken: [...D.KONKURRENZ.map(k => ({ name: k.name, zins: M.konkurrenzZins(S, k.id, p) })), { name: 'MKB Milovanovic Kreditbank', zins: S.produkte[p].zins, mkb: true }, { name: 'Online-Direktbanken (Ø)', zins: Math.round((M.basis(S, p) + (['raten', 'baufi'].includes(p) ? 0.15 : -0.05)) * 100) / 100 }].sort((a, b) => ['raten', 'baufi'].includes(p) ? a.zins - b.zins : b.zins - a.zins) })), datum: K.datum(S.zeit), leitzins: S.markt.leitzins }; }

module.exports = { kunden, bankos, signatur, beleg, rechnungBeleg, extranet, mvp, vergleich, kname, cockpit };
