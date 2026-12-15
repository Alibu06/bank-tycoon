'use strict';
// Zahlungsverkehr auf Girokonten: Gehaltseingang, Daueraufträge, SEPA-Lastschriften mit Mandat, Kartenzahlungen.
// Kontowechselhilfe nach §§ 20 ff. ZKG (Ermächtigung, Anfrage bei der alten Bank, Liste, Umsetzung, Wechseldatum),
// Lastschriftrückgabe (8 Wochen ohne Begründung, 13 Monate bei fehlendem Mandat), Gläubigersperre, Daueraufträge ändern,
// Kontoauszüge, Rückruf. Kunden kommen mit solchen Anliegen in die Filiale oder schreiben eine Mail.
const K = require('./kalender.js');
const C = require('./kern.js');
const B = require('./bank.js');
const D = require('./daten.js');
const BL = require('./belege.js');

const fehler = t => ({ fehler: t });
const r2 = x => Math.round(x * 100) / 100;
const eur = x => (+x).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
const GT = (z, n) => K.inDiensttagen(z, n);
const tagImMonat = z => +K.iso(z).slice(8, 10);
const letzterTag = z => { const d = K.dateOf(z); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); };
const normIban = s => String(s || '').replace(/\s+/g, '').toUpperCase();
const ibanFormat = s => normIban(s).replace(/(.{4})/g, '$1 ').trim();
function ibanOk(s) { const i = normIban(s); if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(i)) return false; const n = (i.slice(4) + i.slice(0, 4)).replace(/[A-Z]/g, c => String(c.charCodeAt(0) - 55)); let m = 0; for (const ch of n) m = (m * 10 + +ch) % 97; return m === 1; }
function ibanAus(blz, kto) { const bban = blz + String(kto).padStart(10, '0'); const n = BigInt(bban + '131400'); return ibanFormat(`DE${String(98n - n % 97n).padStart(2, '0')}${bban}`); }
const aktBesuch = (S, bid) => { const FI = require('./filiale.js'); const f = FI.F(S); const v = f.aktuell && FI.besuch(S, f.aktuell); return v && v.bid === +bid ? v : null; };
const Z = S => S.zv || (S.zv = { wechsel: [], anliegen: [] });

// ---------- Die bisherige Bank und das „Leben“ auf dem Konto
const BLZ = { ksk: '37050299', vrbank: '38060186', deutsche: '38070724', targo: '30020900' };
function alt(S, p) {
  if (p.alt) return p.alt;
  const r = C.R(S); const bank = D.KONKURRENZ.find(k => k.id === p.hausbank) || D.KONKURRENZ[0];
  p.alt = { bank: bank.id, name: bank.name, iban: ibanAus(BLZ[bank.id] || '37050299', r.int(100000000, 999999999)) };
  return p.alt;
}
const ci = (r, n) => `DE${r.int(10, 99)}ZZZ0000${String(n).padStart(7, '0')}`;
const mref = r => `${r.pick(['MR', 'KD', 'VN', 'M-'])}${r.int(100000, 999999)}${r.int(1000, 9999)}`;
const VERMIETER = ['Siegburger Grundbesitz GmbH', 'GWG Rhein-Sieg eG', 'Vonovia SE', 'Hausverwaltung Heinen & Söhne', 'Dr. Thomas Brück', 'LEG Wohnen NRW GmbH'];
function profil(S, p) {
  if (p.zvProfil) return p.zvProfil;
  const r = C.R(S); const l = []; let n = 0; const id = () => 'z' + (++n);
  const ein = p.netto ? [{ id: id(), art: 'ein', name: p.brutto ? p.ag : 'Deutsche Rentenversicherung Bund', iban: ibanAus(r.pick(['37040044', '30070010', '50010517']), r.int(1e8, 9e8)), betrag: Math.round(p.netto), tag: p.brutto ? 28 : 30, zweck: p.brutto ? 'Lohn/Gehalt' : 'Rente' }] : [];
  if (p.haushalt > 2 && r.chance(0.6)) ein.push({ id: id(), art: 'ein', name: 'Bundesagentur für Arbeit – Familienkasse', iban: 'DE24 7600 0000 0076 0016 07', betrag: 255 * Math.min(2, p.haushalt - 2), tag: r.int(5, 20), zweck: 'Kindergeld' });
  l.push(...ein);
  if (p.miete) l.push({ id: id(), art: 'da', name: r.pick(VERMIETER), iban: ibanAus(r.pick(['37050299', '38060186', '37040044']), r.int(1e8, 9e8)), betrag: Math.round(p.miete), tag: 1, zweck: `Miete ${p.strasse}` });
  if (r.chance(0.4)) l.push({ id: id(), art: 'da', name: 'LBS Westdeutsche Landesbausparkasse', iban: 'DE51 4005 0000 0000 0333 33', betrag: r.pick([40, 50, 75, 100]), tag: 15, zweck: `Bausparvertrag ${r.int(10000000, 99999999)}` });
  const ls = (name, betrag, tag, extra = {}) => l.push({ id: id(), art: 'ls', name, ci: ci(r, r.int(1, 9999999)), mref: mref(r), betrag: r2(betrag), tag, rhythmus: 'monat', ...extra });
  ls(r.pick(['rhenag Rheinische Energie AG', 'RheinEnergie AG', 'Stadtwerke Troisdorf GmbH', 'E.ON Energie Deutschland GmbH']), r.int(55, 145), r.int(2, 10), { typ: 'strom' });
  ls(r.pick(['Telekom Deutschland GmbH', 'Vodafone GmbH', '1&1 Telecom GmbH']), r.pick([34.95, 39.95, 44.95, 49.95, 54.95]), r.int(5, 20), { typ: 'telefon' });
  ls('ARD ZDF Deutschlandradio Beitragsservice', 55.08, 15, { rhythmus: 'quartal', monate: [2, 5, 8, 11], typ: 'rundfunk' });
  if (r.chance(0.6)) ls(r.pick(['HUK-COBURG Allgemeine Versicherung AG', 'Allianz Versicherungs-AG', 'DEVK Allgemeine Versicherungs-AG']), r.int(32, 95), 1, { typ: 'kfz' });
  if (r.chance(0.7)) ls(r.pick(['Haftpflichtkasse VVaG', 'ERGO Versicherung AG']), r.int(55, 120), 1, { rhythmus: 'jahr', monate: [r.int(1, 12)], typ: 'haftpflicht' });
  if (r.chance(0.45)) ls(r.pick(['FitX Deutschland GmbH', 'McFIT GmbH', 'clever fit GmbH']), r.pick([24.99, 29.99, 19.9]), 1, { typ: 'fitness' });
  if (r.chance(0.3)) ls('Sky Deutschland Fernsehen GmbH & Co. KG', r.pick([20, 25, 30]), 1, { typ: 'sky' });
  if (r.chance(0.2)) ls('Kölner Stadt-Anzeiger Medien GmbH', 39.9, 3, { typ: 'zeitung' });
  if (r.chance(0.5)) ls('AMAZON PAYMENTS EUROPE S.C.A.', r.int(15, 60), r.int(3, 26), { typ: 'amazon', schwankt: true });
  if (p.schulden) ls(r.pick(['TARGOBANK AG', 'CONSORS FINANZ', 'Santander Consumer Bank AG']), p.schulden, r.int(1, 3), { typ: 'darlehen' });
  // Eine Lastschrift ist gekündigt: die soll nicht mit umziehen (das sagt die Person bei der Unterschrift)
  const kb = l.filter(x => ['fitness', 'sky', 'zeitung'].includes(x.typ)); if (kb.length && r.chance(0.75)) r.pick(kb).gekuendigt = true;
  p.zvProfil = l; return l;
}
const faelligIm = (x, z) => !x.rhythmus || x.rhythmus === 'monat' || (x.monate || []).includes(K.monat(z));

