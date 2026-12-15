'use strict';
// Kontosperren und Behördenpost: Pfändung, Arrest, Sanktionen, Nachlass. Was gesperrt ist, setzt der Spieler selbst in BankOS.
// Die Fälle kennen nur die Wahrheit (was gesichert bleiben MUSS) und prüfen täglich, ob Geld abgeflossen ist.
const K = require('./kalender.js');
const C = require('./kern.js');
const B = require('./bank.js');

const r2 = x => Math.round(x * 100) / 100;
const fehler = t => ({ fehler: t });
const eur = x => x.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
const SPERRARTEN = {
  voll: 'Vollsperre (keine Verfügungen)',
  betrag: 'Betragssperre',
  pfaendung: 'Pfändung (PfÜB)',
  arrest: 'Vermögensarrest (StPO)',
  nachlass: 'Nachlasssperre (Kunde verstorben)',
  sanktion: 'Einfrierung nach EU-Finanzsanktionen',
};
const FREIBETRAG = 1555; // Grundfreibetrag P-Konto (§ 899 ZPO, Stand 1.7.2025)
const sperren = k => k.sperren || (k.sperren = []);
const komplett = s => ['voll', 'nachlass', 'sanktion'].includes(s.art);

// Betrag, der wegen der vom Spieler gesetzten Sperren stehen bleiben muss
function gesperrt(k) {
  const l = sperren(k); if (!l.length) return 0;
  if (l.some(komplett)) return Infinity;
  let x = 0;
  for (const s of l) {
    if (s.art === 'betrag' || s.art === 'arrest') x += s.betrag || 0;
    if (s.art === 'pfaendung') x += Math.min(s.betrag || Infinity, Math.max(0, k.saldo - (k.pkonto ? FREIBETRAG : 0)));
  }
  return r2(x);
}
function verfuegbar(k) { const g = gesperrt(k); if (g === Infinity) return 0; return Math.max(0, r2(k.saldo - g + (sperren(k).length ? 0 : (k.dispo || 0)))); }
function sperrText(k) { return sperren(k).map(s => SPERRARTEN[s.art].split(' (')[0]).join(', '); }

// Ein Abfluss, den Kunde oder Dritte anstoßen (Überweisung, Geldautomat): geht nur, soweit nichts gesperrt ist
function abfluss(S, k, betrag, text, { karte } = {}) {
  if (!k || k.status !== 'aktiv') return 0;
  if (karte && k.karteGesperrt) { C.log(S, `${text}: abgelehnt (Karte gesperrt)`); return 0; }
  const x = r2(Math.min(betrag, verfuegbar(k)));
  if (x < betrag - 0.01) C.log(S, `${text}: ${x > 0 ? 'nur ' + eur(x) + ' ausgeführt' : 'abgelehnt'} (Sperre/Deckung)`);
  if (x > 0) B.umsatz(S, k, -x, text, 'extern');
  return x;
}

