'use strict';
// Der erste Tag der Bank und die Gründungsauflagen.
const K = require('../kalender.js');
const C = require('../kern.js');
const { opt } = require('../faelle.js');

const erlaubnis = {
  typ: 'erlaubnis', kat: 'aufsicht',
  spielstart(S, h) {
    const f = C.neuerFall(S, 'erlaubnis', 'BaFin: Kapitalplanung nachreichen (Auflage zur Erlaubnis)', { frist: K.zeitVon('2026-01-30') + 23 * 60 }, 'aufsicht'); h = h.mit(f);
    h.mail('x:bafin', 'Erlaubnis nach § 32 KWG – Milovanovic Kreditbank AG (Geschäftszeichen BA 52-QF 5000-2025/0117)', `Sehr geehrter Herr Milovanovic,\n\nmit Bescheid vom 18. Dezember 2025 haben wir der Milovanovic Kreditbank AG die Erlaubnis zum Betreiben des Einlagen- und Kreditgeschäfts (§ 1 Abs. 1 Satz 2 Nr. 1 und 2 KWG) erteilt. Sie sind als alleiniger Geschäftsleiter bestellt.\n\nDie Erlaubnis ist mit folgender Auflage verbunden:\n\nDie Bank reicht bis zum 30. Januar 2026 über das MVP-Portal eine Kapitalplanung für die Jahre 2026 bis 2028 ein, jeweils im Planszenario und in einem adversen Szenario (hartes Kernkapital, Gesamtrisikobetrag, Gesamtkapitalquote), mit Erläuterung der wesentlichen Annahmen.\n\nIch weise darauf hin, dass die Gesamtkapitalanforderung für Ihr Institut 12 % beträgt (8 % Säule 1, 2,5 % Kapitalerhaltungspuffer, 1,5 % SREP-Zuschlag). Die Meldepflichten gegenüber der Deutschen Bundesbank beginnen mit dem Stichtag 31. Januar 2026.\n\nIch wünsche Ihnen und Ihrem Institut einen guten Start.\n\nMit freundlichen Grüßen\nDr. Martina Reuter\nBundesanstalt für Finanzdienstleistungsaufsicht\nReferat BA 52`, null, { wichtig: true, kat: 'Aufsicht', zeit: S.zeit - 60 * 14 });
    h.um(K.zeitVon('2026-01-23') + 9 * 60, 'erinnerung'); h.um(f.daten.frist + 60, 'frist');
  },
  schritte: {
    erinnerung(S, f, h) { h.mail('x:bafin', 'Erinnerung: Auflage Kapitalplanung (Frist 30.01.2026)', 'Sehr geehrter Herr Milovanovic,\n\nich erinnere an die Einreichung der Kapitalplanung über das MVP-Portal bis zum 30. Januar.\n\nMit freundlichen Grüßen\nDr. Reuter', null, { kat: 'Aufsicht' }); },
    frist(S, f, h) { h.wert({ aufsicht: -10 }, 'Auflage nicht erfüllt'); h.mail('x:bafin', 'Nichterfüllung einer Auflage – Anhörung', 'Sehr geehrter Herr Milovanovic,\n\ndie Kapitalplanung liegt uns nicht vor. Ich gebe Ihnen Gelegenheit zur Stellungnahme binnen einer Woche, bevor wir weitere Maßnahmen nach § 45 KWG prüfen. Die Einreichung im MVP-Portal ist weiterhin möglich.\n\nDr. Reuter', null, { wichtig: true, kat: 'Aufsicht' }); },
  },
};

