'use strict';
// Feste Daten: die Bank, Produkte, Namen, Straßen in Siegburg, Arbeitgeber, Konkurrenz, externe Stellen.

const BANK = {
  name: 'Milovanovic Kreditbank AG', kurz: 'MKB', claim: 'Sicher. Digital. Persönlich.',
  strasse: 'Kaiserstraße 12', ort: '53721 Siegburg', tel: '02241 30871-0', domain: 'mkb.de',
  blz: '370 712 00', bic: 'MKBADE31XXX', ustid: 'DE 356 118 204', hrb: 'HRB 17702, Amtsgericht Siegburg',
};
const ICH = { key: 'MIL', name: 'Aleksandar Milovanovic', v: 'Aleksandar', n: 'Milovanovic', mail: 'aleksandar.milovanovic@mkb.de', rolle: 'Vorstand', dw: '10' };

// Produkte: Standardkonditionen beim Start (Zinsen p. a. in %). Der Spieler ändert sie in BankOS › Produkte.
const PRODUKTE = {
  giro: { name: 'MKB Girokonto', art: 'einlage', gebuehr: 6.9, zins: 0, dispo: 11.9 },
  tagesgeld: { name: 'MKB Tagesgeld', art: 'einlage', zins: 1.75 },
  festgeld12: { name: 'MKB Festgeld 12 Monate', art: 'einlage', zins: 2.3, lz: 12 },
  festgeld36: { name: 'MKB Festgeld 36 Monate', art: 'einlage', zins: 2.6, lz: 36 },
  raten: { name: 'MKB Privatkredit', art: 'kredit', zins: 6.49, min: 2000, max: 50000, lzMin: 12, lzMax: 96 },
  baufi: { name: 'MKB Baufinanzierung (10 J. fest)', art: 'kredit', zins: 3.79, min: 50000, max: 1500000, lzMin: 60, lzMax: 360 },
  firma: { name: 'MKB Firmenkredit', art: 'kredit', zins: 5.9, min: 10000, max: 2000000, lzMin: 12, lzMax: 120 },
  kontokorrent: { name: 'MKB Kontokorrent (Firmen)', art: 'kredit', zins: 8.9 },
};
// Risikogewichte (CRR, vereinfacht)
const RW = { raten: 0.75, baufi: 0.35, firma: 0.75, kontokorrent: 1.0, dispo: 0.75, anleihen: 0, bundesbank: 0, sach: 1.0 };
const LGD = { raten: 0.45, baufi: 0.15, firma: 0.4, kontokorrent: 0.5, dispo: 0.6 };
// Rating 1 (beste) bis 10 (schlechteste) mit Ausfallwahrscheinlichkeit p. a.
const RATING_PD = [0, 0.001, 0.002, 0.004, 0.007, 0.012, 0.02, 0.035, 0.06, 0.1, 0.18];

