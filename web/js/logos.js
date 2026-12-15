// Logos und Stammdaten der Absender (Rechnungen, Bescheide, Mails). Bilder: web/img/logos (erzeugt mit tools/logos.cjs)
const L = n => `img/logos/${n}.png`;

// Personen-Schlüssel -> Logo
export const LOGO = {
  'x:sta': L('sta-bonn'), 'x:polizei': L('polizei'), 'x:ag': L('ag-siegburg'), 'x:nachlass': L('ag-siegburg'),
  'x:bbksank': L('bundesbank'), 'x:buba': L('bundesbank'), 'x:meldewesen': L('bundesbank'), 'x:bafin': L('bafin'), 'x:fiu': L('fiu'),
  'x:finanzamt': L('finanzamt'), 'x:sparkasse': L('sparkasse'), 'x:schufa': L('schufa'), 'x:bankos': L('lindner'), 'x:screening': L('screening'),
  'x:vermieter': L('vermieter'), 'x:rhenag': L('rhenag'), 'x:prosegur': L('prosegur'), 'x:edb': L('edb'), 'x:pruefer': L('pruefer'),
  'x:notar': L('notar'), 'x:presse': L('presse'), 'x:werbung': L('presse'), 'x:inkasso': L('creditreform'), 'x:ihk': L('ihk'),
  'x:investor': L('investor'), 'x:ezb': L('ezb'), 'x:boerse': L('boerse'), 'x:fca': L('fca'), 'x:stelle': L('stepstone'), 'x:makler': L('makler'),
  'x:telekom': L('telekom'), 'x:reinigung': L('reinigung'), 'x:karten': L('dsv'), 'x:branchenbuch': L('branchenbuch'), 'x:anwalt': L('anwalt'),
  'x:ionos': L('ionos'), 'x:agentur': L('agentur'), 'x:wettbewerb': L('wettbewerb'), 'x:vznrw': L('vznrw'), 'x:ldi': L('ldi'),
  'x:k_ksk': L('ksk'), 'x:k_vrbank': L('vrbank'), 'x:k_deutsche': L('deutsche'), 'x:k_targo': L('targo'),
};
// Briefkopf amtlicher Schreiben nach Absender
export function logoFuer(behoerde) {
  const b = String(behoerde || '');
  if (/^Amtsgericht Bonn/.test(b)) return L('ag-bonn');
  if (/^Amtsgericht Siegburg/.test(b)) return L('ag-siegburg');
  if (/^Standesamt Siegburg/.test(b)) return L('siegburg');
  if (/^Milovanovic Kreditbank/.test(b)) return 'img/mkb.png';
  if (/^Rheinland Revision/.test(b)) return L('pruefer');
  if (/Wettbewerb/.test(b)) return L('wettbewerb');
  if (/^Verbraucherzentrale/.test(b)) return L('vznrw');
  return null; // u. a. gefälschte Schreiben: kein Logo
}