const ersterTag = {
  typ: 'ersterTag', kat: 'start',
  spielstart(S, h) {
    const z = S.zeit - 60 * 13;
    C.mail(S, { von: 'x:buba', betreff: 'Eröffnung Ihres Kontos bei der Deutschen Bundesbank / ExtraNet-Zugang', zeit: z, kat: 'Aufsicht', text: `Sehr geehrter Herr Milovanovic,\n\nfür die Milovanovic Kreditbank AG (BIC MKBADE31XXX) ist das Zentralbankkonto bei der Hauptverwaltung in Nordrhein-Westfalen eröffnet. Ihr Eröffnungsguthaben (Einzahlung des Grundkapitals abzüglich Ihrer Investitionen in die Geschäftsausstattung) beträgt 922.000,00 €.\n\nBitte beachten Sie:\n- Mindestreserve: 1 % der reservepflichtigen Verbindlichkeiten (Kundeneinlagen), im Durchschnitt der Erfüllungsperiode zu halten.\n- Guthaben über der Mindestreserve werden zum Satz der Einlagefazilität (derzeit 2,00 %) verzinst.\n- Ein Sollsaldo am Tagesende führt automatisch zur Inanspruchnahme der Spitzenrefinanzierungsfazilität (Einlagesatz + 0,40 %).\n\nIhr ExtraNet-Zugang für das Meldewesen ist freigeschaltet (Edge › ExtraNet). Erste Meldungen: Monatliche Bilanzstatistik und LCR zum 31.01.2026, COREP zum 31.03.2026.\n\nFür Rückfragen stehe ich Ihnen gern zur Verfügung.\n\nMit freundlichen Grüßen\nKlaus Albers\nDeutsche Bundesbank` });
    C.mail(S, { von: 'x:bankos', betreff: 'BankOS ist live – Ihre Zugangsdaten und erste Schritte', zeit: z + 25, text: `Hallo Herr Milovanovic,\n\nab heute ist Ihre BankOS-Instanz produktiv. Die Produkte habe ich mit den Konditionen aus Ihrem Geschäftsplan vorkonfiguriert (BankOS › Produkte). Bitte prüfen Sie die Zinsen noch einmal gegen den Markt, bevor die ersten Kunden kommen.\n\nKurz zur Orientierung:\n- Kunden: Stammdaten anlegen (Legitimation mit Ausweis), Konten eröffnen\n- Kredit: Antrag, Belege, SCHUFA, Haushaltsrechnung, Votum\n- Kasse: Ein- und Auszahlungen, Bargeld bei Prosegur bestellen\n- Treasury: Bundesbankkonto, Anleihen, Refinanzierung\n- Meldewesen: Bilanz und Kennzahlen zum Stichtag\n- Eigenbetrieb: Eingangsrechnungen prüfen und bezahlen\n\nBei Fragen einfach anrufen.\n\nBeste Grüße\nJens Lindner\nLindner Banksoftware GmbH` });
    C.mail(S, { von: 'x:prosegur', betreff: 'Rahmenvertrag Bargeldversorgung – Ihr Tresor ist leer', zeit: z + 40, text: 'Sehr geehrte Damen und Herren,\n\nanbei der gegengezeichnete Rahmenvertrag. Ihr Tresor ist derzeit leer. Bargeld bestellen Sie über BankOS › Kasse › „Bargeld bestellen“; wir liefern am nächsten Bankarbeitstag zwischen 10 und 12 Uhr. Je Transport berechnen wir 95,00 € zzgl. USt.\n\nHinweis Ihres Versicherers: Kassenbestand über Nacht höchstens 100.000 €.\n\nProsegur Cash Services' });
    C.mail(S, { von: 'x:presse', betreff: 'Neue Bank in der Kaiserstraße – Interview?', zeit: z + 70, fall: null, text: 'Guten Morgen Herr Milovanovic,\n\nwir haben gesehen, dass in der Kaiserstraße eine neue Bank aufmacht, und würden gern ein kurzes Porträt für die Lokalseite bringen. Hätten Sie diese oder nächste Woche eine halbe Stunde Zeit? Gern auch telefonisch.\n\nViele Grüße\nAnja Pohl\nRhein-Sieg-Anzeiger, Lokalredaktion Siegburg' });
    const f = C.neuerFall(S, 'presse', 'Interview Rhein-Sieg-Anzeiger', {}, 'markt'); f.daten.offen = true;
    h.mit(f).auftrag('x:presse', { gruppen: [['gern', 'gerne', 'termin', 'zeit', 'passt', 'kommen sie', 'interview']], notiz: 'Interview zugesagt', dann: 'interview', verzug: [60, 240] });
  },
};
const presse = {
  typ: 'presse', kat: 'markt',
  schritte: {
    interview(S, f, h) {
      C.wert(S, { ruf: 6 }, 'Zeitungsporträt'); S.markt.ruf = Math.min(100, (S.markt.ruf || 20) + 8);
      h.mail('x:presse', 'Ihr Porträt ist online', 'Hallo Herr Milovanovic,\n\nvielen Dank für das Gespräch. Der Artikel „Eine Bank, ein Mann: In der Kaiserstraße eröffnet die MKB“ steht heute im Lokalteil und online. Die Resonanz ist gut, wir hatten schon mehrere Leserbriefe.\n\nViele Grüße\nAnja Pohl');
      h.erledigt('Artikel erschienen');
    },
  },
};

module.exports = [erlaubnis, ersterTag, presse];