// ---------- Kontowechselhilfe (§§ 20 ff. ZKG)
const W = (S, id) => Z(S).wechsel.find(w => w.id === +id);
const wechselVon = (S, konto) => Z(S).wechsel.filter(w => w.konto === +konto).pop();
function parseDatum(t) { const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(String(t || '').trim()); return m ? K.zeitVon(`${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`) : null; }
function erfassen(S, { konto, iban, datum, da = true, zahler = true, gl = true, saldo = true }) {
  const k = B.konto(S, konto); if (!k || k.produkt !== 'giro' || k.status !== 'aktiv') return fehler('Die Kontowechselhilfe gibt es nur für ein aktives Girokonto.');
  const p = C.buerger(S, k.kunde); if (p.typ === 'firma') return fehler('Die Kontowechselhilfe nach ZKG gilt nur für Verbraucher.');
  const w0 = wechselVon(S, k.id); if (w0 && !['gescheitert', 'fertig'].includes(w0.status)) return fehler('Für dieses Konto läuft schon ein Kontowechsel.');
  const v = aktBesuch(S, k.kunde); if (!v) return fehler('Die Ermächtigung muss die Kundin/der Kunde selbst unterschreiben: nur am Beratungsplatz möglich.');
  if (!ibanOk(iban)) return fehler('IBAN des bisherigen Kontos ist ungültig (Prüfziffer stimmt nicht).');
  const z = parseDatum(datum); if (z == null) return fehler('Wechseldatum im Format TT.MM.JJJJ angeben.');
  const min = GT(S.zeit, 12); if (z < min) return fehler(`Wechseldatum frühestens ${K.datum(min)}: 2 Geschäftstage Anfrage, 5 für die bisherige Bank, 5 für die Umsetzung (§§ 21, 22 ZKG).`);
  if (!K.istDiensttag(z)) return fehler('Das Wechseldatum muss ein Geschäftstag sein.');
  if (z > S.zeit + 120 * K.TAG) return fehler('Wechseldatum liegt zu weit in der Zukunft.');
  const a = alt(S, p); const l = profil(S, p);
  const w = { id: C.nid(S), bid: p.id, konto: k.id, bank: a.bank, bankName: a.name, ibanAlt: ibanFormat(iban), datum: z, erfasst: S.zeit, fristAnf: GT(S.zeit, 2) + 17 * 60, status: 'erfasst', opt: { da: !!da, zahler: !!zahler, gl: !!gl, saldo: !!saldo }, liste: [], log: [{ z: S.zeit, text: 'Ermächtigung unterschrieben' }] };
  Z(S).wechsel.push(w);
  const gek = l.find(x => x.gekuendigt);
  const beleg = BL.amtlich(S, p.id, `Kontowechselhilfe – Ermächtigung ${p.v} ${p.n}`, { behoerde: 'Milovanovic Kreditbank AG', adresse: 'Kaiserstraße 12 · 53721 Siegburg', kopfRechts: [`Konto ${k.nr}`, `Kunde ${p.stamm ? p.stamm.nr : ''}`], titel: 'Ermächtigung zur Kontowechselhilfe (§ 20 ZKG)', absaetze: [`Kontoinhaber/in: ${p.v} ${p.n}, ${p.strasse}, ${p.plz} ${p.ort}`, `Bisheriges Konto: ${a.name}, IBAN ${w.ibanAlt}`, `Neues Konto: Milovanovic Kreditbank AG, IBAN ${k.iban}`, `Gewünschtes Wechseldatum: ${K.datum(z)}`, '# Ich ermächtige die MKB und die bisherige Bank,', `| ${w.opt.da ? '☒' : '☐'} Daueraufträge zu übermitteln und ab dem Wechseldatum auf dem neuen Konto einzurichten`, `| ${w.opt.gl ? '☒' : '☐'} Lastschriftgläubiger über die neue Kontoverbindung zu informieren`, `| ${w.opt.zahler ? '☒' : '☐'} Zahler wiederkehrender Überweisungen (z. B. Arbeitgeber) zu informieren`, `| ${w.opt.saldo ? '☒' : '☐'} das bisherige Konto zum Wechseldatum zu schließen und das Restguthaben zu übertragen`, 'Die bisherige Bank übermittelt die Liste der Daueraufträge, Lastschriftmandate und eingehenden Überweisungen der letzten 13 Monate innerhalb von fünf Geschäftstagen (§ 21 Abs. 3 ZKG).'], ort: `Siegburg, ${K.datum(S.zeit)}`, unterschrift: `${p.v[0]}. ${p.n}`, zeichnung: `${p.v} ${p.n}`, fuss: 'Milovanovic Kreditbank AG · Vorstand: Aleksandar Milovanovic · HRB 17702, AG Siegburg' }, { producer: 'BankOS Formularserver', creator: 'BankOS' });
  w.beleg = beleg.id;
  v.dialog.push({ von: v.bid, text: `So, unterschrieben.${gek ? ` Ach, eins noch: ${kurzName(gek.name)} habe ich gekündigt, die Lastschrift bitte nicht mit umziehen.` : ''} Und dann muss ich mich um nichts mehr kümmern?` });
  v.offen = 'wechsel_fertig'; v.offenBank = a.name;
  if (gek) w.hinweis = `${kurzName(gek.name)} gekündigt, nicht übernehmen`;
  if (v.wunsch && v.wunsch.wechsel) v.erledigt = true;
  C.um(S, z + 7 * 60, 'zv', { art: 'wechseltag', id: w.id });
  C.um(S, GT(S.zeit, 4) + 9 * 60, 'zv', { art: 'anfrageMahnen', id: w.id });
  return { ok: true, id: w.id, beleg: beleg.id };
}
const kurzName = n => String(n).replace(/ (GmbH.*|AG|SE|S\.C\.A\.|KG|eG|VVaG|Deutschland.*)$/, '').replace(/ Fernsehen$/, '');
function anfordern(S, { id }) {
  const w = W(S, id); if (!w) return fehler('Kontowechsel nicht gefunden.');
  if (!['erfasst', 'abgelehnt'].includes(w.status)) return fehler('Die Informationen sind schon angefordert.');
  const r = C.R(S); w.status = 'angefordert'; w.angefordert = S.zeit; if (S.zeit > w.fristAnf) w.spaet = true;
  w.log.push({ z: S.zeit, text: `Informationen bei ${w.bankName} angefordert${w.spaet ? ' (Frist von 2 Geschäftstagen überschritten)' : ''}` });
  if (w.spaet) C.wert(S, { aufsicht: -0.2 }, 'Kontowechselhilfe: Anfrage zu spät (§ 21 ZKG)');
  C.um(S, GT(S.zeit, r.int(2, 5)) + r.int(8 * 60, 15 * 60), 'zv', { art: 'altbank', id: w.id });
  return { ok: true };
}
function korrigieren(S, { id, iban, datum }) {
  const w = W(S, id); if (!w || w.status !== 'abgelehnt') return fehler('Nur nach einer Rückfrage der bisherigen Bank.');
  if (!ibanOk(iban)) return fehler('IBAN ungültig (Prüfziffer).'); w.ibanAlt = ibanFormat(iban);
  if (datum) { const z = parseDatum(datum); if (z == null || z < GT(S.zeit, 10) || !K.istDiensttag(z)) return fehler(`Neues Wechseldatum frühestens ${K.datum(GT(S.zeit, 10))} (Geschäftstag).`); if (z !== w.datum) { w.datum = z; C.um(S, z + 7 * 60, 'zv', { art: 'wechseltag', id: w.id }); } }
  w.log.push({ z: S.zeit, text: 'Angaben korrigiert' }); return anfordern(S, { id });
}
function altbankAntwort(S, w) {
  if (w.status !== 'angefordert') return;
  const p = C.buerger(S, w.bid); const a = alt(S, p); const von = 'x:k_' + a.bank;
  if (normIban(w.ibanAlt) !== normIban(a.iban)) {
    w.status = 'abgelehnt'; w.log.push({ z: S.zeit, text: `${a.name}: kein Konto unter dieser IBAN` });
    C.mail(S, { von, betreff: `Kontowechselhilfe ${p.v} ${p.n} – Rückfrage`, text: `Sehr geehrte Damen und Herren,\n\nzu Ihrer Anfrage nach § 21 ZKG für ${p.v} ${p.n} können wir unter der IBAN ${w.ibanAlt} kein Konto dieser Person finden. Bitte prüfen Sie die Angaben und senden Sie die Anfrage erneut.\n\nMit freundlichen Grüßen\nKontowechselservice\n${a.name}`, kat: 'Kunden' });
    return;
  }
  const l = profil(S, p).map(x => ({ ...x, erledigt: null }));
  w.liste = l; w.status = 'liste'; w.listeZ = S.zeit; w.fristUmsetzung = GT(S.zeit, 5) + 17 * 60;
  w.log.push({ z: S.zeit, text: `Liste von ${a.name} erhalten` });
  const fmtL = x => x.art === 'ls' ? `| ${x.name} · Gläubiger-ID ${x.ci} · Mandat ${x.mref} · zuletzt ${eur(x.betrag)} · ${x.rhythmus === 'monat' ? 'monatlich' : x.rhythmus === 'quartal' ? 'vierteljährlich' : 'jährlich'}${x.gekuendigt ? ' · letzte Belastung ' + K.datum(S.zeit - 20 * K.TAG) : ''}` : x.art === 'da' ? `| ${x.name} · IBAN ${x.iban} · ${eur(x.betrag)} · monatlich zum ${x.tag}. · „${x.zweck}“` : `| ${x.name} · IBAN ${x.iban} · ${eur(x.betrag)} · ${x.zweck}`;
  const b = BL.amtlich(S, p.id, `Kontowechselhilfe – Übermittlung ${a.name}`, { behoerde: a.name, adresse: 'Kontowechselservice', kopfRechts: [`Kunde ${p.v} ${p.n}`, `IBAN ${a.iban}`], an: 'Milovanovic Kreditbank AG\nKaiserstraße 12\n53721 Siegburg', titel: 'Informationen zum Kontowechsel (§ 21 Abs. 3 ZKG)', untertitel: `Gewünschtes Wechseldatum: ${K.datum(w.datum)}`, absaetze: ['# Bestehende Daueraufträge', ...l.filter(x => x.art === 'da').map(fmtL), '# Lastschriftmandate (Belastungen der letzten 13 Monate)', ...l.filter(x => x.art === 'ls').map(fmtL), '# Eingehende wiederkehrende Überweisungen (letzte 13 Monate)', ...l.filter(x => x.art === 'ein').map(fmtL), `Die bisherigen Daueraufträge werden zum Wechseldatum gelöscht, eingehende Lastschriften ab dann nicht mehr eingelöst.${w.opt.saldo ? ' Das Konto wird zum Wechseldatum geschlossen, das Restguthaben überweisen wir auf das neue Konto.' : ''}`], ort: `${K.datum(S.zeit)}`, zeichnung: `${a.name} · Kontowechselservice`, fuss: `${a.name} · Kontowechselservice` }, { producer: `${a.name} Formularserver`, creator: 'ZKG-Service' });
  w.listeBeleg = b.id;
  C.mail(S, { von, betreff: `Kontowechselhilfe ${p.v} ${p.n} – Übermittlung nach § 21 ZKG`, text: `Sehr geehrte Damen und Herren,\n\nanbei die Informationen zum Konto unserer Kundin/unseres Kunden ${p.v} ${p.n}. Bitte richten Sie die Daueraufträge ein und informieren Sie Zahler und Lastschriftgläubiger innerhalb von fünf Geschäftstagen (§ 22 ZKG).\n\nMit freundlichen Grüßen\nKontowechselservice\n${a.name}`, kat: 'Kunden', anhBeleg: [b.id], anh: [b.titel + '.pdf'] });
}
// Einen Eintrag der Liste umsetzen: Dauerauftrag einrichten, Gläubiger/Zahler benachrichtigen oder bewusst nicht übernehmen
function umsetzen(S, { id, item, aktion, betrag, tag, ab }) {
  const w = W(S, id); if (!w) return fehler('Kontowechsel nicht gefunden.'); if (!['liste', 'abgeschlossen'].includes(w.status)) return fehler('Erst die Liste der bisherigen Bank abwarten.');
  const x = w.liste.find(i => i.id === item); if (!x) return fehler('Eintrag nicht gefunden.');
  const k = B.konto(S, w.konto); const zv = zvVon(k);
  if (aktion === 'weg') { x.weg = S.zeit; x.erledigt = null; w.log.push({ z: S.zeit, text: `${x.name}: nicht übernommen` }); return { ok: true }; }
  if (x.erledigt) return fehler('Schon erledigt.');
  if (x.art === 'da') {
    const b = r2(+String(betrag ?? x.betrag).replace(/\./g, '').replace(',', '.')); if (!(b > 0)) return fehler('Betrag angeben.');
    const t = +tag || x.tag; if (!(t >= 1 && t <= 31)) return fehler('Ausführungstag 1–31.');
    const abZ = ab ? parseDatum(ab) : w.datum; if (abZ == null) return fehler('Erste Ausführung im Format TT.MM.JJJJ.');
    zv.da.push({ id: C.nid(S), name: x.name, iban: x.iban, betrag: b, tag: t, zweck: x.zweck, ab: K.tagBeginn(abZ) });
    x.erledigt = S.zeit; if (abZ < w.datum) x.doppelt = true; if (Math.abs(b - x.betrag) > 0.009) x.falsch = b;
    w.log.push({ z: S.zeit, text: `Dauerauftrag ${x.name} eingerichtet (${eur(b)} zum ${t}., ab ${K.datum(abZ)})` });
  } else if (x.art === 'ls') {
    zv.mandate.push({ id: C.nid(S), name: x.name, ci: x.ci, mref: x.mref, betrag: x.betrag, tag: x.tag, rhythmus: x.rhythmus, monate: x.monate, typ: x.typ, schwankt: x.schwankt, ab: w.datum, gekuendigt: !!x.gekuendigt, seit: S.zeit - (x.gekuendigt ? 400 : 700) * K.TAG });
    x.erledigt = S.zeit; w.log.push({ z: S.zeit, text: `${x.name} über neue IBAN informiert` });
  } else {
    zv.ein.push({ id: C.nid(S), name: x.name, iban: x.iban, betrag: x.betrag, tag: x.tag, zweck: x.zweck, ab: w.datum });
    x.erledigt = S.zeit; w.log.push({ z: S.zeit, text: `${x.name} (Zahler) über neue IBAN informiert` });
    if (w.status === 'abgeschlossen') C.buerger(S, w.bid).gehaltHier = true;
  }
  if (S.zeit > w.fristUmsetzung) x.spaet = true;
  return { ok: true };
}
function zvVon(k) { return k.zv || (k.zv = { da: [], mandate: [], ein: [], sperre: [], aktiv: false }); }
function wechseltag(S, w) {
  if (!w || ['gescheitert', 'abgeschlossen', 'fertig'].includes(w.status)) return;
  const p = C.buerger(S, w.bid); const k = B.konto(S, w.konto); if (!k) return;
  if (w.status !== 'liste') {
    w.status = 'gescheitert'; w.log.push({ z: S.zeit, text: 'Wechseldatum erreicht ohne Liste der bisherigen Bank: Wechsel gescheitert' });
    C.wert(S, { kunden: -1.5, ruf: -0.3 }, 'Kontowechsel nicht durchgeführt');
    C.mail(S, { von: 'b:' + p.id, betreff: 'Kontowechsel?', text: `Guten Tag Herr Milovanovic,\n\nheute sollte doch mein Konto umziehen. Bei der ${w.bankName} läuft aber alles weiter wie bisher, bei Ihnen ist nichts angekommen. Was ist da los?\n\nViele Grüße\n${p.v} ${p.n}`, kat: 'Kunden' });
    return;
  }
  const zv = zvVon(k); zv.aktiv = true; w.status = 'abgeschlossen'; w.log.push({ z: S.zeit, text: 'Wechseldatum: bisheriges Konto ' + (w.opt.saldo ? 'geschlossen' : 'läuft weiter') });
  if (w.liste.some(x => x.art === 'ein' && x.erledigt)) p.gehaltHier = true;
  if (w.opt.saldo) { const r = C.R(S); const x = Math.round(Math.max(150, p.netto * (0.25 + r() * 0.9)) / 10) * 10; B.umsatz(S, k, x, `Kontowechsel: Übertrag Restguthaben ${w.bankName}`, 'extern', { typ: 'ueb', name: w.bankName, iban: w.ibanAlt }); }
  const offen = w.liste.filter(x => !x.erledigt && !x.weg && !x.gekuendigt).length;
  if (!offen && !w.liste.some(x => x.gekuendigt && x.erledigt)) C.mail(S, { von: 'b:' + p.id, betreff: 'Kontowechsel', text: `Guten Tag Herr Milovanovic,\n\nich habe gerade ins Online-Banking geschaut: Das Restguthaben ist da, und ${p.brutto ? 'mein Arbeitgeber' : 'die Rentenkasse'} hat mir die neue IBAN schon bestätigt. Das ging ja einfach. Vielen Dank!\n\nViele Grüße\n${p.v} ${p.n}`, kat: 'Kunden' });
  C.um(S, GT(w.datum + 20 * K.TAG, 1) + 9 * 60, 'zv', { art: 'wechselPruefen', id: w.id });
}
function wechselPruefen(S, w) {
  if (!w || w.status !== 'abgeschlossen') return; const p = C.buerger(S, w.bid); const pr = [];
  for (const x of w.liste) {
    if (x.weg && !x.gekuendigt) pr.push(x.art === 'da' ? `Der Dauerauftrag an ${x.name} läuft nicht mehr – ich dachte, Sie übernehmen den?` : `${x.name} hat noch meine alte Kontoverbindung.`);
    else if (x.gekuendigt && x.erledigt) pr.push(`Warum bucht ${kurzName(x.name)} bei Ihnen ab? Den Vertrag hatte ich gekündigt, das habe ich Ihnen doch gesagt! Bitte holen Sie das Geld zurück.`);
    else if (!x.erledigt && !x.weg && !x.gekuendigt) pr.push(x.art === 'ein' ? `${x.zweck === 'Kindergeld' ? 'Das Kindergeld' : 'Mein Gehalt'} ist nicht angekommen! ${x.name} hat noch die alte IBAN, und das alte Konto ist ${w.opt.saldo ? 'zu – das Geld ging zurück' : 'noch offen'}.` : x.art === 'da' ? `${x.name} hat sich gemeldet: Die ${x.zweck.startsWith('Miete') ? 'Miete' : 'Zahlung'} ist nicht gekommen.` : `${kurzName(x.name)} hat mir eine Mahnung geschickt – Rücklastschrift, 12,50 € Gebühr. Die hatten noch meine alte Kontoverbindung.`);
    else if (x.doppelt) pr.push(`Ich habe ${x.zweck.startsWith('Miete') ? 'die Miete' : 'den Betrag an ' + x.name} doppelt bezahlt – einmal noch vom alten Konto und einmal von Ihnen.`);
    else if (x.falsch) pr.push(`Beim Dauerauftrag an ${x.name} stimmt der Betrag nicht: ${eur(x.falsch)} statt ${eur(x.betrag)}.`);
  }
  w.status = 'fertig';
  if (!pr.length) { C.wert(S, { kunden: 0.6 }, 'Kontowechsel sauber durchgeführt'); return; }
  C.wert(S, { kunden: -0.7 * pr.length, ruf: -0.1 * pr.length }, 'Fehler beim Kontowechsel');
  const gk = w.liste.find(x => x.gekuendigt && x.erledigt); if (gk) { const k = B.konto(S, w.konto); const u = k && k.umsaetze.slice().reverse().find(u => u.typ === 'ls' && u.ci === gk.ci); if (u) anliegenNeu(S, { bid: p.id, konto: w.konto, art: 'ls_zurueck', umsatz: u.id, kanal: 'mail', grund: 'gekuendigt' }); }
  C.mail(S, { von: 'b:' + p.id, betreff: 'Probleme nach dem Kontowechsel', text: `Guten Tag Herr Milovanovic,\n\nseit dem Kontowechsel läuft einiges schief:\n\n${pr.map(t => '– ' + t).join('\n')}\n\nBitte kümmern Sie sich darum.\n\n${p.v} ${p.n}`, kat: 'Kunden' });
}