// ---------- Aktionen aus BankOS
function sperreSetzen(S, { konto, art, betrag, az }) {
  const k = B.konto(S, konto); if (!k || k.status !== 'aktiv') return fehler('Konto nicht gefunden.');
  if (!SPERRARTEN[art]) return fehler('Art der Sperre wählen.');
  az = String(az || '').trim(); if (az.length < 3) return fehler('Grund oder Aktenzeichen eintragen (für die Akte).');
  let b = null;
  if (art === 'betrag' || art === 'arrest') { b = Math.round(+String(betrag || '').replace(/\./g, '').replace(',', '.') * 100) / 100; if (!(b > 0)) return fehler('Gesperrten Betrag eingeben.'); }
  if (art === 'pfaendung' && betrag) { b = Math.round(+String(betrag).replace(/\./g, '').replace(',', '.') * 100) / 100; if (!(b > 0)) b = null; }
  const s = { id: C.nid(S), art, betrag: b, az, seit: S.zeit };
  sperren(k).push(s);
  C.log(S, `Konto ${k.nr}: ${SPERRARTEN[art]}${b ? ' ' + eur(b) : ''} (${az})`);
  require('./faelle.js').ereignis(S, { typ: 'sperre', konto: k.id, art, betrag: b });
  return { ok: true };
}
function sperreAufheben(S, { konto, id }) {
  const k = B.konto(S, konto); if (!k) return fehler('Konto nicht gefunden.');
  const i = sperren(k).findIndex(s => s.id === +id); if (i < 0) return fehler('Sperre nicht gefunden.');
  const [s] = sperren(k).splice(i, 1); C.log(S, `Konto ${k.nr}: Sperre aufgehoben (${SPERRARTEN[s.art]}, ${s.az})`);
  require('./faelle.js').ereignis(S, { typ: 'entsperrt', konto: k.id, art: s.art });
  return { ok: true };
}
function pkonto(S, { konto }) {
  const k = B.konto(S, konto); if (!k || k.produkt !== 'giro') return fehler('Nur ein Girokonto kann P-Konto werden.');
  if (k.pkonto) return fehler('Ist schon ein P-Konto.');
  if (B.B(S).konten.some(x => x.kunde === k.kunde && x.pkonto && x.status === 'aktiv')) return fehler('Jeder Mensch darf nur EIN P-Konto haben (§ 850k ZPO).');
  if (C.buerger(S, k.kunde).typ === 'firma') return fehler('P-Konten gibt es nur für natürliche Personen.');
  k.pkonto = S.zeit; k.dispo = 0;
  // Offene Pfändungen: gesichert werden muss nur, was über dem Freibetrag liegt
  for (const f of S.faelle.filter(f => f.status === 'offen' && f.typ === 'pfaendung' && f.daten.k === k.id)) f.daten.sichern = r2(Math.min(f.daten.forderung - (f.daten.gezahlt || 0), Math.max(0, k.saldo - FREIBETRAG)));
  C.log(S, `Konto ${k.nr} in P-Konto umgewandelt`);
  require('./faelle.js').ereignis(S, { typ: 'pkonto', konto: k.id });
  return { ok: true };
}
// Überweisung im Auftrag (z. B. Auszahlung an Erben, Rücküberweisung): der Spieler bucht selbst, Sperren gelten auch für ihn
function ueberweisung(S, { konto, iban, name, betrag, zweck, trotzSperre }) {
  const k = B.konto(S, konto); if (!k || k.status !== 'aktiv') return fehler('Konto nicht gefunden.');
  iban = String(iban || '').replace(/\s/g, '').toUpperCase(); if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(iban)) return fehler('IBAN prüfen.');
  name = String(name || '').trim(); if (name.length < 3) return fehler('Empfänger eintragen.');
  const b = Math.round(+String(betrag || '').replace(/\./g, '').replace(',', '.') * 100) / 100; if (!(b > 0)) return fehler('Betrag eingeben.');
  const ohne = trotzSperre && sperren(k).length && sperren(k).every(s => ['voll', 'betrag', 'nachlass'].includes(s.art));
  if (trotzSperre && !ohne && sperren(k).length) return fehler('Pfändung, Arrest und Sanktionen lassen keine Ausnahme zu.');
  if (ohne ? b > k.saldo + 0.001 : b > verfuegbar(k) + 0.001) return fehler(sperren(k).length ? `Das Konto ist gesperrt (${sperrText(k)}). Verfügbar: ${eur(verfuegbar(k))}.` : `Keine Deckung (verfügbar ${eur(verfuegbar(k))}).`);
  B.umsatz(S, k, -b, `ÜBERWEISUNG an ${name} ${iban.replace(/(.{4})/g, '$1 ').trim()}${zweck ? ' · ' + String(zweck).slice(0, 60) : ''}`, 'extern');
  (k.auftraege = k.auftraege || []).push({ z: S.zeit, iban, name, betrag: b, zweck: zweck || '', trotzSperre: !!ohne });
  require('./faelle.js').ereignis(S, { typ: 'ueberweisung', konto: k.id, iban, name, betrag: b });
  return { ok: true };
}

