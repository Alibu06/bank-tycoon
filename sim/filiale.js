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
  altkonto: 'Bei welcher Bank ist Ihr bisheriges Konto? Wie lautet die IBAN?',
  anliegen: 'Was kann ich für Sie tun?', person: 'Darf ich Ihren Ausweis sehen?', kontakt: 'Unter welcher Telefonnummer und E-Mail-Adresse erreiche ich Sie?', beruf: 'Was machen Sie beruflich, und seit wann?', einkommen: 'Wie hoch ist Ihr Nettoeinkommen im Monat?',
  wohnen: 'Wohnen Sie zur Miete? Wie hoch ist die Warmmiete?', familie: 'Wie viele Personen leben in Ihrem Haushalt?', partner: 'Leben Sie mit jemandem zusammen? Wer ist das?', p_beruf: 'Was macht Ihr Partner bzw. Ihre Partnerin beruflich?', p_einkommen: 'Wie viel verdient Ihr Partner bzw. Ihre Partnerin netto?', kredite: 'Haben Sie laufende Kredite oder Ratenzahlungen?',
  zweck: 'Wofür brauchen Sie das Geld?', betrag: 'Um welchen Betrag geht es?', laufzeit: 'An welche Laufzeit oder Rate haben Sie gedacht?', sicherheit: 'Welche Sicherheiten oder welches Eigenkapital bringen Sie mit?',
  herkunft: 'Woher stammt das Geld?', vergleich: 'Haben Sie schon Angebote anderer Banken?', firma: 'Wie laufen die Geschäfte (Umsatz, Gewinn)?',
};
const WORTE = { altkonto: ['bisherige bank', 'bisherigen bank', 'alte bank', 'alten bank', 'altes konto', 'bisheriges konto', 'iban', 'welcher bank', 'wo haben sie ihr konto', 'wo ist ihr konto'], anliegen: ['anliegen', 'was kann ich', 'helfen'], person: ['ausweis', 'name', 'geburt', 'adresse', 'wohnhaft'], kontakt: ['telefon', 'handy', 'rufnummer', 'e-mail', 'email', 'mailadresse', 'erreiche ich', 'erreichen', 'kontaktdaten'], beruf: ['beruf', 'arbeit', 'arbeitgeber', 'job', 'seit wann', 'tätig'], einkommen: ['netto', 'einkommen', 'verdien', 'gehalt', 'rente'], wohnen: ['miete', 'wohn', 'eigentum'], familie: ['haushalt', 'kinder', 'familie', 'verheiratet', 'personen'], kredite: ['kredit', 'raten', 'schulden', 'finanzierung', 'leasing', 'verbindlich'], zweck: ['wofür', 'zweck', 'verwend', 'brauchen sie'], betrag: ['betrag', 'wie viel', 'wieviel', 'höhe', 'summe'], laufzeit: ['laufzeit', ' rate', 'monatlich', 'jahre'], sicherheit: ['sicherheit', 'eigenkapital', 'grundschuld', 'bürg'], herkunft: ['herkunft', 'woher', 'stammt', 'quelle'], vergleich: ['angebot', 'andere bank', 'vergleich', 'konkurrenz', 'sparkasse'], firma: ['umsatz', 'gewinn', 'geschäft', 'firma', 'betrieb', 'bwa'] };
const zuordnen = text => { const t = String(text || '').toLowerCase(); return Object.entries(WORTE).filter(([, w]) => w.some(x => t.includes(x))).map(([k]) => k); };
// Fragen nach dem Partner / der Partnerin („Wie viel verdient Ihre Frau?“) gehen an die Angaben zur zweiten Person
const PARTNERW = /partner|lebensgef|ehefrau|ehemann|ehepartner|gatt(e|in)|freundin|\bfreund\b|verlobt|verheiratet|ihre frau|ihr mann|ihrer frau|ihrem mann|ihres mannes|wer ist wir|wer ist „wir|mit wem|mitantrag|zweite[rn]? (person|einkommen|verdiener)/i;
// Satzteile einzeln deuten: „Was machen Sie beruflich, und wie viel verdient Ihre Partnerin?“ = Beruf + Netto Partnerin
const teile = text => String(text || '').split(/[.?!;\n]+|,\s*|\s+(?:und|sowie|außerdem)\s+/i).map(x => x.trim()).filter(Boolean);
function deuten(text) { const out = []; for (const t of teile(text)) for (const k of deutenTeil(t)) if (!out.includes(k)) out.push(k); return out; }
function deutenTeil(text) {
  const t = String(text || '').toLowerCase(); let keys = zuordnen(t);
  if (/abrechnung|kontoauszü|kontoauszug|nachweis/.test(t)) { keys = keys.filter(k => k !== 'einkommen'); if (!keys.length) return []; } // Unterlagen anfordern ist keine Frage
  if (keys.length > 1 && keys.includes('betrag') && !/betrag|höhe|summe|kreditsumme/.test(t)) keys = keys.filter(k => k !== 'betrag');
  if (PARTNERW.test(t)) {
    keys = keys.map(k => k === 'einkommen' ? 'p_einkommen' : k === 'beruf' ? 'p_beruf' : k).filter(k => k !== 'familie' && k !== 'person');
    if (!keys.some(k => k.startsWith('p_'))) keys.unshift('partner');
  }
  return [...new Set(keys)];
}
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
    const typ = r.weighted(typen);
    // Kreditanfragen kommen oft erst schriftlich (Mail), die Prüfung läuft dann über Rückfragen per Mail
    if (['kredit', 'baufi', 'firma'].includes(typ) && r.chance(typ === 'baufi' ? 0.55 : 0.35)) C.um(S, heute + r.int(7 * 60, 21 * 60), 'filiale', { post: typ });
    else C.um(S, z, 'filiale', { neu: typ });
  }
}
function termin(S, d) {
  if (d.neu) ankunft(S, d.neu, d);
  if (d.post) anfrageSchriftlich(S, d.post, d);
  if (d.antwort) mailAntwortSenden(S, d);
  if (d.wieder) wiederkommen(S, d.wieder);
  if (d.nachhaken) nachhaken(S, d.nachhaken);
}

function ankunft(S, typ, o = {}) {
  const r = C.R(S); const f = F(S);
  let p, sub = null;
  let zvA = null;
  if (typ === 'service') {
    // Anliegen zum Zahlungsverkehr (Lastschrift zurück, Dauerauftrag, Auszug …) haben Vorrang, wenn jemand angekündigt ist
    if ((S.zvBesuche || []).length || r.chance(0.35)) { zvA = require('./zahlungsverkehr.js').besuchsAnliegen(S, r); if (zvA) { p = C.buerger(S, zvA.bid); sub = 'zv'; } }
    if (!zvA) { const kunden = S.buerger.filter(p => { if (!p.kunde || p.typ !== 'privat') return false; const g = require('./bank.js').giroVon(S, p.id); return g && g.saldo > 300; }); if (!kunden.length) return null; p = r.pick(kunden); sub = r.weighted([['bar', 4], ['karte', 1.5], ['adresse', 1], ['beschwerde', 1], ['dispo', 1.2]]); }
  }
  else if (typ === 'firma') p = W.neueFirma(S);
  else p = o.person ? C.buerger(S, o.person) : W.neuePerson(S, typ === 'baufi' ? { alter: r.int(28, 52) } : {});
  if (!p) return null;
  const v = { id: C.nid(S), bid: p.id, typ, sub, z: S.zeit, status: 'wartet', geduld: r.int(12, 35), dialog: [], fakten: {}, uebergeben: [], fragen: [], stimmung: 60 + r.int(-15, 15), wunsch: {} };
  if (zvA) { v.zvAnliegen = zvA.id; zvA.besuch = v.id; }
  bauen(S, v, p, r);
  f.liste.push(v); f.warte.push(v.id); if (f.liste.length > 400) f.liste.splice(0, f.liste.length - 400);
  // Jemand betritt die Filiale: Uhr sofort auf Echtzeit, damit niemand beim Vorspulen wegläuft
  const echtzeitGesetzt = S.tempo > 1 / 60 + 1e-9; if (echtzeitGesetzt) S.tempo = 1 / 60;
  C.toast(S, 'filiale', 'Kundin/Kunde in der Filiale', `${p.typ === 'firma' ? p.firma : (p.g === 'w' ? 'Eine Frau' : 'Ein Mann') + ', ca. ' + Math.round(p.alter / 5) * 5 + ' Jahre'} wartet am Beratungsplatz.${echtzeitGesetzt ? ' Die Uhr läuft jetzt in Echtzeit.' : ''}`, { besuch: v.id });
  return v;
}

