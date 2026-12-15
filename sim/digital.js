'use strict';
// Digitaler Auftritt: Website mkb.de (IONOS-Baukasten) und Banking-App (App-Studio).
// Was im Entwurf steht, wirkt erst nach „Veröffentlichen“ bzw. nach dem Release. Fehler fallen nicht im Editor auf,
// sondern später: Kundinnen beschweren sich, Abmahnungen kommen, Betrugsfälle steigen, Bewertungen sinken.
const K = require('./kalender.js');
const C = require('./kern.js');
const B = require('./bank.js');
const D = require('./daten.js');

const fehler = t => ({ fehler: t });
const kopie = x => JSON.parse(JSON.stringify(x));
const r2 = x => Math.round(x * 100) / 100;
const eur = x => Math.round(x).toLocaleString('de-DE') + ' €';
const pz = x => String(x.toFixed(2)).replace('.', ',') + ' %';

// ======================================================================= Website
const WEB_BS = {
  hero: { name: 'Titelbild mit Text', felder: [['bild', 'Bild', 'bild'], ['hinweis', 'Kleine Zeile über der Überschrift'], ['titel', 'Überschrift'], ['gold', 'Zweite Zeile (Gold)'], ['text', 'Text', 'area'], ['knopf', 'Knopf 1 – Text'], ['ziel', 'Knopf 1 führt zu', 'seite'], ['knopf2', 'Knopf 2 – Text'], ['ziel2', 'Knopf 2 führt zu', 'seite']] },
  vorteile: { name: 'Drei Vorteile', felder: [['i1', 'Vorteil 1 – Symbol', 'icon'], ['t1', 'Vorteil 1 – Titel'], ['p1', 'Vorteil 1 – Text', 'area'], ['i2', 'Vorteil 2 – Symbol', 'icon'], ['t2', 'Vorteil 2 – Titel'], ['p2', 'Vorteil 2 – Text', 'area'], ['i3', 'Vorteil 3 – Symbol', 'icon'], ['t3', 'Vorteil 3 – Titel'], ['p3', 'Vorteil 3 – Text', 'area']] },
  text: { name: 'Textabschnitt', felder: [['titel', 'Überschrift'], ['text', 'Text', 'area']] },
  produkte: { name: 'Produktkacheln mit Konditionen', felder: [['titel', 'Überschrift'], ['auswahl', 'Produkte', 'produkte'], ['zins', 'Zinsangaben', 'select', ['bankos:Automatisch aus BankOS', 'manuell:Von Hand eingeben']], ['manuell', 'Zinsen von Hand (in %)', 'zins'], ['hervor', 'Hervorgehoben', 'hervor']] },
  rechner: { name: 'Kreditrechner', felder: [['titel', 'Überschrift'], ['produkt', 'Produkt', 'select', ['raten:Privatkredit', 'baufi:Baufinanzierung']], ['beispiel', 'Repräsentatives Beispiel (§ 17 PAngV)', 'area']] },
  oeffnung: { name: 'Öffnungszeiten', felder: [['zeiten', 'Öffnungszeiten', 'area']] },
  kontakt: { name: 'Kontakt', felder: [['adresse', 'Anschrift'], ['tel', 'Telefon'], ['mail', 'E-Mail']] },
  termin: { name: 'Online-Terminbuchung', felder: [['titel', 'Überschrift'], ['themen', 'Themen (mit Komma getrennt)']] },
  filialen: { name: 'Filialfinder (automatisch)', felder: [['titel', 'Überschrift']] },
  zitat: { name: 'Kundenstimme', felder: [['text', 'Zitat', 'area'], ['name', 'Name']] },
  preise: { name: 'Preis- und Leistungsverzeichnis', felder: [['stand', 'Stand'], ['hinweis', 'Hinweis', 'area']] },
  impressum: { name: 'Impressum', felder: [['firma', 'Firma'], ['anschrift', 'Anschrift'], ['vertreten', 'Vertreten durch (Vorstand)'], ['aufsichtsrat', 'Vorsitz Aufsichtsrat'], ['register', 'Registergericht und Nummer'], ['ustid', 'USt-IdNr.'], ['aufsicht', 'Zuständige Aufsichtsbehörde'], ['kontakt', 'Telefon und E-Mail']] },
  datenschutz: { name: 'Datenschutzerklärung', felder: [['verantwortlich', 'Verantwortlicher'], ['dsb', 'Datenschutzbeauftragte/r'], ['text', 'Text', 'area']] },
};
const ANALYTICS = { aus: 'Keine Statistik-Cookies', ionos: 'IONOS Besucherstatistik (ohne Cookies)', google: 'Google Analytics 4' };
const COOKIE = { keins: 'Kein Cookie-Banner', nur_ok: 'Banner nur mit „OK“', vorausgewaehlt: 'Banner, alle Häkchen vorausgewählt', gleichwertig: 'Banner mit „Alle akzeptieren“ und „Ablehnen“ gleichwertig' };

const blk = (S, typ, f = {}) => ({ id: 'w' + C.nid(S), typ, ...f });
function webVorlage(S) {
  return {
    seo: { titel: 'Startseite', beschreibung: '' }, analytics: 'aus', cookie: 'keins',
    seiten: [
      { id: 'start', titel: 'Startseite', bloecke: [blk(S, 'hero', { titel: 'Ihr Slogan hier', text: 'Beschreiben Sie hier in wenigen Sätzen, was Ihr Unternehmen besonders macht.', bild: 'vorlage', hinweis: '', gold: '', knopf: 'Kontakt aufnehmen', ziel: 'kontakt', knopf2: '', ziel2: '' }), blk(S, 'vorteile', { t1: 'Vorteil 1', p1: 'Kurzer Text zu Ihrem ersten Vorteil.', t2: 'Vorteil 2', p2: 'Kurzer Text zu Ihrem zweiten Vorteil.', t3: 'Vorteil 3', p3: 'Kurzer Text zu Ihrem dritten Vorteil.' }), blk(S, 'text', { titel: 'Über uns', text: 'Lorem ipsum dolor sit amet, consetetur sadipscing elitr, sed diam nonumy eirmod tempor invidunt ut labore et dolore magna aliquyam erat.' })] },
      { id: 'kontakt', titel: 'Kontakt', bloecke: [blk(S, 'kontakt', { adresse: '[Straße, PLZ Ort]', tel: '', mail: 'info@mkb.de' }), blk(S, 'oeffnung', { zeiten: 'Mo–Fr 9:00–18:00 Uhr' })] },
      { id: 'impressum', titel: 'Impressum', bloecke: [blk(S, 'impressum', { firma: '[Name des Unternehmens]', anschrift: '[Straße, PLZ Ort]', vertreten: '', aufsichtsrat: '', register: '', ustid: '', aufsicht: '', kontakt: '' })] },
    ],
  };
}
const PLATZHALTER = /\[[^\]]{2,}\]|Ihr Slogan|Lorem ipsum|Kurzer Text zu|^Vorteil \d$/i;