// ---------- Täglich: Daueraufträge, Lastschriften, Eingänge, Kartenzahlungen
const KARTE = [['REWE SAGT DANKE', 18, 95], ['ALDI SUED', 12, 70], ['LIDL DIENSTL.', 10, 60], ['dm-drogerie markt', 8, 40], ['ARAL STATION SIEGBURG', 40, 85], ['SHELL DEUTSCHLAND', 35, 80], ['BAECKEREI FASSBENDER', 4, 14], ['IKEA GODORF', 30, 220], ['MEDIAMARKT SIEGBURG', 25, 300], ['DB VERTRIEB GMBH', 6, 60], ['ROSSMANN', 6, 35], ['APOTHEKE AM MARKT', 5, 30]];
function tag(S, heute) {
  const r = C.R(S); const t = tagImMonat(heute); const lt = letzterTag(heute);
  const trifft = x => (x.tag >= lt ? lt : x.tag) === t;
  for (const k of B.B(S).konten) {
    if (!k.zv || !k.zv.aktiv || k.status !== 'aktiv' || k.produkt !== 'giro') continue;
    const p = C.buerger(S, k.kunde); if (!p || p.verstorben) continue; const zv = k.zv; const frei = () => require('./behoerden.js').verfuegbar(k);
    for (const e of zv.ein) if (e.ab <= heute && trifft(e) && p.gehaltHier !== false) B.umsatz(S, k, e.betrag, `${e.zweck === 'Lohn/Gehalt' ? 'LOHN/GEHALT ' + K.MON[(K.monat(heute) + 11) % 12] : e.zweck.toUpperCase()} ${e.name}`, 'extern', { typ: 'ein', name: e.name, iban: e.iban });
    for (const d of zv.da) if (d.ab <= heute && !d.pause && trifft(d)) { if (frei() < d.betrag) { d.fehlschlag = heute; continue; } B.umsatz(S, k, -d.betrag, `DAUERAUFTRAG ${d.name} · ${d.zweck}`, 'extern', { typ: 'da', da: d.id, name: d.name, iban: d.iban }); }
    for (const m of zv.mandate) {
      if (m.ab > heute || m.widerrufen || !trifft(m) || !faelligIm(m, heute)) continue;
      if (zv.sperre.some(s => s.ci === m.ci)) { m.abgewiesen = heute; continue; }
      let b = m.betrag; if (m.schwankt) b = r2(m.betrag * (0.4 + r() * 1.4)); else if (m.typ === 'strom' && K.monat(heute) === 2) b = r2(m.betrag * (r.chance(0.5) ? 1 : 1.12));
      if (zv.limit && zv.limit.ci === m.ci && b > zv.limit.max) { m.abgewiesen = heute; continue; }
      if (frei() < b) { m.abgewiesen = heute; continue; } // Rücklastschrift mangels Deckung
      lastschrift(S, k, m, b);
    }
    if (K.wochentag(heute) !== 0 && r.chance(0.42)) { const [n, a, bmax] = r.pick(KARTE); const b = r2(a + r() * (bmax - a)); if (!k.karteGesperrt && frei() > b) B.umsatz(S, k, -b, `KARTENZAHLUNG ${n}`, 'extern', { typ: 'karte', name: n }); }
    if (r.chance(0.03) && !k.karteGesperrt && frei() > 300) B.umsatz(S, k, -r.pick([50, 100, 200]), 'BARGELDAUSZAHLUNG GA SIEGBURG', 'extern', { typ: 'ga' });
    // Ab und zu etwas, womit die Kundschaft zu dir kommt
    if (r.chance(0.0035)) stoerung(S, k, p, r);
  }
  // Anliegen ohne Reaktion
  for (const a of Z(S).anliegen.filter(a => a.status === 'offen' && a.frist && a.frist < S.zeit)) { a.status = 'verpasst'; C.wert(S, { kunden: -0.8 }, 'Kundenanliegen Zahlungsverkehr liegen gelassen'); const p = C.buerger(S, a.bid); C.mail(S, { von: 'b:' + p.id, betreff: 'Meine Anfrage', text: `Guten Tag,\n\nich hatte Ihnen wegen ${a.titel} geschrieben und nichts mehr gehört. Ich bin ehrlich gesagt enttäuscht.\n\n${p.v} ${p.n}`, kat: 'Kunden' }); }
}
function lastschrift(S, k, m, b, extra = {}) { return B.umsatz(S, k, -b, `SEPA-LASTSCHRIFT ${m.name}`, 'extern', { typ: 'ls', name: m.name, ci: m.ci, mref: m.mref, mandat: m.id, ...extra }); }
// Falscher Betrag oder Lastschrift ohne Mandat: die Person merkt es und meldet sich
const DUBIOS = ['Gewinnclub 24 Ltd.', 'Lotto-Service Europa s.r.o.', 'Premium-Abo Mobile GmbH', 'WinFortune Media Ltd.'];
function stoerung(S, k, p, r) {
  const ms = k.zv.mandate.filter(m => !m.widerrufen && ['telefon', 'strom', 'amazon', 'fitness', 'sky'].includes(m.typ));
  if (ms.length && r.chance(0.55)) {
    const m = r.pick(ms); const b = r2(m.betrag * r.pick([2, 3, 4.5]) + r.pick([0, 9.9, 49.95]));
    const u = lastschrift(S, k, m, b, { falsch: m.betrag });
    anliegenNeu(S, { bid: p.id, konto: k.id, art: 'ls_zurueck', umsatz: u.id, kanal: r.chance(0.5) ? 'mail' : 'filiale', grund: 'betrag' });
  } else {
    const name = r.pick(DUBIOS); const m = { id: null, name, ci: `DE${r.int(10, 99)}ZZZ0000${r.int(1000000, 9999999)}`, mref: mref(r) };
    const u = lastschrift(S, k, m, r.pick([29.9, 49.9, 59.95, 79]), { fremd: true });
    anliegenNeu(S, { bid: p.id, konto: k.id, art: 'ls_fremd', umsatz: u.id, kanal: r.chance(0.5) ? 'mail' : 'filiale' });
  }
}

