// Datei-Explorer wie in Windows 11: „Dieser PC › Dokumente“ mit allen eigenen Dateien
// (Word-Dokumente, als PDF gespeicherte Schreiben, Excel-Mappen). Öffnen per Doppelklick,
// Vorschaubereich, Suche, Sortierung, Löschen und „Teilen“ (per Outlook als Anhang).
import { App, api, esc, $ } from '../lib.js';

const SV = (w, inner) => `<svg viewBox="0 0 32 32" width="${w}" height="${w}">${inner}</svg>`;
export const ICON = {
  ordner: w => SV(w, '<path d="M2 8.5A2.5 2.5 0 014.5 6h7.2l3 3h12.8A2.5 2.5 0 0130 11.5v13a2.5 2.5 0 01-2.5 2.5h-23A2.5 2.5 0 012 24.5z" fill="#e0a526"/><path d="M2 12.5A2.5 2.5 0 014.5 10h23a2.5 2.5 0 012.5 2.5v12a2.5 2.5 0 01-2.5 2.5h-23A2.5 2.5 0 012 24.5z" fill="#ffc83d"/><path d="M2 12.5A2.5 2.5 0 014.5 10h23a2.5 2.5 0 012.5 2.5v1H2z" fill="#ffd66b"/>'),
  blatt: (w, farbe, buchst) => SV(w, `<path d="M7 2.5h12.5L26 9v19.5a1 1 0 01-1 1H7a1 1 0 01-1-1v-25a1 1 0 011-1z" fill="#fff" stroke="#c8c8c8"/><path d="M19.5 2.5V8a1 1 0 001 1H26" fill="#e8e8e8" stroke="#c8c8c8"/>${buchst ? `<rect x="2" y="15" width="15" height="13" rx="2" fill="${farbe}"/><text x="9.5" y="25" font-size="9.5" font-weight="700" text-anchor="middle" fill="#fff" font-family="Segoe UI,Arial">${buchst}</text>` : ''}`),
  pdf: w => SV(w, '<path d="M7 2.5h12.5L26 9v19.5a1 1 0 01-1 1H7a1 1 0 01-1-1v-25a1 1 0 011-1z" fill="#fff" stroke="#c8c8c8"/><path d="M19.5 2.5V8a1 1 0 001 1H26" fill="#e8e8e8" stroke="#c8c8c8"/><rect x="3" y="16" width="17" height="10" rx="2" fill="#d13438"/><text x="11.5" y="23.6" font-size="7" font-weight="700" text-anchor="middle" fill="#fff" font-family="Segoe UI,Arial">PDF</text>'),
  laufwerk: w => SV(w, '<rect x="3" y="9" width="26" height="13" rx="2.5" fill="#6b7785"/><rect x="3" y="9" width="26" height="6" rx="2.5" fill="#8a96a3"/><rect x="21" y="17.5" width="5" height="2" rx="1" fill="#6ccb5f"/>'),
  pc: w => SV(w, '<rect x="3" y="5" width="26" height="17" rx="2" fill="#2f7fd8"/><rect x="5" y="7" width="22" height="13" fill="#9fd0ff"/><rect x="12" y="23" width="8" height="3" fill="#8a96a3"/><rect x="9" y="26" width="14" height="2" rx="1" fill="#6b7785"/>'),
  start: w => SV(w, '<path d="M16 4l12 10v13a1 1 0 01-1 1h-7v-8h-8v8H5a1 1 0 01-1-1V14z" fill="#e8a33c"/><path d="M16 4l12 10h-3L16 6.6 7 14H4z" fill="#c97f16"/>'),
  desktop: w => SV(w, '<rect x="3" y="6" width="26" height="17" rx="2" fill="#3a96dd"/><path d="M3 18l8-6 6 5 4-3 8 6v1a2 2 0 01-2 2H5a2 2 0 01-2-2z" fill="#9fd0ff"/><rect x="12" y="24" width="8" height="2" fill="#8a96a3"/>'),
  download: w => SV(w, '<circle cx="16" cy="16" r="12" fill="#2f9a5f"/><path d="M16 8v12M11 15l5 5 5-5M10 24h12" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'),
  bilder: w => SV(w, '<rect x="3" y="6" width="26" height="20" rx="3" fill="#4aa3df"/><circle cx="11" cy="12.5" r="2.5" fill="#fff"/><path d="M3 23l8-7 6 5 4-3 8 6v1a3 3 0 01-3 3H6a3 3 0 01-3-3z" fill="#1f6fb2"/>'),
  dokumente: w => SV(w, '<path d="M8 3h11l6 6v19a1 1 0 01-1 1H8a1 1 0 01-1-1V4a1 1 0 011-1z" fill="#6a8cc7"/><path d="M19 3v6h6" fill="#9fb6e0"/><path d="M11 15h10M11 19h10M11 23h7" stroke="#fff" stroke-width="1.6"/>'),
  stern: w => SV(w, '<path d="M16 3.5l3.8 7.8 8.6 1.2-6.2 6 1.5 8.5L16 23l-7.7 4 1.5-8.5-6.2-6 8.6-1.2z" fill="#3a96dd"/>'),
};
export const dateiIcon = (typ, w = 20) => typ === 'pdf' ? ICON.pdf(w) : typ === 'docx' ? ICON.blatt(w, '#185abd', 'W') : typ === 'xlsx' ? ICON.blatt(w, '#107c41', 'X') : typ === 'ordner' ? ICON.ordner(w) : ICON.blatt(w);
const TYPNAME = { docx: 'Microsoft Word-Dokument', pdf: 'Adobe Acrobat-Dokument', xlsx: 'Microsoft Excel-Arbeitsblatt' };
const L = (d, w = 16) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const LI = {
  zur: L('<path d="M19 12H5M11 6l-6 6 6 6"/>'), vor: L('<path d="M5 12h14M13 6l6 6-6 6"/>'), hoch: L('<path d="M12 19V5M6 11l6-6 6 6"/>'), neu: L('<path d="M21 12a9 9 0 11-3-6.7L21 8M21 3v5h-5"/>'),
  plus: L('<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>'), schere: L('<circle cx="6" cy="18" r="3"/><circle cx="18" cy="18" r="3"/><path d="M8 16L19 4M16 16L5 4"/>'), kopie: L('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3"/>'),
  einf: L('<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6"/>'), umben: L('<path d="M4 20h4L19 9l-4-4L4 16z"/>'), teilen: L('<path d="M12 3v12M7 8l5-5 5 5M5 14v5a1 1 0 001 1h12a1 1 0 001-1v-5"/>'), loeschen: L('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
  sort: L('<path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"/>'), ansicht: L('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v11"/>'), mehr: L('<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'),
  such: L('<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>'), pfeil: L('<path d="M9 6l6 6-6 6"/>', 12), runter: L('<path d="M6 9l6 6 6-6"/>', 12), vorschau: L('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M14 4v16"/>'),
  details: L('<path d="M4 6h16M4 12h16M4 18h16"/>', 14), kacheln: L('<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>', 14), mail: L('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>'),
};
// Ordner: alles Eigene liegt in „Dokumente“; die übrigen gibt es, sie sind aber leer
const ORDNER = { start: ['Start', ICON.start], '': ['Dieser PC', ICON.pc], desktop: ['Desktop', ICON.desktop], downloads: ['Downloads', ICON.download], dokumente: ['Dokumente', ICON.dokumente], bilder: ['Bilder', ICON.bilder] };
const PINS = ['desktop', 'downloads', 'dokumente', 'bilder'];
const groesse = kb => kb == null ? '' : kb >= 1024 ? `${(kb / 1024).toFixed(1).replace('.', ',')} MB` : `${kb} KB`;

export default class Explorer extends App {
  constructor(shell, opt) {
    super(shell);
    this.p = (opt && opt.ordner) || 'dokumente'; this.verlauf = [this.p]; this.pos = 0; this.sel = null; this.sort = ['z', -1]; this.suche = ''; this.vorschau = true; this.ansicht = 'details'; this.pv = {};
    this.el.addEventListener('dblclick', e => { const t = e.target.closest('[data-o]'); if (t) this.oeffneEintrag(t.dataset.o); });
    this.el.addEventListener('contextmenu', e => { if (e.target.closest('.ex-main')) e.preventDefault(); });
    this.el.classList.add('ex');
  }
  sigKey() { return 'dateien'; }
  async aktualisieren() { this.daten = (await api.get('/api/dateien')).dateien || []; this.pv = {}; if (this.sel && !this.daten.some(d => d.id === this.sel)) this.sel = null; this.render(); }
  oeffnen(opt) { if (opt && opt.ordner != null) this.gehe(opt.ordner); if (opt && opt.markiere) { this.gehe('dokumente'); this.sel = opt.markiere; this.aktualisieren(); } }
  gehe(p, ohneVerlauf) { if (!ohneVerlauf) { this.verlauf = this.verlauf.slice(0, this.pos + 1); this.verlauf.push(p); this.pos = this.verlauf.length - 1; } this.p = p; this.sel = null; this.suche = ''; this.render(); }

  eintraege() {
    let l = this.p === 'dokumente' || this.p === 'start' ? [...(this.daten || [])] : [];
    if (this.p === 'start') l = l.slice(0, 12);
    const q = this.suche.trim().toLowerCase(); if (q) l = (this.daten || []).filter(d => d.name.toLowerCase().includes(q));
    const [k, dir] = this.sort; const val = e => k === 'name' ? e.name.toLowerCase() : k === 'z' ? e.z : k === 'typ' ? TYPNAME[e.typ] : e.groesse;
    return l.sort((a, b) => (val(a) < val(b) ? -1 : val(a) > val(b) ? 1 : 0) * dir || a.name.localeCompare(b.name, 'de', { numeric: true }));
  }
  render() {
    if (!this.daten) return this.zeichne('<div class="ex-laden">Wird geladen …</div>');
    const [titel] = ORDNER[this.p]; const liste = this.eintraege(); const sel = (this.daten || []).find(e => e.id === this.sel);
    this.titelSetzen && this.titelSetzen(`${this.suche ? 'Suchergebnisse' : titel} – Explorer`);
    const pcAnsicht = this.p === '' && !this.suche;
    this.zeichne(`
      <div class="ex-tabs"><div class="ex-tab on">${ORDNER[this.p][1](16)}<span>${esc(titel)}</span></div><span class="ex-tplus" title="Neue Registerkarte">+</span></div>
      <div class="ex-nav"><span class="ex-ib ${this.pos > 0 ? '' : 'dis'}" data-a="zurueckK" title="Zurück">${LI.zur}</span><span class="ex-ib ${this.pos < this.verlauf.length - 1 ? '' : 'dis'}" data-a="vorK" title="Vor">${LI.vor}</span><span class="ex-ib ${this.p && this.p !== 'start' ? '' : 'dis'}" data-a="hoch" title="Nach oben">${LI.hoch}</span><span class="ex-ib" data-a="neuLaden" title="Aktualisieren">${LI.neu}</span>
        <div class="ex-addr">${ORDNER[this.p][1](16)}${this.krumen()}</div>
        <div class="ex-srch">${LI.such}<input data-k="such" placeholder="${esc(titel)} durchsuchen" value="${esc(this.suche)}"></div></div>
      <div class="ex-cmd"><span class="ex-c pri" data-a="neuMenue">${LI.plus} Neu ${LI.runter}</span><i class="ex-sep"></i><span class="ex-c dis" title="Ausschneiden">${LI.schere}</span><span class="ex-c dis" title="Kopieren">${LI.kopie}</span><span class="ex-c dis" title="Einfügen">${LI.einf}</span><span class="ex-c dis" title="Umbenennen">${LI.umben}</span><span class="ex-c ${sel && sel.typ !== 'docx' ? '' : 'dis'}" data-a="teilen" title="Per E-Mail senden">${LI.teilen}</span><span class="ex-c ${sel ? '' : 'dis'}" data-a="loeschen" title="Löschen (Entf)">${LI.loeschen}</span><i class="ex-sep"></i><span class="ex-c" data-a="sortMenue">${LI.sort} Sortieren ${LI.runter}</span><span class="ex-c" data-a="ansichtWechsel">${LI.ansicht} Anzeigen ${LI.runter}</span><i class="ex-sep"></i><span class="ex-c">${LI.mehr}</span><span class="ex-c ex-r ${this.vorschau ? 'on' : ''}" data-a="vorschauK">${LI.vorschau} ${this.vorschau ? 'Vorschau' : 'Details'}</span></div>
      ${this.menue ? this.menueHtml() : ''}
      <div class="ex-body"><div class="ex-side" data-s="side">${this.seite()}</div>
        <div class="ex-main" data-s="main">${pcAnsicht ? this.pcAnsicht() : this.ansicht === 'kacheln' ? this.kacheln(liste) : this.details(liste)}</div>
        ${this.vorschau ? `<div class="ex-prev">${this.vorschauHtml(sel)}</div>` : ''}</div>
      <div class="ex-status"><span>${pcAnsicht ? 5 : liste.length} ${liste.length === 1 && !pcAnsicht ? 'Element' : 'Elemente'}</span>${sel ? `<span>1 Element ausgewählt, ${groesse(sel.groesse)}</span>` : ''}<span class="ex-r"><span class="${this.ansicht === 'details' ? 'on' : ''}" data-a="ansicht" data-v="details" title="Details">${LI.details}</span><span class="${this.ansicht === 'kacheln' ? 'on' : ''}" data-a="ansicht" data-v="kacheln" title="Große Symbole">${LI.kacheln}</span></span></div>`);
  }
  krumen() {
    const segs = this.p === 'start' ? [['start', 'Start']] : this.p === '' ? [['', 'Dieser PC']] : [['', 'Dieser PC'], [this.p, ORDNER[this.p][0]]];
    if (this.suche) segs.push([null, `Suchergebnisse für „${this.suche}“`]);
    return segs.map(([v, t]) => `<span class="ex-kp">${LI.pfeil}</span><span class="ex-k" ${v != null ? `data-a="krume" data-v="${v}"` : ''}>${esc(t)}</span>`).join('');
  }
  seite() {
    const on = p => this.p === p && !this.suche ? 'on' : '';
    return `<div class="ex-n ${on('start')}" style="padding-left:24px" data-a="krume" data-v="start">${ICON.start(16)}<span class="ex-nt">Start</span></div>
      <div class="ex-n" style="padding-left:8px"><span class="ex-tw">${LI.runter}</span>${ICON.stern(16)}<span class="ex-nt">Schnellzugriff</span></div>
      ${PINS.map(p => `<div class="ex-n ${on(p)}" style="padding-left:40px" data-a="krume" data-v="${p}">${ORDNER[p][1](16)}<span class="ex-nt">${ORDNER[p][0]}</span><span class="ex-pin">📌</span></div>`).join('')}
      <div class="ex-hr"></div>
      <div class="ex-n ${on('')}" style="padding-left:8px" data-a="krume" data-v=""><span class="ex-tw">${LI.runter}</span>${ICON.pc(16)}<span class="ex-nt">Dieser PC</span></div>
      ${PINS.map(p => `<div class="ex-n ${on(p)}" style="padding-left:24px" data-a="krume" data-v="${p}"><span class="ex-tw ex-leer0"></span>${ORDNER[p][1](16)}<span class="ex-nt">${ORDNER[p][0]}</span></div>`).join('')}
      <div class="ex-n" style="padding-left:24px"><span class="ex-tw ex-leer0"></span>${ICON.laufwerk(16)}<span class="ex-nt">Lokaler Datenträger (C:)</span></div>`;
  }
  details(l) {
    const [k, dir] = this.sort; const kopf = (key, t) => `<span data-a="sortiere" data-v="${key}">${t}${k === key ? `<i class="ex-sd">${dir > 0 ? '⌃' : '⌄'}</i>` : ''}</span>`;
    const hd = `<div class="ex-hd">${kopf('name', 'Name')}${kopf('z', 'Änderungsdatum')}${kopf('typ', 'Typ')}${kopf('groesse', 'Größe')}</div>`;
    if (!l.length) return `${hd}<div class="ex-leer">${this.suche ? 'Es wurden keine Suchergebnisse gefunden.' : this.p === 'dokumente' || this.p === 'start' ? 'Noch keine Dateien. Schreiben in Word speichern Sie mit „Speichern“ oder „Als PDF speichern“ hier ab.' : 'Dieser Ordner ist leer.'}</div>`;
    return hd + l.map(e => `<div class="ex-row ${this.sel === e.id ? 'sel' : ''}" data-a="waehle" data-v="${e.id}" data-o="${e.id}">${dateiIcon(e.typ, 18)}<span class="ex-nm">${esc(e.name)}${this.suche || this.p === 'start' ? '<small>Dieser PC › Dokumente</small>' : ''}</span><span class="mu">${esc(e.datum)}</span><span class="mu">${TYPNAME[e.typ]}</span><span class="mu ex-gr">${groesse(e.groesse)}</span></div>`).join('');
  }
  kacheln(l) { if (!l.length) return '<div class="ex-leer">Dieser Ordner ist leer.</div>'; return `<div class="ex-gr2">${l.map(e => `<div class="ex-kach ${this.sel === e.id ? 'sel' : ''}" data-a="waehle" data-v="${e.id}" data-o="${e.id}">${dateiIcon(e.typ, 56)}<span>${esc(e.name)}</span></div>`).join('')}</div>`; }
  pcAnsicht() {
    const n = (this.daten || []).length;
    return `<div class="ex-pc"><div class="ex-gh">${LI.runter} Ordner (${PINS.length})</div><div class="ex-qa">${PINS.map(p => `<div class="ex-q" data-a="krume" data-v="${p}">${ORDNER[p][1](40)}<span>${ORDNER[p][0]}<small>${p === 'dokumente' ? `${n} ${n === 1 ? 'Datei' : 'Dateien'}` : 'Dieser PC'}</small></span></div>`).join('')}</div>
      <div class="ex-gh">${LI.runter} Geräte und Laufwerke (1)</div><div class="ex-dvs"><div class="ex-dv">${ICON.laufwerk(48)}<div><b>Lokaler Datenträger (C:)</b><div class="ex-bar"><i style="width:38%"></i></div><span class="mu">293 GB frei von 475 GB</span></div></div></div></div>`;
  }
  vorschauHtml(sel) {
    if (!sel) return `<div class="ex-pv-leer">Wählen Sie die Datei aus, deren Vorschau angezeigt werden soll.</div>`;
    const doc = this.pv[sel.id];
    if (!doc) { this.vorschauLaden(sel); return `<div class="ex-pv-leer">Vorschau wird geladen …</div>`; }
    const bild = doc.html != null ? `<div class="ex-pv-pdf"><div style="zoom:.4;width:210mm;min-height:297mm;background:#fff;color:#111"><div class="druck">${doc.html}</div></div></div>` : doc.blaetter ? `<div class="ex-pv-xl"><table>${(doc.blaetter[0].zeilen || []).slice(0, 26).map(z => `<tr>${(z.c || z).slice(0, 6).map(c => `<td>${esc(c && typeof c === 'object' ? c.v ?? '' : c ?? '')}</td>`).join('')}</tr>`).join('')}</table></div>` : `<div class="ex-pv-leer">${dateiIcon(sel.typ, 96)}</div>`;
    return `${bild}<div class="ex-pv-meta"><b>${esc(sel.name)}</b><span>${TYPNAME[sel.typ]}</span><dl><dt>Geändert</dt><dd>${esc(sel.datum)}</dd><dt>Größe</dt><dd>${groesse(sel.groesse)}</dd><dt>Autoren</dt><dd>Aleksandar Milovanovic</dd><dt>Ort</dt><dd>Dieser PC › Dokumente</dd></dl>
      <div style="display:flex;gap:8px;margin-top:14px"><button class="btn" data-a="oeffneSel">Öffnen</button>${sel.typ !== 'docx' ? `<button class="btn" data-a="teilen">${LI.mail} Per E-Mail senden</button>` : ''}</div></div>`;
  }
  async vorschauLaden(sel) {
    if (this.pvLaedt === sel.id) return; this.pvLaedt = sel.id; let doc = {};
    try {
      if (sel.ref.beleg) { const b = await api.get('/api/beleg', { id: sel.ref.beleg }); doc = { html: b.inhalt && b.inhalt.html || '' }; }
      else if (sel.ref.dok) { const w = await api.get('/api/word'); const d = w.dokumente.find(x => x.id === sel.ref.dok); doc = { html: d ? d.inhalt : '' }; }
      else if (sel.ref.xl) { const d = await api.get('/api/xl/datei', { id: sel.ref.xl }); doc = { blaetter: d.blaetter || [] }; }
    } catch { }
    this.pvLaedt = null; this.pv[sel.id] = doc; if (this.sel === sel.id) this.teilUpdate();
  }
  teilUpdate() { const sel = (this.daten || []).find(e => e.id === this.sel); const pv = $('.ex-prev', this.el); if (pv) pv.innerHTML = this.vorschauHtml(sel); }
  menueHtml() { return `<div class="xp-menue" style="position:absolute;left:14px;top:132px;z-index:5;background:#2c2c2c;border:1px solid #3d3d3d;border-radius:8px;box-shadow:0 8px 24px #000a;padding:4px;min-width:230px"><div class="ex-n" data-a="neuWord">${ICON.blatt(18, '#185abd', 'W')}<span class="ex-nt">Microsoft Word-Dokument</span></div><div class="ex-n" data-a="neuExcel">${ICON.blatt(18, '#107c41', 'X')}<span class="ex-nt">Microsoft Excel-Arbeitsblatt</span></div></div>`; }

  // ---------- Aktionen
  a_waehle(v) { this.sel = v; this.menue = false; for (const x of this.el.querySelectorAll('.ex-main [data-v]')) x.classList.toggle('sel', x.dataset.v === v); this.teilUpdate(); for (const [a, ok] of [['teilen', (this.daten.find(e => e.id === v) || {}).typ !== 'docx'], ['loeschen', true]]) { const b = $(`.ex-cmd [data-a="${a}"]`, this.el); if (b) b.classList.toggle('dis', !ok); } }
  a_krume(v) { this.menue = false; this.gehe(v); }
  a_zurueckK() { if (this.pos > 0) { this.pos--; this.gehe(this.verlauf[this.pos], true); } }
  a_vorK() { if (this.pos < this.verlauf.length - 1) { this.pos++; this.gehe(this.verlauf[this.pos], true); } }
  a_hoch() { if (this.p && this.p !== 'start') this.gehe(''); }
  a_neuLaden() { this.aktualisieren(); }
  a_vorschauK() { this.vorschau = !this.vorschau; this.render(); }
  a_ansicht(v) { this.ansicht = v; this.render(); }
  a_ansichtWechsel() { this.ansicht = this.ansicht === 'details' ? 'kacheln' : 'details'; this.render(); }
  a_sortiere(v) { this.sort = this.sort[0] === v ? [v, -this.sort[1]] : [v, v === 'z' ? -1 : 1]; this.render(); }
  a_sortMenue() { const f = ['name', 'z', 'typ', 'groesse']; const n = f[(f.indexOf(this.sort[0]) + 1) % f.length]; this.sort = [n, n === 'z' ? -1 : 1]; this.render(); }
  a_neuMenue() { this.menue = !this.menue; this.render(); }
  a_neuWord() { this.menue = false; this.render(); this.shell.oeffne('word'); }
  a_neuExcel() { this.menue = false; this.render(); this.shell.oeffne('excel', { neu: true }); }
  a_oeffneSel() { if (this.sel) this.oeffneEintrag(this.sel); }
  a_teilen() {
    const e = (this.daten || []).find(x => x.id === this.sel); if (!e || e.typ === 'docx') return;
    this.shell.oeffne('outlook', { neu: { anh: [{ id: e.id, name: e.name, typ: e.typ }], betreff: e.name.replace(/\.(pdf|xlsx)$/i, '') } });
  }
  async a_loeschen() {
    const e = (this.daten || []).find(x => x.id === this.sel); if (!e) return;
    const r = await this.shell.dialog({ titel: 'Datei löschen', breite: 440, html: `<div style="display:flex;gap:14px;align-items:center">${dateiIcon(e.typ, 40)}<p style="margin:0">Möchten Sie „${esc(e.name)}“ wirklich in den Papierkorb verschieben?</p></div>`, knoepfe: [['Ja', 'pri'], ['Nein']] });
    if (r.knopf !== 0) return;
    const x = await this.aktion('datei_loeschen', { id: e.id }); if (x && !x.fehler) { this.sel = null; this.aktualisieren(); }
  }
  taste(e) {
    const k = e.target.dataset.k;
    if (k === 'such' && e.key === 'Escape') { this.suche = ''; return this.render(); }
    if (k) return;
    if (e.key === 'Enter' && this.sel) this.oeffneEintrag(this.sel);
    if (e.key === 'Delete' && this.sel) this.a_loeschen();
    if (e.key === 'Backspace') this.a_zurueckK();
  }
  eingabe(e) { if (e.target.dataset.k === 'such') { clearTimeout(this.suT); const v = e.target.value; this.suT = setTimeout(() => { this.suche = v; this.sel = null; this.render(); }, 300); } }
  oeffneEintrag(id) {
    const e = (this.daten || []).find(x => x.id === id); if (!e) return;
    if (e.ref.dok) return this.shell.oeffne('word', { dok: e.ref.dok });
    if (e.ref.beleg) return this.shell.oeffne('acrobat', { beleg: e.ref.beleg });
    if (e.ref.xl) return this.shell.oeffne('excel', { id: e.ref.xl });
  }
}