// ---------- Schriftliche Anfrage: Kundin/Kunde schreibt erst eine Mail, du fragst per Mail nach
const TITEL = { kredit: 'Anfrage Privatkredit', baufi: 'Anfrage Baufinanzierung', firma: 'Finanzierungsanfrage' };
function anfrageSchriftlich(S, typ) {
  const r = C.R(S); const f = F(S);
  const p = typ === 'firma' ? W.neueFirma(S) : W.neuePerson(S, typ === 'baufi' ? { alter: r.int(28, 52) } : {}); if (!p) return null;
  const v = { id: C.nid(S), bid: p.id, typ, sub: null, z: S.zeit, status: 'schriftlich', kanal: 'mail', geduld: 0, dialog: [], fakten: {}, uebergeben: [], fragen: [], stimmung: 60, wunsch: {} };
  bauen(S, v, p, r); f.liste.push(v); if (f.liste.length > 400) f.liste.splice(0, f.liste.length - 400);
  const nenne = ['anliegen', 'betrag']; if (typ !== 'kredit' || r.chance(0.5)) nenne.push('laufzeit');
  for (const k of nenne) if (v.fakten[k]) { v.fakten[k].bekannt = true; v.fragen.push(k); }
  const anh = []; if (typ === 'baufi' && v.hat.includes('expose') && r.chance(0.6)) anh.push('expose');
  const ids = uebergeben(S, v, anh);
  const anrede = r.chance(0.7) ? 'Sehr geehrte Damen und Herren,' : 'Hallo,';
  const tel = p.tel ? `\nTel. ${p.tel}` : '';
  const text = `${anrede}\n\n${nenne.map(k => v.fakten[k].text).join(' ')}\n\n${r.pick(['Was brauchen Sie dafür von mir?', 'Können Sie mir sagen, ob das bei Ihnen möglich ist und welche Unterlagen Sie brauchen?', 'Ich freue mich auf ein Angebot.', 'Wie geht es jetzt weiter?'])}${anh.length ? '\n\nDas Exposé hänge ich schon mal an.' : ''}\n\nMit freundlichen Grüßen\n${p.typ === 'firma' ? `${p.v} ${p.n}\n${p.firma}` : `${p.v} ${p.n}`}${tel}`;
  const m = C.mail(S, { von: 'b:' + p.id, betreff: `${TITEL[typ]}${v.wunsch.objekt ? ' – ' + v.wunsch.objekt.replace(/^(eine|ein) /, '') : ''}`, text, kat: 'Kunden', ...anhaenge(ids) });
  v.mail = m && m.id;
  C.um(S, K.inDiensttagen(S.zeit, 3) + 10 * 60, 'filiale', { nachhaken: v.id });
  return v;
}
// Letzte Anfrage/Beratung dieser Person, auf die sich eine Mail beziehen kann (30 Tage)
function vorgangVon(S, bid) { return F(S).liste.slice().reverse().find(v => v.bid === bid && v.typ !== 'service' && S.zeit - v.z < 30 * K.TAG && v.status !== 'gegangen' && v.status !== 'verloren'); }

// alte Spielstände: „Erzieher/in“ -> passende Form
function berufForm(p) { const b = String(p.beruf || ''); const w = p.g === 'w';
  if (b === 'Bürokauffrau/-mann') return w ? 'Bürokauffrau' : 'Bürokaufmann'; if (b === 'Polizeibeamter/-beamtin') return w ? 'Polizeibeamtin' : 'Polizeibeamter';
  if (b === 'Verwaltungsangestellte/r') return w ? 'Verwaltungsangestellte' : 'Verwaltungsangestellter';
  return b.replace(/\/in\b/, w ? 'in' : '').replace(/ Versicherung$/, ' bei einer Versicherung').replace(/^Pflegefachkraft$/, w ? 'Pflegefachfrau' : 'Pflegefachmann'); }