function W(S) {
  const d = S.digital || (S.digital = {});
  if (!d.web) d.web = { entwurf: webVorlage(S), live: null, version: 0, stats: [], befunde: {}, gemeldet: {} };
  if (!d.app) d.app = null;
  return d.web;
}
function bloecke(cfg) { return (cfg && cfg.seiten || []).flatMap(s => s.bloecke.map(b => ({ ...b, seite: s.id }))); }
function texte(cfg) { const t = [cfg.seo.titel, cfg.seo.beschreibung]; for (const b of bloecke(cfg)) for (const [k, v] of Object.entries(b)) if (typeof v === 'string' && !['id', 'typ', 'seite', 'bild', 'ziel', 'ziel2', 'zins', 'produkt', 'hervor', 'i1', 'i2', 'i3'].includes(k)) t.push(v); return t; }

// Öffnungszeiten der Hauptfiliale: 9–12:30 und 14–17 Uhr
function oeffnungStimmt(t) { const s = String(t || '').replace(/\s/g, ''); return /0?9(:00)?(Uhr)?[–-]12[:.]30/.test(s) && /14(:00)?(Uhr)?[–-]17(:00)?/.test(s) && !/18(:00)?/.test(s); }

// Was an der veröffentlichten Seite nicht stimmt (der Spieler sieht diese Liste nicht)
function webBefunde(S, cfg) {
  const out = {}; if (!cfg) return out; const bl = bloecke(cfg);
  if (texte(cfg).some(t => PLATZHALTER.test(String(t).trim()))) out.platzhalter = 'Platzhaltertexte der Vorlage sind noch online';
  const imp = bl.find(b => b.typ === 'impressum');
  const leer = v => !v || PLATZHALTER.test(v) || String(v).trim().length < 3;
  if (!imp || leer(imp.firma) || !/AG/.test(imp.firma) || leer(imp.anschrift) || leer(imp.vertreten) || !/HRB/i.test(imp.register || '') || !/BaFin|Bundesanstalt/i.test(imp.aufsicht || '') || !/@/.test(imp.kontakt || '') || !/DE\s?\d/.test(imp.ustid || '')) out.impressum = 'Impressum unvollständig (§ 5 DDG)';
  if (!bl.some(b => b.typ === 'datenschutz' && !leer(b.verantwortlich) && String(b.text || '').length > 80)) out.datenschutz = 'Keine vollständige Datenschutzerklärung (Art. 13 DSGVO)';
  if (cfg.analytics === 'google' && cfg.cookie !== 'gleichwertig') out.cookie = 'Google Analytics ohne wirksame Einwilligung (§ 25 TDDDG)';
  for (const b of bl.filter(b => b.typ === 'produkte' && b.zins === 'manuell')) for (const id of b.auswahl || []) { const soll = S.produkte[id] && S.produkte[id].zins; const ist = parseFloat(String((b.manuell || {})[id] ?? '').replace(',', '.')); if (soll != null && (isNaN(ist) || Math.abs(ist - soll) > 0.009)) { out.zins = `Website nennt für ${S.produkte[id].name} ${isNaN(ist) ? 'keinen Zins' : pz(ist)}, tatsächlich ${pz(soll)}`; out._zinsProdukt = id; } }
  if (bl.some(b => b.typ === 'rechner' && String(b.beispiel || '').trim().length < 40)) out.rechner = 'Kreditrechner ohne repräsentatives Beispiel (§ 17 PAngV)';
  const oe = bl.find(b => b.typ === 'oeffnung'); if (oe && !oeffnungStimmt(oe.zeiten)) out.oeffnung = 'Öffnungszeiten auf der Website falsch';
  if (!bl.some(b => b.typ === 'preise')) out.preise = 'Kein Preis- und Leistungsverzeichnis online (§ 675d BGB, ZKG)';
  return out;
}
const VERZUG = { platzhalter: [2, 5], oeffnung: [3, 8], zins: [2, 6], impressum: [8, 22], cookie: [10, 28], datenschutz: [14, 35], rechner: [8, 25], preise: [18, 40] };

function seo(S, cfg) {
  if (!cfg) return { score: 0, punkte: [] }; const bl = bloecke(cfg); const t = cfg.seo.titel || ''; const be = cfg.seo.beschreibung || '';
  const punkte = [
    ['Seitentitel nennt den Ort (Siegburg)', /siegburg/i.test(t), 'Suchende tippen „Bank Siegburg“. Der Ort gehört in den Seitentitel.'],
    ['Seitentitel sagt, was Sie sind (Bank)', /bank/i.test(t), 'Der Titel sollte das Wort „Bank“ enthalten.'],
    ['Seitentitel 30–65 Zeichen', t.length >= 30 && t.length <= 65, `Aktuell ${t.length} Zeichen.`],
    ['Beschreibung 70–160 Zeichen', be.length >= 70 && be.length <= 160, `Aktuell ${be.length} Zeichen. Google zeigt sie unter dem Titel an.`],
    ['Produkte mit Konditionen', bl.some(b => b.typ === 'produkte' && (b.auswahl || []).length), 'Wer „Tagesgeld Zinsen“ sucht, findet eine Seite mit Zinsen.'],
    ['Kontakt und Öffnungszeiten', bl.some(b => b.typ === 'kontakt') && bl.some(b => b.typ === 'oeffnung'), 'Für lokale Suchen wichtig.'],
    ['Keine Platzhaltertexte', !texte(cfg).some(x => PLATZHALTER.test(String(x).trim())), 'Vorlagentexte wirken unseriös und ranken schlecht.'],
    ['Mindestens 4 Seiten', cfg.seiten.length >= 4, `Aktuell ${cfg.seiten.length} Seiten.`],
  ];
  return { score: Math.round(punkte.filter(p => p[1]).length / punkte.length * 100), punkte };
}

function webTag(S) {
  const w = W(S); if (!w.live) { S.markt.web = 0; return; }
  const r = C.R(S); const cfg = w.live; const s = seo(S, cfg).score; const bl = bloecke(cfg);
  const wt = K.wochentag(S.zeit); const we = wt === 0 || wt === 6 ? 0.6 : 1;
  const groesse = S.phase >= 2 ? 2 + S.phase * 1.5 : S.phase === 1 ? 1.5 : 1;
  const besucher = Math.round((25 + (S.markt.ruf || 25) * 2.2) * (0.3 + s / 100 * 1.2) * (1 + (S.markt.werbung || 0) * 0.5) * groesse * we * (0.8 + r() * 0.4));
  const termin = bl.some(b => b.typ === 'termin'); const prod = bl.some(b => b.typ === 'produkte');
  const termine = termin ? Math.round(besucher * (0.004 + r() * 0.004)) : 0;
  const platzh = texte(cfg).some(x => PLATZHALTER.test(String(x).trim()));
  S.markt.web = Math.min(1.6, besucher / 320 * (prod ? 1 : 0.5) * (platzh ? 0.5 : 1) + termine * 0.25);
  const quellen = { google: Math.round(besucher * (0.3 + s / 250)), direkt: 0, vergleich: Math.round(besucher * 0.12), anzeige: Math.round(besucher * Math.min(0.3, (S.markt.werbung || 0) * 0.2)) };
  quellen.direkt = Math.max(0, besucher - quellen.google - quellen.vergleich - quellen.anzeige);
  const seiten = {}; for (const sx of cfg.seiten) seiten[sx.id] = Math.round(besucher * (sx.id === 'start' ? 0.9 : sx.bloecke.some(b => b.typ === 'produkte') ? 0.45 : sx.bloecke.some(b => b.typ === 'impressum' || b.typ === 'datenschutz') ? 0.03 : 0.2) * (0.8 + r() * 0.4));
  w.stats.push({ d: K.iso(S.zeit), b: besucher, t: termine, q: quellen, s: seiten, abs: Math.round(70 - s * 0.35 + (platzh ? 12 : 0) + r() * 6) }); if (w.stats.length > 90) w.stats.shift();
  // Befunde: Fristen setzen, fällige auslösen, behobene vergessen
  const bef = webBefunde(S, cfg);
  for (const k of Object.keys(w.befunde)) if (!bef[k]) delete w.befunde[k];
  for (const [k, text] of Object.entries(bef)) {
    if (k.startsWith('_')) continue;
    if (!w.befunde[k]) { const v = VERZUG[k] || [5, 10]; w.befunde[k] = { seit: S.zeit, faellig: K.inDiensttagen(S.zeit, r.int(v[0], v[1])) + r.int(8 * 60, 16 * 60), text }; }
    const b = w.befunde[k];
    if (!b.gemeldet && S.zeit >= b.faellig) { b.gemeldet = S.zeit; require('./faelle.js').starte(S, 'web_befund', { art: k, text, produkt: bef._zinsProdukt }); }
  }
}
const hatBefund = (S, k) => !!(W(S).live && webBefunde(S, W(S).live)[k]);