// Rechnungssteller: Anschrift, Bankverbindung, Register (für den Rechnungskopf)
export const FIRMA = {
  vermieter: { name: 'Siegburger Grundbesitz GmbH', adr: 'Holzgasse 28 · 53721 Siegburg', tel: '02241 55210', bank: 'Kreissparkasse Köln · DE41 3705 0299 0001 2245 87', ust: 'DE 122 418 990', reg: 'HRB 4410, AG Siegburg · GF: Wolfgang Hensel' },
  rhenag: { name: 'rhenag Rheinische Energie AG', adr: 'Bayenthalgürtel 9 · 50968 Köln', tel: '0221 9378-0', bank: 'Commerzbank Köln · DE12 3704 0044 0520 1188 00', ust: 'DE 122 789 104', reg: 'HRB 1203, AG Köln · Vorstand: Dr. Achim Südmeier' },
  bankos: { name: 'Lindner Banksoftware GmbH', adr: 'Im Mediapark 6 · 50670 Köln', tel: '0221 9988-0', bank: 'Deutsche Bank Köln · DE55 3707 0060 0123 4455 00', ust: 'DE 301 554 812', reg: 'HRB 88120, AG Köln · GF: Jens Lindner' },
  schufa: { name: 'SCHUFA Holding AG', adr: 'Kormoranweg 5 · 65201 Wiesbaden', tel: '0611 9278-0', bank: 'Commerzbank Wiesbaden · DE76 5104 0038 0400 1122 00', ust: 'DE 811 154 213', reg: 'HRB 2042, AG Wiesbaden' },
  telekom: { name: 'Telekom Deutschland GmbH', adr: 'Landgrabenweg 151 · 53227 Bonn', tel: '0800 330 1300', bank: 'Postbank Dortmund · DE17 4401 0046 0248 4774 69', ust: 'DE 814 645 262', reg: 'HRB 5919, AG Bonn' },
  reinigung: { name: 'Gebäudereinigung Sauber & Co. GmbH', adr: 'Zeithstraße 151 · 53721 Siegburg', tel: '02241 917 30', bank: 'VR-Bank Bonn Rhein-Sieg · DE29 3806 0186 4410 8801 00', ust: 'DE 278 330 145', reg: 'HRB 11873, AG Siegburg' },
  prosegur: { name: 'Prosegur Cash Services Germany GmbH', adr: 'Kokkolastraße 5 · 40882 Ratingen', tel: '02102 7072-0', bank: 'Commerzbank Düsseldorf · DE65 3004 0000 0161 9910 00', ust: 'DE 119 341 528', reg: 'HRB 62213, AG Düsseldorf' },
  karten: { name: 'Deutscher Sparkassen Verlag GmbH', adr: 'Am Wallgraben 115 · 70565 Stuttgart', tel: '0711 782-0', bank: 'LBBW Stuttgart · DE21 6005 0101 0002 2280 00', ust: 'DE 147 813 551', reg: 'HRB 1650, AG Stuttgart' },
  branchenbuch: { name: 'Branchenbuch Rhein-Sieg Online GmbH', adr: 'Postfach 11 02 · 1000 Wien (AT)', tel: '0043 1 25 30 9910', bank: 'Raiffeisen Wien · AT61 3200 0000 1234 5678', ust: 'ATU 6612 0899', reg: 'FN 402211x, HG Wien' },
  stelle: { name: 'StepStone Deutschland GmbH', adr: 'Völklinger Straße 1 · 40219 Düsseldorf', tel: '0211 93493-0', bank: 'Deutsche Bank Düsseldorf · DE80 3007 0010 0219 9330 00', ust: 'DE 811 202 476', reg: 'HRB 46013, AG Düsseldorf' },
  werbung: { name: 'Rhein-Sieg-Anzeiger · Anzeigenabteilung', adr: 'Neue Poststraße 13 · 53721 Siegburg', tel: '02241 1209-0', bank: 'Sparkasse KölnBonn · DE02 3705 0198 0010 4422 17', ust: 'DE 122 115 380', reg: 'HRA 8805, AG Köln' },
  edb: { name: 'Entschädigungseinrichtung deutscher Banken GmbH', adr: 'Burgstraße 28 · 10178 Berlin', tel: '030 59 00 11 960', bank: 'Deutsche Bundesbank · DE93 1000 0000 0010 0015 02', ust: '—', reg: 'HRB 74975, AG Charlottenburg' },
  pruefer: { name: 'Rheinland Revision GmbH Wirtschaftsprüfungsgesellschaft', adr: 'Adenauerallee 136 · 53113 Bonn', tel: '0228 98410-0', bank: 'Sparkasse KölnBonn · DE88 3705 0198 0022 1180 40', ust: 'DE 219 077 341', reg: 'HRB 9922, AG Bonn' },
  ionos: { name: 'IONOS SE', adr: 'Elgendorfer Straße 57 · 56410 Montabaur', tel: '0721 170 555', bank: 'Commerzbank Karlsruhe · DE65 6604 0018 0214 3900 00', ust: 'DE 815 563 912', reg: 'HRB 24498, AG Montabaur · Vorstand: Achim Weiß' },
  wettbewerb: { name: 'Wettbewerbszentrale e. V.', adr: 'Landgrafenstraße 24 B · 61348 Bad Homburg', tel: '06172 1215-0', bank: 'Frankfurter Volksbank · DE59 5019 0000 0000 1022 10', ust: '—', reg: 'VR 4610, AG Bad Homburg' },
  vznrw: { name: 'Verbraucherzentrale NRW e. V.', adr: 'Helmholtzstraße 19 · 40215 Düsseldorf', tel: '0211 3809-0', bank: 'Stadtsparkasse Düsseldorf · DE07 3005 0110 0010 1550 15', ust: '—', reg: 'VR 4370, AG Düsseldorf' },
  ihk: { name: 'Industrie- und Handelskammer Bonn/Rhein-Sieg', adr: 'Bonner Talweg 17 · 53113 Bonn', tel: '0228 2284-0', bank: 'Sparkasse KölnBonn · DE58 3705 0198 0000 0094 01', ust: '—', reg: 'Körperschaft des öffentlichen Rechts' },
};
export const FIRMA_LOGO = { vermieter: 'vermieter', rhenag: 'rhenag', bankos: 'lindner', schufa: 'schufa', telekom: 'telekom', reinigung: 'reinigung', prosegur: 'prosegur', karten: 'dsv', branchenbuch: 'branchenbuch', stelle: 'stepstone', werbung: 'presse', edb: 'edb', pruefer: 'pruefer', ihk: 'ihk', ionos: 'ionos', wettbewerb: 'wettbewerb', vznrw: 'vznrw' };
export const firmaLogo = von => FIRMA_LOGO[von] ? L(FIRMA_LOGO[von]) : null;
