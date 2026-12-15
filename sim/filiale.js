'use strict';
// Filiale Siegburg: Kundinnen und Kunden kommen herein. Du erfährst nur, wonach du fragst.
// Was sie mitbringen (Ausweis, Gehaltsabrechnung, Kontoauszüge …), liegt danach als Beleg in BankOS.
const K = require('./kalender.js');
const D = require('./daten.js');
const C = require('./kern.js');
const W = require('./welt.js');
const M = require('./markt.js');

const OEFFNUNG = [[9 * 60, 12 * 60 + 30], [14 * 60, 17 * 60]];
const FRAGEN = {
  anliegen: 'Was kann ich für Sie tun?', person: 'Darf ich Ihren Ausweis sehen?', beruf: 'Was machen Sie beruflich, und seit wann?', einkommen: 'Wie hoch ist Ihr Nettoeinkommen im Monat?',
  wohnen: 'Wohnen Sie zur Miete? Wie hoch ist die Warmmiete?', familie: 'Wie viele Personen leben in Ihrem Haushalt?', kredite: 'Haben Sie laufende Kredite oder Ratenzahlungen?',
  zweck: 'Wofür brauchen Sie das Geld?', betrag: 'Um welchen Betrag geht es?', laufzeit: 'An welche Laufzeit oder Rate haben Sie gedacht?', sicherheit: 'Welche Sicherheiten oder welches Eigenkapital bringen Sie mit?',
  herkunft: 'Woher stammt das Geld?', vergleich: 'Haben Sie schon Angebote anderer Banken?', firma: 'Wie laufen die Geschäfte (Umsatz, Gewinn)?',
};
const WORTE = { anliegen: ['anliegen', 'was kann ich', 'helfen'], person: ['ausweis', 'name', 'geburt', 'adresse', 'wohnhaft'], beruf: ['beruf', 'arbeit', 'arbeitgeber', 'job', 'seit wann', 'tätig'], einkommen: ['netto', 'einkommen', 'verdien', 'gehalt', 'rente'], wohnen: ['miete', 'wohn', 'eigentum'], familie: ['haushalt', 'kinder', 'familie', 'verheiratet', 'personen'], kredite: ['kredit', 'raten', 'schulden', 'finanzierung', 'leasing', 'verbindlich'], zweck: ['wofür', 'zweck', 'verwend', 'brauchen sie'], betrag: ['betrag', 'wie viel', 'wieviel', 'höhe', 'summe'], laufzeit: ['laufzeit', 'rate', 'monatlich', 'jahre'], sicherheit: ['sicherheit', 'eigenkapital', 'grundschuld', 'bürg'], herkunft: ['herkunft', 'woher', 'stammt', 'quelle'], vergleich: ['angebot', 'andere bank', 'vergleich', 'konkurrenz', 'sparkasse'], firma: ['umsatz', 'gewinn', 'geschäft', 'firma', 'betrieb', 'bwa'] };
const zuordnen = text => { const t = String(text || '').toLowerCase(); return Object.entries(WORTE).filter(([, w]) => w.some(x => t.includes(x))).map(([k]) => k); };
const eur = x => Math.round(x).toLocaleString('de-DE') + ' €';

function F(S) { return S.filiale || (S.filiale = { warte: [], aktuell: null, liste: [] }); }
const besuch = (S, id) => F(S).liste.find(v => v.id === +id);
const offen = z => { const m = K.minDesTages(z); return K.istDiensttag(z) && OEFFNUNG.some(([a, b]) => m >= a && m < b + (K.wochentag(z) === 4 && b === 17 * 60 ? 60 : 0)); };