function webSpeichern(S, e) {
  const w = W(S); if (!e || !Array.isArray(e.seiten)) return fehler('Ungültiger Entwurf');
  if (e.seiten.length > 14) return fehler('Höchstens 14 Seiten');
  const sauber = v => typeof v === 'string' ? v.slice(0, 2000) : v;
  const n = { seo: { titel: String(e.seo && e.seo.titel || '').slice(0, 120), beschreibung: String(e.seo && e.seo.beschreibung || '').slice(0, 300) }, analytics: ANALYTICS[e.analytics] ? e.analytics : 'aus', cookie: COOKIE[e.cookie] ? e.cookie : 'keins', seiten: [] };
  for (const s of e.seiten) {
    const id = String(s.id || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 30) || 's' + C.nid(S);
    n.seiten.push({ id, titel: String(s.titel || 'Seite').slice(0, 40), bloecke: (s.bloecke || []).filter(b => WEB_BS[b.typ]).slice(0, 20).map(b => { const o = { id: String(b.id || 'w' + C.nid(S)), typ: b.typ }; for (const [k] of WEB_BS[b.typ].felder) if (b[k] != null) o[k] = Array.isArray(b[k]) ? b[k].filter(x => S.produkte[x]) : typeof b[k] === 'object' ? Object.fromEntries(Object.entries(b[k]).filter(([p]) => S.produkte[p]).map(([p, v]) => [p, String(v).slice(0, 8)])) : sauber(b[k]); return o; }) });
  }
  w.entwurf = n; return { ok: true };
}
function webVeroeffentlichen(S) {
  const w = W(S); w.live = kopie(w.entwurf); w.version++; w.liveSeit = S.zeit;
  if (w.version === 1) { C.mail(S, { von: 'x:ionos', betreff: 'Ihre Website mkb.de ist online', text: 'Hallo Herr Milovanovic,\n\nherzlichen Glückwunsch: Ihre Website ist jetzt unter https://www.mkb.de erreichbar. Änderungen veröffentlichen Sie jederzeit im Editor über „Veröffentlichen“.\n\nIhr Tarif: MyWebsite Now Plus, 18,99 € pro Monat (inkl. Domain mkb.de und SSL-Zertifikat).\n\nViele Grüße\nIhr IONOS Team', kat: 'Eigenbetrieb' }); }
  return { ok: true, text: `Version ${w.version} ist online unter www.mkb.de.` };
}