// ---------- Anliegen der Kundschaft (Mail oder Filiale)
function anliegenNeu(S, { bid, konto, art, umsatz, kanal, grund, wert, jetzt }) {
  const p = C.buerger(S, bid); const k = B.konto(S, konto); const u = umsatz && k.umsaetze.find(x => x.id === umsatz);
  const a = { id: C.nid(S), bid, konto, art, umsatz: umsatz || null, kanal, grund: grund || null, wert: wert ?? null, z: S.zeit, status: 'offen', frist: kanal === 'mail' ? GT(S.zeit, 4) + 17 * 60 : null };
  const tx = anliegenText(S, a, p, k, u); a.titel = tx.titel; a.text = tx.text;
  Z(S).anliegen.push(a);
  if (kanal === 'mail') C.um(S, GT(S.zeit, 0) + C.R(S).int(2, 26) * 30 + 7 * 60 + (K.minDesTages(S.zeit) > 17 * 60 ? K.TAG : 0), 'mail', { von: 'b:' + p.id, betreff: tx.titel, text: `Guten Tag Herr Milovanovic,\n\n${tx.text}\n\nViele Grüße\n${p.v} ${p.n}\nIBAN ${k.iban}`, kat: 'Kunden' });
  else if (!jetzt) (S.zvBesuche = S.zvBesuche || []).push(a.id); // kommt in den nächsten Tagen in die Filiale
  return a;
}
function anliegenText(S, a, p, k, u) {
  const d = u ? K.datum(u.z) : '';
  switch (a.art) {
    case 'ls_zurueck': return a.grund === 'gekuendigt' ? { titel: `Lastschrift ${kurzName(u.name)}`, text: `${kurzName(u.name)} hat am ${d} ${eur(-u.betrag)} abgebucht, obwohl ich gekündigt habe. Bitte holen Sie das Geld zurück.` } : { titel: `Falsche Abbuchung ${kurzName(u.name)}`, text: `${kurzName(u.name)} hat am ${d} ${eur(-u.betrag)} abgebucht – sonst sind es ${eur(u.falsch)}. Das stimmt doch nicht! Können Sie die Lastschrift zurückholen? Mit ${kurzName(u.name)} kläre ich das dann selbst.` };
    case 'ls_fremd': return { titel: 'Abbuchung, die ich nicht kenne', text: `auf meinem Konto ist am ${d} eine Lastschrift von „${u.name}“ über ${eur(-u.betrag)}. Die kenne ich überhaupt nicht, da habe ich nie etwas unterschrieben. Bitte holen Sie das Geld zurück und sorgen Sie dafür, dass die nicht noch mal abbuchen.` };
    case 'ls_alt': return { titel: `Lastschrift ${kurzName(u.name)} zurück`, text: `Ich möchte die Lastschrift von ${kurzName(u.name)} vom ${d} (${eur(-u.betrag)}) zurückgeben. Das war viel zu teuer, ich habe mich lange genug geärgert.` };
    case 'da_aendern': { const d0 = k.zv.da.find(x => x.id === a.wert.da); return { titel: 'Dauerauftrag ändern', text: `meine ${d0.zweck.startsWith('Miete') ? 'Miete steigt' : 'Rate ändert sich'} ab ${a.wert.abText} auf ${eur(a.wert.betrag)}. Bitte ändern Sie den Dauerauftrag an ${d0.name} entsprechend.` }; }
    case 'da_loeschen': { const d0 = k.zv.da.find(x => x.id === a.wert.da); return { titel: 'Dauerauftrag löschen', text: `den Dauerauftrag an ${d0.name} (${eur(d0.betrag)}, ${d0.zweck}) brauche ich nicht mehr. Bitte löschen Sie ihn.` }; }
    case 'auszug': return { titel: 'Kontoauszüge', text: 'ich brauche für eine Wohnungsbewerbung Kontoauszüge der letzten drei Monate. Können Sie mir die ausdrucken?' };
    default: return { titel: 'Anliegen', text: '' };
  }
}
// Neue Filialbesuche wegen Zahlungsverkehr: filiale.js fragt hier nach (Service-Anliegen „zv“)
function besuchsAnliegen(S, r) {
  const ids = S.zvBesuche || []; while (ids.length) { const a = Z(S).anliegen.find(a => a.id === ids[0]); ids.shift(); if (a && a.status === 'offen') return a; }
  // Sonst etwas Alltägliches bei einem Konto mit Zahlungsverkehr
  const konten = B.B(S).konten.filter(k => k.zv && k.zv.aktiv && k.status === 'aktiv' && !Z(S).anliegen.some(a => a.konto === k.id && a.status === 'offen'));
  if (!konten.length) return null; const k = r.pick(konten); const p = C.buerger(S, k.kunde); if (!p || p.verstorben) return null;
  const da = k.zv.da.filter(d => !d.pause);
  const alt = k.umsaetze.filter(u => u.typ === 'ls' && S.zeit - u.z > 60 * K.TAG && !u.zurueck);
  const art = r.weighted([['auszug', 1.2], ['da_aendern', da.some(d => d.zweck.startsWith('Miete')) ? 1.4 : 0], ['da_loeschen', da.some(d => !d.zweck.startsWith('Miete')) ? 1 : 0], ['ls_alt', alt.length ? 0.8 : 0]]);
  if (art === 'da_aendern') { const d = da.find(x => x.zweck.startsWith('Miete')); const ab = K.zeitVon(K.iso(K.tagBeginn(S.zeit) + (letzterTag(S.zeit) - tagImMonat(S.zeit) + 1) * K.TAG).slice(0, 8) + '01'); return anliegenNeu(S, { bid: p.id, konto: k.id, art, kanal: 'filiale', jetzt: true, wert: { da: d.id, betrag: Math.round(d.betrag * (1.03 + r() * 0.07)), ab, abText: K.datum(ab) } }); }
  if (art === 'da_loeschen') return anliegenNeu(S, { bid: p.id, konto: k.id, art, kanal: 'filiale', jetzt: true, wert: { da: r.pick(da.filter(d => !d.zweck.startsWith('Miete'))).id } });
  if (art === 'ls_alt') return anliegenNeu(S, { bid: p.id, konto: k.id, art, kanal: 'filiale', jetzt: true, umsatz: r.pick(alt).id });
  return anliegenNeu(S, { bid: p.id, konto: k.id, art: 'auszug', kanal: 'filiale', jetzt: true });
}
function anliegenOffen(S, konto, art) { return Z(S).anliegen.filter(a => a.konto === +konto && a.status === 'offen' && (!art || [].concat(art).includes(a.art))); }
function erledigt(S, a, text, gut = true) {
  a.status = gut ? 'erledigt' : 'falsch'; a.ende = S.zeit;
  const p = C.buerger(S, a.bid); const v = aktBesuch(S, a.bid);
  if (v && v.zvAnliegen === a.id) { if (gut) v.erledigt = true; if (text) v.dialog.push({ von: v.bid, text }); }
  else if (a.kanal === 'mail' && text) C.spaeter(S, C.R(S).int(60, 300), 'mail', { von: 'b:' + p.id, betreff: 'AW: ' + a.titel, text: `Guten Tag Herr Milovanovic,\n\n${text}\n\nViele Grüße\n${p.v} ${p.n}`, kat: 'Kunden' });
  C.wert(S, gut ? { kunden: 0.25 } : { kunden: -0.6 }, gut ? 'Anliegen Zahlungsverkehr erledigt' : 'Anliegen Zahlungsverkehr falsch bearbeitet');
}