// Angebote/Hinweise zum Girokonto, die keine Frage nach Fakten sind (Karte, Kreditkarte, Kontowechsel)
const KARTE_RE = /giro-?card|giro-?karte|bank-?karte|ec-?karte|debit-?karte|konto-?karte|\bkarte\b/i, KREDIT_RE = /kredit-?karte|\bvisa\b/i, WECHSEL_RE = /unterschreib|unterschrift|konto-?wechsel|wechsel|ermächtigung|alte(s|n)? (bank|konto)/i, NICHTS_RE = /\b(nicht|nichts|nix|kein\w*)\b/i;
// Kurze Antworten („richtig“, „ja“, „nein“) auf die letzte Frage des Kunden: feste Reaktion statt KI
const JA_RE = /^(ja|jo|jap|jep|genau|richtig|korrekt|stimmt|ok(ay)?|gut|alles klar|passt|sicher|natürlich|klar|so ist es|exakt|absolut|selbstverständlich|richtig so)\b/i, NEIN_RE = /^(nein|nee|nö|leider nicht|nicht ganz|nicht ganz)\b/i;
const ABSCHIED_RE = /(schönen tag|schönen abend|schönes wochenende|schöne feiertage|frohe weihnachten|guten heimweg|auf wiedersehen|wiedersehen|tschüss|tschüs|ciao|bis bald|bis dann|bis zum nächsten mal|machen sie('s| es) gut|alles gute|einen schönen|danke für ihren besuch|wir hören uns|wir sehen uns)/i;
const DANKE_RE = /^(vielen )?(dank|danke)( schön| sehr| ihnen)?[.!]*$/i, MOMENT_RE = /(einen? (moment|augenblick|sekunde)|kurz warten|bitte warten|gleich wieder da|ich schaue kurz|ich prüfe das kurz)/i, NOCH_RE = /(sonst noch|noch etwas|noch was|noch fragen|weitere fragen|weiteres anliegen|kann ich (ihnen )?(sonst|noch)|war das alles|ist das alles|haben sie noch)/i, HALLO_RE = /^(hallo|guten (tag|morgen|abend)|moin|servus|grüß gott|herzlich willkommen)[\s,.!]*$/i, WIEGEHTS_RE = /wie geht('s| es)( ihnen)?/i;
function offeneWuensche(S, v) {
  const l = []; const B = require('./bank.js');
  if (v.typ === 'konto' && !B.giroVon(S, v.bid)) l.push('Und das Girokonto – machen wir das heute noch fertig?');
  if (v.giroNeu && !require('./zahlungsverkehr.js').wechselVon(S, v.giroNeu)) l.push('Und der Kontowechsel? Ich dachte, den machen wir gleich mit.');
  if (v.giroNeu && !v.girocard) l.push('Bekomme ich eigentlich auch eine Karte zum Konto?');
  if (v.wunsch && v.wunsch.visa && !v.visa && v.giroNeu && !v.visaNein) l.push('Und was ist mit der Visa-Kreditkarte, die ich gern hätte?');
  if (v.typ === 'service' && !v.erledigt) l.push('Aber mein Anliegen ist noch nicht erledigt.');
  return l;
}
function floskel(S, v, text) {
  const t = String(text || '').trim(); if (t.length > 160) return null; const r = C.R(S);
  if (ABSCHIED_RE.test(t)) { const o = offeneWuensche(S, v); if (o.length && !v.erinnert) { v.erinnert = true; return { text: 'Moment, eine Sache noch: ' + o[0] }; } return { text: r.pick(['Danke, Ihnen auch! Auf Wiedersehen.', 'Vielen Dank, Ihnen auch einen schönen Tag. Tschüss!', 'Danke für die Hilfe. Ihnen auch alles Gute!']), ende: true }; }
  if (NOCH_RE.test(t)) { const o = offeneWuensche(S, v); return { text: o.length ? o.join(' ') : 'Nein, das war alles. Vielen Dank!' }; }
  if (DANKE_RE.test(t)) return { text: r.pick(['Gern.', 'Ich danke Ihnen!', 'Nichts zu danken.']) };
  if (MOMENT_RE.test(t)) return { text: r.pick(['Kein Problem, ich warte.', 'Klar, lassen Sie sich Zeit.']) };
  if (WIEGEHTS_RE.test(t)) return { text: 'Gut, danke der Nachfrage. Und Ihnen?' };
  if (HALLO_RE.test(t)) return { text: 'Hallo.' };
  return null;
}
// Aussage des Beraters ohne Frage (z. B. „Die IBAN Ihres Festgeldkontos lautet …“): passend quittieren statt „nichts sagen“
function neutral(S, v, text) {
  const t = String(text || ''); const r = C.R(S);
  if (/\bDE\d{2}[\s\d]{10,}/i.test(t) || /iban|kontonummer/i.test(t)) return v.typ === 'anlage' ? 'Danke, ich schreibe sie mir auf. Dann überweise ich das Geld in den nächsten Tagen dorthin.' : 'Danke, die schreibe ich mir auf.';
  if (/zins|prozent|%/i.test(t)) return r.pick(['Gut, das klingt ordentlich.', 'Verstehe. Das passt für mich.']);
  if (/post|brief|zugeschickt|zusenden|per mail/i.test(t)) return r.pick(['Gut, dann warte ich auf die Post.', 'Prima, danke.']);
  return r.pick(['Alles klar.', 'Gut, danke.', 'In Ordnung.', 'Verstehe.']);
}
function kurzantwort(S, v, text) {
  const t = String(text || '').trim(); if (t.length > 90) return null;
  const ja = JA_RE.test(t), nein = NEIN_RE.test(t); const o = v.offen;
  if (o === 'wechsel_was' && (ja || nein || /unterschreib|ermächtigung|formular/i.test(t))) return 'Gut. Und was genau brauchen Sie von mir? Die IBAN meines alten Kontos habe ich jedenfalls dabei.';
  if (o === 'wechsel_fertig') { v.offen = null; if (nein) return 'Was muss ich denn dann noch selbst machen?'; if (ja) { const w = v.giroNeu && require('./zahlungsverkehr.js').wechselVon(S, v.giroNeu); const bank = v.offenBank || 'alten Bank'; return w && w.opt && w.opt.saldo ? `Prima. Dann kündige ich bei der ${bank} nichts selbst – das alte Konto wird ja zum Wechseldatum geschlossen und das Geld kommt zu Ihnen. Ab dann läuft auch das Gehalt bei Ihnen ein.` : `Prima. Das alte Konto bei der ${bank} lasse ich erst einmal offen, aber Gehalt und Abbuchungen laufen ab dem Wechseldatum bei Ihnen.`; } }
  if (o === 'visa_preis' && (ja || /\d/.test(t))) { v.offen = null; const n = +((/(\d+)/.exec(t) || [])[1] || 0); if (n > 60) { v.visaNein = true; return 'Hm, das ist mir zu viel. Dann lasse ich die Kreditkarte erst einmal.'; } v.wunsch = { ...(v.wunsch || {}), visa: true }; return 'Das ist in Ordnung. Dann nehme ich die Visa.'; }
  if (o === 'visa_preis' && nein) { v.offen = null; v.visaNein = true; return 'Gut, dann erst einmal ohne.'; }
  if (ja || nein) { v.offen = null; return nein ? 'Ach so, gut.' : C.R(S).pick(['Gut.', 'Prima.', 'Alles klar.', 'Schön.']); }
  return null;
}
function girokontoGespraech(S, v, text) {
  const t0 = String(text || ''); const teile = t0.split(/(?<=[.?!])\s+/).filter(Boolean); const out = [];
  for (const x of (teile.length > 1 ? teile : [t0])) { const g = gk1(S, v, x); if (g && !out.includes(g)) out.push(g); }
  return out.length ? out.join(' ') : null;
}
function gk1(S, v, text) {
  const t = String(text || ''); const B = require('./bank.js'); const ZV = require('./zahlungsverkehr.js');
  const k = B.giroVon(S, v.bid); const r = C.R(S);
  if (KREDIT_RE.test(t)) {
    if (k && (k.karten || []).some(c => c.art === 'visa')) return 'Die Kreditkarte haben wir doch eben schon beantragt.';
    if (v.wunsch && v.wunsch.visa) return 'Ja, genau – eine Visa hätte ich gern dazu. Ein paar tausend Euro Rahmen reichen mir völlig.';
    if (r.chance(0.35)) { v.offen = 'visa_preis'; return 'Was kostet die denn im Jahr? Wenn es nicht zu teuer ist, nehme ich eine Visa gern mit.'; }
    v.visaNein = true; return 'Nein danke, eine Kreditkarte brauche ich nicht.';
  }
  if (KARTE_RE.test(t) && !/sperr/i.test(t)) {
    if (!k) return 'Gern – aber dafür brauche ich ja erst einmal das Konto, oder?';
    if ((k.karten || []).some(c => c.art === 'giro' && ['bestellt', 'aktiv'].includes(c.status))) return 'Die haben Sie doch schon bestellt, oder? Kommt die per Post?';
    return r.pick(['Ja, natürlich, ohne Karte komme ich ja nicht an mein Geld.', 'Ja, bitte. Kommt die PIN getrennt?', 'Ja, gern. Wie lange dauert das, bis die da ist?']);
  }
  if (WECHSEL_RE.test(t) && v.typ === 'konto') {
    const w = k && ZV.wechselVon(S, k.id);
    if (w && !['gescheitert'].includes(w.status)) return 'Die Ermächtigung habe ich doch schon unterschrieben. Dann kümmern Sie sich um den Rest?';
    if (!k) return 'Gern, aber erst brauche ich ja das neue Konto.';
    if (NICHTS_RE.test(t) && /unterschreib|unterschrift/i.test(t)) return 'Ach so? Und woher weiß meine alte Bank dann, dass sie alles zu Ihnen schicken soll? Ich dachte, dafür brauchen Sie eine Unterschrift von mir.';
    return 'Gut. Dann zeigen Sie mir, wo ich unterschreiben muss. Die IBAN meines alten Kontos haben Sie ja.';
  }
  return null;
}
const ABSAGE_RE = /(kein(en)? (kredit|kreditangebot|kreidtangebot|angebot|darlehen|finanzierung)\w*|können (wir|ich) (ihnen )?(das |den kredit |die finanzierung )?(leider )?nicht|leider (nicht|kein)|muss (ich|wir) (ihnen )?(leider )?absagen|lehnen (wir|ich) (das |den antrag )?ab|eine absage|nicht finanzieren)/i;
const ZUSAGE = /melde mich|melden uns|(komme|kommen|meld\w*) .{0,25}(auf sie zu|bei ihnen)|schicke ihnen|sende ihnen|schreibe ihnen|rufe sie .{0,20}an|bekommen (sie|von mir) .{0,20}angebot|mit einem angebot|ein angebot (zu|per)|in den nächsten tagen|(die|ein paar) tage|alles notiert|notiert habe/i;
const KURZDOC = { ausweis: 'Ausweiskopie', gehalt: 'Gehaltsabrechnungen', gehalt2: 'Gehaltsabrechnungen meines Partners', kontoauszug: 'Kontoauszüge', expose: 'das Exposé', bwa: 'die BWA', jahresabschluss: 'den Jahresabschluss', bareinzahlung: 'den Einzahlungsbeleg' };
const DOCW = { ausweis: /ausweis|reisepass|legitimation/, gehalt: /gehalt|lohnabrechnung|lohnzettel|verdienstbescheinigung|abrechnung|einkommensnachweis|rentenbescheid/, kontoauszug: /kontoauszug|auszüge|kontoumsätze|umsatzliste/, expose: /expos|grundbuch|objektunterlagen|kaufvertrag|flurkarte|wohnfläche/, bwa: /\bbwa\b|betriebswirtschaftliche/, jahresabschluss: /jahresabschluss|bilanz/ };
// Du schreibst der Person (Mail): sie beantwortet erkannte Fragen und schickt angeforderte Unterlagen – ein paar Stunden später
function mailEingang(S, ev) {
  if (ev.typ !== 'mail_an' || !String(ev.an || '').startsWith('b:') || ev.cc) return;
  const v = vorgangVon(S, +String(ev.an).slice(2)); if (!v) return;
  const r = C.R(S); v.letzteMail = S.zeit;
  const min = K.minDesTages(S.zeit); const spaet = min > 19 * 60 || min < 7 * 60;
  C.spaeter(S, spaet ? r.int(10 * 60, 14 * 60) : r.int(40, 300), 'filiale', { antwort: v.id, text: String(ev.text || '').slice(0, 4000), betreff: ev.betreff || '', belege: (ev.belege || []).slice(0, 5) });
}
// Angebot per Mail (PDF aus Word oder Konditionen im Text): Kunde vergleicht mit dem, was er anderswo bekäme
const pz = x => String(x.toFixed(2)).replace('.', ',');
function angebotLesen(S, d) {
  const BL = require('./belege.js');
  const pdfs = (d.belege || []).map(id => BL.beleg(S, id)).filter(b => b && b.art === 'dokument');
  const html = pdfs.map(b => b.inhalt.html || '').join(' ');
  const txt = (html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ') + ' ' + String(d.text || '').replace(/\n>.*$/s, '')).replace(/\s+/g, ' ');
  const istAngebot = /angebot|konditionen|sollzins|zinssatz/i.test(txt) && (pdfs.length > 0 || /\d\s*%/.test(txt) || /angebot/i.test(d.text || ''));
  if (!istAngebot) return null;
  const zahl = t => t ? +t.replace(/\./g, '').replace(',', '.') : null;
  const m = /sollzins[^%\d]*(?:\d+\s*jahre?\s*)?(\d{1,2}[,.]\d{1,3})\s*%/i.exec(txt) || /zins\w*[^%]{0,40}?(\d{1,2}[,.]\d{1,3})\s*%/i.exec(txt) || /(\d{1,2}[,.]\d{1,3})\s*%/.exec(txt);
  const b = /darlehensbetrag\s*:?\s*([\d.]{4,})/i.exec(txt) || /(?:betrag|darlehen|kredit)\w*\s*(?:von|über|:)?\s*([\d.]{4,})\s*(?:€|eur)/i.exec(txt);
  return { pdf: pdfs.length > 0, zins: m ? zahl(m[1]) : null, betrag: b ? zahl(b[1]) : null, platzhalter: (/\[(Betrag|Zins|Effektivzins|Monate|Rate|Jahre|Sicherheiten|Datum|Vorhaben)\]/.exec(txt) || [])[0] || null };
}
function angebotAntwort(S, v, p, a, r) {
  const w = v.wunsch || {}; const max = w.maxZins || 99;
  v.angebote = (v.angebote || 0) + 1; v.wartetAngebot = false;
  if (a.platzhalter) { v.wartetAngebot = true; return [`in Ihrem Angebot steht noch „${a.platzhalter}“ – da fehlt wohl etwas. Können Sie mir das bitte vollständig schicken?`]; }
  if (!a.zins) { v.wartetAngebot = true; return ['danke für Ihre Nachricht. Zu welchem Zinssatz wäre das denn? Das ist für mich das Wichtigste.']; }
  const out = [];
  if (a.betrag && w.betrag && a.betrag < w.betrag * 0.85) { v.wartetAngebot = true; out.push(`Sie bieten mir ${a.betrag.toLocaleString('de-DE')} € an – ich brauche aber ${w.betrag.toLocaleString('de-DE')} €. Geht das auch?`); return out; }
  if (a.zins <= max + 0.05) {
    w.angebotZins = a.zins; w.maxZins = Math.min(max, a.zins); v.angebot = { zins: a.zins, z: S.zeit };
    const z = K.inDiensttagen(S.zeit, r.int(1, 3)) + r.pick([9 * 60 + 30, 10 * 60 + 15, 11 * 60, 14 * 60 + 30, 15 * 60 + 30]);
    out.push(`vielen Dank für das Angebot. ${a.zins <= max - 0.2 ? 'Das ist besser als alles, was ich sonst bekommen habe – ' : 'Das passt für mich, '}${pz(a.zins)} % nehme ich gern.`);
    out.push(`Ich komme zum Unterschreiben vorbei: am ${K.WT_LANG[K.wochentag(z)]}, ${K.datum(z)} um ${K.uhr(z)} Uhr bin ich in der Filiale. Was soll ich mitbringen?`);
    C.um(S, z, 'filiale', { wieder: v.id }); C.wert(S, { kunden: 0.3 }, 'Angebot rechtzeitig geschickt'); return out;
  }
  const konk = Math.round((max - 0.1) * 100) / 100;
  if (a.zins <= max + 0.6 && v.angebote <= 2 && !v.verhandelt) {
    v.verhandelt = true; v.wartetAngebot = true;
    out.push(`danke für das Angebot. Ehrlich gesagt liegt mir von ${r.pick(['der Kreissparkasse', 'der Volksbank', 'meiner Hausbank', 'einem Vermittler'])} ein Angebot über ${pz(konk)} % vor. Bei ${pz(a.zins)} % müsste ich dort abschließen – können Sie mir da noch entgegenkommen?`);
    return out;
  }
  v.status = 'verloren'; C.wert(S, { kunden: -0.4 }, 'Angebot zu teuer');
  out.push(`danke für Ihre Mühe. ${pz(a.zins)} % ist mir aber zu teuer, ich habe anderswo ${pz(konk)} % bekommen und dort jetzt zugesagt.`);
  return out;
}
function mailAntwortSenden(S, d) {
  const v = besuch(S, d.antwort); if (!v) return; const p = C.buerger(S, v.bid); const r = C.R(S);
  const angebot = ['kredit', 'baufi', 'firma'].includes(v.typ) ? angebotLesen(S, d) : null;
  if (angebot) {
    const absatz = angebotAntwort(S, v, p, angebot, r);
    const gruss = p.typ === 'firma' ? `${p.v} ${p.n}\n${p.firma}` : `${p.v} ${p.n}`;
    const betreff = 'AW: ' + String(d.betreff || 'Ihr Angebot').replace(/^(AW: |RE: |WG: )+/i, '');
    return C.mail(S, { von: 'b:' + p.id, betreff, text: `Guten Tag Herr Milovanovic,\n\n${absatz.join('\n\n')}\n\nViele Grüße\n${gruss}`, kat: 'Kunden' });
  }
  const q = p.partnerId ? C.buerger(S, p.partnerId) : null;
  const roh = String(d.text).replace(/\n>.*$/s, '');
  const keys = deuten(roh), docs = []; let vorher = [];
  for (const satz of teile(roh)) {
    const t = satz.toLowerCase(); const partner = PARTNERW.test(t); const hier = [];
    for (const [doc, rx] of Object.entries(DOCW)) if (rx.test(t)) hier.push(doc === 'gehalt' && partner ? 'gehalt2' : doc);
    if (!hier.length && partner && vorher.includes('gehalt')) hier.push('gehalt2'); // „… Gehaltsabrechnungen von Ihnen und Ihrer Partnerin“
    if (/\bbeide|von ihnen beiden/.test(t) && hier.includes('gehalt2')) hier.push('gehalt');
    for (const x of hier) if (!docs.includes(x)) docs.push(x);
    vorher = hier.length ? hier : vorher;
  }
  const termin = /termin|vorbeikommen|vorbei kommen|in die filiale|persönlich|zu uns kommen|zu mir kommen/i.test(d.text);
  const ant = [];
  for (const k of keys) { const f = v.fakten[k]; if (k === 'person' && docs.includes('ausweis')) continue; if (f && !(k === 'anliegen' && f.bekannt)) { f.bekannt = true; if (!v.fragen.includes(k)) v.fragen.push(k); ant.push(f.text.replace(/^Bitte schön\. |^Hier, bitte\. /, '')); } }
  const geben = [], schon = [], nicht = [];
  for (const doc of docs) {
    if (v.uebergeben.includes(doc)) { schon.push(doc); continue; }
    const passt = doc === 'gehalt' ? p.typ === 'privat' && (p.brutto || p.fake) : doc === 'gehalt2' ? q && q.brutto : doc === 'expose' ? v.typ === 'baufi' : ['bwa', 'jahresabschluss'].includes(doc) ? p.typ === 'firma' : true;
    if (passt) geben.push(doc); else nicht.push(doc);
  }
  const ids = uebergeben(S, v, geben);
  const absatz = [];
  if (ant.length) absatz.push(ant.join(' '));
  if (geben.length) absatz.push(`Anbei wie gewünscht: ${geben.map(x => BELEGNAME[x]).join(', ')}.`);
  if (schon.length) absatz.push(`${schon.map(x => BELEGNAME[x]).join(' und ')} ${schon.length === 1 ? 'hatte' : 'hatte'} ich Ihnen schon gegeben.`);
  for (const x of nicht) absatz.push(x === 'gehalt2' ? (q ? `${q.v} ist in Rente, Gehaltsabrechnungen gibt es da keine.` : 'Ich habe keinen Partner, da gibt es keine zweiten Gehaltsabrechnungen.') : x === 'gehalt' ? (p.typ === 'firma' ? 'Gehaltsabrechnungen habe ich als Inhaber nicht, dafür gibt es die BWA.' : 'Ich bin in Rente, Gehaltsabrechnungen habe ich nicht.') : `Mit „${BELEGNAME[x]}“ kann ich in meinem Fall nichts anfangen.`);
  if (termin) { const z = K.naechsterDiensttag(S.zeit) + r.pick([9 * 60 + 30, 10 * 60 + 15, 11 * 60, 14 * 60 + 30, 15 * 60 + 30]); absatz.push(`Gern komme ich vorbei, am ${K.WT_LANG[K.wochentag(z)]}, ${K.datum(z)} um ${K.uhr(z)} Uhr bin ich bei Ihnen in der Filiale.`); C.um(S, z, 'filiale', { wieder: v.id }); }
  if (!absatz.length) absatz.push(r.pick(['Ich verstehe leider nicht ganz, was Sie noch von mir brauchen. Können Sie mir das genauer schreiben?', 'Was genau benötigen Sie denn noch von mir?']));
  const gruss = p.typ === 'firma' ? `${p.v} ${p.n}\n${p.firma}` : `${p.v} ${p.n}`;
  const betreff = 'AW: ' + String(d.betreff || TITEL[v.typ] || 'Ihre Nachricht').replace(/^(AW: |RE: |WG: )+/i, '');
  C.mail(S, { von: 'b:' + p.id, betreff, text: `Guten Tag Herr Milovanovic,\n\n${absatz.join('\n\n')}\n\nViele Grüße\n${gruss}`, kat: 'Kunden', ...anhaenge(ids) });
}
function wiederkommen(S, id) {
  const v = besuch(S, id); if (!v || v.status === 'gespraech') return; const f = F(S); const p = C.buerger(S, v.bid);
  v.status = 'wartet'; v.z = S.zeit; v.geduld = C.R(S).int(20, 40); v.kanal = 'termin'; if (!f.warte.includes(v.id)) f.warte.push(v.id);
  v.dialog.push({ von: v.bid, text: v.angebot ? `Guten Tag, ${p.n}. Ich komme wegen Ihres Angebots über ${pz(v.angebot.zins)} % – ich möchte gern unterschreiben.` : `Guten Tag, ${p.n}. Wir hatten geschrieben – ich habe heute einen Termin bei Ihnen.` });
  const echtzeitGesetzt = S.tempo > 1 / 60 + 1e-9; if (echtzeitGesetzt) S.tempo = 1 / 60;
  C.toast(S, 'filiale', 'Termin in der Filiale', `${p.v} ${p.n} ist zum vereinbarten Termin da.${echtzeitGesetzt ? ' Die Uhr läuft jetzt in Echtzeit.' : ''}`, { besuch: v.id });
}
// Keine Reaktion auf eine schriftliche Anfrage: erst Nachfrage, dann ist die Person weg
function nachhaken(S, id) {
  const v = besuch(S, id); if (!v || !(v.status === 'schriftlich' || (v.wartetAngebot && v.status === 'fertig'))) return; const p = C.buerger(S, v.bid);
  if ((S.antraege || []).some(a => a.kunde === v.bid)) return;
  if (!v.letzteMail && !v.erinnert) { v.erinnert = true; C.mail(S, { von: 'b:' + p.id, betreff: 'Nachfrage: ' + TITEL[v.typ], text: `Guten Tag${v.wartetAngebot ? ' Herr Milovanovic' : ''},\n\n${v.wartetAngebot ? `ich war am ${K.datum(v.z)} wegen einer Finanzierung bei Ihnen in der Filiale. Sie wollten sich mit einem Angebot melden – gibt es schon etwas Neues?` : 'ich hatte Ihnen vor ein paar Tagen wegen einer Finanzierung geschrieben und noch nichts gehört. Ist meine Mail angekommen?'}\n\nViele Grüße\n${p.v} ${p.n}`, kat: 'Kunden' }); C.um(S, K.inDiensttagen(S.zeit, 3) + 10 * 60, 'filiale', { nachhaken: v.id }); return; }
  if (v.letzteMail && S.zeit - v.letzteMail < 4 * K.TAG) { C.um(S, K.inDiensttagen(S.zeit, 4) + 10 * 60, 'filiale', { nachhaken: v.id }); return; }
  v.status = 'verloren'; v.wartetAngebot = false; C.wert(S, { kunden: -1.2, ruf: -0.3 }, v.zugesagt ? 'Zugesagtes Angebot nie geschickt' : 'Schriftliche Kreditanfrage nicht weiterverfolgt');
  C.mail(S, { von: 'b:' + p.id, betreff: 'AW: ' + TITEL[v.typ], text: `Guten Tag,\n\nda ich von Ihnen nichts mehr gehört habe, habe ich mich anderweitig entschieden.\n\nGruß\n${p.v} ${p.n}`, kat: 'Kunden' });
}

function bauen(S, v, p, r) {
  const fk = (k, text) => { v.fakten[k] = { text, bekannt: false }; };
  const docs = ['ausweis'];
  const ichBin = p.typ === 'firma' ? `${p.g === 'w' ? 'Frau' : 'Herr'} ${p.n} von der ${p.firma}` : `${p.v} ${p.n}`;
  // Manche sind gerade umgezogen: der Ausweis zeigt noch die alte Anschrift (Ausweisleser != Angabe)
  if (p.typ === 'privat' && !p.stamm && !p.ausweisAdresse && r.chance(0.13)) p.ausweisAdresse = { strasse: `${r.pick(D.STRASSEN)[0]} ${r.int(1, 70)}`, plz: r.pick(['53721', '53757', '53773', '53840', '53111']), ort: '' };
  if (p.ausweisAdresse && !p.ausweisAdresse.ort) p.ausweisAdresse.ort = { 53721: 'Siegburg', 53757: 'Sankt Augustin', 53773: 'Hennef', 53840: 'Troisdorf', 53111: 'Bonn' }[p.ausweisAdresse.plz];
  fk('person', p.typ === 'firma' ? `Hier, bitte. ${p.v} ${p.n}, ich bin ${p.rf === 'e.K.' ? 'Inhaber' + (p.g === 'w' ? 'in' : '') : 'Geschäftsführer' + (p.g === 'w' ? 'in' : '')} der ${p.firma}.` : `Bitte schön. ${p.v} ${p.n}, ich wohne ${p.strasse} in ${p.ort}.${p.ausweisAdresse && !p.stamm ? ` Im Ausweis steht noch meine alte Adresse, ich bin vor drei Wochen umgezogen – die Meldebestätigung vom Bürgeramt habe ich dabei.` : ''}`);
  fk('kontakt', p.typ === 'firma' ? `Im Büro unter ${p.tel}, per E-Mail an ${p.mail}.` : `Am besten auf dem Handy, ${p.tel}. Und meine E-Mail ist ${p.mail}.`);
  if (p.typ === 'privat') {
    fk('beruf', p.brutto ? `Ich bin ${berufForm(p)} bei ${p.ag}, ${p.seit ? 'seit ' + p.seit + ' Jahren' : 'seit ein paar Monaten'}${p.seit < 1 ? ', noch in der Probezeit' : ''}.` : 'Ich bin in Rente.');
    fk('wohnen', p.miete ? `Zur Miete, warm ${eur(p.miete)}.` : 'Wir wohnen im eigenen Haus, das ist abbezahlt.');
    const q = W.partner(S, p, { erzwingen: v.typ === 'baufi' && r.chance(0.8) });
    fk('familie', p.haushalt === 1 ? 'Ich lebe allein.' : `Wir sind ${p.haushalt} Personen im Haushalt${q ? `, ${q.g === 'w' ? 'meine' : 'mein'} ${q.g === 'w' ? (p.verheiratet ? 'Frau' : 'Partnerin') : (p.verheiratet ? 'Mann' : 'Partner')} und ich${p.haushalt > 2 ? ' und ' + (p.haushalt === 3 ? 'unser Kind' : (p.haushalt - 2) + ' Kinder') : ''}` : ''}.`);
    if (q) {
      const rolle = q.g === 'w' ? (p.verheiratet ? 'Frau' : 'Partnerin') : (p.verheiratet ? 'Mann' : 'Partner'); const pr = q.g === 'w' ? 'Sie' : 'Er';
      fk('partner', `${q.g === 'w' ? 'Meine' : 'Mein'} ${rolle} ${q.v}${q.n !== p.n ? ' ' + q.n : ''} und ich${p.verheiratet ? ' – wir sind verheiratet' : ' – wir leben zusammen, verheiratet sind wir nicht'}.`);
      fk('p_beruf', q.brutto ? `${pr} ist ${berufForm(q)} bei ${q.ag}, ${q.seit ? 'seit ' + q.seit + ' Jahren' : 'seit ein paar Monaten'}.` : `${pr} ist schon in Rente.`);
      fk('p_einkommen', q.brutto ? `${q.v} bekommt netto etwa ${eur(q.netto)} im Monat.` : `${q.v} hat ${eur(q.netto)} Rente im Monat.`);
    } else {
      const t = p.haushalt === 1 ? 'Ich bin Single, ich lebe allein.' : 'Ich bin alleinerziehend, einen Partner gibt es bei uns nicht.';
      fk('partner', t); fk('p_beruf', t); fk('p_einkommen', t);
    }
  }
  // Betrug: jemand, der mehr verdient, als er verdient
  const betrug = ['kredit', 'baufi'].includes(v.typ) && r.chance(0.16);
  const verschweigt = ['kredit', 'baufi'].includes(v.typ) && p.schulden && r.chance(0.45);
  const angabeNetto = betrug ? Math.round(p.netto * (1.45 + r() * 0.4) / 10) * 10 : p.netto;
  if (betrug) { p.fake = true; p.fakeNetto = angabeNetto; p.fakeAg = r.chance(0.5) ? r.pick(D.ARBEITGEBER_FAKE) : null; }
  // Wer lügt, lügt durchgehend: Beruf und Arbeitgeber passen zur erfundenen Firma
  if (p.fakeAg && v.fakten.beruf) v.fakten.beruf.text = `Ich bin ${/Logistik/.test(p.fakeAg.n) ? (p.g === 'w' ? 'Disponentin' : 'Disponent') : /Bau/.test(p.fakeAg.n) ? (p.g === 'w' ? 'Bauleiterin' : 'Bauleiter') : (p.g === 'w' ? 'Objektleiterin' : 'Objektleiter')} bei ${p.fakeAg.n}, seit ${r.int(2, 6)} Jahren.`;
  if (p.typ === 'privat') fk('einkommen', p.brutto ? `Netto bekomme ich ${betrug ? 'gut ' : 'etwa '}${eur(angabeNetto)}${p.fakeAg ? ' bei ' + p.fakeAg.n : ''}.` : `Meine Rente sind ${eur(p.netto)} netto.`);
  fk('kredite', verschweigt ? 'Nein, nichts Nennenswertes.' : p.schulden ? `Ja, ich zahle ${eur(p.schulden)} im Monat für eine Finanzierung bei einer anderen Bank.` : 'Nein, keine.');
  v.wahr = { betrug, verschweigt };
  const bank = D.KONKURRENZ.find(k => k.id === p.hausbank) || D.KONKURRENZ[0];
  switch (v.typ) {
    case 'konto': {
      fk('anliegen', r.pick([`Ich möchte ein Girokonto bei Ihnen eröffnen. Bei der ${bank.name} zahle ich ${M.fmtP ? '' : ''}${S.markt.konk[bank.id].gebuehr.toFixed(2).replace('.', ',')} € im Monat, das ist mir zu viel.`, 'Ich hab gelesen, dass es hier eine neue Bank gibt. Ich würde gern mein Gehaltskonto zu Ihnen umziehen.', 'Ich ziehe gerade nach Siegburg und brauche ein Konto hier vor Ort.']));
      fk('vergleich', `Bei der ${bank.name} zahle ich ${S.markt.konk[bank.id].gebuehr.toFixed(2).replace('.', ',')} € Kontoführung im Monat.`);
      if (r.chance(0.35)) { v.wunsch.visa = true; v.fakten.anliegen.text += ' Und eine Kreditkarte hätte ich auch gern – Visa, wenn möglich.'; }
      fk('altkonto', `Bei der ${bank.name}. Die IBAN ist ${require('./zahlungsverkehr.js').alt(S, p).iban} – ich habe sie mir extra aufgeschrieben.`);
      v.wunsch = { ...v.wunsch, produkt: 'giro', maxGebuehr: S.markt.konk[bank.id].gebuehr, wechsel: true }; break;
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
      docs.push('gehalt', 'kontoauszug'); if (p.partnerId && C.buerger(S, p.partnerId).brutto) docs.push('gehalt2'); v.wunsch = { produkt: 'raten', betrag, lz, maxZins: M.konkurrenzZins(S, 'targo', 'raten') + 0.3 }; break;
    }
    case 'baufi': {
      const kp = Math.round(r.int(240, 620) / 5) * 5000; const ek = Math.round(kp * (0.08 + r() * 0.3) / 1000) * 1000; const betrag = Math.round((kp * 1.1 - ek) / 1000) * 1000;
      const objekt = r.pick(['eine Doppelhaushälfte in Siegburg-Kaldauen', 'eine Eigentumswohnung in Siegburg-Deichhaus', 'ein Reihenhaus in Hennef', 'ein älteres Einfamilienhaus in Lohmar', 'eine Wohnung in der Siegburger Innenstadt']);
      const wir = !!p.partnerId; fk('anliegen', `${wir ? 'Wir wollen' : 'Ich will'} ${objekt} kaufen und brauche${wir ? 'n' : ''} eine Finanzierung.`); fk('betrag', `Kaufpreis ${eur(kp)}, finanzieren müsste${wir ? 'n wir' : ' ich'} etwa ${eur(betrag)} mit Nebenkosten.`);
      fk('sicherheit', `Eigenkapital ${wir ? 'haben wir' : 'habe ich'} ${eur(ek)}. Die Bank bekommt natürlich die Grundschuld.`); fk('laufzeit', 'Zinsbindung zehn Jahre, Rate höchstens so wie jetzt die Miete plus ein bisschen.'); fk('zweck', `Kauf: ${objekt}.`);
      fk('vergleich', `Die Sparkasse hat uns ${M.konkurrenzZins(S, 'ksk', 'baufi').toFixed(2).replace('.', ',')} % angeboten.`);
      docs.push('gehalt', 'kontoauszug', 'expose'); if (p.partnerId && C.buerger(S, p.partnerId).brutto) docs.push('gehalt2'); v.wunsch = { produkt: 'baufi', betrag, kp, ek, lz: 300, maxZins: M.konkurrenzZins(S, 'ksk', 'baufi') + 0.15, objekt }; p.objektWert = Math.round(kp * (0.85 + r() * 0.25)); break;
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
      const za = v.zvAnliegen && require('./zahlungsverkehr.js').Z(S).anliegen.find(a => a.id === v.zvAnliegen);
      fk('anliegen', za ? za.text.charAt(0).toUpperCase() + za.text.slice(1) : t); v.wunsch = { sub: v.sub, betrag, konto: za ? za.konto : k ? k.id : null }; docs.length = 0; docs.push('ausweis'); break;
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
  // „Ich habe mir alles notiert und melde mich die Tage mit einem Angebot“: Kunde geht und wartet auf deine Nachricht
  if (text && ZUSAGE.test(text) && ['kredit', 'baufi', 'firma'].includes(v.typ)) {
    v.dialog.push({ von: 'MIL', text }); v.zugesagt = S.zeit; const p = C.buerger(S, v.bid);
    const fehlt = (v.mit || []).filter(d => !v.uebergeben.includes(d) && d !== 'ausweis');
    const qq = p.partnerId ? C.buerger(S, p.partnerId) : null; const kd = d => d === 'gehalt2' ? `die Abrechnungen ${qq && qq.anrede === 'Frau' ? 'meiner Partnerin' : 'meines Partners'}` : KURZDOC[d];
    v.dialog.push({ von: v.bid, text: (v.stimmung < 40 ? 'Na gut. Aber bitte nicht zu lange, ich habe auch noch andere Angebote.' : C.R(S).pick(['Prima, dann warte ich auf Ihre Nachricht.', 'Gut, dann höre ich von Ihnen. Meine Mailadresse haben Sie?', 'Das klingt gut. Ich freue mich auf Ihr Angebot.'])) + (fehlt.length ? ` Brauchen Sie noch Unterlagen von mir, ${fehlt.length === 1 ? 'die ' + kd(fehlt[0]) : 'etwa ' + fehlt.slice(0, -1).map(kd).join(', ') + ' oder ' + kd(fehlt[fehlt.length - 1])}? Die kann ich Ihnen auch mailen.` : ''), keys: [] });
    return { ok: true, eintrag: v.dialog.length - 1, ki: false };
  }
  // Absage im Gespräch: Kunde reagiert und geht, kein Antrag nötig
  if (text && ABSAGE_RE.test(text) && ['kredit', 'baufi', 'firma'].includes(v.typ)) {
    v.abgesagt = S.zeit; const p = C.buerger(S, v.bid); const bank = (D.KONKURRENZ.find(k => k.id === p.hausbank) || D.KONKURRENZ[0]).name;
    const t = p.fake ? C.R(S).pick(['Schade. Dann versuche ich es eben woanders.', 'Aha. Na gut, dann gehe ich woanders hin.', 'Wie Sie meinen. Dann eben nicht.']) : C.R(S).pick([`Ach so. Schade … darf ich fragen, woran es liegt? Na ja, dann frage ich bei der ${bank}.`, `Hm. Das hatte ich mir anders vorgestellt. Dann muss ich wohl zur ${bank}.`]);
    const r = verabschieden(S, { text }); v.dialog.push({ von: v.bid, text: t, vorgabe: t, keys: [] });
    return { ok: true, ende: true, abschied: t, maengel: r.maengel, eintrag: v.dialog.length - 1, ki: true, besuch: v.id };
  }
  const keys = frage ? [frage] : deuten(text);
  if (text) { const fl = floskel(S, v, text); if (fl && (!keys.some(k => v.fakten[k]) || ABSCHIED_RE.test(text))) {
    if (fl.ende) { const r = verabschieden(S, { text }); const e = { von: v.bid, text: fl.text, vorgabe: fl.text, keys: [] }; v.dialog.push(e); return { ok: true, ende: true, abschied: fl.text, maengel: r.maengel, eintrag: v.dialog.length - 1, ki: true, besuch: v.id }; }
    v.dialog.push({ von: 'MIL', text }, { von: v.bid, text: fl.text, vorgabe: fl.text, keys: [] }); return { ok: true, eintrag: v.dialog.length - 1, ki: true }; } }
  const keysMitFakt = keys.filter(k => v.fakten[k]);
  if (text && (keysMitFakt.length === 0 || keys.every(k => k === 'kredite' && KREDIT_RE.test(text)))) { const g = girokontoGespraech(S, v, text); if (g) { v.dialog.push({ von: 'MIL', text }, { von: v.bid, text: g, vorgabe: g, keys: [] }); return { ok: true, eintrag: v.dialog.length - 1, ki: true }; } }
  if (text && !keysMitFakt.length) { const g = kurzantwort(S, v, text); if (g) { v.dialog.push({ von: 'MIL', text }, { von: v.bid, text: g, vorgabe: g, keys: [] }); return { ok: true, eintrag: v.dialog.length - 1, ki: true }; } }
  v.dialog.push({ von: 'MIL', text: text || FRAGEN[frage] });
  const ant = []; for (const k of keys) { const f = v.fakten[k]; if (f) { f.bekannt = true; ant.push(f.text); v.fragen.push(k); if (k === 'person' && !v.uebergeben.includes('ausweis')) uebergeben(S, v, ['ausweis']); } }
  const e = { von: v.bid, text: ant.length ? ant.join(' ') : !/\?\s*$/.test(text || '') && !keys.some(k => v.fakten[k]) ? neutral(S, v, text) : keys.length ? 'Dazu kann ich Ihnen nichts sagen.' : /\?\s*$/.test(text || '') ? 'Wie meinen Sie das?' : neutral(S, v, text), keys, ki: !ant.length };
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
const BELEGNAME = { ausweis: 'Personalausweis', gehalt: 'Gehaltsabrechnungen (3 Monate)', gehalt2: 'Gehaltsabrechnungen Partner/in (3 Monate)', kontoauszug: 'Kontoauszüge (3 Monate)', expose: 'Exposé und Grundbuchauszug', bwa: 'aktuelle BWA', jahresabschluss: 'Jahresabschluss', bareinzahlung: 'Bargeld (Einzahlung)' };
function uebergeben(S, v, liste) { const ids = {}; Object.defineProperty(ids, 'alle', { value: [], enumerable: false }); for (const d of liste) if (!v.uebergeben.includes(d)) { v.uebergeben.push(d); const b = require('./belege.js').erzeugen(S, v, d); const l = [].concat(b || []); if (l.length) ids[d] = l[0].id; for (const x of l) ids.alle.push(x); } return ids; }
// Mail-Anhänge: jede Unterlage als eigenes PDF
const anhaenge = ids => ({ anh: ids.alle.map(b => b.titel.replace(/[\\/:*?"<>|]/g, '-') + '.pdf'), anhBeleg: ids.alle.map(b => b.id) });
function nachreichen(S, v) {
  const p = C.buerger(S, v.bid); if (!v.nachreichen || !v.nachreichen.length) return;
  const ids = uebergeben(S, v, v.nachreichen);
  C.mail(S, { von: 'b:' + v.bid, betreff: 'Unterlagen', text: `Guten Tag Herr Milovanovic,\n\nwie besprochen hier die fehlenden Unterlagen: ${v.nachreichen.map(d => BELEGNAME[d]).join(', ')}.\n\nViele Grüße\n${p.v} ${p.n}`, ...anhaenge(ids) });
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
  if (['kredit', 'baufi', 'firma'].includes(v.typ) && !(S.antraege || []).some(a => a.kunde === v.bid)) {
    if (v.zugesagt) { v.wartetAngebot = true; C.um(S, K.inDiensttagen(S.zeit, v.typ === 'baufi' ? 5 : 3) + 10 * 60, 'filiale', { nachhaken: v.id }); }
    else if (v.abgesagt) { if (p.fake) C.wert(S, { aufsicht: 0.3 }, 'Betrugsversuch im Gespräch abgewiesen'); else if (require('./welt.js').wahrePD(S, p, 0) < 0.03) C.wert(S, { kunden: -0.6 }, 'Guten Kunden ohne Prüfung abgewiesen'); }
    else maengel.push('kein Kreditantrag angelegt');
  }
  if (v.typ === 'service' && !v.erledigt) { maengel.push('Anliegen nicht erledigt'); const za = v.zvAnliegen && require('./zahlungsverkehr.js').Z(S).anliegen.find(a => a.id === v.zvAnliegen); if (za && za.status === 'offen') { za.status = 'verpasst'; } }
  if (v.giroNeu && !require('./zahlungsverkehr.js').wechselVon(S, v.giroNeu)) maengel.push('Kontowechselhilfe nicht erfasst (Kunde wollte wechseln)');
  if (v.giroNeu && !v.girocard) maengel.push('Keine girocard zum neuen Girokonto bestellt');
  if (v.wunsch && v.wunsch.visa && !v.visa && !v.visaNein && v.giroNeu) maengel.push('Kreditkartenwunsch (Visa) nicht bearbeitet');
  if (v.typ !== 'service' && !v.fragen.includes('person') && !v.uebergeben.includes('ausweis')) maengel.push('Ausweis nicht gesehen (Legitimation fehlt)');
  if (p.stamm && p.stamm.angelegt >= v.z && !p.stamm.tel && !p.stamm.mail) maengel.push('Keine Kontaktdaten (Telefon/E-Mail) erfasst');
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
  return { offen: offen(S.zeit), warte: f.warte.map(id => z(besuch(S, id))), aktuell: f.aktuell ? z(besuch(S, f.aktuell)) : null, fragen: FRAGEN, belege: BELEGNAME, heute: f.liste.filter(v => K.tagBeginn(v.z) === K.tagBeginn(S.zeit) && v.status !== 'wartet' && v.kanal !== 'mail' && v.status !== 'schriftlich' && v.status !== 'verloren' && v.id !== f.aktuell).map(v => { const x = z(v); return { id: x.id, person: x.person, typ: v.typ, status: v.status, maengel: v.maengel || [] }; }) };
}

const MODUL = { typ: 'kundenpost', immer(S, h, ev) { mailEingang(S, ev); }, start() { return null; } };
module.exports = { MODUL, deuten, vorgangVon, anfrageSchriftlich, OEFFNUNG, FRAGEN, BELEGNAME, F, besuch, offen, tagPlanen, termin, ankunft, ansprechen, fragen, unterlagenAnfordern, verabschieden, nachreichen, tick, ansicht, zuordnen, uebergeben };
