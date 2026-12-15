// Erzeugt die Firmen- und Behördenlogos (web/img/logos/*.png) mit Playwright.
// Echte Bildmarken aus simple-icons (CC0) bzw. dem Markenauftritt der Polizei; der Rest ist dem Original nachgestellt.
// Aufruf: node tools/logos.cjs
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const SRC = path.join(__dirname, 'logos-src'); const OUT = path.join(__dirname, '..', 'web', 'img', 'logos');
const b64 = f => fs.readFileSync(path.join(SRC, f)).toString('base64');
const font = f => fs.readFileSync(path.join(__dirname, '..', 'web', 'fonts', f)).toString('base64');
const si = (f, farbe, h = 90) => { const s = fs.readFileSync(path.join(SRC, f), 'utf8').replace(/<title>.*?<\/title>/, '').replace('<svg ', `<svg style="height:${h}px;width:${h}px;fill:${farbe}" `); return s; };
const img = (f, h, typ = 'png') => `<img src="data:image/${typ};base64,${b64(f)}" style="height:${h}px">`;
const FONTS = `@font-face{font-family:SS;font-weight:400;src:url(data:font/otf;base64,${font('SourceSans3-Regular.otf')})}@font-face{font-family:SS;font-weight:600;src:url(data:font/otf;base64,${font('SourceSans3-Semibold.otf')})}@font-face{font-family:SS;font-weight:700;src:url(data:font/otf;base64,${font('SourceSans3-Bold.otf')})}`;
const zeile = (gross, klein, farbe, f2) => `<div style="display:flex;flex-direction:column;justify-content:center;margin-left:18px"><div style="font:700 ${gross[1] || 52}px/1 ${gross[2] || 'SS'};color:${farbe};letter-spacing:${gross[3] || '-0.5px'}">${gross[0]}</div>${klein ? `<div style="font:400 ${klein[1] || 24}px/1.15 SS;color:${f2 || farbe};margin-top:6px">${klein[0]}</div>` : ''}</div>`;
const NRW = (oben, unten) => `${img('nrw-wappen.png', 96)}<div style="width:3px;height:92px;background:#2a2a2a;margin:0 18px"></div><div style="display:flex;flex-direction:column;justify-content:center"><div style="font:700 40px/1.05 SS;color:#1f1f1f">${oben}</div><div style="font:400 27px/1.2 SS;color:#3b3b3b">${unten}</div></div>`;
const ADLER = (oben, unten, farbe = '#1f1f1f') => `${img('adler.png', 100)}${zeile([oben, 44], unten ? [unten, 24] : null, farbe, '#4b5563')}`;