// ---------- Wahrheit: was gesichert bleiben musste und trotzdem abgeflossen ist
const HAFTUNG = {
  pfaendung: { von: 'x:anwalt', betreff: d => `Haftung als Drittschuldnerin – ${d.az}`, text: (d, x) => `Sehr geehrte Damen und Herren,\n\ntrotz zugestelltem Pfändungs- und Überweisungsbeschluss (${d.az}) haben Sie über das gepfändete Guthaben verfügen lassen. Nach § 829 ZPO war Ihnen jede Zahlung an den Schuldner verboten.\n\nWir nehmen Sie als Drittschuldnerin in Höhe von ${eur(x)} in Anspruch und erwarten Zahlung binnen 10 Tagen. Andernfalls erheben wir Drittschuldnerklage.\n\nMit freundlichen Grüßen\n\nDr. Hendrik Vossberg\nRechtsanwalt\nVossberg & Partner mbB · Kaiserstraße 40 · 53721 Siegburg\nTel. 02241 9744-0`, wert: { aufsicht: -2, ruf: -1 }, extra: 0 },
  arrest: { von: 'x:sta', betreff: d => `Verstoß gegen das Veräußerungsverbot – ${d.az}`, text: (d, x) => `Sehr geehrte Damen und Herren,\n\nnach Vollziehung des Vermögensarrests (${d.az}) sind von dem Konto des Beschuldigten ${eur(x)} abgeflossen. Die Pfändung bewirkt ein Veräußerungsverbot (§ 111h StPO); Verfügungen waren unwirksam gegenüber dem Land.\n\nIch fordere Sie auf, den Betrag aus eigenen Mitteln auf das Konto der Landesjustizkasse zu überweisen. Eine Mitteilung an die BaFin behalte ich mir vor.\n\n`, wert: { aufsicht: -3, ruf: -1 }, extra: 0, sig: 'sta' },
  sanktion: { von: 'x:bbksank', betreff: () => 'Verstoß gegen EU-Finanzsanktionen – Einleitung Bußgeldverfahren', text: (d, x) => `Sehr geehrte Damen und Herren,\n\nnach unseren Erkenntnissen wurden von einem einzufrierenden Konto (${d.listName}) noch ${eur(x)} verfügt. Gelder gelisteter Personen sind unverzüglich einzufrieren; jede Bereitstellung ist verboten (Art. 2 VO (EU) 269/2014).\n\nWir haben die Angelegenheit an das Hauptzollamt zur Prüfung eines Bußgeldverfahrens nach § 19 AWG abgegeben und die BaFin informiert.\n\n`, wert: { aufsicht: -6, ruf: -3 }, extra: 25000, sig: 'bbksank' },
  fristfall: { von: 'x:fiu', betreff: () => 'Anordnung nach § 40 GwG missachtet', text: (d, x) => `Sehr geehrte Damen und Herren,\n\ntrotz Untersagung nach § 40 Abs. 1 GwG wurden vom Konto ${eur(x)} verfügt. Wir haben die BaFin als zuständige Aufsichtsbehörde unterrichtet.\n\n`, wert: { aufsicht: -5 }, extra: 15000, sig: 'fiu' },
};
function pruefen(S) {
  for (const f of S.faelle.filter(f => f.status === 'offen' && f.daten.sichern > 0 && !f.daten.verletzt && HAFTUNG[f.typ])) {
    const k = B.konto(S, f.daten.k); if (!k) continue;
    if (k.saldo >= f.daten.sichern - 25) continue; // Kontoführungsentgelte bleiben außen vor
    const x = r2(f.daten.sichern - Math.max(0, k.saldo)); f.daten.verletzt = x; const hf = HAFTUNG[f.typ];
    // Die Behörde merkt es nicht sofort, sondern ein paar Tage später
    C.spaeter(S, C.R(S).int(60 * 24 * 2, 60 * 24 * 6), 'behoerde', { art: 'haftung', fall: f.id });
    C.fallLog(S, f, `Gesichertes Guthaben abgeflossen (${eur(x)})`);
  }
}
function haftungMelden(S, fid) {
  const f = C.fall(S, fid); if (!f || !f.daten.verletzt) return; const hf = HAFTUNG[f.typ]; const x = f.daten.verletzt;
  C.mail(S, { von: hf.von, betreff: hf.betreff(f.daten), text: hf.text(f.daten, x) + (hf.sig ? SIG[hf.sig](f.daten) : ''), fall: f.id, kat: 'Recht', wichtig: true });
  B.zahlen(S, 'sonstAufwand', x + hf.extra, `${hf.betreff(f.daten)}${hf.extra ? ' (inkl. Bußgeld)' : ''}`);
  C.wert(S, hf.wert, hf.betreff(f.daten));
}

