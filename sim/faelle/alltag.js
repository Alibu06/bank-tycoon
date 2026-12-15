'use strict';
// Alltag einer kleinen Bank: Pfändungen, Behördenanfragen, Betrugsopfer, Werbung, Konkurrenz.
const K = require('../kalender.js');
const D = require('../daten.js');
const C = require('../kern.js');
const B = require('../bank.js');
const { opt } = require('../faelle.js');

const kunde = (S, r, f = p => true) => { const l = S.buerger.filter(p => p.kunde && p.typ === 'privat' && B.giroVon(S, p.id) && f(p)); return l.length ? r.pick(l) : null; };

// Pfändungs- und Überweisungsbeschluss: Guthaben einfrieren, Drittschuldnererklärung binnen zwei Wochen
const pfaendung = {
  typ: 'pfaendung', kat: 'recht', pool: { gewicht: 0.8, abstand: 12, wenn: S => S.buerger.filter(p => p.kunde).length >= 5 },
  start(S, h) {
    const r = h.r; const p = kunde(S, r); if (!p) return null; const k = B.giroVon(S, p.id);
    const forderung = r.int(900, 6500); const az = `${r.int(10, 99)} M ${r.int(1000, 9999)}/26`;
    const f = C.neuerFall(S, 'pfaendung', `Pfändung: ${p.v} ${p.n} (AG Siegburg ${az})`, { p: p.id, k: k.id, forderung, az, frist: K.inDiensttagen(S.zeit, 10) }, 'recht'); h = h.mit(f);
    h.mail('x:ag', `Pfändungs- und Überweisungsbeschluss ${az} – Drittschuldnerin MKB`, `In der Zwangsvollstreckungssache\nEOS Investment GmbH ./. ${p.v} ${p.n}, ${p.strasse}, ${p.plz} ${p.ort}, geb. ${p.geb}\n\nwird die angebliche Forderung des Schuldners gegen die Milovanovic Kreditbank AG (Drittschuldnerin) aus Kontoverbindungen in Höhe von ${forderung.toLocaleString('de-DE')} € nebst Zinsen und Kosten gepfändet und der Gläubigerin zur Einziehung überwiesen.\n\nDie Drittschuldnerin hat binnen zwei Wochen nach Zustellung zu erklären (§ 840 ZPO), ob und inwieweit sie die Forderung als begründet anerkennt und Zahlung zu leisten bereit ist.\n\nAmtsgericht Siegburg – Vollstreckungsgericht`, null, { kat: 'Recht', anh: ['PfÜB.pdf'] });
    h.auftrag('x:ag', { gruppen: [[az.toLowerCase(), az.split(' ')[2]], ['drittschuldner', '840', 'erklärung', 'erklären'], [String(k.nr), 'konto', 'guthaben', 'girokonto']], notiz: 'Drittschuldnererklärung abgegeben', dann: 'ok', verzug: [5, 30] });
    h.um(f.daten.frist + 10 * 60, 'frist');
    return f;
  },
  schritte: {
    ok(S, f, h) { const k = B.konto(S, f.daten.k); if (k) k.pfaendung = true; h.wert({ aufsicht: 0.5 }, 'Drittschuldnererklärung'); h.erledigt('Erklärung abgegeben'); },
    frist(S, f, h) { if (f.status !== 'offen') return; h.wert({ aufsicht: -1.5, ruf: -1 }, 'Drittschuldnererklärung versäumt'); h.mail('x:anwalt', `Drittschuldnerklage angedroht – ${f.daten.az}`, `Sehr geehrte Damen und Herren,\n\ntrotz Zustellung des PfÜB haben Sie die Drittschuldnererklärung nicht abgegeben. Wir behalten uns Schadensersatz nach § 840 Abs. 2 ZPO und Klage vor.\n\nRA Dr. Vossberg für EOS Investment GmbH`, null, { kat: 'Recht' }); h.eskaliert('Frist versäumt'); },
  },
};