// ---------- Aktionen im Konto (BankOS-Ansicht „Online-Banking“)
function rueckgabe(S, { konto, umsatz, grund }) {
  const k = B.konto(S, konto); if (!k) return fehler('Konto nicht gefunden.');
  const u = k.umsaetze.find(x => x.id === +umsatz); if (!u || u.typ !== 'ls') return fehler('Nur SEPA-Lastschriften können zurückgegeben werden.');
  if (u.zurueck) return fehler('Diese Lastschrift wurde schon zurückgegeben.');
  const tage = (S.zeit - u.z) / K.TAG;
  if (grund === 'autorisiert' && tage > 56) return fehler(`Erstattung ohne Angabe von Gründen nur 8 Wochen nach Belastung (§ 675x Abs. 2 BGB). Die Belastung war am ${K.datum(u.z)} – vor ${Math.floor(tage)} Tagen.`);
  if (grund === 'unautorisiert' && tage > 395) return fehler('Nicht autorisierte Lastschriften: Erstattung nur bis 13 Monate nach Belastung (§ 676b BGB).');
  if (!['autorisiert', 'unautorisiert'].includes(grund)) return fehler('Grund wählen.');
  u.zurueck = { z: S.zeit, grund };
  B.umsatz(S, k, -u.betrag, `RÜCKGABE SEPA-LASTSCHRIFT ${u.name} (${grund === 'autorisiert' ? 'Erstattung § 675x BGB' : 'nicht autorisiert'})`, 'extern', { typ: 'rueck', zu: u.id, name: u.name });
  // Hatte die Lastschrift doch ein Mandat? Dann holt sich die Bank des Gläubigers das Geld per Mandatskopie zurück (bei „unautorisiert“)
  const anl = anliegenOffen(S, k.id).find(a => a.umsatz === u.id);
  if (grund === 'unautorisiert' && u.mandat && !u.fremd) C.um(S, GT(S.zeit, C.R(S).int(8, 15)) + 10 * 60, 'zv', { art: 'rueckbelastung', konto: k.id, umsatz: u.id });
  if (anl) {
    if (anl.art === 'ls_alt') erledigt(S, anl, null, true);
    else if (anl.art === 'ls_fremd') { anl.zurueck = true; if (k.zv.sperre.some(s => s.ci === u.ci)) erledigt(S, anl, 'Danke, das Geld ist wieder da, und die können jetzt nicht mehr abbuchen.'); }
    else erledigt(S, anl, anl.grund === 'gekuendigt' ? `Danke. ${kurzName(u.name)} hat jetzt hoffentlich verstanden, dass Schluss ist.` : `Danke, das Geld ist wieder da. Mit ${kurzName(u.name)} kläre ich das jetzt.`);
  }
  return { ok: true };
}
function sperren(S, { konto, ci, name, max }) {
  const k = B.konto(S, konto); if (!k) return fehler('Konto nicht gefunden.'); const zv = zvVon(k);
  const c = String(ci || '').replace(/\s/g, '').toUpperCase(); if (!/^[A-Z]{2}\d{2}[A-Z0-9]{3}\d{4,}/.test(c)) return fehler('Gläubiger-Identifikationsnummer angeben (z. B. DE98ZZZ09999999999).');
  if (max) { const m = r2(+String(max).replace(',', '.')); if (!(m > 0)) return fehler('Höchstbetrag?'); zv.limit = { ci: c, max: m, name }; return { ok: true }; }
  if (!zv.sperre.some(s => s.ci === c)) zv.sperre.push({ ci: c, name: name || c, z: S.zeit });
  for (const m of zv.mandate.filter(m => m.ci === c)) m.gesperrt = true;
  for (const a of anliegenOffen(S, k.id, 'ls_fremd')) { const u = k.umsaetze.find(x => x.id === a.umsatz); if (u && u.ci === c && a.zurueck) erledigt(S, a, 'Danke, das Geld ist wieder da, und die können jetzt nicht mehr abbuchen.'); else if (u && u.ci === c) a.gesperrt = true; }
  for (const a of anliegenOffen(S, k.id, 'ls_zurueck').filter(a => a.grund === 'gekuendigt')) { const u = k.umsaetze.find(x => x.id === a.umsatz); if (u && u.ci === c) a.gesperrt = true; }
  return { ok: true };
}
function entsperren(S, { konto, ci }) { const k = B.konto(S, konto); if (!k || !k.zv) return fehler('Konto?'); k.zv.sperre = k.zv.sperre.filter(s => s.ci !== ci); for (const m of k.zv.mandate.filter(m => m.ci === ci)) m.gesperrt = false; return { ok: true }; }
function ablehnen(S, { konto, umsatz, text }) {
  const k = B.konto(S, konto); const a = k && anliegenOffen(S, k.id).find(x => x.umsatz === +umsatz); if (!a) return fehler('Zu dieser Buchung gibt es kein offenes Anliegen.');
  const t = String(text || '').trim(); if (t.length < 10) return fehler('Begründung für die Kundin/den Kunden eingeben.');
  if (a.art === 'ls_alt') erledigt(S, a, 'Schade, aber wenn das Gesetz so ist … Dann rede ich mit denen selbst.', true);
  else erledigt(S, a, 'Das sehe ich anders. Dann muss ich mir wohl eine andere Bank suchen.', false);
  return { ok: true };
}
function dauerauftrag(S, { konto, id, name, iban, betrag, tag, zweck, ab, loeschen, pause }) {
  const k = B.konto(S, konto); if (!k || k.produkt !== 'giro') return fehler('Nur auf dem Girokonto.'); const zv = zvVon(k); if (!zv.aktiv && !zv.da.length) zv.aktiv = true;
  let d = id ? zv.da.find(x => x.id === +id) : null;
  if (loeschen) { if (!d) return fehler('Dauerauftrag nicht gefunden.'); zv.da = zv.da.filter(x => x !== d);
    for (const a of anliegenOffen(S, k.id, 'da_loeschen')) erledigt(S, a, a.wert.da === d.id ? 'Prima, danke.' : 'Moment – das war der falsche! Den anderen wollte ich löschen.', a.wert.da === d.id);
    for (const a of anliegenOffen(S, k.id, 'da_aendern').filter(a => a.wert.da === d.id)) erledigt(S, a, 'Halt, den sollten Sie nur ändern, nicht löschen!', false);
    return { ok: true }; }
  if (pause != null) { if (!d) return fehler('?'); d.pause = !!pause; return { ok: true }; }
  const b = r2(+String(betrag).replace(/\./g, '').replace(',', '.')); if (!(b > 0)) return fehler('Betrag angeben.');
  const t = +tag; if (!(t >= 1 && t <= 31)) return fehler('Ausführungstag 1–31.');
  const abZ = ab ? parseDatum(ab) : K.tagBeginn(S.zeit) + K.TAG; if (abZ == null) return fehler('Erste Ausführung TT.MM.JJJJ.');
  if (!d) { if (!ibanOk(iban)) return fehler('IBAN des Empfängers ungültig.'); if (!String(name || '').trim()) return fehler('Empfänger angeben.'); d = { id: C.nid(S), name: name.trim(), iban: ibanFormat(iban), betrag: b, tag: t, zweck: String(zweck || '').trim() || 'Dauerauftrag', ab: K.tagBeginn(abZ) }; zv.da.push(d); return { ok: true }; }
  const vorher = { betrag: d.betrag, ab: d.ab }; Object.assign(d, { betrag: b, tag: t, ab: K.tagBeginn(abZ), zweck: String(zweck || d.zweck).trim() });
  for (const a of anliegenOffen(S, k.id, 'da_aendern').filter(a => a.wert.da === d.id)) {
    const okB = Math.abs(b - a.wert.betrag) < 0.01; const okAb = d.ab <= a.wert.ab && d.ab > S.zeit - K.TAG && (d.ab >= a.wert.ab || vorher.betrag === b);
    if (okB && d.ab <= a.wert.ab + 0) erledigt(S, a, d.ab < a.wert.ab - 25 * K.TAG ? 'Danke – aber ab wann gilt das jetzt? Hoffentlich nicht schon diesen Monat …' : 'Danke, dann passt das ab dem Ersten.', d.ab >= a.wert.ab - 25 * K.TAG || okAb);
    else erledigt(S, a, okB ? 'Danke.' : `Moment, ${eur(b)}? Es sind ${eur(a.wert.betrag)}.`, okB);
  }
  return { ok: true };
}
function auszug(S, { konto, von, bis }) {
  const k = B.konto(S, konto); if (!k) return fehler('Konto?'); const p = C.buerger(S, k.kunde);
  const a = parseDatum(von) ?? (S.zeit - 92 * K.TAG); const e = (parseDatum(bis) ?? K.tagBeginn(S.zeit)) + K.TAG;
  const l = k.umsaetze.filter(u => u.z >= a && u.z < e).sort((x, y) => x.z - y.z);
  const b = BL.L(S); const x = { id: C.nid(S), kunde: p.id, art: 'kontoauszug', titel: `Kontoauszug MKB ${K.datum(a)}–${K.datum(e - K.TAG)}`, z: S.zeit, inhalt: { bank: 'Milovanovic Kreditbank AG', inhaber: `${p.v} ${p.n}`, iban: k.iban, zeilen: l.map(u => [K.datum(u.z), u.text, u.betrag, u.saldo]) }, meta: { producer: 'BankOS Auszugsdruck', creator: 'BankOS' } };
  b.push(x);
  for (const an of anliegenOffen(S, k.id, 'auszug')) erledigt(S, an, (e - a) / K.TAG >= 80 ? 'Super, danke. Dann kann ich die gleich einreichen.' : 'Danke – aber das sind keine drei Monate.', (e - a) / K.TAG >= 80);
  return { ok: true, beleg: x.id };
}
function rueckbelastung(S, d) {
  const k = B.konto(S, d.konto); if (!k) return; const u = k.umsaetze.find(x => x.id === d.umsatz); if (!u) return; const p = C.buerger(S, k.kunde);
  // Die Gläubigerbank legt das Mandat vor: Der Kunde hatte doch unterschrieben. Die MKB holt sich das Geld beim Kunden wieder.
  B.umsatz(S, k, u.betrag, `RÜCKBELASTUNG ${u.name}: Mandat ${u.mref} vorgelegt`, 'extern', { typ: 'rueckbel', zu: u.id, name: u.name });
  C.wert(S, { kunden: -0.3, aufsicht: -0.1 }, 'Lastschrift fälschlich als nicht autorisiert zurückgegeben');
  C.mail(S, { von: 'x:k_' + (alt(S, p).bank === 'ksk' ? 'vrbank' : 'ksk'), betreff: `Rückgabe SEPA-Lastschrift ${u.mref} – Mandatskopie`, text: `Sehr geehrte Damen und Herren,\n\nSie haben die Lastschrift ${u.mref} (${u.name}, ${eur(-u.betrag)}) als „nicht autorisiert“ zurückgegeben. Das Mandat wurde am ${K.datum(S.zeit - 700 * K.TAG)} unterschrieben, die Kopie liegt bei. Wir haben den Betrag zurückbelastet.\n\nMit freundlichen Grüßen\nZahlungsverkehr`, kat: 'Kunden' });
}
function termin(S, d) {
  const KA = require('./karten.js');
  if (d.art === 'karteAktiv') return KA.aktiv(S, d);
  if (d.art === 'visaEntscheid') return KA.entscheid(S, d);
  if (d.art === 'girocardFehlt') { const k = B.konto(S, d.konto); if (k && k.status === 'aktiv' && !(k.karten || []).some(c => c.art === 'giro')) { const p = C.buerger(S, k.kunde); C.wert(S, { kunden: -0.4 }, 'Girocard nicht bestellt'); C.mail(S, { von: 'b:' + p.id, betreff: 'Wo bleibt meine Karte?', text: `Guten Tag Herr Milovanovic,\n\nmein Konto ist jetzt über eine Woche alt, aber eine girocard habe ich immer noch nicht bekommen. Ich kann so nicht einmal Geld abheben. Wurde die überhaupt bestellt?\n\n${p.v} ${p.n}`, kat: 'Kunden' }); } return; }
  if (d.art === 'altbank') return altbankAntwort(S, W(S, d.id));
  if (d.art === 'wechseltag') { const w = W(S, d.id); if (w && K.tagBeginn(w.datum) === K.tagBeginn(S.zeit)) wechseltag(S, w); return; }
  if (d.art === 'wechselPruefen') return wechselPruefen(S, W(S, d.id));
  if (d.art === 'rueckbelastung') return rueckbelastung(S, d);
  if (d.art === 'wechselNachfrage') {
    const k = B.konto(S, d.konto); if (!k || k.status !== 'aktiv' || wechselVon(S, k.id)) return; const p = C.buerger(S, k.kunde); if (!p || p.verstorben) return;
    if (d.ende) { C.wert(S, { kunden: -0.5 }, 'Kontowechsel nicht begleitet (Konto bleibt Zweitkonto)'); return; }
    C.mail(S, { von: 'b:' + p.id, betreff: 'Kontowechsel', text: `Guten Tag Herr Milovanovic,\n\ndas Konto bei Ihnen ist ja eröffnet, aber mein Gehalt kommt weiter bei der ${alt(S, p).name} an, und die Lastschriften laufen auch noch dort. Wie geht es mit dem Kontowechsel weiter? Muss ich dafür noch etwas unterschreiben, soll ich vorbeikommen?\n\nViele Grüße\n${p.v} ${p.n}`, kat: 'Kunden' });
  }
  if (d.art === 'anfrageMahnen') { const w = W(S, d.id); if (w && w.status === 'erfasst') { const p = C.buerger(S, w.bid); C.mail(S, { von: 'b:' + p.id, betreff: 'Kontowechsel – Stand?', text: `Guten Tag Herr Milovanovic,\n\nbei der ${w.bankName} sagt man mir, dass von Ihnen noch keine Anfrage zum Kontowechsel eingegangen ist. Läuft das?\n\n${p.v} ${p.n}`, kat: 'Kunden' }); } }
}

