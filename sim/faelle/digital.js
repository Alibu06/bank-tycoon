'use strict';
// Folgen der Website und der App: Beschwerden, Abmahnungen, Datenschutzaufsicht, App-Vorfälle nach einem Release.
const K = require('../kalender.js');
const C = require('../kern.js');
const B = require('../bank.js');
const { opt } = require('../faelle.js');
const DG = () => require('../digital.js');
const eur = x => x.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';

function kundeOderNeu(S, r) {
  const l = S.buerger.filter(p => p.kunde && p.typ === 'privat' && !p.verstorben);
  return l.length && r.chance(0.6) ? r.pick(l) : require('../welt.js').neuePerson(S, {});
}
function abmahnBeleg(S, absender, adresse, az, titel, absaetze, unterschrift, zeichnung) {
  return require('../belege.js').amtlich(S, null, titel, { behoerde: absender, adresse, kopfRechts: [`Unser Zeichen: ${az}`, K.datum(S.zeit)], an: 'Milovanovic Kreditbank AG\nVorstand Aleksandar Milovanovic\nKaiserstraße 12\n53721 Siegburg', titel, absaetze, ort: `${adresse.split('·').pop().trim().replace(/^\d{5}\s*/, '')}, ${K.datum(S.zeit)}`, unterschrift, zeichnung }, { producer: 'Adobe PDF Library', creator: 'Microsoft® Word' });
}

const ABM = {
  impressum: { von: 'x:wettbewerb', vendor: 'wettbewerb', name: 'Zentrale zur Bekämpfung unlauteren Wettbewerbs Frankfurt am Main e. V.', adr: 'Landgrafenstraße 24 B · 61348 Bad Homburg', pauschale: 374.5, strafe: 5100, unterschrift: 'Dr. Schmidt', zeichnung: 'Dr. Andreas Schmidt\nRechtsanwalt', grund: 'Ihr Impressum auf www.mkb.de ist unvollständig. Nach § 5 DDG müssen Diensteanbieter u. a. die Rechtsform, den Vertretungsberechtigten, das Registergericht mit Registernummer, die Umsatzsteuer-Identifikationsnummer, eine schnelle elektronische Kontaktmöglichkeit und – bei erlaubnispflichtigen Tätigkeiten – die zuständige Aufsichtsbehörde (hier: Bundesanstalt für Finanzdienstleistungsaufsicht) angeben. Diese Angaben fehlen bzw. sind fehlerhaft.' },
  cookie: { von: 'x:vznrw', vendor: 'vznrw', name: 'Verbraucherzentrale Nordrhein-Westfalen e. V.', adr: 'Helmholtzstraße 19 · 40215 Düsseldorf', pauschale: 260, strafe: 5500, unterschrift: 'Kerstin Hahn', zeichnung: 'Kerstin Hahn\nGruppe Rechtsdurchsetzung', grund: 'Auf www.mkb.de wird Google Analytics eingesetzt, ohne dass Besucherinnen und Besucher wirksam eingewilligt haben. Eine Einwilligung nach § 25 Abs. 1 TDDDG setzt voraus, dass die Ablehnung ebenso einfach möglich ist wie die Zustimmung und keine Häkchen vorausgewählt sind (BGH, Urteil vom 28.05.2020 – I ZR 7/16, „Cookie-Einwilligung II“).' },
  rechner: { von: 'x:vznrw', vendor: 'vznrw', name: 'Verbraucherzentrale Nordrhein-Westfalen e. V.', adr: 'Helmholtzstraße 19 · 40215 Düsseldorf', pauschale: 260, strafe: 5500, unterschrift: 'Kerstin Hahn', zeichnung: 'Kerstin Hahn\nGruppe Rechtsdurchsetzung', grund: 'Ihr Kreditrechner auf www.mkb.de wirbt mit Zinssätzen für Verbraucherdarlehen, ohne ein repräsentatives Beispiel mit Sollzins, Nettodarlehensbetrag und effektivem Jahreszins anzugeben. Das verstößt gegen § 17 PAngV.' },
  zins: { von: 'x:vznrw', vendor: 'vznrw', name: 'Verbraucherzentrale Nordrhein-Westfalen e. V.', adr: 'Helmholtzstraße 19 · 40215 Düsseldorf', pauschale: 260, strafe: 5500, unterschrift: 'Kerstin Hahn', zeichnung: 'Kerstin Hahn\nGruppe Rechtsdurchsetzung', grund: 'Uns liegen Beschwerden vor, wonach die auf www.mkb.de beworbenen Zinssätze nicht den tatsächlich angebotenen Konditionen entsprechen. Das ist eine irreführende geschäftliche Handlung nach § 5 UWG.' },
};