// Kontenabruf/Auskunftsersuchen Finanzamt (§ 93 AO)
const finanzamt = {
  typ: 'finanzamt', kat: 'recht', pool: { gewicht: 0.6, abstand: 15, wenn: S => S.buerger.filter(p => p.kunde).length >= 8 },
  start(S, h) {
    const r = h.r; const p = kunde(S, r); if (!p) return null; const ks = B.kontenVon(S, p.id);
    const f = C.neuerFall(S, 'finanzamt', `Finanzamt: Auskunftsersuchen ${p.v} ${p.n}`, { p: p.id, frist: K.inDiensttagen(S.zeit, 10) }, 'recht'); h = h.mit(f);
    h.mail('x:finanzamt', `Auskunftsersuchen nach § 93 AO – StNr. 220/${r.int(1000, 9999)}/${r.int(1000, 9999)}`, `Sehr geehrte Damen und Herren,\n\nim Besteuerungsverfahren ${p.v} ${p.n}, geb. ${p.geb}, wohnhaft ${p.strasse}, ${p.plz} ${p.ort}, bitte ich um Mitteilung der bei Ihnen geführten Konten (Kontonummern bzw. IBAN) sowie der Kontostände zum ${K.datum(S.zeit - K.TAG)}.\n\nAntwort bitte bis ${K.datum(f.daten.frist)} per E-Mail.\n\nIm Auftrag\nSchäfer\nFinanzamt Siegburg`, null, { kat: 'Recht' });
    h.auftrag('x:finanzamt', { gruppen: [[p.n.toLowerCase()], ks.map(k => String(k.nr)).concat(ks.map(k => k.iban.replace(/\s/g, '').slice(-6).toLowerCase())), ['saldo', 'kontostand', 'guthaben', '€', 'eur']], notiz: 'Auskunft erteilt', dann: 'ok', verzug: [1, 10] });
    h.um(f.daten.frist + 10 * 60, 'frist'); return f;
  },
  schritte: { ok(S, f, h) { h.wert({ aufsicht: 0.4 }); h.erledigt('Auskunft erteilt'); }, frist(S, f, h) { if (f.status !== 'offen') return; h.wert({ aufsicht: -1 }); h.mail('x:finanzamt', 'Erinnerung Auskunftsersuchen', 'Sehr geehrte Damen und Herren,\n\nich erinnere an mein Auskunftsersuchen. Ich bitte um umgehende Beantwortung.\n\nSchäfer', null, { kat: 'Recht' }); } },
};