// ======================================================================= App
const APP_BS = {
  login: { name: 'Anmeldung', felder: [['biometrie', 'Face ID / Fingerabdruck', 'select', ['an:an', 'aus:aus']], ['text', 'Begrüßung']] },
  kontostand: { name: 'Kontostand', felder: [['konto', 'Konto', 'select', ['giro:Girokonto', 'tagesgeld:Tagesgeld']]] },
  umsatzliste: { name: 'Umsatzliste', felder: [['anzahl', 'Einträge', 'select', ['3:3', '5:5', '10:10']]] },
  empfaenger: { name: 'Empfängerliste', felder: [['titel', 'Überschrift']] },
  iban: { name: 'IBAN-Feld', felder: [['label', 'Beschriftung']] },
  name: { name: 'Empfängername mit Prüfung', felder: [['label', 'Beschriftung'], ['vop', 'Empfängerüberprüfung (VoP)', 'select', ['an:an', 'aus:aus']]] },
  betrag: { name: 'Betrag', felder: [['label', 'Beschriftung']] },
  zweck: { name: 'Verwendungszweck', felder: [['label', 'Beschriftung']] },
  foto: { name: 'Foto-Überweisung', felder: [['text', 'Text']] },
  echtzeit: { name: 'Schalter Echtzeit', felder: [['label', 'Beschriftung'], ['standard', 'Voreinstellung', 'select', ['aus:aus', 'an:an']]] },
  hinweis: { name: 'Hinweisbox', felder: [['text', 'Text', 'area'], ['stil', 'Stil', 'select', ['info:Info (blau)', 'warn:Warnung (gelb)']]] },
  button: { name: 'Button', felder: [['text', 'Text'], ['farbe', 'Farbe', 'farbe'], ['aktion', 'Führt zu', 'seite']] },
  pushtan: { name: 'Push-TAN-Freigabe', felder: [['text', 'Text']] },
  karte: { name: 'Kartenansicht', felder: [['sperren', 'Knopf „Karte sperren“', 'select', ['an:an', 'aus:aus']], ['limit', 'Knopf „Limit ändern“', 'select', ['an:an', 'aus:aus']]] },
  postfach: { name: 'Postfach-Liste', felder: [] },
  sparziel: { name: 'Sparziel', felder: [['titel', 'Name'], ['ziel', 'Zielbetrag (€)']] },
  banner: { name: 'Werbebanner', felder: [['text', 'Text'], ['produkt', 'Produkt', 'select', ['tagesgeld:Tagesgeld', 'festgeld12:Festgeld', 'raten:Privatkredit', 'baufi:Baufinanzierung']]] },
};
const FARBEN = { '#1A5FAB': 'MKB Blau Hell', '#002B5C': 'MKB Blau', '#D70000': 'Rot', '#FFCC00': 'Gold', '#2E7D32': 'Grün', '#9AA5B1': 'Grau hell' };
const APP_SEITEN = [['login', 'Anmeldung'], ['start', 'Start / Kontoübersicht'], ['umsaetze', 'Umsätze'], ['ueberweisung', 'Überweisung'], ['bestaetigen', 'Überweisung bestätigen'], ['karten', 'Karten'], ['postfach', 'Postfach'], ['sparziele', 'Sparziele']];
const SICHERHEIT = { tanAb: 0, tageslimit: 2000, geraetBetrag: 500, geraetStunden: 48, neuEmpf: 'hinweis', bestaetigung: '2schritte', timeout: 5, root: 'warnen' };
const SICH_OPT = {
  tanAb: [[0, 'Push-TAN ab 0,01 €'], [30, 'TAN-frei bis 30 €'], [100, 'TAN-frei bis 100 €']],
  tageslimit: [[500, '500 €'], [1000, '1.000 €'], [2000, '2.000 €'], [5000, '5.000 €'], [10000, '10.000 €']],
  geraetBetrag: [[0, 'keine Begrenzung'], [250, '250 €'], [500, '500 €'], [1000, '1.000 €']],
  geraetStunden: [[24, '24 Std.'], [48, '48 Std.'], [72, '72 Std.']],
  neuEmpf: [['aus', 'kein Hinweis'], ['hinweis', 'Warnhinweis'], ['warten', 'Warnhinweis + 10 Sek. warten']],
  bestaetigung: [['2schritte', 'Eingabe → Bestätigen-Seite → Push-TAN'], ['1schritt', 'Eingabe und Push-TAN auf einer Seite']],
  timeout: [[3, '3 Min.'], [5, '5 Min.'], [15, '15 Min.']],
  root: [['aus', 'nicht prüfen'], ['warnen', 'warnen'], ['sperren', 'App sperren']],
};
const ab = (S, typ, f = {}) => ({ id: 'a' + C.nid(S), typ, ...f });
function appVorlage(S) {
  return {
    farbe: '#1A5FAB', dunkel: true, schrift: 'normal', sicherheit: { ...SICHERHEIT },
    seiten: {
      login: [ab(S, 'login', { biometrie: 'an', text: 'Willkommen zurück' })],
      start: [ab(S, 'kontostand', { konto: 'giro' }), ab(S, 'umsatzliste', { anzahl: '3' }), ab(S, 'banner', { text: 'Jetzt Tagesgeld eröffnen', produkt: 'tagesgeld' })],
      umsaetze: [ab(S, 'umsatzliste', { anzahl: '10' })],
      ueberweisung: [ab(S, 'kontostand', { konto: 'giro' }), ab(S, 'empfaenger', { titel: 'Letzte Empfänger' }), ab(S, 'name', { label: 'Empfänger', vop: 'an' }), ab(S, 'iban', { label: 'IBAN' }), ab(S, 'betrag', { label: 'Betrag' }), ab(S, 'zweck', { label: 'Verwendungszweck' }), ab(S, 'echtzeit', { label: 'Echtzeit-Überweisung', standard: 'aus' }), ab(S, 'button', { text: 'Weiter', farbe: '#1A5FAB', aktion: 'bestaetigen' })],
      bestaetigen: [ab(S, 'hinweis', { text: 'Bitte prüfen Sie Empfänger und Betrag. Die MKB ruft Sie nie an, um eine Überweisung freigeben zu lassen.', stil: 'info' }), ab(S, 'pushtan', { text: 'Freigabe in der MKB-App' })],
      karten: [ab(S, 'karte', { sperren: 'an', limit: 'an' })],
      postfach: [ab(S, 'postfach')],
      sparziele: [ab(S, 'sparziel', { titel: 'Urlaub', ziel: '1500' })],
    },
  };
}
function online(S) { return S.konzern && (S.konzern.einheiten || []).find(e => e.art === 'online' && e.status === 'offen'); }
function projekt(S) { return S.konzern && (S.konzern.projekte || []).find(p => p.art === 'online' && p.status !== 'abgebrochen'); }
function A(S) {
  W(S); const d = S.digital; const pr = projekt(S); if (!pr) return null;
  if (!d.app) d.app = { wahl: pr.wahl, entwurf: appVorlage(S), live: null, vorher: null, version: '0.9.0', tests: null, tickets: [], flaky: [], historie: [], bewertungen: [], sterne: { ios: 4.3, android: 4.0, n: 0 }, monate: [], ab: null, rollout: null, geplant: null, vorfall: null };
  const a = d.app; a.wahl = pr.wahl;
  if (!a.live && online(S)) { a.live = kopie(a.entwurf); a.version = '1.0.0'; a.historie.push({ v: '1.0.0', z: S.zeit, notiz: 'Erstveröffentlichung zum Go-live' }); }
  return a;
}
const hash = x => { const s = JSON.stringify(x); let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1e9; return h; };
const typen = cfg => Object.fromEntries(Object.entries(cfg.seiten).map(([k, l]) => [k, l.map(b => b.typ).join(',')]));

function kontrast(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return 1; const n = parseInt(m[1], 16);
  const lin = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const L = 0.2126 * lin(n >> 16 & 255) + 0.7152 * lin(n >> 8 & 255) + 0.0722 * lin(n & 255); return 1.05 / (L + 0.05);
}