// ---------- Tagesplanung: wie viele kommen heute und warum
function tagPlanen(S, heute) {
  const r = C.R(S); const ph = S.phase || 0;
  const ruf = S.markt.ruf || 20; const n = Math.max(1, Math.round((1.4 + ruf / 30 + (S.markt.werbung || 0) * 0.6 + (S.markt.web || 0)) * (0.7 + r() * 0.6)));
  const typen = [['konto', 3 * Math.exp(M.vorsprung(S, 'giro') * 1.2)], ['anlage', 2.2 * Math.exp(Math.max(M.vorsprung(S, 'tagesgeld'), M.vorsprung(S, 'festgeld12')) * 1.6)], ['kredit', 2.5 * Math.exp(M.vorsprung(S, 'raten') * 1.4)], ['baufi', 0.6 * Math.exp(M.vorsprung(S, 'baufi') * 3)], ['firma', 0.7 * Math.exp(M.vorsprung(S, 'firma') * 1.3)]];
  const kunden = S.buerger.filter(p => p.kunde && p.typ === 'privat' && require('./bank.js').giroVon(S, p.id));
  if (kunden.length && !(ph >= 1 && S.team && S.team.service)) typen.push(['service', Math.min(4, kunden.length / 6)]); // Service-Anliegen übernimmt sonst das Team (personal.js)
  for (let i = 0; i < n; i++) {
    const [a, b] = r.pick(OEFFNUNG); const z = heute + r.int(a, b - 15);
    C.um(S, z, 'filiale', { neu: r.weighted(typen) });
  }
}
function termin(S, d) { if (d.neu) ankunft(S, d.neu, d); }

function ankunft(S, typ, o = {}) {
  const r = C.R(S); const f = F(S);
  let p, sub = null;
  if (typ === 'service') { const kunden = S.buerger.filter(p => p.kunde && p.typ === 'privat' && require('./bank.js').giroVon(S, p.id)); if (!kunden.length) return null; p = r.pick(kunden); sub = r.weighted([['bar', 4], ['karte', 1.5], ['adresse', 1], ['beschwerde', 1], ['dispo', 1.2]]); }
  else if (typ === 'firma') p = W.neueFirma(S);
  else p = o.person ? C.buerger(S, o.person) : W.neuePerson(S, typ === 'baufi' ? { alter: r.int(28, 52) } : {});
  if (!p) return null;
  const v = { id: C.nid(S), bid: p.id, typ, sub, z: S.zeit, status: 'wartet', geduld: r.int(12, 35), dialog: [], fakten: {}, uebergeben: [], fragen: [], stimmung: 60 + r.int(-15, 15), wunsch: {} };
  bauen(S, v, p, r);
  f.liste.push(v); f.warte.push(v.id); if (f.liste.length > 400) f.liste.splice(0, f.liste.length - 400);
  // Jemand betritt die Filiale: Uhr sofort auf Echtzeit, damit niemand beim Vorspulen wegläuft
  const echtzeitGesetzt = S.tempo > 1 / 60 + 1e-9; if (echtzeitGesetzt) S.tempo = 1 / 60;
  C.toast(S, 'filiale', 'Kundin/Kunde in der Filiale', `${p.typ === 'firma' ? p.firma : (p.g === 'w' ? 'Eine Frau' : 'Ein Mann') + ', ca. ' + Math.round(p.alter / 5) * 5 + ' Jahre'} wartet am Beratungsplatz.${echtzeitGesetzt ? ' Die Uhr läuft jetzt in Echtzeit.' : ''}`, { besuch: v.id });
  return v;
}