// ---------- Ansicht für BankOS
function ansicht(S, k) {
  if (k.produkt !== 'giro') return null; const p = C.buerger(S, k.kunde); const w = wechselVon(S, k.id); const zv = k.zv || { da: [], mandate: [], ein: [], sperre: [] };
  const umsaetze = k.umsaetze.slice().sort((a, b) => b.z - a.z || b.id - a.id).slice(0, 200).map(u => ({ id: u.id, datum: K.datum(u.z), z: u.z, text: u.text, betrag: u.betrag, saldo: u.saldo, typ: u.typ || null, name: u.name || null, ci: u.ci || null, mref: u.mref || null, iban: u.iban || null, zurueck: u.zurueck ? { datum: K.datum(u.zurueck.z), grund: u.zurueck.grund } : null, alterTage: Math.floor((S.zeit - u.z) / K.TAG), anliegen: (S.zv ? S.zv.anliegen : []).some(a => a.umsatz === u.id && a.status === 'offen') }));
  const glaeubiger = []; for (const m of zv.mandate) if (!glaeubiger.some(g => g.ci === m.ci)) glaeubiger.push({ ci: m.ci, name: m.name, mref: m.mref, betrag: m.betrag, rhythmus: m.rhythmus, gesperrt: zv.sperre.some(s => s.ci === m.ci), ab: K.datum(m.ab) });
  for (const u of k.umsaetze) if (u.typ === 'ls' && u.ci && !glaeubiger.some(g => g.ci === u.ci)) glaeubiger.push({ ci: u.ci, name: u.name, mref: u.mref, betrag: -u.betrag, rhythmus: 'einmalig', gesperrt: zv.sperre.some(s => s.ci === u.ci), ohneMandat: !!u.fremd });
  const anliegen = (S.zv ? S.zv.anliegen : []).filter(a => a.konto === k.id && a.status === 'offen').map(a => ({ id: a.id, titel: a.titel, text: a.text, kanal: a.kanal, umsatz: a.umsatz, datum: K.datum(a.z) }));
  return {
    zvAktiv: !!zv.aktiv, gehalt: p.gehaltHier !== false, umsaetze, anliegen,
    da: zv.da.map(d => ({ ...d, abText: K.datum(d.ab), fehlschlag: d.fehlschlag ? K.datum(d.fehlschlag) : null })), glaeubiger, sperre: zv.sperre.map(s => ({ ...s, datum: K.datum(s.z) })), limit: zv.limit || null,
    wechsel: w ? { id: w.id, status: w.status, bankName: w.bankName, ibanAlt: w.ibanAlt, datum: K.datum(w.datum), fristAnf: K.datum(w.fristAnf), fristUmsetzung: w.fristUmsetzung ? K.datum(w.fristUmsetzung) + ' 17:00' : null, opt: w.opt, hinweis: w.hinweis || null, beleg: w.beleg, listeBeleg: w.listeBeleg || null, liste: w.liste.map(x => ({ id: x.id, art: x.art, name: x.name, iban: x.iban || null, ci: x.ci || null, mref: x.mref || null, betrag: x.betrag, tag: x.tag, zweck: x.zweck || null, rhythmus: x.rhythmus || null, erledigt: x.erledigt ? K.datum(x.erledigt) : null, weg: !!x.weg })), log: w.log.map(l => ({ datum: K.datum(l.z) + ' ' + K.uhr(l.z), text: l.text })) } : null,
    wechselMoeglich: !w || ['gescheitert', 'fertig'].includes(w.status), minDatum: K.datum(GT(S.zeit, 12)),
  };
}

const minDatum = S => GT(S.zeit, 12);
module.exports = { minDatum, alt, profil, ibanOk, ibanAus, ibanFormat, erfassen, anfordern, korrigieren, umsetzen, tag, termin, rueckgabe, sperren, entsperren, ablehnen, dauerauftrag, auszug, ansicht, besuchsAnliegen, anliegenNeu, wechselVon, Z };