function appSpeichern(S, e) {
  const a = A(S); if (!a) return fehler('Es gibt noch keine App. Sie entsteht mit dem Onlinebank-Projekt (BankOS › Konzern).');
  if (!e || !e.seiten || !e.sicherheit) return fehler('Ungültiger Entwurf');
  const n = { farbe: /^#[0-9a-f]{6}$/i.test(e.farbe) ? e.farbe : '#1A5FAB', dunkel: !!e.dunkel, schrift: e.schrift === 'gross' ? 'gross' : 'normal', sicherheit: {}, seiten: {} };
  for (const [k, def] of Object.entries(SICHERHEIT)) { const o = SICH_OPT[k].map(x => x[0]); const v = typeof def === 'number' ? +e.sicherheit[k] : e.sicherheit[k]; n.sicherheit[k] = o.includes(v) ? v : def; }
  for (const [sid] of APP_SEITEN) n.seiten[sid] = (e.seiten[sid] || []).filter(b => APP_BS[b.typ]).slice(0, 14).map(b => { const o = { id: String(b.id || 'a' + C.nid(S)), typ: b.typ }; for (const [k] of APP_BS[b.typ].felder) if (b[k] != null) o[k] = String(b[k]).slice(0, 400); return o; });
  // Umsetzung bestimmt, was sich ändern lässt
  const basis = a.live || a.entwurf;
  if (a.wahl === 'whitelabel' && JSON.stringify(n.seiten) !== JSON.stringify(basis.seiten)) return fehler('White-Label-Plattform: Seiten und Bausteine gibt der Anbieter vor. Ändern lassen sich nur Farbe, Darstellung und Sicherheitseinstellungen.');
  if (a.wahl === 'lindner' && JSON.stringify(typen(n)) !== JSON.stringify(typen(basis))) return fehler('BankOS Digital: Bausteine hinzufügen, entfernen oder verschieben geht nur in der Eigenentwicklung. Texte, Farben und Einstellungen lassen sich ändern.');
  a.entwurf = n; return { ok: true };
}

// Automatisierte Tests: prüfen, ob die Abläufe funktionieren, nicht ob sie klug sind
function testlauf(S, cfg, a) {
  const rot = []; const s = cfg.seiten; const has = (p, t) => (s[p] || []).some(b => b.typ === t);
  const suite = (name, n, fehlerListe) => ({ name, n, rot: fehlerListe });
  const f = (cond, text) => cond ? [] : [text];
  const btn = (s.ueberweisung || []).find(b => b.typ === 'button');
  const eins = cfg.sicherheit.bestaetigung === '1schritt';
  const suites = [
    suite('Anmeldung', 24, [...f(has('login', 'login'), 'login.spec › Anmeldeseite ohne Baustein „Anmeldung“: kein Einstieg möglich')]),
    suite('Kontoübersicht', 30, [...f(has('start', 'kontostand'), 'start.spec › Kontostand wird nicht angezeigt')]),
    suite('Umsätze', 22, [...f(has('umsaetze', 'umsatzliste'), 'umsaetze.spec › Umsatzliste fehlt')]),
    suite('Überweisung', 46, [...f(has('ueberweisung', 'iban'), 'ueberweisung.spec › IBAN-Feld nicht gefunden'), ...f(has('ueberweisung', 'betrag'), 'ueberweisung.spec › Betragsfeld nicht gefunden'), ...f(has('ueberweisung', 'name'), 'ueberweisung.spec › Empfängername fehlt (Pflichtangabe SEPA)'), ...f(btn && btn.aktion === (eins ? 'start' : 'bestaetigen') || (btn && !eins && btn.aktion === 'bestaetigen') || (btn && eins), `ueberweisung.spec › Button „${btn ? btn.text : 'Weiter'}“ führt nicht zur Bestätigung`), ...f(!eins || has('ueberweisung', 'pushtan'), 'ueberweisung.spec › 1-Schritt-Ablauf: Push-TAN-Freigabe fehlt auf der Überweisungsseite')]),
    suite('Bestätigen', 28, eins ? [] : [...f(has('bestaetigen', 'pushtan'), 'bestaetigen.spec › Push-TAN-Freigabe fehlt, Überweisung bleibt hängen')]),
    suite('Karten', 18, [...f(has('karten', 'karte'), 'karten.spec › Kartenansicht fehlt')]),
    suite('Postfach', 12, [...f(has('postfach', 'postfach'), 'postfach.spec › Postfach-Liste fehlt (Kontoauszüge, Kündigungen)')]),
    suite('Barrierefreiheit', 20, [...Object.values(s).flat().filter(b => b.typ === 'button' && kontrast(b.farbe) < 4.5).map(b => `a11y.spec › Button „${b.text}“: Kontrast ${kontrast(b.farbe).toFixed(1).replace('.', ',')}:1, mindestens 4,5:1 (BFSG)`), ...Object.values(s).flat().filter(b => b.typ === 'hinweis' && String(b.text || '').length > 260).map(() => 'a11y.spec › Hinweisbox zu lang für Screenreader-Kurzfassung')]),
    suite('Geräte (iOS 19, Android 16)', 14, a.flaky.slice()),
  ];
  for (const x of suites) rot.push(...x.rot);
  const gesamt = suites.reduce((t, x) => t + x.n, 0);
  return { z: S.zeit, hash: hash(cfg), gesamt, gruen: gesamt - Math.min(gesamt, rot.length), rot, suites: suites.map(x => ({ name: x.name, n: x.n, rot: x.rot.length })) };
}
const GERAET_FEHLER = ['devices.spec › iOS 19: Face ID-Abfrage erscheint doppelt', 'devices.spec › Android 16: Push-TAN-Benachrichtigung kommt nicht an (Energiesparmodus)', 'devices.spec › iPhone SE: Button „Weiter“ von Tastatur verdeckt', 'devices.spec › Android 16: Dauerauftrag-Datum springt um einen Tag (Zeitzone)', 'devices.spec › iOS 19: Absturz beim Öffnen des Postfachs (PDF-Vorschau)'];

function appTests(S) {
  const a = A(S); if (!a) return fehler('Keine App.');
  // Größere Änderungen bringen neue Geräteprobleme mit sich
  if (a.live) { const n = Object.keys(a.entwurf.seiten).filter(k => JSON.stringify(a.entwurf.seiten[k]) !== JSON.stringify(a.live.seiten[k])).length; const r = C.R(S); if (n && !a.tests) { } if (n >= 1 && r.chance(Math.min(0.7, 0.15 * n)) && a.flaky.length < 2) { const x = r.pick(GERAET_FEHLER.filter(g => !a.flaky.includes(g))); if (x) a.flaky.push(x); } }
  a.tests = testlauf(S, a.entwurf, a);
  return { ok: true, text: `${a.tests.gruen} von ${a.tests.gesamt} Tests grün.` };
}
function appMelden(S, { test }) {
  const a = A(S); if (!a || !a.tests || !a.tests.rot.includes(test)) return fehler('Test nicht gefunden.');
  if (a.tickets.some(t => t.test === test && !t.fertig)) return fehler('Ist schon bei der Entwicklung.');
  const r = C.R(S); const geraet = a.flaky.includes(test);
  const t = { id: C.nid(S), test, z: S.zeit, fertig: null, geraet };
  a.tickets.push(t);
  const wer = a.wahl === 'eigen' ? 'x:agentur' : 'x:bankos';
  C.um(S, K.inDiensttagen(S.zeit, geraet ? r.int(1, 3) : 1) + r.int(9 * 60, 15 * 60), 'digital', { art: 'ticket', id: t.id, wer });
  return { ok: true, text: 'An die Entwicklung gemeldet.' };
}
function appRelease(S, { wann, stufe, notiz, trotzRot }) {
  const a = A(S); if (!a) return fehler('Keine App.'); if (!a.live) return fehler('Die App geht erst mit dem Onlinebank-Projekt live.');
  if (a.geplant) return fehler('Es ist schon ein Release geplant.');
  if (!a.tests || a.tests.hash !== hash(a.entwurf)) return fehler('Für diesen Stand liefen noch keine Tests. Erst Tests ausführen.');
  if (a.tests.rot.length && !trotzRot) return fehler(`${a.tests.rot.length} Tests sind rot. Beheben oder „trotz roter Tests“ ankreuzen.`);
  if (JSON.stringify(a.entwurf) === JSON.stringify(a.live)) return fehler('Keine Änderungen gegenüber der Version im Store.');
  const z = K.zeitVon ? zeitAus(wann) : null; if (!z || z < S.zeit + 30) return fehler('Zeitpunkt mindestens 30 Minuten in der Zukunft wählen.');
  const st = [10, 50, 100].includes(+stufe) ? +stufe : 100;
  a.geplant = { id: C.nid(S), z, stufe: st, notiz: String(notiz || '').slice(0, 200), rot: a.tests.rot.slice(), cfg: kopie(a.entwurf) };
  C.um(S, z, 'digital', { art: 'release', id: a.geplant.id });
  return { ok: true, text: `Release geplant für ${K.datum(z)}, ${K.uhr(z)} Uhr (${st} % der Nutzer).` };
}
function zeitAus(wann) { const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(String(wann || '')); if (!m) return null; const t = K.zeitVon(`${m[1]}-${m[2]}-${m[3]}`); return t == null ? null : t + (+m[4]) * 60 + (+m[5]); }
function gehaltsspitze(z) { const iso = K.iso(z); const tag = +iso.slice(8, 10); const h = K.minDesTages(z) / 60; return (tag >= 28 || tag <= 1 || tag === 15) && h >= 6 && h < 10; }

function releaseAusfuehren(S, id) {
  const a = A(S); const g = a && a.geplant; if (!g || g.id !== id) return;
  a.geplant = null; a.vorher = kopie(a.live); a.live = g.cfg;
  const [ma, mi, pa] = a.version.split('.').map(Number); const groß = Object.keys(g.cfg.seiten).some(k => JSON.stringify(g.cfg.seiten[k]) !== JSON.stringify(a.vorher.seiten[k]));
  a.version = groß ? `${ma}.${mi + 1}.0` : `${ma}.${mi}.${pa + 1}`;
  a.historie.push({ v: a.version, z: S.zeit, notiz: g.notiz, stufe: g.stufe, rot: g.rot.length }); if (a.historie.length > 30) a.historie.shift();
  a.rollout = { stufe: g.stufe, seit: S.zeit, gestoppt: false };
  if (a.vorfall && !a.vorfall.behoben && !a.flaky.includes(a.vorfall.art) && !g.rot.includes(a.vorfall.art)) { a.vorfall.behoben = S.zeit; const f = S.faelle.find(f => f.typ === 'app_vorfall' && f.status === 'offen'); if (f) C.erledigt(S, f, `Behoben mit Version ${a.version}`); }
  if (g.stufe < 100) C.um(S, K.inDiensttagen(S.zeit, 2) + 9 * 60, 'digital', { art: 'rollout', v: a.version });
  const r = C.R(S); const spitze = gehaltsspitze(S.zeit);
  const p = 0.03 + (g.rot.length ? 0.3 : 0) + (a.flaky.length ? 0.2 * a.flaky.length : 0) + (spitze ? 0.08 : 0) + (groß ? 0.04 : 0);
  if (r.chance(Math.min(0.9, p))) {
    const art = a.flaky.length ? a.flaky[0] : g.rot.length ? g.rot[0] : r.pick(GERAET_FEHLER);
    a.vorfall = { z: S.zeit, art, v: a.version, schwere: g.stufe / 100 * (spitze ? 1.6 : 1), behoben: null };
    require('./faelle.js').starte(S, 'app_vorfall', { v: a.version, art, spitze });
  }
  C.toast(S, 'edge', 'App-Release', `Version ${a.version} ist im App Store und bei Google Play (${g.stufe} % der Nutzer).`, { tab: 'appstudio' });
}
function appStopp(S) { const a = A(S); if (!a || !a.rollout) return fehler('Kein laufender Rollout.'); if (a.rollout.stufe >= 100) return fehler('Die Version ist schon bei allen Nutzern.'); a.rollout.gestoppt = true; return { ok: true, text: `Rollout bei ${a.rollout.stufe} % angehalten.` }; }
function appRollback(S) {
  const a = A(S); if (!a || !a.vorher) return fehler('Es gibt keine Vorversion.');
  const [ma, mi, pa] = a.version.split('.').map(Number); a.live = a.vorher; a.vorher = null; a.version = `${ma}.${mi}.${pa + 1}`; a.historie.push({ v: a.version, z: S.zeit, notiz: 'Rollback auf den vorherigen Stand' });
  a.entwurf = kopie(a.live); a.tests = null; a.rollout = { stufe: 100, seit: S.zeit };
  if (a.vorfall && !a.vorfall.behoben) a.vorfall.behoben = S.zeit;
  const f = S.faelle.find(f => f.typ === 'app_vorfall' && f.status === 'offen'); if (f) C.erledigt(S, f, `Rollback auf ${a.version}`);
  return { ok: true, text: `Rollback ausgeliefert: ${a.version}.` };
}
function abStart(S) {
  const a = A(S); if (!a || !a.live) return fehler('Die App ist noch nicht live.'); if (a.ab && !a.ab.ergebnis) return fehler('Es läuft schon ein A/B-Test.');
  const b = a.live.sicherheit.bestaetigung === '2schritte' ? '1schritt' : '2schritte';
  a.ab = { start: S.zeit, ende: S.zeit + 14 * K.TAG, a: a.live.sicherheit.bestaetigung, b, ergebnis: null };
  C.um(S, a.ab.ende, 'digital', { art: 'ab' });
  return { ok: true, text: 'A/B-Test läuft 14 Tage mit je 50 % der Nutzer.' };
}

// Wie sich eine Konfiguration im Alltag verhält
function kennzahlen(S, cfg, a) {
  const s = cfg.sicherheit; const sei = cfg.seiten; const has = (p, t) => (sei[p] || []).some(b => b.typ === t); const alle = Object.values(sei).flat();
  const eins = s.bestaetigung === '1schritt';
  let abbruch = 0.035 + (eins ? 0.005 : 0.03) + (s.neuEmpf === 'warten' ? 0.012 : s.neuEmpf === 'hinweis' ? 0.004 : 0) + (has('ueberweisung', 'foto') ? -0.006 : 0) + (has('ueberweisung', 'empfaenger') ? -0.004 : 0.004) + (cfg.schrift === 'gross' ? -0.002 : 0);
  if (!has('ueberweisung', 'iban') || !has('ueberweisung', 'betrag') || (!eins && !has('bestaetigen', 'pushtan')) || (eins && !has('ueberweisung', 'pushtan'))) abbruch += 0.25;
  const vop = (sei.ueberweisung || []).some(b => b.typ === 'name' && b.vop !== 'aus');
  let betrug = 1 * (s.tanAb === 0 ? 1 : s.tanAb === 30 ? 1.35 : 2.1) * (s.geraetBetrag === 0 ? 2.2 : s.geraetBetrag >= 1000 ? 1.3 : s.geraetBetrag === 250 ? 0.85 : 1) * (s.geraetStunden === 24 ? 1.2 : s.geraetStunden === 72 ? 0.9 : 1)
    * (s.neuEmpf === 'aus' ? 1.6 : s.neuEmpf === 'hinweis' ? 1.15 : 1) * (eins ? 1.45 : 1) * (vop ? 1 : 1.5) * (s.root === 'aus' ? 1.2 : s.root === 'sperren' ? 0.95 : 1) * (s.timeout === 15 ? 1.1 : 1);
  if (alle.some(b => b.typ === 'hinweis' && /nie|niemals|betr|polizei|anruf/i.test(b.text || ''))) betrug *= 0.85;
  const schaden = Math.min(s.tageslimit, 6000) * 0.55;
  let hotline = 0.018 + abbruch * 0.25 + (s.tageslimit <= 1000 ? 0.01 : 0) + (s.geraetStunden === 72 ? 0.004 : 0) + (s.root === 'sperren' ? 0.006 : 0) + (s.timeout === 3 ? 0.004 : 0) + (!(sei.karten || []).some(b => b.typ === 'karte' && b.sperren !== 'aus') ? 0.006 : 0) + (!has('postfach', 'postfach') ? 0.005 : 0);
  let sterne = 4.65 - abbruch * 7 - (s.tageslimit <= 1000 ? 0.25 : 0) - (s.timeout === 3 ? 0.1 : 0) - (s.root === 'sperren' ? 0.2 : 0) - (s.geraetStunden === 72 ? 0.1 : 0) + (cfg.dunkel ? 0.05 : -0.05) + (has('ueberweisung', 'foto') ? 0.08 : 0) + (has('sparziele', 'sparziel') ? 0.05 : 0) - (alle.filter(b => b.typ === 'banner').length > 1 ? 0.15 : 0) - (alle.some(b => b.typ === 'button' && kontrast(b.farbe) < 3) ? 0.15 : 0) + ({ eigen: 0.1, lindner: -0.1, whitelabel: -0.25 }[a.wahl] || 0);
  return { abbruch: Math.max(0.01, Math.min(0.5, abbruch)), betrug, schaden, hotline, sterne: Math.max(1.5, Math.min(4.85, sterne)), vop };
}
function nutzerZahl(S) { const e = online(S); return Math.round((e ? e.kunden : 0) + (S.agg ? S.agg.kunden * 0.55 : 0)); }

const REZ = {
  gut: [['Endlich eine Banking-App, die einfach funktioniert. Überweisung in 20 Sekunden.', 5], ['Face ID klappt, Umsätze übersichtlich, top.', 5], ['Die Foto-Überweisung spart mir jeden Monat Zeit.', 5], ['Solide, schnell, keine Werbung überall.', 4]],
  abbruch: [['Warum muss ich jede Überweisung zweimal bestätigen?! Nervt.', 2], ['Zu viele Schritte für eine einfache Überweisung.', 3]],
  limit: [['Tageslimit viel zu niedrig, Miete ging nicht durch. Hotline dauerhaft besetzt.', 1], ['Limit ändern geht nur per Anruf. 2025 hat angerufen.', 2]],
  geraet: [['Neues Handy, zwei Tage gesperrt für größere Überweisungen. Sicherheit schön und gut, aber …', 3]],
  root: [['App startet nicht auf meinem Custom-ROM. Danke für nichts.', 1]],
  banner: [['Überall Werbung für Kredite. Ich will nur meinen Kontostand sehen.', 2]],
  vorfall: [['Seit dem Update geht Face ID nicht mehr', 1], ['Nach dem Update stürzt die App ständig ab!!', 1], ['Push-TAN kommt nicht an, kann nichts überweisen.', 1]],
  betrug: [['Mir wurde Geld vom Konto gestohlen, die Bank hat erst nach Wochen erstattet.', 1]],
};
const NAMEN = ['M. Schäfer', 'Jana K.', 'Thomas87', 'Lea Brandt', 'Familie Özdemir', 'R. Hennes', 'Patrick', 'Sabine W.', 'Kevin H.', 'Dr. Lutz', 'Nina', 'Ole M.'];

function appMonat(S) {
  const a = A(S); if (!a || !a.live || !online(S)) return;
  const r = C.R(S); const n = nutzerZahl(S); const cfg = a.live; const k = kennzahlen(S, cfg, a);
  const vorfall = a.vorfall && !a.vorfall.behoben ? a.vorfall.schwere : 0;
  const fallZahl = Math.max(0, Math.round(n / 10000 * 1.4 * k.betrug * (0.6 + r() * 0.8)));
  const schaden = r2(fallZahl * k.schaden * (0.7 + r() * 0.6)); const erstattet = r2(schaden * 0.65);
  if (erstattet > 0) B.zahlen(S, 'sonstAufwand', erstattet, `Erstattungen Betrugsfälle Banking-App (${fallZahl} Fälle, § 675u BGB)`);
  const hotline = Math.round(n * (k.hotline + vorfall * 0.05) / 4.3);
  const ziel = k.sterne - vorfall * 1.6 - Math.min(0.4, fallZahl / Math.max(1, n) * 400);
  for (const p of ['ios', 'android']) a.sterne[p] = Math.round((a.sterne[p] + (ziel - (p === 'android' ? 0.25 : 0) - a.sterne[p]) * 0.35) * 10) / 10;
  a.sterne.n += Math.round(n * 0.004 + 5);
  const pool = [...(k.abbruch > 0.06 ? REZ.abbruch : []), ...(cfg.sicherheit.tageslimit <= 1000 ? REZ.limit : []), ...(cfg.sicherheit.geraetStunden >= 48 && cfg.sicherheit.geraetBetrag ? REZ.geraet : []), ...(cfg.sicherheit.root === 'sperren' ? REZ.root : []), ...(Object.values(cfg.seiten).flat().filter(b => b.typ === 'banner').length > 1 ? REZ.banner : []), ...(vorfall ? REZ.vorfall.concat(REZ.vorfall) : []), ...(fallZahl > n / 4000 ? REZ.betrug : [])];
  const gut = Math.max(0, Math.round((a.sterne.ios - 3) * 2)); for (let i = 0; i < gut; i++) pool.push(r.pick(REZ.gut));
  for (let i = 0; i < 3 && pool.length; i++) { const [text, sterne] = pool.splice(r.int(0, pool.length - 1), 1)[0]; a.bewertungen.unshift({ z: S.zeit - r.int(0, 20) * K.TAG, text, sterne, wer: r.pick(NAMEN), store: r.chance(0.5) ? 'App Store' : 'Google Play', hilfreich: r.int(0, sterne <= 2 ? 260 : 40) }); }
  a.bewertungen = a.bewertungen.slice(0, 40);
  a.monate.push({ iso: K.iso(S.zeit).slice(0, 7), nutzer: n, ueberweisungen: Math.round(n * 6.5), abbruch: Math.round(k.abbruch * 1000) / 10, betrugsfaelle: fallZahl, schaden, erstattet, hotline, sterne: a.sterne.ios, phishing: Math.round(n / 9000 * (k.vop ? 1 : 1.6) * (0.7 + r() * 0.6)) }); if (a.monate.length > 24) a.monate.shift();
}
// Wirkung auf das Wachstum der Onlinebank (konzern.js)
function appFaktor(S) {
  const a = S.digital && S.digital.app; if (!a || !a.live) return 1;
  const k = kennzahlen(S, a.live, a); const vorfall = a.vorfall && !a.vorfall.behoben ? a.vorfall.schwere : 0;
  return Math.max(0.4, Math.min(1.35, 1 + (a.sterne.ios - 4) * 0.25 - (k.abbruch - 0.07) * 3 - vorfall * 0.3));
}

function termin(S, d) {
  const a = A(S);
  if (d.art === 'release') return releaseAusfuehren(S, d.id);
  if (d.art === 'rollout' && a && a.rollout && !a.rollout.gestoppt && a.version === d.v && a.rollout.stufe < 100) { a.rollout.stufe = a.rollout.stufe < 50 ? 50 : 100; if (a.rollout.stufe < 100) C.um(S, K.inDiensttagen(S.zeit, 2) + 9 * 60, 'digital', { art: 'rollout', v: d.v }); if (a.vorfall && !a.vorfall.behoben) a.vorfall.schwere = Math.min(1.6, a.vorfall.schwere * 2); return; }
  if (d.art === 'ticket' && a) {
    const t = a.tickets.find(x => x.id === d.id); if (!t || t.fertig) return; t.fertig = S.zeit;
    if (t.geraet) { a.flaky = a.flaky.filter(x => x !== t.test); if (a.vorfall && !a.vorfall.behoben && a.vorfall.art === t.test) { /* Fix liegt bereit, braucht aber ein Release */ } C.mail(S, { von: d.wer, betreff: `Fix bereit: ${t.test.split(' › ')[1] || t.test}`, text: `Hallo Herr Milovanovic,\n\nder Fehler „${t.test.split(' › ')[1]}“ ist behoben und im Branch. Bitte Tests erneut ausführen; mit dem nächsten Release ist der Fix bei den Nutzern.\n\nViele Grüße\nApp-Entwicklung`, kat: 'IT' }); }
    else C.mail(S, { von: d.wer, betreff: `Ihr Ticket: ${t.test.split(' › ')[1] || t.test}`, text: `Hallo Herr Milovanovic,\n\nwir haben uns den roten Test angesehen. Das ist kein Fehler im Code: ${t.test.split(' › ')[1]}. Der Test prüft, ob der Ablauf in der App funktioniert, und so wie die Seite im App-Studio gebaut ist, geht er nicht.\n\nBitte passen Sie die Seite im App-Studio an (Bausteine bzw. Button-Ziel) und lassen Sie die Tests noch einmal laufen.\n\nViele Grüße\nApp-Entwicklung`, kat: 'IT' });
    return;
  }
  if (d.art === 'ab' && a && a.ab && !a.ab.ergebnis) {
    const r = C.R(S); const n = Math.max(2000, nutzerZahl(S)); const erg = {};
    for (const v of ['a', 'b']) { const cfg = kopie(a.live); cfg.sicherheit.bestaetigung = a.ab[v]; const k = kennzahlen(S, cfg, a); erg[v] = { variante: a.ab[v], abbruch: Math.round(k.abbruch * (0.9 + r() * 0.2) * 1000) / 10, betrug: Math.max(0, Math.round(n / 2 / 10000 * 1.4 * k.betrug * 0.5 * (0.7 + r() * 0.6))), ueberweisungen: Math.round(n / 2 * 6.5 / 2) }; }
    a.ab.ergebnis = erg;
    C.toast(S, 'edge', 'A/B-Test abgeschlossen', `A: Abbrüche ${String(erg.a.abbruch).replace('.', ',')} %, Betrugsfälle ${erg.a.betrug} · B: Abbrüche ${String(erg.b.abbruch).replace('.', ',')} %, Betrugsfälle ${erg.b.betrug}`, { tab: 'appstudio' });
  }
}

function tag(S) { webTag(S); }
function monat(S) {
  const w = W(S); if (w.live) require('./eigen.js').rechnung(S, 'ionos', { betrag: 18.99, text: 'MyWebsite Now Plus inkl. Domain mkb.de und SSL (Monatsgebühr)' });
  appMonat(S);
}

function aktion(S, d) {
  switch (d.op) {
    case 'web_speichern': return webSpeichern(S, d.entwurf);
    case 'web_veroeffentlichen': return webVeroeffentlichen(S);
    case 'web_verwerfen': { const w = W(S); w.entwurf = kopie(w.live || webVorlage(S)); return { ok: true }; }
    case 'app_speichern': return appSpeichern(S, d.entwurf);
    case 'app_tests': return appTests(S);
    case 'app_melden': return appMelden(S, d);
    case 'app_release': return appRelease(S, d);
    case 'app_stopp': return appStopp(S);
    case 'app_rollback': return appRollback(S);
    case 'app_ab': return abStart(S);
    case 'app_verwerfen': { const a = A(S); if (!a || !a.live) return fehler('Nichts zu verwerfen.'); a.entwurf = kopie(a.live); return { ok: true }; }
  }
  return fehler('Unbekannte Aktion');
}

function ansicht(S) {
  const w = W(S); const a = A(S); const pr = projekt(S);
  const filialen = [{ name: 'Hauptfiliale Siegburg', adr: `${D.BANK.strasse}, ${D.BANK.ort}` }, ...((S.ausbau && S.ausbau.filialen) || []).filter(f => f.status === 'offen').map(f => ({ name: `Filiale ${f.ort || f.name}`, adr: f.adresse || f.ort || '' }))];
  const out = {
    datum: K.datum(S.zeit), iso: K.iso(S.zeit), uhr: K.uhr(S.zeit), jetzt: S.zeit,
    produkte: Object.fromEntries(Object.entries(S.produkte).map(([k, p]) => [k, { name: p.name, zins: p.zins, gebuehr: p.gebuehr, dispo: p.dispo, art: p.art, min: p.min, max: p.max }])),
    bank: D.BANK, filialen,
    web: { entwurf: w.entwurf, live: w.live, version: w.version, liveSeit: w.liveSeit ? K.datum(w.liveSeit) : null, geaendert: JSON.stringify(w.entwurf) !== JSON.stringify(w.live), seo: seo(S, w.entwurf), stats: w.stats.slice(-30), analytics: ANALYTICS, cookie: COOKIE, bs: WEB_BS },
    app: null,
  };
  if (a) {
    const n = nutzerZahl(S); const k = a.live ? kennzahlen(S, a.live, a) : null;
    out.app = {
      wahl: a.wahl, wahlName: { lindner: 'BankOS Digital (Lindner)', eigen: 'Eigenentwicklung (Agentur Köln)', whitelabel: 'White-Label-Plattform' }[a.wahl], projektStatus: pr.status, golive: pr.ende ? K.datum(pr.ende) : null,
      entwurf: a.entwurf, live: a.live, version: a.version, geaendert: JSON.stringify(a.entwurf) !== JSON.stringify(a.live),
      tests: a.tests ? { ...a.tests, aktuell: a.tests.hash === hash(a.entwurf), zeit: K.datum(a.tests.z) + ' ' + K.uhr(a.tests.z) } : null,
      tickets: a.tickets.filter(t => !t.fertig).map(t => t.test), historie: a.historie.slice().reverse().map(h => ({ ...h, datum: K.datum(h.z) + ' ' + K.uhr(h.z) })),
      geplant: a.geplant ? { datum: K.datum(a.geplant.z), uhr: K.uhr(a.geplant.z), stufe: a.geplant.stufe, spitze: gehaltsspitze(a.geplant.z) } : null,
      rollout: a.rollout, vorfall: a.vorfall && !a.vorfall.behoben ? { art: a.vorfall.art, v: a.vorfall.v } : null, vorher: !!a.vorher,
      ab: a.ab ? { ...a.ab, endeText: K.datum(a.ab.ende) } : null,
      bewertungen: a.bewertungen.slice(0, 12).map(b => ({ ...b, datum: K.datum(b.z) })), sterne: a.sterne, monate: a.monate.slice(-6),
      nutzung: a.live ? { nutzer: n, aufrufeTag: Math.round(n * 0.22), abbruch: Math.round(k.abbruch * 1000) / 10, hotlineWoche: Math.round(n * k.hotline / 4.3), phishingWoche: Math.round(n / 9000 / 4.3 * (k.vop ? 1 : 1.6)) } : null,
      bs: APP_BS, seiten: APP_SEITEN, sichOpt: SICH_OPT, farben: FARBEN,
    };
  }
  return out;
}

module.exports = { W, A, WEB_BS, APP_BS, webBefunde, hatBefund, seo, kennzahlen, kontrast, testlauf, appFaktor, tag, monat, termin, aktion, ansicht, oeffnungStimmt, webVorlage, appVorlage };