function bauen(S, v, p, r) {
  const fk = (k, text) => { v.fakten[k] = { text, bekannt: false }; };
  const docs = ['ausweis'];
  const ichBin = p.typ === 'firma' ? `${p.g === 'w' ? 'Frau' : 'Herr'} ${p.n} von der ${p.firma}` : `${p.v} ${p.n}`;
  fk('person', p.typ === 'firma' ? `Hier, bitte. ${p.v} ${p.n}, ich bin ${p.rf === 'e.K.' ? 'Inhaber' + (p.g === 'w' ? 'in' : '') : 'Geschäftsführer' + (p.g === 'w' ? 'in' : '')} der ${p.firma}.` : `Bitte schön. ${p.v} ${p.n}, ich wohne ${p.strasse} in ${p.ort}.`);
  if (p.typ === 'privat') {
    fk('beruf', p.brutto ? `Ich bin ${p.beruf} bei ${p.ag}, ${p.seit ? 'seit ' + p.seit + ' Jahren' : 'seit ein paar Monaten'}${p.seit < 1 ? ', noch in der Probezeit' : ''}.` : 'Ich bin in Rente.');
    fk('wohnen', p.miete ? `Zur Miete, warm ${eur(p.miete)}.` : 'Wir wohnen im eigenen Haus, das ist abbezahlt.');
    fk('familie', p.haushalt === 1 ? 'Ich lebe allein.' : `Wir sind ${p.haushalt} Personen im Haushalt.`);
  }
  // Betrug: jemand, der mehr verdient, als er verdient
  const betrug = ['kredit', 'baufi'].includes(v.typ) && r.chance(0.16);
  const verschweigt = ['kredit', 'baufi'].includes(v.typ) && p.schulden && r.chance(0.45);
  const angabeNetto = betrug ? Math.round(p.netto * (1.45 + r() * 0.4) / 10) * 10 : p.netto;
  if (betrug) { p.fake = true; p.fakeNetto = angabeNetto; p.fakeAg = r.chance(0.5) ? r.pick(D.ARBEITGEBER_FAKE) : null; }
  if (p.typ === 'privat') fk('einkommen', p.brutto ? `Netto bekomme ich ${betrug ? 'gut ' : 'etwa '}${eur(angabeNetto)}${p.fakeAg ? ' bei ' + p.fakeAg.n : ''}.` : `Meine Rente sind ${eur(p.netto)} netto.`);
  fk('kredite', verschweigt ? 'Nein, nichts Nennenswertes.' : p.schulden ? `Ja, ich zahle ${eur(p.schulden)} im Monat für eine Finanzierung bei einer anderen Bank.` : 'Nein, keine.');
  v.wahr = { betrug, verschweigt };
  const bank = D.KONKURRENZ.find(k => k.id === p.hausbank) || D.KONKURRENZ[0];
  switch (v.typ) {
    case 'konto': {
      fk('anliegen', r.pick([`Ich möchte ein Girokonto bei Ihnen eröffnen. Bei der ${bank.name} zahle ich ${M.fmtP ? '' : ''}${S.markt.konk[bank.id].gebuehr.toFixed(2).replace('.', ',')} € im Monat, das ist mir zu viel.`, 'Ich hab gelesen, dass es hier eine neue Bank gibt. Ich würde gern mein Gehaltskonto zu Ihnen umziehen.', 'Ich ziehe gerade nach Siegburg und brauche ein Konto hier vor Ort.']));
      fk('vergleich', `Bei der ${bank.name} zahle ich ${S.markt.konk[bank.id].gebuehr.toFixed(2).replace('.', ',')} € Kontoführung im Monat.`);
      v.wunsch = { produkt: 'giro', maxGebuehr: S.markt.konk[bank.id].gebuehr, wechsel: true }; break;
    }
    case 'anlage': {
      const betrag = Math.round((5000 + r() * r() * 120000) / 1000) * 1000; const fest = r.chance(0.5); const dauer = fest ? r.pick([12, 36]) : 0;
      const herk = r.weighted([['Ersparnisse, liegt bisher auf dem Sparbuch', 5], ['eine Erbschaft von meiner Mutter', 2], ['der Verkauf meiner Eigentumswohnung', 1], ['bar, aus dem Geschäft meines Bruders, das ist eine längere Geschichte', betrag > 20000 ? 0.6 : 0]]);
      const konkZ = M.bester(S, fest ? 'festgeld' + dauer : 'tagesgeld');
      fk('anliegen', fest ? `Ich möchte Geld fest anlegen, für ${dauer === 12 ? 'ein Jahr' : 'drei Jahre'}.` : 'Ich suche ein Tagesgeldkonto mit ordentlichen Zinsen.');
      fk('betrag', `Es geht um ${eur(betrag)}.`); fk('herkunft', `Das ist ${herk}.`); fk('laufzeit', fest ? `${dauer} Monate.` : 'Ich will jederzeit ran können.');
      fk('vergleich', `Die ${r.pick(D.KONKURRENZ).name} hat mir ${(konkZ - r.int(0, 2) * 0.05).toFixed(2).replace('.', ',')} % angeboten.`);
      v.wunsch = { produkt: fest ? 'festgeld' + dauer : 'tagesgeld', betrag, minZins: Math.round((konkZ - 0.1) * 100) / 100 }; v.wahr.geldwaesche = herk.startsWith('bar'); if (v.wahr.geldwaesche) docs.push('bareinzahlung'); break;
    }
    case 'kredit': {
      const zw = r.pick([['Auto', 8000, 30000], ['neue Küche', 6000, 18000], ['Umschuldung meines Dispos und einer Ratenfinanzierung', 4000, 15000], ['Renovierung', 5000, 25000], ['Hochzeit', 5000, 15000]]);
      const betrag = Math.round(r.int(zw[1], zw[2]) / 500) * 500; const lz = r.pick([36, 48, 60, 72, 84]);
      fk('anliegen', `Ich bräuchte einen Kredit, ${zw[0] === 'Auto' ? 'für ein Auto' : 'für ' + zw[0]}.`); fk('zweck', `Für ${zw[0]}.`); fk('betrag', `${eur(betrag)}.`); fk('laufzeit', `${lz / 12} Jahre ungefähr, die Rate sollte nicht zu hoch sein.`);
      fk('vergleich', `Bei der TARGOBANK hätte ich ${M.konkurrenzZins(S, 'targo', 'raten').toFixed(2).replace('.', ',')} % bekommen.`);
      docs.push('gehalt', 'kontoauszug'); v.wunsch = { produkt: 'raten', betrag, lz, maxZins: M.konkurrenzZins(S, 'targo', 'raten') + 0.3 }; break;
    }
    case 'baufi': {
      const kp = Math.round(r.int(240, 620) / 5) * 5000; const ek = Math.round(kp * (0.08 + r() * 0.3) / 1000) * 1000; const betrag = Math.round((kp * 1.1 - ek) / 1000) * 1000;
      const objekt = r.pick(['eine Doppelhaushälfte in Siegburg-Kaldauen', 'eine Eigentumswohnung in Siegburg-Deichhaus', 'ein Reihenhaus in Hennef', 'ein älteres Einfamilienhaus in Lohmar', 'eine Wohnung in der Siegburger Innenstadt']);
      fk('anliegen', `Wir wollen ${objekt} kaufen und brauchen eine Finanzierung.`); fk('betrag', `Kaufpreis ${eur(kp)}, finanzieren müssten wir etwa ${eur(betrag)} mit Nebenkosten.`);
      fk('sicherheit', `Eigenkapital haben wir ${eur(ek)}. Die Bank bekommt natürlich die Grundschuld.`); fk('laufzeit', 'Zinsbindung zehn Jahre, Rate höchstens so wie jetzt die Miete plus ein bisschen.'); fk('zweck', `Kauf: ${objekt}.`);
      fk('vergleich', `Die Sparkasse hat uns ${M.konkurrenzZins(S, 'ksk', 'baufi').toFixed(2).replace('.', ',')} % angeboten.`);
      docs.push('gehalt', 'kontoauszug', 'expose'); v.wunsch = { produkt: 'baufi', betrag, kp, ek, lz: 300, maxZins: M.konkurrenzZins(S, 'ksk', 'baufi') + 0.15, objekt }; p.objektWert = Math.round(kp * (0.85 + r() * 0.25)); break;
    }
    case 'firma': {
      const zw = r.pick([['einen neuen Ofen und die Ladeneinrichtung', 40000, 120000], ['zwei neue Firmenfahrzeuge', 50000, 110000], ['Vorfinanzierung eines großen Auftrags', 30000, 150000], ['eine neue Maschine', 60000, 220000]]);
      const betrag = Math.round(r.int(zw[1], zw[2]) / 5000) * 5000;
      fk('anliegen', `Ich bin ${ichBin}. Wir brauchen eine Finanzierung für ${zw[0]}.`); fk('zweck', `Für ${zw[0]}.`); fk('betrag', `${eur(betrag)}.`);
      fk('firma', `Umsatz letztes Jahr rund ${eur(p.umsatz)}, ${p.gewinn > 0 ? 'Gewinn vor Steuern etwa ' + eur(p.gewinn) : 'unterm Strich ehrlich gesagt eine schwarze Null'}. ${p.ma} Leute arbeiten bei uns.`);
      fk('beruf', `Den Betrieb gibt es seit ${p.gegruendet}.`); fk('laufzeit', 'Fünf bis sieben Jahre wären gut.'); fk('sicherheit', 'Die Maschinen bzw. Fahrzeuge selbst, zur Not bürge ich persönlich.');
      fk('kredite', p.schulden ? `Bei der ${bank.name} läuft noch ein Darlehen, Restschuld ungefähr ${eur(p.schulden)}.` : 'Keine Bankschulden.');
      fk('vergleich', `Meine Hausbank, die ${bank.name}, ist da sehr zögerlich.`);
      docs.push('bwa', 'jahresabschluss'); v.wunsch = { produkt: 'firma', betrag, lz: 72, maxZins: M.konkurrenzZins(S, 'vrbank', 'firma') + 0.4 }; break;
    }
    case 'service': {
      const k = require('./bank.js').giroVon(S, p.id);
      const betrag = r.pick([100, 200, 250, 300, 500, 1000]);
      const t = { bar: `Ich möchte ${eur(betrag)} abheben.`, karte: 'Meine Girocard ist weg, ich glaube, sie wurde mir gestohlen. Können Sie die sperren?', adresse: `Ich bin umgezogen, neue Adresse ist ${r.pick(D.STRASSEN)[0]} ${r.int(1, 60)} in Siegburg.`, beschwerde: 'Mir wurde schon wieder eine Gebühr abgebucht, die ich nicht verstehe.', dispo: 'Können Sie meinen Dispo erhöhen? 1.500 € wären gut.' }[v.sub];
      fk('anliegen', t); v.wunsch = { sub: v.sub, betrag, konto: k ? k.id : null }; docs.length = 0; docs.push('ausweis'); break;
    }
  }
  v.mit = docs; v.hat = docs.filter(d => d === 'ausweis' || r.chance(0.7)); if (v.wahr.betrug) v.hat = [...new Set([...v.hat, 'gehalt'])];
}