const VORNAMEN_M = ['Lukas', 'Jonas', 'Felix', 'Leon', 'Tim', 'Jan', 'Niklas', 'Philipp', 'Kevin', 'Dennis', 'Marco', 'Stefan', 'Thomas', 'Michael', 'Andreas', 'Daniel', 'Sebastian', 'Markus', 'Christian', 'Frank', 'Jürgen', 'Klaus', 'Peter', 'Hans-Werner', 'Mehmet', 'Emre', 'Dragan', 'Pawel', 'Sven', 'Uwe', 'Holger', 'Ralf', 'Björn', 'Tobias', 'Matthias', 'Florian', 'Kai', 'Heinz', 'Rolf', 'Yusuf'];
const VORNAMEN_W = ['Anna', 'Lea', 'Lena', 'Laura', 'Julia', 'Sarah', 'Lisa', 'Katharina', 'Jana', 'Nadine', 'Sabine', 'Petra', 'Monika', 'Claudia', 'Andrea', 'Stefanie', 'Melanie', 'Nicole', 'Sandra', 'Birgit', 'Ursula', 'Gisela', 'Elif', 'Ayşe', 'Marija', 'Agnieszka', 'Christina', 'Vanessa', 'Jessica', 'Tanja', 'Kerstin', 'Heike', 'Martina', 'Ingrid', 'Leonie', 'Aylin', 'Svenja', 'Franziska', 'Katrin', 'Doris'];
const NACHNAMEN = ['Müller', 'Schmitz', 'Schneider', 'Fischer', 'Weber', 'Meyer', 'Wagner', 'Becker', 'Schulz', 'Hoffmann', 'Koch', 'Richter', 'Klein', 'Wolf', 'Schröder', 'Neumann', 'Schwarz', 'Zimmermann', 'Braun', 'Krüger', 'Hofmann', 'Hartmann', 'Lange', 'Schmitt', 'Werner', 'Krause', 'Meier', 'Lehmann', 'Kaiser', 'Fuchs', 'Peters', 'Scholz', 'Jung', 'Hahn', 'Keller', 'Vogel', 'Roth', 'Kürten', 'Pütz', 'Thelen', 'Höhner', 'Bergmann', 'Engels', 'Wirtz', 'Lindlar', 'Söntgen', 'Kerp', 'Esser', 'Herchenbach', 'Stommel', 'Bröhl', 'Rodenkirchen', 'Yılmaz', 'Kaya', 'Nowak', 'Kowalski', 'Jovanović', 'Petrović', 'Schäfer', 'Otto', 'Brandt', 'Wolter', 'Hagen', 'Winter', 'Sommer', 'Krämer', 'Busch', 'Franke', 'Arnold', 'Simon'];
// Straßen in Siegburg (echt), mit Stadtteil
const STRASSEN = [['Kaiserstraße', 'Innenstadt'], ['Holzgasse', 'Innenstadt'], ['Markt', 'Innenstadt'], ['Ringstraße', 'Innenstadt'], ['Bahnhofstraße', 'Innenstadt'], ['Mühlenstraße', 'Innenstadt'], ['Grimmelsgasse', 'Innenstadt'], ['Luisenstraße', 'Innenstadt'], ['Frankfurter Straße', 'Innenstadt'], ['Wilhelmstraße', 'Innenstadt'], ['Alleestraße', 'Innenstadt'], ['Zeithstraße', 'Zange'], ['Wolsdorfer Straße', 'Wolsdorf'], ['Am Turm', 'Wolsdorf'], ['Siegfeldstraße', 'Deichhaus'], ['Aulgasse', 'Kaldauen'], ['Kaldauer Straße', 'Kaldauen'], ['Hauptstraße', 'Kaldauen'], ['Jägerstraße', 'Brückberg'], ['Brückberg', 'Brückberg'], ['Lindenstraße', 'Stallberg'], ['Stallberger Straße', 'Stallberg'], ['Humperdinckstraße', 'Stallberg'], ['Bonner Straße', 'Innenstadt'], ['Elisabethstraße', 'Innenstadt'], ['Kronprinzenstraße', 'Innenstadt'], ['Weierstraße', 'Innenstadt'], ['Neue Poststraße', 'Innenstadt'], ['Europaplatz', 'Innenstadt'], ['Seligenthaler Straße', 'Kaldauen']];
const ORTE_UMLAND = [['53757', 'Sankt Augustin'], ['53773', 'Hennef'], ['53797', 'Lohmar'], ['53840', 'Troisdorf'], ['53117', 'Bonn'], ['53227', 'Bonn']];