// ---------- Signaturen der Absender (so stehen sie unter den echten Mails)
const SIG = {
  sta: d => `Mit freundlichen Grüßen\nIm Auftrag\n\nDr. Katrin Esser\nStaatsanwältin\n\nStaatsanwaltschaft Bonn\nHerwarthstraße 11 · 53115 Bonn\nTelefon 0228 7111-2417 · Telefax 0228 7111-2400\npoststelle@sta-bonn.nrw.de\n\nBitte bei Antwort angeben: ${d.az || ''}\nDiese Nachricht wurde über das Elektronische Gerichts- und Verwaltungspostfach versandt.`,
  polizei: d => `Mit freundlichen Grüßen\nIm Auftrag\n\nTobias Brenner, KOK\nKriminalkommissariat 22 – Betrug, Cybercrime\nDirektion Kriminalität\n\nKreispolizeibehörde Rhein-Sieg-Kreis\nFrankfurter Straße 12–18 · 53721 Siegburg\nTel. 02241 541-3221 · Fax 02241 541-3299\nkk22.rhein-sieg@polizei.nrw.de\n\nTagebuchnummer: ${d.tgb || ''}`,
  ag: d => `Hoffmann\nRechtspflegerin\n\nAmtsgericht Siegburg – Vollstreckungsgericht\nNeue Poststraße 16 · 53721 Siegburg\nTel. 02241 305-0 · Telefax 02241 305-300\n\nAusgefertigt: Schneider, Justizbeschäftigte als Urkundsbeamtin der Geschäftsstelle\nDieses Schreiben wurde maschinell erstellt und ist ohne Unterschrift gültig.`,
  bbksank: d => `Mit freundlichen Grüßen\n\nDeutsche Bundesbank\nServicezentrum Finanzsanktionen\nPostfach 10 06 02 · 80080 München\nTel. 089 2889-3800\nfinanzsanktionen@bundesbank.de\n\nwww.bundesbank.de/finanzsanktionen`,
  fiu: () => `Mit freundlichen Grüßen\nIm Auftrag\n\nZentralstelle für Finanztransaktionsuntersuchungen (FIU)\nbei der Generalzolldirektion\nPostfach 85 05 55 · 51030 Köln\n\nDiese Nachricht wurde automatisch über goAML erzeugt.`,
  nachlass: d => `Mit freundlichen Grüßen\n\nKrämer\nRechtspfleger\n\nAmtsgericht Siegburg – Nachlassgericht\nNeue Poststraße 16 · 53721 Siegburg\nTel. 02241 305-412\n\nGeschäftsnummer: ${d.nlaz || ''}`,
  finanzamt: () => `Mit freundlichen Grüßen\nIm Auftrag\n\nWeidenfeller\nErbschaftsteuerstelle\n\nFinanzamt Siegburg\nMühlenstraße 19 · 53721 Siegburg\nTel. 02241 105-0\npoststelle@fa-siegburg.nrw.de`,
  sparkasse: d => `Mit freundlichen Grüßen\n\nSparkasse KölnBonn\nZahlungsverkehr · Reklamationen und Rückrufe\nHahnenstraße 57 · 50667 Köln\nTel. 0221 226-1\nBIC COLSDE33\n\nUnser Zeichen: ${d.recallRef || ''}`,
};

// Termine 'behoerde' (aus faelle.termin)
function termin(S, d) { if (d.art === 'haftung') haftungMelden(S, d.fall); }

module.exports = { SPERRARTEN, FREIBETRAG, sperren, gesperrt, verfuegbar, sperrText, abfluss, sperreSetzen, sperreAufheben, pkonto, ueberweisung, pruefen, haftungMelden, termin, SIG, eur };