// ---------- Gespräch
function ansprechen(S, { id }) {
  const f = F(S); if (f.aktuell) return { fehler: 'Du sprichst schon mit jemandem.' };
  const v = besuch(S, id || f.warte[0]); if (!v || v.status !== 'wartet') return { fehler: 'Niemand wartet.' };
  f.warte = f.warte.filter(x => x !== v.id); f.aktuell = v.id; v.status = 'gespraech'; v.beginn = S.zeit; const p = C.buerger(S, v.bid);
  v.dialog.push({ von: 'MIL', text: 'Guten Tag, willkommen bei der MKB. Mein Name ist Milovanovic.' });
  v.dialog.push({ von: v.bid, text: v.stimmung < 50 ? 'Tag. Ich warte schon eine Weile.' : `Guten Tag${p.typ === 'firma' ? ', ' + p.n : ''}.` });
  return { ok: true };
}
function fragen(S, { frage, text }) {
  const v = besuch(S, F(S).aktuell); if (!v) return { fehler: 'Kein Gespräch.' };
  const keys = frage ? [frage] : zuordnen(text);
  v.dialog.push({ von: 'MIL', text: text || FRAGEN[frage] });
  const ant = []; for (const k of keys) { const f = v.fakten[k]; if (f) { f.bekannt = true; ant.push(f.text); v.fragen.push(k); if (k === 'person' && !v.uebergeben.includes('ausweis')) uebergeben(S, v, ['ausweis']); } }
  const e = { von: v.bid, text: ant.length ? ant.join(' ') : keys.length ? 'Dazu kann ich Ihnen nichts sagen.' : 'Wie meinen Sie das?', keys, ki: !ant.length };
  v.dialog.push(e);
  return { ok: true, eintrag: v.dialog.length - 1, ki: !!text };
}
function unterlagenAnfordern(S, { liste }) {
  const v = besuch(S, F(S).aktuell); if (!v) return { fehler: 'Kein Gespräch.' };
  const will = [].concat(liste || v.mit).filter(Boolean); const da = will.filter(d => v.hat.includes(d)); const fehlt = will.filter(d => !v.hat.includes(d) && v.mit.includes(d));
  v.dialog.push({ von: 'MIL', text: `Für Ihr Anliegen bräuchte ich bitte: ${will.map(d => BELEGNAME[d] || d).join(', ')}.` });
  uebergeben(S, v, da);
  v.dialog.push({ von: v.bid, text: (da.length ? `Hier: ${da.map(d => BELEGNAME[d]).join(', ')}.` : '') + (fehlt.length ? ` ${fehlt.map(d => BELEGNAME[d]).join(' und ')} habe ich nicht dabei, das schicke ich Ihnen per Mail.` : '') || 'Das habe ich alles nicht.' });
  if (fehlt.length) { v.nachreichen = fehlt; C.spaeter(S, C.R(S).int(60 * 18, 60 * 50), 'filiale', { nachreichen: v.id }); }
  return { ok: true };
}
const BELEGNAME = { ausweis: 'Personalausweis', gehalt: 'Gehaltsabrechnungen (3 Monate)', kontoauszug: 'Kontoauszüge (3 Monate)', expose: 'Exposé und Grundbuchauszug', bwa: 'aktuelle BWA', jahresabschluss: 'Jahresabschluss', bareinzahlung: 'Bargeld (Einzahlung)' };
function uebergeben(S, v, liste) { const ids = {}; for (const d of liste) if (!v.uebergeben.includes(d)) { v.uebergeben.push(d); const b = require('./belege.js').erzeugen(S, v, d); const l = [].concat(b || []); if (l.length) ids[d] = l[0].id; } return ids; }
function nachreichen(S, v) {
  const p = C.buerger(S, v.bid); if (!v.nachreichen || !v.nachreichen.length) return;
  const ids = uebergeben(S, v, v.nachreichen);
  C.mail(S, { von: 'b:' + v.bid, betreff: 'Unterlagen', text: `Guten Tag Herr Milovanovic,\n\nwie besprochen hier die fehlenden Unterlagen: ${v.nachreichen.map(d => BELEGNAME[d]).join(', ')}.\n\nViele Grüße\n${p.v} ${p.n}`, anh: v.nachreichen.map(d => BELEGNAME[d] + '.pdf'), anhBeleg: v.nachreichen.map(d => ids[d] || null) });
  v.nachreichen = [];
}