// Arbeitgeber (fiktiv, aber typisch für die Region). echt=false: existiert nicht (Fälschung)
const ARBEITGEBER = [
  { n: 'Rhein-Sieg Klinikum gGmbH', branche: 'Krankenhaus', ort: 'Siegburg', hrb: 'HRB 9031', sicher: 0.9 },
  { n: 'Stadt Siegburg', branche: 'Verwaltung', ort: 'Siegburg', hrb: '', sicher: 0.98, oeff: true },
  { n: 'Kreisverwaltung Rhein-Sieg-Kreis', branche: 'Verwaltung', ort: 'Siegburg', hrb: '', sicher: 0.98, oeff: true },
  { n: 'Sieglogistik Wahner GmbH', branche: 'Logistik', ort: 'Troisdorf', hrb: 'HRB 12904', sicher: 0.7 },
  { n: 'Höhner Metallbau GmbH & Co. KG', branche: 'Handwerk', ort: 'Hennef', hrb: 'HRA 4412', sicher: 0.75 },
  { n: 'Bonner Versicherungsdienst AG', branche: 'Versicherung', ort: 'Bonn', hrb: 'HRB 21877', sicher: 0.85 },
  { n: 'ZEITWERK Personalservice GmbH', branche: 'Zeitarbeit', ort: 'Bonn', hrb: 'HRB 15377', sicher: 0.5 },
  { n: 'Elektro Stommel GmbH', branche: 'Handwerk Elektro', ort: 'Siegburg', hrb: 'HRB 8820', sicher: 0.75 },
  { n: 'Kerp Autohaus GmbH', branche: 'Autohandel', ort: 'Siegburg', hrb: 'HRB 7311', sicher: 0.7 },
  { n: 'Rheinland Software Systems GmbH', branche: 'IT', ort: 'Sankt Augustin', hrb: 'HRB 18233', sicher: 0.8 },
  { n: 'Pflegedienst Sonnenschein GmbH', branche: 'Pflege', ort: 'Siegburg', hrb: 'HRB 14008', sicher: 0.8 },
  { n: 'Deutsche Post DHL Group', branche: 'Logistik', ort: 'Bonn', hrb: 'HRB 6792', sicher: 0.9 },
  { n: 'REWE Markt GmbH', branche: 'Einzelhandel', ort: 'Siegburg', hrb: 'HRB 37252', sicher: 0.85 },
  { n: 'Gesamtschule Siegburg (Land NRW)', branche: 'Schule', ort: 'Siegburg', hrb: '', sicher: 0.98, oeff: true },
  { n: 'Ev. Kita Arche Noah Siegburg', branche: 'Kita', ort: 'Siegburg', hrb: '', sicher: 0.92 },
  { n: 'Städtische Kita Kaldauen (Stadt Siegburg)', branche: 'Kita', ort: 'Siegburg', hrb: '', sicher: 0.97 },
  { n: 'Kita-Verbund Lohmar gGmbH', branche: 'Kita', ort: 'Lohmar', hrb: 'HRB 16620', sicher: 0.9 },
  { n: 'Hausarztpraxis Dr. Brenner & Kollegen', branche: 'Arztpraxis', ort: 'Siegburg', hrb: '', sicher: 0.85 },
  { n: 'Orthopädie am Michaelsberg MVZ GmbH', branche: 'Arztpraxis', ort: 'Siegburg', hrb: 'HRB 13390', sicher: 0.85 },
  { n: 'Reifenhäuser GmbH & Co. KG Maschinenfabrik', branche: 'Industrie', ort: 'Troisdorf', hrb: 'HRA 2105', sicher: 0.85 },
  { n: 'Kautex Textron GmbH & Co. KG', branche: 'Industrie', ort: 'Bonn', hrb: 'HRA 5320', sicher: 0.8 },
  { n: 'Autohaus Siebengebirge GmbH', branche: 'Autohandel', ort: 'Hennef', hrb: 'HRB 9906', sicher: 0.75 },
  { n: 'Kaufland Siegburg', branche: 'Einzelhandel', ort: 'Siegburg', hrb: 'HRA 7212', sicher: 0.85 },
];
const ARBEITGEBER_FAKE = [
  { n: 'Mertens Logistik GmbH', ort: 'Troisdorf', hrb: 'HRB 12904', status: 'Liquidation eingetragen 14.08.2025' },
  { n: 'Bergmann Facility Services GmbH', ort: 'Bonn', hrb: '', status: 'kein Eintrag gefunden' },
  { n: 'Rhein-Sieg Bau & Montage UG', ort: 'Hennef', hrb: 'HRB 19110', status: 'gelöscht 02.03.2025' },
];