const webBefund = {
  typ: 'web_befund', kat: 'markt',
  start(S, h, { art, text, produkt }) {
    if (text == null) text = '';
    const r = h.r;
    if (art === 'platzhalter' || art === 'oeffnung' || art === 'zins') {
      const p = kundeOderNeu(S, r);
      const f = C.neuerFall(S, 'web_befund', `Beschwerde zur Website: ${p.v} ${p.n}`, { art, p: p.id, n: 0, produkt }, 'markt'); h = h.mit(f);
      if (art === 'platzhalter') { h.mail('b:' + p.id, 'Ihre Internetseite', `Guten Tag,\n\nich wollte mich auf Ihrer Internetseite über ein Konto informieren. Da steht aber „Ihr Slogan hier“ und irgendwelcher lateinischer Text. Ist das wirklich die Seite Ihrer Bank? Ehrlich gesagt bin ich mir jetzt nicht mehr sicher, ob das seriös ist.\n\nMit freundlichen Grüßen\n${p.v} ${p.n}`); h.wert({ ruf: -1, kunden: -1 }); }
      if (art === 'oeffnung') { h.mail('b:' + p.id, 'Vor verschlossener Tür', `Hallo,\n\nlaut Ihrer Website haben Sie durchgehend geöffnet. Ich stand heute Mittag vor verschlossener Tür und habe mir extra frei genommen. Bitte korrigieren Sie das.\n\n${p.v} ${p.n}`); h.wert({ kunden: -1.5, ruf: -0.5 }); }
      if (art === 'zins') { const pr = S.produkte[produkt] || { name: 'Tagesgeld', zins: 0 }; h.mail('b:' + p.id, `Zins ${pr.name}`, `Guten Tag Herr Milovanovic,\n\nauf Ihrer Website steht beim ${pr.name} ein anderer Zinssatz als in meinem Vertrag bzw. Ihrem Angebot (${String(pr.zins).replace('.', ',')} %). Ich habe einen Screenshot gemacht. Welcher Zins gilt denn nun? Ich erwarte, dass Sie sich an Ihre Werbung halten.\n\nMit freundlichen Grüßen\n${p.v} ${p.n}`, [opt('kulanz', 'Kulanz anbieten (150 € Gutschrift)', 'Sie haben recht, die Angabe auf unserer Website war falsch. Als Entschuldigung schreibe ich Ihnen 150 € gut. Die Seite korrigieren wir umgehend.'), opt('ablehnen', 'Auf den Vertrag verweisen', 'Maßgeblich ist der Zins aus Ihrem Vertrag bzw. unserem Preisaushang. Die Angabe auf der Website war ein Fehler, den wir korrigieren.')]); }
      h.inTagen(r.int(4, 7), 10 * 60, 'pruef'); return f;
    }
    if (art === 'zins_vz') art = 'zins_abm';
    if (ABM[art.replace('_abm', '')] && art !== 'zins') {
      art = art.replace('_abm', ''); const a = ABM[art]; const az = `${art === 'impressum' ? 'F' : 'VZ'} ${r.int(1, 9)} ${r.int(1000, 9999)}/${String(K.jahr(S.zeit)).slice(2)}`;
      const frist = K.inDiensttagen(S.zeit, 10);
      const bel = abmahnBeleg(S, a.name, a.adr, az, 'Abmahnung', ['Sehr geehrter Herr Milovanovic,', a.grund, 'Wir fordern Sie auf, den Verstoß abzustellen und bis zum ' + K.datum(frist) + ' die beigefügte strafbewehrte Unterlassungserklärung abzugeben. Für jeden Fall der Zuwiderhandlung verpflichten Sie sich darin zur Zahlung einer Vertragsstrafe von ' + eur(a.strafe) + '.', `Für unsere Aufwendungen berechnen wir eine Kostenpauschale von ${eur(a.pauschale)} (§ 13 Abs. 3 UWG).`, 'Sollte die Erklärung nicht fristgerecht eingehen, werden wir ohne weitere Ankündigung gerichtliche Schritte einleiten.'], a.unterschrift, a.zeichnung);
      const f = C.neuerFall(S, 'web_befund', `Abmahnung: ${text}`, { art, az, frist, abm: true }, 'recht'); h = h.mit(f);
      h.mail(a.von, `Abmahnung – ${az} – www.mkb.de`, `Sehr geehrter Herr Milovanovic,\n\nanbei erhalten Sie unsere Abmahnung wegen eines Verstoßes auf Ihrer Website www.mkb.de. Bitte beachten Sie die Frist bis zum ${K.datum(frist)}.\n\nMit freundlichen Grüßen\n${a.zeichnung.replace('\n', ', ')}\n${a.name}\n${a.adr}`, [opt('unterschreiben', 'Unterlassungserklärung abgeben', 'Sehr geehrte Damen und Herren,\n\nanbei die unterzeichnete Unterlassungserklärung. Den Verstoß stellen wir ab, die Kostenpauschale überweisen wir.'), opt('ablehnen', 'Abmahnung zurückweisen', 'Sehr geehrte Damen und Herren,\n\nwir weisen die Abmahnung zurück. Eine Unterlassungserklärung geben wir nicht ab.')], { anhBeleg: [bel.id], anh: ['Abmahnung.pdf', 'Unterlassungserklaerung.pdf'], wichtig: true, kat: 'Recht' });
      h.um(frist + 12 * 60, 'frist'); return f;
    }
    if (art === 'datenschutz') {
      const az = `LDI ${r.int(10, 99)}.${r.int(1, 9)}-${r.int(1000, 9999)}/${String(K.jahr(S.zeit)).slice(2)}`; const frist = K.inDiensttagen(S.zeit, 15);
      const f = C.neuerFall(S, 'web_befund', 'Datenschutzaufsicht: Website ohne Datenschutzerklärung', { art, az, frist }, 'recht'); h = h.mit(f);
      h.mail('x:ldi', `Anhörung – ${az} – www.mkb.de`, `Sehr geehrter Herr Milovanovic,\n\naufgrund einer Beschwerde habe ich Ihre Website www.mkb.de geprüft. Eine vollständige Datenschutzerklärung nach Art. 13 DSGVO (Verantwortlicher, Zwecke und Rechtsgrundlagen, Empfänger, Speicherdauer, Betroffenenrechte, Kontakt der/des Datenschutzbeauftragten) ist nicht auffindbar.\n\nIch gebe Ihnen Gelegenheit zur Stellungnahme und zur Abhilfe bis zum ${K.datum(frist)}. Danach behalte ich mir Maßnahmen nach Art. 58 und 83 DSGVO vor.\n\nMit freundlichen Grüßen\nIm Auftrag\nDr. Petra Lohmann\nLandesbeauftragte für Datenschutz und Informationsfreiheit NRW\nKavalleriestraße 2–4 · 40213 Düsseldorf`, null, { wichtig: true, kat: 'Recht' });
      h.um(frist + 12 * 60, 'frist'); return f;
    }
    if (art === 'preise') {
      const frist = K.inDiensttagen(S.zeit, 20);
      const f = C.neuerFall(S, 'web_befund', 'BaFin: Preisverzeichnis nicht auf der Website', { art, frist }, 'aufsicht'); h = h.mit(f);
      h.mail('x:bafin', 'Entgeltinformationen auf Ihrer Internetseite', `Sehr geehrter Herr Milovanovic,\n\nim Rahmen einer Querschnittsprüfung zu Zahlungskonten haben wir festgestellt, dass auf www.mkb.de weder ein Preis- und Leistungsverzeichnis noch die Entgeltinformation nach § 5 ZKG abrufbar ist. Kreditinstitute müssen diese Informationen für Verbraucher jederzeit zugänglich machen (§ 675d BGB, Art. 248 EGBGB, §§ 5, 12 ZKG).\n\nBitte stellen Sie die Informationen bis zum ${K.datum(frist)} online.\n\nMit freundlichen Grüßen\nDr. Martina Reuter`, null, { kat: 'Aufsicht' });
      h.um(frist + 12 * 60, 'frist'); return f;
    }
    return null;
  },
  optionen: {
    kulanz(S, f, h) { const p = C.buerger(S, f.daten.p); const k = p && B.giroVon(S, p.id); if (k) B.umsatz(S, k, 150, 'Kulanzgutschrift Website-Angabe', 'intern'); B.guv(S, 'sonstAufwand', 150, 'Kulanz falsche Zinsangabe Website'); h.wert({ kunden: 1.5 }); f.daten.beantwortet = true; },
    ablehnen(S, f, h) {
      if (f.daten.abm) { f.daten.abgelehnt = true; h.log('Abmahnung zurückgewiesen'); return; }
      h.wert({ kunden: -1 }); f.daten.beantwortet = true;
    },
    unterschreiben(S, f, h) { const a = ABM[f.daten.art]; f.daten.unterschrieben = S.zeit; require('../eigen.js').rechnung(S, a.vendor, { betrag: a.pauschale, text: `Kostenpauschale Abmahnung ${f.daten.az}`, faelligTage: 14 }); h.log('Unterlassungserklärung abgegeben'); },
  },
  schritte: {
    pruef(S, f, h) {
      if (f.status !== 'offen') return;
      if (!DG().hatBefund(S, f.daten.art)) return h.erledigt('Website korrigiert');
      f.daten.n++; h.wert({ ruf: -0.3, kunden: -0.3 }, 'Website weiter fehlerhaft');
      if (f.daten.art === 'zins' && f.daten.n >= 2) { require('../faelle.js').starte(S, 'web_befund', { art: 'zins_vz', text: 'Irreführende Zinsangabe' }); return h.erledigt('An Verbraucherzentrale weitergegeben'); }
      if (f.daten.n < 8) h.inTagen(h.r.int(4, 7), 10 * 60, 'pruef'); else h.eskaliert('Website über Wochen nicht korrigiert');
    },
    frist(S, f, h) {
      if (f.status !== 'offen') return; const art = f.daten.art; const fehlt = DG().hatBefund(S, art);
      if (f.daten.abm) {
        const a = ABM[art];
        if (f.daten.unterschrieben) {
          if (fehlt) { require('../eigen.js').rechnung(S, a.vendor, { betrag: a.strafe, text: `Vertragsstrafe aus Unterlassungserklärung ${f.daten.az}`, faelligTage: 14 }); h.mail(a.von, `Vertragsstrafe – ${f.daten.az}`, `Sehr geehrter Herr Milovanovic,\n\nder Verstoß besteht trotz Ihrer Unterlassungserklärung fort. Wir machen die vereinbarte Vertragsstrafe von ${eur(a.strafe)} geltend und fordern Sie erneut zur Abhilfe auf.\n\nMit freundlichen Grüßen\n${a.zeichnung.replace('\n', ', ')}`, null, { kat: 'Recht' }); h.wert({ ruf: -1 }); return h.eskaliert('Vertragsstrafe fällig'); }
          return h.erledigt('Unterlassungserklärung abgegeben, Website korrigiert');
        }
        // Nicht unterschrieben: einstweilige Verfügung (Wiederholungsgefahr bleibt, auch wenn behoben)
        require('../eigen.js').rechnung(S, a.vendor, { betrag: a.pauschale + 2860, text: `Kosten einstweilige Verfügung LG Bonn und Abmahnpauschale ${f.daten.az}`, faelligTage: 14 });
        h.mail(a.von, `Einstweilige Verfügung – ${f.daten.az}`, `Sehr geehrter Herr Milovanovic,\n\nda Sie keine Unterlassungserklärung abgegeben haben, hat das Landgericht Bonn auf unseren Antrag eine einstweilige Verfügung erlassen. Die Kosten des Verfahrens (2.860,00 €) und unsere Pauschale stellen wir Ihnen in Rechnung.\n\nMit freundlichen Grüßen\n${a.zeichnung.replace('\n', ', ')}`, null, { kat: 'Recht' });
        h.wert({ ruf: -1.5 }); return h.eskaliert('Einstweilige Verfügung');
      }
      if (art === 'datenschutz') { if (!fehlt) { h.mail('x:ldi', `${f.daten.az} – Abschluss`, 'Sehr geehrter Herr Milovanovic,\n\ndie Datenschutzerklärung ist inzwischen abrufbar. Ich schließe das Verfahren ohne weitere Maßnahmen ab.\n\nMit freundlichen Grüßen\nIm Auftrag\nDr. Petra Lohmann', null, { kat: 'Recht' }); return h.erledigt('Datenschutzerklärung online'); }
        B.zahlen(S, 'sonstAufwand', 8000, `Bußgeld LDI NRW ${f.daten.az} (Art. 83 DSGVO)`); h.mail('x:ldi', `Bußgeldbescheid – ${f.daten.az}`, 'Sehr geehrter Herr Milovanovic,\n\nda trotz Anhörung keine Abhilfe erfolgt ist, setze ich gegen die Milovanovic Kreditbank AG eine Geldbuße von 8.000,00 € fest (Art. 83 Abs. 5 DSGVO). Die Datenschutzerklärung ist unverzüglich bereitzustellen.\n\nMit freundlichen Grüßen\nIm Auftrag\nDr. Petra Lohmann', null, { kat: 'Recht', wichtig: true }); h.wert({ ruf: -1, aufsicht: -2 }); return h.eskaliert('Bußgeld 8.000 €'); }
      if (art === 'preise') { if (!fehlt) { h.wert({ aufsicht: 0.5 }); return h.erledigt('Preisverzeichnis online'); } h.wert({ aufsicht: -4 }); h.mail('x:bafin', 'Entgeltinformationen – Anhörung', 'Sehr geehrter Herr Milovanovic,\n\ndie Entgeltinformationen sind weiterhin nicht abrufbar. Wir prüfen aufsichtliche Maßnahmen und nehmen den Vorgang in die Bewertung Ihrer Geschäftsorganisation (§ 25a KWG) auf.\n\nMit freundlichen Grüßen\nDr. Martina Reuter', null, { kat: 'Aufsicht' }); return h.eskaliert('BaFin-Anhörung'); }
    },
  },
};
// App-Vorfall nach einem Release
const appVorfall = {
  typ: 'app_vorfall', kat: 'it',
  start(S, h, { v, art, spitze }) {
    const r = h.r; const a = S.digital.app; const wer = a.wahl === 'eigen' ? 'x:agentur' : 'x:bankos';
    const f = C.neuerFall(S, 'app_vorfall', `App ${v}: ${art.split(' › ')[1] || art}`, { v, art }, 'it'); h = h.mit(f);
    const anrufe = r.int(spitze ? 380 : 90, spitze ? 900 : 300);
    h.mail(wer, `Dringend: Fehler nach Release ${v}`, `Hallo Herr Milovanovic,\n\nseit dem Release ${v} steigen Absturz- und Fehlerberichte deutlich (Crash-free-Rate ${(97 - r() * 4).toFixed(1).replace('.', ',')} %, vorher 99,7 %). Fehlerbild: ${art.split(' › ')[1] || art}.${spitze ? ' Dazu kommt die Lastspitze am Gehaltstag.' : ''}\n\nDie Hotline meldet bisher ${anrufe} Anrufe dazu. Wie sollen wir vorgehen?\n\nViele Grüße\nApp-Entwicklung`, [opt('rollback', 'Rollback auf die Vorversion', 'Bitte sofort Rollback auf die vorherige Version.'), opt('hotfix', 'Hotfix entwickeln', 'Bitte einen Hotfix bauen, ich spiele ihn dann aus.'), opt('abwarten', 'Erst beobachten', 'Wir beobachten das erst einmal.')], { wichtig: true, kat: 'IT' });
    h.wert({ ruf: spitze ? -2.5 : -1, kunden: -1 });
    return f;
  },
  optionen: {
    rollback(S, f, h) { const r = DG().aktion(S, { op: 'app_rollback' }); if (r.fehler) h.log(r.fehler); },
    hotfix(S, f, h) { f.daten.hotfix = true; h.inTagen(h.r.int(1, 2), 11 * 60, 'fix'); h.log('Hotfix beauftragt'); },
    abwarten(S, f, h) { h.inTagen(2, 10 * 60, 'schlimmer'); },
  },
  schritte: {
    fix(S, f, h) { if (f.status !== 'offen') return; const a = S.digital.app; a.flaky = a.flaky.filter(x => x !== f.daten.art); h.mail(a.wahl === 'eigen' ? 'x:agentur' : 'x:bankos', `Hotfix für ${f.daten.v} bereit`, 'Hallo Herr Milovanovic,\n\nder Hotfix ist fertig und im Branch. Bitte im App-Studio die Tests laufen lassen und ein Release planen. Erst dann ist der Fehler bei den Nutzern weg.\n\nViele Grüße\nApp-Entwicklung', null, { kat: 'IT' }); },
    schlimmer(S, f, h) { if (f.status !== 'offen') return; h.wert({ ruf: -1.5, kunden: -1 }, 'App-Fehler weiter offen'); h.mail('x:presse', 'Anfrage: Probleme mit der MKB-App', 'Guten Tag Herr Milovanovic,\n\nmehrere Leserinnen und Leser berichten uns, dass die MKB-App seit Tagen nicht richtig funktioniert. Wie viele Kundinnen und Kunden sind betroffen, und wann ist der Fehler behoben?\n\nMit freundlichen Grüßen\nLokalredaktion', null, { kat: 'Presse' }); },
  },
};

module.exports = [webBefund, appVorfall];