function verabschieden(S, { text }) {
  const f = F(S); const v = besuch(S, f.aktuell); if (!v) return { fehler: 'Kein Gespräch.' };
  v.dialog.push({ von: 'MIL', text: text || 'Vielen Dank für Ihren Besuch, wir melden uns.' });
  v.status = 'fertig'; v.ende = S.zeit; f.aktuell = null;
  const p = C.buerger(S, v.bid); p.bekannt = true;
  // Bewertung: was hätte passieren müssen?
  const maengel = []; const B = require('./bank.js');
  if (v.typ === 'konto' && !B.giroVon(S, v.bid)) maengel.push('kein Girokonto eröffnet');
  if (v.typ === 'anlage' && !B.kontenVon(S, v.bid).some(k => k.produkt === v.wunsch.produkt)) maengel.push('keine Anlage eröffnet');
  if (['kredit', 'baufi', 'firma'].includes(v.typ) && !(S.antraege || []).some(a => a.kunde === v.bid)) maengel.push('kein Kreditantrag angelegt');
  if (v.typ === 'service' && !v.erledigt) maengel.push('Anliegen nicht erledigt');
  if (v.typ !== 'service' && !v.fragen.includes('person') && !v.uebergeben.includes('ausweis')) maengel.push('Ausweis nicht gesehen (Legitimation fehlt)');
  const d = maengel.length ? -2 : 1.2; C.wert(S, { kunden: d, ruf: maengel.length ? -0.5 : 0.4 }, `Beratung ${p.v || p.firma}`);
  v.maengel = maengel; S.stat = S.stat || {}; S.stat.beratungen = (S.stat.beratungen || 0) + 1;
  return { ok: true, maengel };
}
function tick(S) {
  const f = F(S);
  for (const id of f.warte.slice()) { const v = besuch(S, id); if (v && S.zeit - v.z > v.geduld) { f.warte = f.warte.filter(x => x !== id); v.status = 'gegangen'; C.wert(S, { kunden: -1.5, ruf: -0.4 }, 'Kunde ist gegangen, zu lange gewartet'); C.toast(S, 'filiale', 'Kunde gegangen', 'Jemand hat zu lange gewartet und ist wieder gegangen.', {}); } }
  // Feierabend-Gespräch läuft weiter, aber nach Schließung kommt niemand mehr dran
  if (!offen(S.zeit) && K.minDesTages(S.zeit) > 17 * 60 + 30) for (const id of f.warte.splice(0)) { const v = besuch(S, id); if (v) v.status = 'gegangen'; }
}