const KONKURRENZ = [
  { id: 'ksk', name: 'Kreissparkasse Köln', kurz: 'KSK', chef: 'Dr. Helmut Overath', chefRolle: 'Regionaldirektor Rhein-Sieg', stil: 'Beziehungsbank, träge, dominant', marktanteil: 0.42, zinsAbstand: { tagesgeld: -1.0, raten: 0.8, baufi: 0.15 } },
  { id: 'vrbank', name: 'VR-Bank Bonn Rhein-Sieg eG', kurz: 'VR', chef: 'Sabine Krüger', chefRolle: 'Vorständin', stil: 'Genossenschaft, persönlich, kooperativ', marktanteil: 0.24, zinsAbstand: { tagesgeld: -0.8, raten: 0.5, baufi: 0.1 } },
  { id: 'deutsche', name: 'Deutsche Bank', kurz: 'DB', chef: 'Marc Lüttgen', chefRolle: 'Filialdirektor Siegburg', stil: 'Großbank, Sparkurs', marktanteil: 0.09, zinsAbstand: { tagesgeld: -1.2, raten: 0.9, baufi: 0.2 } },
  { id: 'targo', name: 'TARGOBANK', kurz: 'TB', chef: 'Ines Bertram', chefRolle: 'Filialleiterin', stil: 'Preisaggressiv bei Ratenkrediten', marktanteil: 0.06, zinsAbstand: { tagesgeld: -0.6, raten: -0.2, baufi: 0.3 } },
];