const LOGOS = {
  // Echte Bildmarken
  telekom: `${si('deutschetelekom.svg', '#E20074', 100)}<div style="font:700 50px/1 SS;color:#E20074;margin-left:16px">Telekom</div>`,
  sparkasse: `${si('sparkasse.svg', '#FF0000', 92)}${zeile(['Sparkasse', 50], ['KölnBonn', 34], '#FF0000')}`,
  dsv: `${si('sparkasse.svg', '#FF0000', 80)}${zeile(['Deutscher Sparkassen Verlag', 38], ['Kartenservice', 24], '#FF0000', '#5b5b5b')}`,
  ksk: `${si('sparkasse.svg', '#FF0000', 92)}${zeile(['Kreissparkasse', 46], ['Köln', 34], '#FF0000')}`,
  deutsche: `${si('deutschebank.svg', '#0018A8', 90)}<div style="font:400 46px/1 SS;color:#0018A8;margin-left:18px">Deutsche Bank</div>`,
  commerzbank: `${si('commerzbank.svg', '#FFCC33', 90)}<div style="font:700 46px/1 SS;color:#002E3C;margin-left:18px">Commerzbank</div>`,
  polizei: img('polizei-nrw.jpg', 110, 'jpeg'),
  vodafone: `${si('vodafone.svg', '#E60000', 90)}<div style="font:400 50px/1 SS;color:#E60000;margin-left:14px">vodafone</div>`,
  otto: `${si('otto.svg', '#D52B1E', 100)}`,
  revolut: `${si('revolut.svg', '#191C1F', 90)}<div style="font:700 50px/1 SS;color:#191C1F;margin-left:14px">Revolut</div>`,
  n26: si('n26.svg', '#36A18B', 100),
  datev: si('datev.svg', '#00A443', 100),
  ionos: fs.readFileSync(path.join(SRC, 'ionos.svg'), 'utf8').replace(/<title>.*?<\/title>/, '').replace('viewBox="0 0 24 24"', 'viewBox="0 8.4 24 7.2"').replace('<svg ', '<svg style="height:64px;width:213px;fill:#003D8F" '),
  appstore: `${si('appstore.svg', '#0D96F6', 90)}<div style="font:600 44px/1 SS;color:#1d1d1f;margin-left:14px">App Store</div>`,
  googleplay: `${si('googleplay.svg', '#34A853', 90)}<div style="font:600 44px/1 SS;color:#3c4043;margin-left:14px">Google Play</div>`,
  wettbewerb: `<div style="width:88px;height:88px;border-radius:50%;background:#B5121B;display:flex;align-items:center;justify-content:center;color:#fff;font:700 40px SS">W</div>${zeile(['Wettbewerbszentrale', 46], ['Zentrale zur Bekämpfung unlauteren Wettbewerbs', 20], '#B5121B', '#4b5563')}`,
  vznrw: `<div style="background:#00843D;color:#fff;font:700 34px/1 SS;padding:14px 16px;border-radius:6px">vz</div>${zeile(['verbraucherzentrale', 44], ['Nordrhein-Westfalen', 26], '#00843D', '#3b3b3b')}`,
  ldi: NRW('LDI NRW', 'Datenschutz und Informationsfreiheit'),
  agentur: `<div style="width:84px;height:84px;background:conic-gradient(#FF4D6D 0 25%,#FFB703 0 50%,#06D6A0 0 75%,#118AB2 0);border-radius:12px"></div>${zeile(['pixelwerk', 54], ['App-Entwicklung · Köln', 24], '#1d1d1f', '#6b7280')}`,
  // Behörden (Bundesadler bzw. NRW-Wappen)
  bundesbank: ADLER('Deutsche Bundesbank', 'EUROSYSTEM'),
  bafin: `${img('adler.png', 100)}<div style="display:flex;flex-direction:column;justify-content:center;margin-left:18px"><div style="font:700 64px/0.9 SS;color:#1d3f6e">BaFin</div><div style="font:400 20px/1.15 SS;color:#3b3b3b;margin-top:6px">Bundesanstalt für<br>Finanzdienstleistungsaufsicht</div></div>`,
  fiu: `${img('adler.png', 100)}<div style="display:flex;flex-direction:column;justify-content:center;margin-left:18px"><div style="font:700 60px/0.9 SS;color:#00614F">FIU</div><div style="font:400 20px/1.15 SS;color:#3b3b3b;margin-top:6px">Financial Intelligence Unit<br>Generalzolldirektion</div></div>`,
  ezb: `<div style="width:96px;height:96px;border-radius:50%;background:#003299;display:flex;align-items:center;justify-content:center;color:#FFCC00;font:700 54px SS">€</div>${zeile(['Europäische Zentralbank', 38], ['EUROSYSTEM', 22], '#003299', '#5b5b5b')}`,
  'ag-siegburg': NRW('Justiz NRW', 'Amtsgericht Siegburg'),
  'ag-bonn': NRW('Justiz NRW', 'Amtsgericht Bonn'),
  'sta-bonn': NRW('Justiz NRW', 'Staatsanwaltschaft Bonn'),
  finanzamt: NRW('Finanzverwaltung NRW', 'Finanzamt Siegburg'),
  siegburg: `<div style="width:76px;height:92px;background:#C8102E;border-radius:0 0 38px 38px;display:flex;align-items:center;justify-content:center"><div style="width:30px;height:52px;background:#fff;border-radius:15px 15px 0 0"></div></div>${zeile(['Kreisstadt Siegburg', 44], ['Standesamt', 26], '#1f1f1f', '#C8102E')}`,
  // Firmen, dem Original nachgestellt
  rhenag: `<div style="display:flex;flex-direction:column"><div style="font:700 74px/0.95 SS;color:#00599C;letter-spacing:-1px">rhenag</div><div style="height:7px;background:linear-gradient(90deg,#00599C 0 60%,#8DC63F 60%);margin-top:6px"></div><div style="font:400 20px/1 SS;color:#4b5563;margin-top:6px">Rheinische Energie Aktiengesellschaft</div></div>`,
  prosegur: `<div style="background:#FFD100;padding:18px 26px;display:flex;align-items:center"><div style="font:700 62px/1 SS;color:#111;letter-spacing:1px">PROSEGUR</div></div>`,
  schufa: `<div style="display:flex;flex-direction:column"><div style="font:700 78px/0.9 SS;color:#00467F;letter-spacing:1px">SCHUFA</div><div style="font:600 19px/1 SS;color:#5FA738;letter-spacing:3px;margin-top:6px">WIR SCHAFFEN VERTRAUEN</div></div>`,
  stepstone: `<div style="font:700 70px/1 SS;color:#0C2577;letter-spacing:-1px">stepstone</div><div style="width:18px;height:18px;border-radius:50%;background:#00D6AA;margin:-30px 0 0 6px"></div>`,
  creditreform: `<div style="width:84px;height:84px;background:#00529F;display:flex;align-items:center;justify-content:center;transform:rotate(45deg) scale(.8)"><div style="width:40px;height:40px;background:#fff"></div></div><div style="font:700 50px/1 SS;color:#00529F;margin-left:16px">Creditreform</div>`,
  ihk: `<div style="font:700 80px/0.9 SS;color:#00519E">IHK</div><div style="width:3px;height:80px;background:#00519E;margin:0 16px"></div><div style="font:600 28px/1.15 SS;color:#00519E">Industrie- und Handelskammer<br>Bonn/Rhein-Sieg</div>`,
  boerse: `<div style="font:700 40px/1.05 SS;color:#00A0E2;letter-spacing:2px">DEUTSCHE BÖRSE<br><span style="font-weight:400">GROUP</span></div>`,
  edb: `<div style="font:700 66px/1 SS;color:#7A1F3D">EdB</div>${zeile(['Entschädigungseinrichtung', 28], ['deutscher Banken GmbH', 24], '#3b3b3b')}`,
  // Fiktive Partner der MKB
  lindner: `<div style="width:88px;height:88px;border-radius:14px;background:linear-gradient(135deg,#1A5FAB,#0A2A55);display:flex;align-items:center;justify-content:center;font:700 62px SS;color:#fff">L</div>${zeile(['Lindner Banksoftware', 44], ['BankOS · Rechenzentrum Köln', 24], '#0A2A55', '#4b5563')}`,
  vermieter: `<svg viewBox="0 0 24 24" style="height:86px;fill:#7A5C2E"><path d="M12 2 2 10h3v11h6v-6h2v6h6V10h3z"/></svg>${zeile(['Siegburger Grundbesitz', 44], ['GmbH · Hausverwaltung seit 1972', 24], '#4A3A1E', '#7A5C2E')}`,
  reinigung: `<svg viewBox="0 0 24 24" style="height:86px;fill:#0FA3B1"><path d="M12 2s-7 8-7 13a7 7 0 0 0 14 0c0-5-7-13-7-13z"/></svg>${zeile(['Sauber & Co.', 50], ['Gebäudereinigung Siegburg', 24], '#0B6E78')}`,
  branchenbuch: `<div style="background:#F28C28;color:#fff;font:700 46px/1 SS;padding:14px 18px;border-radius:8px">BB</div>${zeile(['Branchenbuch', 44], ['Rhein-Sieg Online', 26], '#333', '#F28C28')}`,
  presse: `<div style="font:700 54px/1 'Times New Roman',serif;color:#111;letter-spacing:.5px">Rhein-Sieg-Anzeiger</div>`,
  pruefer: `<div style="font:700 48px/1 'Times New Roman',serif;color:#173A5E">Rheinland Revision</div><div style="width:3px;height:70px;background:#B08D57;margin:0 16px"></div><div style="font:400 22px/1.2 SS;color:#555">Wirtschaftsprüfungs-<br>gesellschaft</div>`,
  anwalt: `<div style="font:400 50px/1 'Times New Roman',serif;color:#2B2B2B;letter-spacing:4px">VOSSBERG <span style="color:#9B1B30">&amp;</span> PARTNER</div>`,
  notar: `<div style="width:90px;height:90px;border-radius:50%;border:4px solid #4a5a8c;display:flex;align-items:center;justify-content:center;font:700 22px SS;color:#4a5a8c">NOTAR</div>${zeile(['Dr. Peter Jansen', 44, "'Times New Roman',serif", '0'], ['Notar in Siegburg', 24], '#2B2B2B')}`,
  investor: `${zeile(['RHEINLAND', 46, 'SS', '3px'], ['FAMILY OFFICE', 26], '#1B3B2F', '#9C7C38')}`,
  makler: `<svg viewBox="0 0 24 24" style="height:80px;fill:#C0392B"><path d="M12 3 2 11h3v9h14v-9h3z"/></svg>${zeile(['Immobilien Breuer', 44], ['Siegburg · Hennef · Troisdorf', 22], '#333')}`,
  vrbank: `<div style="display:flex;align-items:center"><div style="width:30px;height:90px;background:#FF6600;transform:skewX(-20deg)"></div><div style="width:30px;height:90px;background:#0066B3;transform:skewX(20deg);margin-left:-8px"></div></div>${zeile(['VR-Bank', 48], ['Bonn Rhein-Sieg eG', 26], '#0066B3')}`,
  targo: `<div style="font:700 56px/1 SS;color:#00285F;letter-spacing:1px">TARGO<span style="color:#E2001A">BANK</span></div>`,
  fca: `${zeile(['FCA', 64], ['Financial Conduct Authority', 22], '#701B45')}`,
  screening: `<div style="width:88px;height:88px;border-radius:14px;background:linear-gradient(135deg,#1A5FAB,#0A2A55);display:flex;align-items:center;justify-content:center;font:700 62px SS;color:#fff">L</div>${zeile(['BankOS Screening', 44], ['Sanktionslisten-Abgleich', 24], '#0A2A55', '#4b5563')}`,
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch(); const p = await b.newPage({ deviceScaleFactor: 1 });
  for (const [k, html] of Object.entries(LOGOS)) {
    await p.setContent(`<style>${FONTS}body{margin:0;background:transparent}.l{display:inline-flex;align-items:center;padding:8px}</style><div class="l">${html}</div>`);
    await p.waitForTimeout(80);
    await (await p.$('.l')).screenshot({ path: path.join(OUT, k + '.png'), omitBackground: true });
  }
  await b.close(); console.log(Object.keys(LOGOS).length, 'Logos');
})();