// Kunde ruft an: Betrüger am Telefon, TAN weitergegeben
const phishing = {
  typ: 'phishing', kat: 'kunden', pool: { gewicht: 0.7, abstand: 14, wenn: S => S.buerger.filter(p => p.kunde).length >= 6 },
  start(S, h) {
    const r = h.r; const p = kunde(S, r, p => B.giroVon(S, p.id).saldo > 800); if (!p) return null; const k = B.giroVon(S, p.id);
    const betrag = Math.round(Math.min(k.saldo * 0.8, r.int(700, 2900)) / 10) * 10;
    const f = C.neuerFall(S, 'phishing', `Betrug am Telefon: ${p.v} ${p.n}`, { p: p.id, k: k.id, betrag }, 'kunden'); h = h.mit(f);
    B.umsatz(S, k, -betrag, `ECHTZEITÜBERWEISUNG AN ${r.pick(['LT', 'NL', 'FR'])}${r.int(10, 99)} ... (FREIGEGEBEN PER pushTAN)`, 'extern');
    h.anruf('b:' + p.id, `Herr Milovanovic? ${p.n} hier. Mich hat gerade jemand von Ihrer Bank angerufen, wegen einer verdächtigen Abbuchung, und ich habe auf dem Handy etwas bestätigt … jetzt sind ${betrag.toLocaleString('de-DE')} € weg! Was soll ich denn jetzt machen?`, [opt('sperren', 'Online-Banking sperren, Rückruf der Zahlung versuchen, Anzeige empfehlen', 'Ich sperre sofort Ihren Online-Zugang und die Karte und versuche, die Überweisung zurückzurufen. Bitte erstatten Sie Anzeige bei der Polizei.'), opt('erstatten', 'Sofort aus Kulanz erstatten', 'Keine Sorge, wir erstatten Ihnen das sofort.'), opt('pech', 'Bedauern, eigene Schuld', 'Das haben Sie leider selbst freigegeben, da können wir nichts machen.')]);
    return f;
  },
  optionen: {
    sperren(S, f, h, ctx) { const k = B.konto(S, f.daten.k); k.karteGesperrt = S.zeit; if (ctx.anruf) h.sag(ctx.anruf, 'Okay … danke. Das mache ich. Hoffentlich klappt das.'); if (h.r.chance(0.35)) { h.spaeter(60 * 30, 'rueck'); } else h.spaeter(60 * 20, 'weg'); },
    erstatten(S, f, h, ctx) { const k = B.konto(S, f.daten.k); B.umsatz(S, k, f.daten.betrag, 'Kulanzgutschrift', 'intern'); B.guv(S, 'sonstAufwand', f.daten.betrag, 'Kulanz Betrugsfall'); if (ctx.anruf) h.sag(ctx.anruf, 'Wirklich? Oh Gott, danke!'); h.wert({ kunden: 3, ruf: 1 }); h.erledigt('Kulanz'); },
    pech(S, f, h, ctx) { if (ctx.anruf) h.sag(ctx.anruf, 'Das ist ja unglaublich. Ich werde mich beschweren.'); h.wert({ kunden: -3, ruf: -1.5 }); h.erledigt('Abgewiesen'); },
  },
  schritte: {
    rueck(S, f, h) { const k = B.konto(S, f.daten.k); B.umsatz(S, k, f.daten.betrag, 'RÜCKÜBERWEISUNG (Recall erfolgreich)', 'extern'); h.wert({ kunden: 3, ruf: 1 }); C.toast(S, 'bankos', 'Rückruf erfolgreich', `Die Betrugsüberweisung (${f.daten.betrag} €) kam zurück.`, {}); h.erledigt('Geld zurück'); },
    weg(S, f, h) { h.wert({ kunden: 1 }); h.erledigt('Zahlung nicht mehr zurückholbar, Kunde informiert'); },
  },
};

// Werbung: Anzeige, Plakat, Social Media
const werbung = {
  typ: 'werbung', kat: 'markt', pool: { gewicht: 0.6, abstand: 20 },
  start(S, h) {
    const f = C.neuerFall(S, 'werbung', 'Anzeigenangebot Rhein-Sieg-Anzeiger', {}, 'markt'); h = h.mit(f);
    h.mail('x:presse', 'Anzeigenangebot für die MKB', 'Guten Tag Herr Milovanovic,\n\ndie Anzeigenabteilung bat mich, Ihnen unser Neukunden-Paket weiterzuleiten:\n\n- Viertelseite Lokalteil Siegburg + Online-Banner (2 Wochen): 1.450 € netto\n- Halbseite + Banner + Social Media (4 Wochen): 3.900 € netto\n\nBei Interesse antworten Sie einfach, welches Paket Sie möchten.\n\nViele Grüße\nAnja Pohl', [opt('klein', 'Viertelseite buchen (1.450 €)', 'Wir nehmen die Viertelseite mit Banner.'), opt('gross', 'Halbseite + Social Media buchen (3.900 €)', 'Wir nehmen das große Paket mit Halbseite und Social Media.'), opt('nein', 'Absagen', 'Danke, im Moment nicht.')], { kat: 'Markt' });
    return f;
  },
  optionen: {
    klein(S, f, h) { require('../eigen.js').rechnung(S, 'werbung', { betrag: 1450 * 1.19, text: 'Anzeige Viertelseite + Banner 2 Wochen' }); S.markt.werbung = (S.markt.werbung || 0) + 0.6; h.um(S.zeit + 14 * K.TAG, 'ende', { w: 0.6 }); h.erledigt('gebucht'); },
    gross(S, f, h) { require('../eigen.js').rechnung(S, 'werbung', { betrag: 3900 * 1.19, text: 'Anzeige Halbseite + Banner + Social Media 4 Wochen' }); S.markt.werbung = (S.markt.werbung || 0) + 1.4; S.markt.ruf = Math.min(100, S.markt.ruf + 3); h.um(S.zeit + 28 * K.TAG, 'ende', { w: 1.4 }); h.erledigt('gebucht'); },
    nein(S, f, h) { h.erledigt('abgelehnt'); },
  },
  schritte: { ende: { auchErledigt: true }, },
};
werbung.schritte.ende = Object.assign((S, f, h, d) => { S.markt.werbung = Math.max(0, (S.markt.werbung || 0) - d.w); }, { auchErledigt: true });