// Externe Stellen (Mail, Telefon)
const EXTERN = {
  postmaster: { name: 'Mail Delivery System', kurz: 'MD', mail: 'MAILER-DAEMON@mkb.de', art: 'Unzustellbarkeitsmeldung' },
  bafin: { name: 'Dr. Martina Reuter (BaFin, Referat BA 52)', kurz: 'MR', mail: 'martina.reuter@bafin.de', tel: '0228 4108-2752', art: 'förmlich, genau, fristbewusst', vname: 'Dr. Reuter' },
  buba: { name: 'Klaus Albers (Deutsche Bundesbank, HV Düsseldorf)', kurz: 'KA', mail: 'klaus.albers@bundesbank.de', tel: '0211 874-2210', art: 'sachlich, hilfsbereit, korrekt', vname: 'Herr Albers' },
  meldewesen: { name: 'Bundesbank ExtraNet – Meldewesen', kurz: 'BB', mail: 'noreply-extranet@bundesbank.de', art: 'System' },
  payone: { name: 'PAYONE GmbH – Issuing Services', kurz: 'PO', mail: 'issuing@payone.com', tel: '069 66305-0', art: 'sachlich, Kartenpartner' },
  schufa: { name: 'SCHUFA Holding AG – Kundenservice B2B', kurz: 'SC', mail: 'b2b-service@schufa.de', tel: '0611 9278-0', art: 'sachlich' },
  bankos: { name: 'Jens Lindner (Lindner Banksoftware, BankOS)', kurz: 'JL', mail: 'j.lindner@bankos-software.de', tel: '0221 9988-130', art: 'technisch, freundlich, etwas verkäuferisch', vname: 'Herr Lindner' },
  vermieter: { name: 'Siegburger Grundbesitz GmbH', kurz: 'SG', mail: 'verwaltung@siegburger-grundbesitz.de', tel: '02241 55210', art: 'freundlich, korrekt', vname: 'Frau Hensel' },
  rhenag: { name: 'rhenag Rheinische Energie AG', kurz: 'RH', mail: 'geschaeftskunden@rhenag.de', tel: '0221 9378-0', art: 'förmlich' },
  prosegur: { name: 'Prosegur Cash Services Germany', kurz: 'PR', mail: 'dispo-koeln@prosegur.de', tel: '0221 4669-0', art: 'knapp, terminlich' },
  edb: { name: 'Entschädigungseinrichtung deutscher Banken', kurz: 'EB', mail: 'beitraege@edb-banken.de', art: 'förmlich' },
  pruefer: { name: 'Rheinland Revision GmbH WPG (Wirtschaftsprüfer)', kurz: 'RR', mail: 'bankpruefung@rheinland-revision.de', tel: '0228 98410-0', art: 'gründlich, höflich, hartnäckig', vname: 'Herr Dr. Kessel' },
  notar: { name: 'Notar Dr. Peter Jansen', kurz: 'PJ', mail: 'kanzlei@notar-jansen-siegburg.de', tel: '02241 9150-0', art: 'förmlich' },
  presse: { name: 'Rhein-Sieg-Anzeiger, Lokalredaktion', kurz: 'RA', mail: 'lokales.siegburg@ksta-beispiel.de', tel: '02241 1209-11', art: 'neugierig, freundlich', vname: 'Frau Pohl' },
  fiu: { name: 'Financial Intelligence Unit (goAML)', kurz: 'FI', mail: 'noreply@goaml.fiu.bund.de', art: 'System' },
  inkasso: { name: 'Creditreform Bonn (Inkasso)', kurz: 'CR', mail: 'inkasso@creditreform-bonn-beispiel.de', tel: '0228 4290-0', art: 'sachlich' },
  finanzamt: { name: 'Finanzamt Siegburg', kurz: 'FA', mail: 'poststelle@fa-siegburg.nrw.de', art: 'förmlich' },
  ihk: { name: 'IHK Bonn/Rhein-Sieg', kurz: 'IH', mail: 'info@bonn.ihk.de', art: 'freundlich, förmlich' },
  investor: { name: 'Felix Strack (Rheinland Family Office)', kurz: 'FS', mail: 'f.strack@rheinland-fo.de', tel: '0228 1880-40', art: 'freundlich, zahlenorientiert, will mitreden', vname: 'Herr Strack' },
  ezb: { name: 'EZB Joint Supervisory Team', kurz: 'JS', mail: 'jst-mkb@ecb.europa.eu', art: 'förmlich, streng, englische Begriffe' },
  boerse: { name: 'Deutsche Börse – Listing', kurz: 'DB', mail: 'listing@deutsche-boerse.com', art: 'förmlich' },
  fca: { name: 'Financial Conduct Authority (London)', kurz: 'FC', mail: 'authorisations@fca.org.uk', art: 'förmlich, englisch' },
  stelle: { name: 'Stellenportal (StepStone)', kurz: 'ST', mail: 'noreply@stepstone.de', art: 'System' },
  portal: { name: 'MKB Kundenservice-Postfach', kurz: 'KS', mail: 'service@mkb.de', art: 'System' },
  makler: { name: 'Immobilien Breuer (Makler)', kurz: 'IB', mail: 'info@immobilien-breuer.de', tel: '02241 8822-0', art: 'geschäftstüchtig, drängelt', vname: 'Herr Breuer' },
};
for (const k of KONKURRENZ) EXTERN['k_' + k.id] = { name: `${k.chef} (${k.name})`, kurz: k.kurz, mail: `${k.chef.split(' ').pop().toLowerCase().replace(/ü/g, 'ue')}@${k.id}-beispiel.de`, art: k.stil, vname: k.chef };

module.exports = { BANK, ICH, PRODUKTE, RW, LGD, RATING_PD, VORNAMEN_M, VORNAMEN_W, NACHNAMEN, STRASSEN, ORTE_UMLAND, ARBEITGEBER, ARBEITGEBER_FAKE, KONKURRENZ, EXTERN };
