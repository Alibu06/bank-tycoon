// Adobe Acrobat: Kundenunterlagen und Eingangsrechnungen ansehen, Dokumenteigenschaften prüfen (Belegprüfung)
import { App, api, esc } from '../lib.js';
import { FIRMA, firmaLogo, logoFuer } from '../logos.js';

const eur = (x, d = 2) => (x == null || isNaN(x) ? '—' : Number(x).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d }) + ' €');
const nl = t => esc(t).replace(/\n/g, '<br>');

function ausweis(b) {
  const i = b.inhalt;
  return `<div class="ac-seite scan"><div style="color:#666;font-size:11px;margin-bottom:14px">Scan Vorder- und Rückseite · Filiale Siegburg</div>
  <div class="ac-ausweis"><div style="display:flex;justify-content:space-between;font-weight:700;color:#36513a"><span>BUNDESREPUBLIK DEUTSCHLAND</span><span>PERSONALAUSWEIS</span></div>
   <div class="ph"></div><div class="dt"><div><small>Name / Surname</small><span class="kp">${esc(i.name)}</span></div><div><small>Vornamen / Given names</small><span class="kp">${esc(i.vorname)}</span></div>
   <div><small>Geburtsdatum / Date of birth</small>${esc(i.geb)}</div><div><small>Geburtsort / Place of birth</small>${esc(i.gebOrt)}</div><div><small>Staatsangehörigkeit</small>${esc(i.staat)}</div><div><small>Gültig bis / Date of expiry</small><b>${esc(i.gueltig)}</b></div></div>
   <div style="position:absolute;right:16px;top:30px;font:700 13px monospace">${esc(i.nr)}</div></div>
  <div class="ac-ausweis" style="background:linear-gradient(135deg,#eef0f5,#f3ece4)"><div style="font-size:9px;color:#5d6b5a">Anschrift / Address</div><div class="kp" style="white-space:pre-line;margin-top:4px">${esc(i.adresse)}</div>
   <div style="position:absolute;left:18px;right:18px;bottom:16px;font:12px monospace;letter-spacing:.08em;line-height:1.5">IDD&lt;&lt;${esc(i.nr)}&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;<br>${esc(i.name)}&lt;&lt;${esc(i.vorname).replace(/ /g, '&lt;')}&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;</div></div></div>`;
}
function gehalt(b) {
  const i = b.inhalt; const abz = (i.lst || 0) + (i.soli || 0); const sv = (i.kv || 0) + (i.pv || 0) + (i.rv || 0) + (i.av || 0);
  return `<div class="ac-seite"><div style="display:flex;justify-content:space-between;align-items:flex-start"><div><b style="font-size:15px">${esc(i.ag)}</b><br><span style="color:#555">${esc(i.agOrt)}</span></div><div style="text-align:right"><b>Verdienstabrechnung</b><br>${esc(i.monat)}</div></div>
  <div style="margin:26px 0 18px">${esc(i.name)}<br>${esc(i.adresse)}</div>
  <table><tr><td>Personalnummer</td><td>${i.persnr}</td><td>Steuerklasse</td><td>${i.stkl}</td></tr><tr><td>Eintritt</td><td>${esc(i.eintritt)}</td><td>Kirchensteuer</td><td>—</td></tr></table>
  <table style="margin-top:20px"><tr><th>Bezeichnung</th><th class="r">Betrag</th></tr>
   <tr><td>Gehalt</td><td class="r">${eur(i.brutto)}</td></tr><tr class="lin"><td><b>Gesamtbrutto</b></td><td class="r"><b>${eur(i.brutto)}</b></td></tr>
   <tr><td>Lohnsteuer</td><td class="r">${eur(i.lst)}</td></tr><tr><td>Solidaritätszuschlag</td><td class="r">${eur(i.soli)}</td></tr><tr class="lin"><td>Summe Steuern</td><td class="r">${eur(abz)}</td></tr>
   <tr><td>Krankenversicherung</td><td class="r">${eur(i.kv)}</td></tr><tr><td>Pflegeversicherung</td><td class="r">${eur(i.pv)}</td></tr><tr><td>Rentenversicherung</td><td class="r">${eur(i.rv)}</td></tr><tr><td>Arbeitslosenversicherung</td><td class="r">${eur(i.av)}</td></tr><tr class="lin"><td>Summe Sozialversicherung</td><td class="r">${eur(sv)}</td></tr>
   <tr class="lin"><td><b>Nettobezüge</b></td><td class="r"><b>${eur(i.netto)}</b></td></tr><tr><td><b>Auszahlungsbetrag</b></td><td class="r"><b>${eur(i.auszahlung)}</b></td></tr></table>
  <div style="position:absolute;bottom:30px;left:52px;right:52px;color:#777;font-size:10.5px;border-top:1px solid #ccc;padding-top:6px">Die Abrechnung wurde maschinell erstellt und ist ohne Unterschrift gültig.</div></div>`;
}
function auszug(b) {
  const i = b.inhalt; const N = 24; const seiten = []; for (let x = 0; x < i.zeilen.length || !seiten.length; x += N) seiten.push(i.zeilen.slice(x, x + N));
  const zeile = z => `<tr><td style="white-space:nowrap">${z[0]}</td><td>${esc(z[1])}</td><td class="r eur" style="color:${z[2] < 0 ? '#b00' : '#060'}">${eur(z[2])}</td><td class="r eur">${eur(z[3])}</td></tr>`;
  return seiten.map((l, n) => {
    const vor = n ? seiten[n - 1][seiten[n - 1].length - 1] : null;
    return `<div class="ac-seite"><div style="display:flex;justify-content:space-between"><b style="font-size:15px">${esc(i.bank)}</b><span>Kontoauszug · Seite ${n + 1} von ${seiten.length}</span></div>${n ? `<div style="margin:10px 0;color:#555">IBAN ${esc(i.iban)}</div>` : `<div style="margin:14px 0">${esc(i.inhaber)}<br>IBAN ${esc(i.iban)}</div>`}
  <table><tr><th>Datum</th><th>Buchungstext</th><th class="r">Betrag</th><th class="r">Saldo</th></tr>${vor ? `<tr><td></td><td style="color:#555">Übertrag</td><td></td><td class="r eur">${eur(vor[3])}</td></tr>` : ''}${l.map(zeile).join('')}</table>${n < seiten.length - 1 ? '<div style="text-align:right;color:#555;margin-top:10px;font-size:11px">Fortsetzung auf der nächsten Seite</div>' : ''}</div>`;
  }).join('');
}
function expose(b) {
  const i = b.inhalt;
  return `<div class="ac-seite"><div style="background:#2b4b6f;color:#fff;padding:10px 14px;font-size:17px;font-weight:700;margin:-10px -10px 16px">Exposé · ${esc(i.objekt)}</div>
  <div style="height:200px;background:linear-gradient(#a9c3dc,#e8edf2 60%,#8d9c7a 61%,#6f7e5d);border-radius:4px;margin-bottom:14px;position:relative"><div style="position:absolute;left:180px;top:70px;width:220px;height:110px;background:#efe6d8;border:2px solid #9b8a72"></div><div style="position:absolute;left:170px;top:30px;width:0;height:0;border-left:120px solid transparent;border-right:120px solid transparent;border-bottom:42px solid #8a3b2c"></div></div>
  <table><tr><td>Kaufpreis</td><td class="r"><b>${eur(i.kaufpreis, 0)}</b></td></tr><tr><td>Wohnfläche</td><td class="r">${i.wohnflaeche} m²</td></tr><tr><td>Grundstück</td><td class="r">${i.grundstueck} m²</td></tr><tr><td>Baujahr</td><td class="r">${i.baujahr}</td></tr><tr><td>Energieeffizienzklasse</td><td class="r">${i.energie}</td></tr></table>
  <p style="margin-top:16px"><b>Grundbuch:</b> ${esc(i.grundbuch)}</p><p style="color:#666;font-size:11px">Provision 3,57 % inkl. USt. für den Käufer. Angaben vom Eigentümer, ohne Gewähr.</p></div>`;
}
function bwa(b) {
  const i = b.inhalt; const zeilen = [['Umsatzerlöse', i.umsatz], ['Materialaufwand', -i.material], ['Personalaufwand', -i.personal], ['Abschreibungen', -i.afa], ['Sonstige Kosten', -i.sonstige]];
  return `<div class="ac-seite"><b style="font-size:15px">${esc(i.firma)}</b><div style="margin:4px 0 18px;color:#555">${b.art === 'bwa' ? 'Betriebswirtschaftliche Auswertung' : 'Jahresabschluss (Gewinn- und Verlustrechnung, Kurzfassung)'} · Zeitraum ${esc(i.zeitraum)}</div>
  <table><tr><th>Position</th><th class="r">EUR</th></tr>${zeilen.map(([k, v]) => `<tr><td>${k}</td><td class="r">${eur(v, 0)}</td></tr>`).join('')}<tr class="lin"><td><b>Ergebnis</b></td><td class="r"><b>${eur(i.ergebnis, 0)}</b></td></tr></table>
  <table style="margin-top:22px"><tr><th>Bilanz (Auszug)</th><th class="r">EUR</th></tr><tr><td>Eigenkapital</td><td class="r">${eur(i.ek, 0)}</td></tr><tr><td>Verbindlichkeiten gegenüber Kreditinstituten (Rate/Monat)</td><td class="r">${eur(i.bankschulden, 0)}</td></tr></table>
  <div style="position:absolute;bottom:30px;left:52px;color:#777;font-size:10.5px">Erstellt durch die Steuerberatung. Vorläufig, ohne Abschlussbuchungen.</div></div>`;
}
function rechnung(b) {
  const i = b.inhalt; const f = FIRMA[i.von] || { name: i.absender }; const lg = firmaLogo(i.von);
  const e = i.empf || {}; const ort = /^\d{5}/.test(e.ort || '') ? e.ort : `${e.plz || '53721'} ${e.ort || 'Siegburg'}`;
  return `<div class="ac-seite" style="position:relative;font-family:Arial,Helvetica,sans-serif;font-size:12.5px">
  <div style="display:flex;justify-content:space-between;align-items:flex-start;min-height:70px">${lg ? `<img src="${lg}" style="max-height:62px;max-width:230px;object-fit:contain">` : `<b style="font-size:16px">${esc(f.name)}</b>`}<div style="text-align:right;font-size:10.5px;color:#444;line-height:1.45"><b style="color:#222">${esc(f.name)}</b><br>${esc(f.adr || '')}${f.tel ? `<br>Tel. ${esc(f.tel)}` : ''}${i.absMail ? `<br>${esc(i.absMail)}` : ''}</div></div>
  <div style="margin-top:26px;font-size:8.5px;color:#666;text-decoration:underline">${esc(f.name)} · ${esc(f.adr || '')}</div>
  <div style="display:flex;justify-content:space-between;margin-top:4px"><div style="line-height:1.45">${esc(e.name || 'MKB Milovanovic Kreditbank')}<br>z. Hd. Herrn Aleksandar Milovanovic<br>${esc(e.strasse || 'Kaiserstraße 12')}<br>${esc(ort)}</div>
   <table style="width:auto;font-size:11.5px"><tr><td style="color:#555;padding:1px 10px 1px 0">Rechnungsnr.</td><td><b>${esc(i.nr)}</b></td></tr><tr><td style="color:#555;padding:1px 10px 1px 0">Datum</td><td>${esc(i.datumText)}</td></tr><tr><td style="color:#555;padding:1px 10px 1px 0">Kundennr.</td><td>${esc('K-' + String([...String(i.von || '')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 900000, 7) + 100000))}</td></tr><tr><td style="color:#555;padding:1px 10px 1px 0">Fällig</td><td>${esc(i.faelligText)}</td></tr></table></div>
  <h2 style="font-size:18px;margin:26px 0 12px">Rechnung</h2>
  <table><tr><th>Leistung</th><th class="r">Menge</th><th class="r">Netto</th></tr>${(i.positionen || []).map(p => `<tr><td>${esc(p[0])}</td><td class="r">${p[1]}</td><td class="r">${eur(p[2])}</td></tr>`).join('')}
   <tr class="lin"><td colspan="2">Summe netto</td><td class="r">${eur(i.netto)}</td></tr><tr><td colspan="2">zzgl. 19 % USt.</td><td class="r">${eur(i.ust)}</td></tr><tr class="lin"><td colspan="2"><b>Rechnungsbetrag</b></td><td class="r"><b>${eur(i.betrag)}</b></td></tr></table>
  <p style="margin-top:22px">${nl(i.text || '')}</p><p>Bitte überweisen Sie den Betrag bis ${esc(i.faelligText)} ohne Abzug unter Angabe der Rechnungsnummer.</p>
  <div style="position:absolute;bottom:26px;left:52px;right:52px;border-top:1px solid #bbb;padding-top:6px;display:grid;grid-template-columns:1.2fr 1.3fr 1fr;gap:12px;font-size:9px;color:#555;line-height:1.4"><div><b>${esc(f.name)}</b><br>${esc(f.adr || '')}</div><div>Bankverbindung<br>${esc(f.bank || '—')}</div><div>USt-IdNr. ${esc(f.ust || '—')}<br>${esc(f.reg || '')}</div></div></div>`;
}
function bar(b) { return `<div class="ac-seite scan"><b>Einzahlungsbeleg (Kasse)</b><p>Betrag: <b>${eur(b.inhalt.betrag, 0)}</b></p><p>Stückelung: ${esc(b.inhalt.stueckelung)}</p><p style="color:#666">Herkunft der Mittel: ________________________</p></div>`; }
function lebenslauf(b) {
  const i = b.inhalt;
  return `<div class="ac-seite"><div style="display:flex;gap:22px"><div style="width:110px;height:140px;background:linear-gradient(#d9dee4,#b8c1cb);border-radius:4px;flex:none"></div><div><div style="font-size:22px;font-weight:700">${esc(i.name)}</div><div style="color:#555;margin-top:4px">geboren am ${esc(i.geb)}<br>${esc(i.adresse)}</div></div></div>
  <h3 style="margin:26px 0 8px;border-bottom:2px solid #333">Beruflicher Werdegang</h3><table>${i.stationen.map(([z, t]) => `<tr><td style="width:110px;vertical-align:top"><b>${esc(z)}</b></td><td>${esc(t)}</td></tr>`).join('')}</table>
  ${i.weiterbildung ? `<h3 style="margin:22px 0 8px;border-bottom:2px solid #333">Weiterbildung</h3><p>${esc(i.weiterbildung)}</p>` : ''}
  <h3 style="margin:22px 0 8px;border-bottom:2px solid #333">Anschreiben</h3><p>${nl(i.anschreiben)}</p></div>`;
}
function zeugnis(b) {
  const i = b.inhalt;
  return `<div class="ac-seite scan"><div style="text-align:right;font-weight:700">${esc(i.ag)}</div><h2 style="text-align:center;margin:40px 0 24px;letter-spacing:.1em">ARBEITSZEUGNIS</h2>
  <p>${esc(i.name)} war in unserem Haus als ${esc(i.taetigkeit)} beschäftigt. Zu den Aufgaben gehörten die Beratung und Betreuung von Kundinnen und Kunden, die Bearbeitung von Anträgen sowie die Mitarbeit in internen Projekten.</p><p>${esc(i.text)}</p>
  <p style="margin-top:40px">Siegburg, ${esc(b.datum || '')}</p><p style="margin-top:30px;font-family:'Segoe Script',cursive;font-size:18px">i. A. Bergmann</p><p style="color:#555">Personalabteilung</p></div>`;
}
// Amtliche Schreiben: Beschlüsse, Urkunden, Erbschein (mit oder ohne Dienstsiegel)
function amtlich(b) {
  const i = b.inhalt;
  const siegel = i.siegel ? `<div style="position:absolute;right:70px;bottom:96px;width:92px;height:92px;border:2px solid #4a5a8c;border-radius:50%;color:#4a5a8c;font-size:8.5px;display:flex;align-items:center;justify-content:center;text-align:center;transform:rotate(-12deg);opacity:.75;line-height:1.2">${esc(i.siegel)}<br>★</div>` : '';
  return `<div class="ac-seite" style="position:relative;font-family:Arial,Helvetica,sans-serif;font-size:12.5px;line-height:1.45">
  <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:1px solid #999;padding-bottom:8px"><div style="display:flex;gap:12px;align-items:center">${(i.logo !== undefined ? i.logo : logoFuer(i.behoerde)) ? `<img src="${i.logo || logoFuer(i.behoerde)}" style="max-height:58px;max-width:170px;object-fit:contain">` : ''}<div>${i.wappen ? '<div style="font-size:11px;color:#333">' + esc(i.wappen) + '</div>' : ''}<b style="font-size:15px">${esc(i.behoerde)}</b><div style="color:#444">${esc(i.adresse || '')}</div></div></div><div style="text-align:right;color:#444;font-size:11.5px">${(i.kopfRechts || []).map(esc).join('<br>')}</div></div>
  ${i.an ? `<div style="margin:18px 0 0;font-size:11.5px;color:#333;white-space:pre-line">${esc(i.an)}</div>` : ''}
  <h2 style="font-size:16px;margin:22px 0 4px;letter-spacing:.3px">${esc(i.titel)}</h2>${i.untertitel ? `<div style="color:#333;margin-bottom:12px">${esc(i.untertitel)}</div>` : ''}
  ${(i.absaetze || []).map(a => a.startsWith('# ') ? `<div style="font-weight:700;margin:12px 0 4px">${esc(a.slice(2))}</div>` : a.startsWith('| ') ? `<div style="margin:2px 0 2px 18px">${esc(a.slice(2))}</div>` : `<p style="margin:0 0 9px;text-align:justify">${esc(a)}</p>`).join('')}
  <div style="margin-top:26px;white-space:pre-line">${esc(i.ort || '')}</div>
  <div style="margin-top:28px;white-space:pre-line">${i.unterschrift ? `<span style="font-family:'Segoe Script','Brush Script MT',cursive;font-size:19px;color:#1d3c8a">${esc(i.unterschrift)}</span><br>` : ''}${esc(i.zeichnung || '')}</div>
  ${siegel}
  ${i.fuss ? `<div style="position:absolute;bottom:28px;left:52px;right:52px;color:#666;font-size:10px;border-top:1px solid #ccc;padding-top:6px">${esc(i.fuss)}</div>` : ''}</div>`;
}
// Eigene Dokumente (aus Word als PDF gespeichert)
function dokument(b) { return `<div class="ac-seite" style="width:210mm;min-height:297mm;padding:0;font:inherit"><div class="druck">${b.inhalt.html}</div></div>`; }
const RENDER = { dokument, amtlich, lebenslauf, zeugnis, ausweis, gehalt, kontoauszug: auszug, expose, bwa, jahresabschluss: bwa, rechnung, bareinzahlung: bar };