function ansicht(S) {
  const f = F(S); const B = require('./bank.js');
  const z = v => { const p = C.buerger(S, v.bid); return { ...v, person: p.typ === 'firma' ? `${p.v} ${p.n} (${p.firma})` : (v.fragen.includes('person') || v.uebergeben.includes('ausweis') || p.kunde ? `${p.v} ${p.n}` : (p.g === 'w' ? 'Kundin' : 'Kunde') + `, ca. ${Math.round(p.alter / 5) * 5}`), g: p.g, alter: p.alter, firma: p.typ === 'firma', typBekannt: v.fragen.includes('anliegen') || v.dialog.length > 4, kunde: p.kunde, wartet: S.zeit - v.z, fakten: Object.fromEntries(Object.entries(v.fakten).filter(([, x]) => x.bekannt).map(([k, x]) => [k, x.text])), dialog: v.dialog.map(d => ({ ...d, name: d.von === 'MIL' ? 'Ich' : (p.typ === 'firma' ? `${p.v} ${p.n}` : `${p.v} ${p.n}`) })), konten: B.kontenVon(S, v.bid).map(k => ({ id: k.id, nr: k.nr, produkt: k.produkt, saldo: k.saldo })) }; };
  return { offen: offen(S.zeit), warte: f.warte.map(id => z(besuch(S, id))), aktuell: f.aktuell ? z(besuch(S, f.aktuell)) : null, fragen: FRAGEN, belege: BELEGNAME, heute: f.liste.filter(v => K.tagBeginn(v.z) === K.tagBeginn(S.zeit) && v.status !== 'wartet' && v.id !== f.aktuell).map(v => { const x = z(v); return { id: x.id, person: x.person, typ: v.typ, status: v.status, maengel: v.maengel || [] }; }) };
}

module.exports = { OEFFNUNG, FRAGEN, BELEGNAME, F, besuch, offen, tagPlanen, termin, ankunft, ansprechen, fragen, unterlagenAnfordern, verabschieden, nachreichen, tick, ansicht, zuordnen, uebergeben };