// Die Konkurrenz meldet sich
const konkurrenz = {
  typ: 'konkurrenz', kat: 'markt', pool: { gewicht: 0.5, abstand: 25, wenn: S => S.buerger.filter(p => p.kunde).length >= 10 },
  start(S, h) {
    const r = h.r; const k = r.pick(D.KONKURRENZ.filter(x => x.id !== 'targo'));
    const f = C.neuerFall(S, 'konkurrenz', `${k.chef} (${k.kurz}) meldet sich`, { k: k.id }, 'markt'); h = h.mit(f);
    h.anruf('x:k_' + k.id, k.id === 'vrbank' ? `Guten Tag Herr Milovanovic, Sabine Krüger, VR-Bank. Ich wollte mich einfach mal vorstellen. Wir Kleinen müssen ja zusammenhalten gegen die Sparkasse … Hätten Sie Interesse, bei Konsortialkrediten mit uns zusammenzuarbeiten?` : `${k.chef}, ${k.name}. Ich höre, Sie werben unseren Kunden mit Lockzinsen das Geld ab. Ich sage Ihnen ganz offen: Das hält eine kleine Bank nicht lange durch.`, k.id === 'vrbank' ? [opt('ja', 'Interesse an Zusammenarbeit', 'Gern, lassen Sie uns das bei einem Kaffee besprechen.'), opt('nein', 'Freundlich ablehnen', 'Danke, im Moment nicht.')] : [opt('ruhig', 'Sachlich bleiben', 'Wir machen faire Angebote, die Kunden entscheiden.'), opt('scharf', 'Kontern', 'Offenbar machen wir etwas richtig, wenn Sie extra anrufen.')]);
    return f;
  },
  optionen: {
    ja(S, f, h, c) { if (c.anruf) h.sag(c.anruf, 'Schön! Ich schicke Ihnen eine Mail.'); S.partner = S.partner || {}; S.partner.vrbank = true; h.wert({ ruf: 1 }); h.erledigt('Kontakt geknüpft'); },
    nein(S, f, h, c) { if (c.anruf) h.sag(c.anruf, 'Schade. Die Tür bleibt offen.'); h.erledigt(); },
    ruhig(S, f, h, c) { if (c.anruf) h.sag(c.anruf, 'Wir werden sehen. Schönen Tag noch.'); h.erledigt(); },
    scharf(S, f, h, c) { if (c.anruf) h.sag(c.anruf, 'Na, dann viel Glück.'); const a = S.markt.konk[f.daten.k]; a.tagesgeld += 0.15; a.raten -= 0.15; S.markt.zuege.push({ z: S.zeit, bank: D.KONKURRENZ.find(x => x.id === f.daten.k).name, text: 'reagiert mit Sonderkonditionen auf die MKB' }); h.erledigt(); },
  },
};

module.exports = [pfaendung, finanzamt, phishing, werbung, konkurrenz];