export default class Acrobat extends App {
  constructor(shell, opt) { super(shell); this.el.classList.add('ac-app'); this.docs = []; this.aktiv = null; this.eig = false; this.start = opt; }
  async oeffnen(opt) { await this.laden(opt); this.render(); }
  async laden(opt) {
    if (!opt || (!opt.beleg && !opt.rechnung)) return;
    const key = opt.beleg ? 'b' + opt.beleg : 'r' + opt.rechnung;
    if (!this.docs.some(d => d.key === key)) { const b = await api.get('/api/beleg', opt.beleg ? { id: opt.beleg } : { rechnung: opt.rechnung }); if (b.fehler) return this.shell.hinweis(b.fehler); this.docs.push({ key, b }); }
    this.aktiv = key;
  }
  async aktualisieren() { if (this.start) { const o = this.start; this.start = null; await this.laden(o); } this.render(); }
  render() {
    const d = this.docs.find(x => x.key === this.aktiv); const b = d && d.b;
    const name = b ? (b.titel || 'Dokument').replace(/[^\wäöüÄÖÜß\- ]/g, '').replace(/ +/g, '_') + '.pdf' : '';
    this.titelSetzen && this.titelSetzen(b ? `${name} – Adobe Acrobat` : 'Adobe Acrobat');
    const m = (b && b.meta) || {};
    this.zeichne(`<div class="ac-top"><span class="on">Start</span><span>Werkzeuge</span><span data-a="eig" class="${this.eig ? 'on' : ''}">Datei › Eigenschaften</span><span style="margin-left:auto;color:#777">${b ? esc(b.kundeName || b.inhalt.absender || '') : ''}</span></div>
    <div class="ac-tabs">${this.docs.map(x => `<span class="${x.key === this.aktiv ? 'on' : ''}" data-a="tab" data-v="${x.key}">${esc(x.b.titel)}</span>`).join('')}</div>
    <div class="ac-body"><div class="ac-view" data-s="v">${b ? (RENDER[b.art] || (() => `<div class="ac-seite"><pre>${esc(JSON.stringify(b.inhalt, null, 1))}</pre></div>`))(b) : '<div class="ac-leer">Kein Dokument geöffnet.<br><small>Unterlagen öffnest du aus der Kreditakte oder dem Eigenbetrieb in BankOS.</small></div>'}</div>
    ${b && this.eig ? `<div class="ac-eig"><h4>Dokumenteigenschaften</h4><table><tr><td>Datei</td><td>${esc(name)}</td></tr><tr><td>Titel</td><td>${esc(b.titel)}</td></tr><tr><td>Verfasser</td><td>${esc(m.creator || '—')}</td></tr><tr><td>Erstellt mit</td><td>${esc(m.creator || '—')}</td></tr><tr><td>PDF erzeugt mit</td><td>${esc(m.producer || '—')}</td></tr><tr><td>Erstellt</td><td>${esc(m.erstellt || b.datum || '—')}</td></tr><tr><td>Geändert</td><td>${esc(m.geaendert || m.erstellt || b.datum || '—')}</td></tr><tr><td>PDF-Version</td><td>1.7 (Acrobat 8.x)</td></tr><tr><td>Eingereicht</td><td>${esc(b.datum || '')} ${esc(b.uhr || '')}</td></tr></table>
      <p style="color:#666;font-size:12px;margin-top:12px">Tipp: Lohnabrechnungen kommen aus Lohnprogrammen (DATEV, SAP, Lexware). Erstellt mit Word, Canva oder einem PDF-Konverter wenige Tage vor dem Termin – da lohnt ein zweiter Blick.</p></div>` : ''}</div>`);
  }
  a_tab(v) { this.aktiv = v; this.render(); }
  a_eig() { this.eig = !this.eig; this.render(); }
}
