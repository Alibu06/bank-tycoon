// IONOS MyWebsite Creator: Baukasten für www.mkb.de. Seiten und Abschnitte selbst zusammenstellen, Texte schreiben, veröffentlichen.
// Fehler zeigt der Editor nicht an (außer dem SEO-Check) – sie fallen erst auf, wenn die Seite online ist.
import { App, api, esc } from '../../lib.js';
import { seiteHtml, BILD, BILDER, I, ic } from '../../mkbseite.js';

const kopie = x => JSON.parse(JSON.stringify(x));
const VORLAGE = {
  hero: { bild: 'filiale', hinweis: '', titel: 'Neue Überschrift', gold: '', text: '', knopf: '', ziel: '', knopf2: '', ziel2: '' },
  vorteile: { i1: 'schild', t1: '', p1: '', i2: 'haende', t2: '', p2: '', i3: 'blitz', t3: '', p3: '' },
  text: { titel: '', text: '' },
  produkte: { titel: 'Unsere Produkte', auswahl: [], zins: 'bankos', manuell: {}, hervor: '' },
  rechner: { titel: 'Kreditrechner', produkt: 'raten', beispiel: '' },
  oeffnung: { zeiten: '' }, kontakt: { adresse: '', tel: '', mail: '' }, termin: { titel: 'Termin vereinbaren', themen: 'Girokonto, Sparen, Kredit, Baufinanzierung' },
  filialen: { titel: 'Unsere Filialen' }, zitat: { text: '', name: '' }, preise: { stand: '', hinweis: '' },
  impressum: { firma: '', anschrift: '', vertreten: '', aufsichtsrat: '', register: '', ustid: '', aufsicht: '', kontakt: '' },
  datenschutz: { verantwortlich: '', dsb: '', text: '' },
};
// Skizzen für die Abschnitts-Vorschaubilder
const TV = {
  hero: '<i class="d" style="flex:1"></i><i class="l" style="width:55%"></i>',
  vorteile: '<div class="c3"><i></i><i></i><i></i></div><i class="l" style="width:70%"></i>',
  text: '<i class="t" style="width:40%"></i><i></i><i></i><i style="width:75%"></i>',
  produkte: '<i class="t" style="width:45%"></i><div class="c3"><i></i><i class="hi"></i><i></i></div>',
  rechner: '<i class="t" style="width:40%"></i><div class="row" style="flex:1"><div style="flex:1.2;display:flex;flex-direction:column;gap:5px"><i></i><i class="st"></i><i></i><i class="st" style="width:70%"></i></div><i class="q" style="height:100%"></i></div>',
  oeffnung: '<div class="c3"><i></i><i></i></div>',
  kontakt: '<div class="c3"><i></i><i></i></div><i class="l" style="width:50%"></i>',
  termin: '<i class="t" style="width:45%"></i><div class="row"><i class="in"></i><i class="in s"></i><i class="in s"></i><i class="bt"></i></div>',
  filialen: '<i class="t" style="width:40%"></i><i class="map"></i>',
  zitat: '<i class="d" style="flex:1;opacity:.9"></i><i class="st" style="width:30%;margin:0 auto"></i>',
  preise: '<i class="t" style="width:50%"></i><i class="tb"></i>',
  impressum: '<i class="t" style="width:35%"></i><div class="row"><i style="width:30%"></i><i style="flex:1"></i></div><div class="row"><i style="width:30%"></i><i style="flex:1"></i></div><div class="row"><i style="width:30%"></i><i style="flex:1"></i></div>',
  datenschutz: '<i class="t" style="width:50%"></i><i></i><i></i><i></i><i style="width:60%"></i>',
};
const GRUPPEN = { alle: ['Alle', null], einstieg: ['Einstieg', ['hero', 'vorteile', 'zitat', 'text']], bank: ['Bank', ['produkte', 'rechner', 'termin', 'filialen', 'preise']], info: ['Kontakt', ['kontakt', 'oeffnung', 'text']], recht: ['Rechtliches', ['impressum', 'datenschutz']] };
const ICONWAHL = ['schild', 'haende', 'blitz', 'lock', 'haus', 'euro', 'karte', 'uhr', 'person', 'pin', 'phone', 'cal'];
const RI = {
  seiten: '<path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20z"/><path d="M14 3.5v4h4"/>',
  abschnitte: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><path d="M16.5 13.5v6M13.5 16.5h6"/>',
  seo: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>',
  statistik: '<path d="M4 20h16"/><path d="M7 16v-5M11 16V7M15 16v-7M19 16v-3"/>',
  einst: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
  desktop: '<rect x="3" y="4.5" width="18" height="12" rx="1.5"/><path d="M9 20h6M12 16.5V20"/>',
  mobil: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>',
  auge: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  zu: '<path d="M6 6l12 12M18 6L6 18"/>',
  warn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4.5M12 17.5h.01"/>',
  ok: '<circle cx="12" cy="12" r="8.5"/><path d="M8 12.5l2.8 2.8L16 10"/>',
  muell: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  haus: I.haus,
};
const ri = (k, s = 20, w = 1.6) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${RI[k] || I[k] || ''}</svg>`;
const de = n => Number(n || 0).toLocaleString('de-DE');

export default class Cms extends App {
  constructor(shell) { super(shell); this.seite = 'start'; this.sel = null; this.geraet = 'desktop'; this.rail = 'abschnitte'; this.gruppe = 'alle'; this.rtab = 'abschnitt'; this.zoom = null; this.vorschau = false; }
  sigKey() { return 'cms'; }
  url() { return 'mywebsite.ionos.de/editor/mkb.de/' + (this.rail === 'statistik' ? 'statistik' : this.seite); }
  async aktualisieren() { this.d = await api.get('/api/digital'); if (!this.e || !this.dirty) this.e = kopie(this.d.web.entwurf); if (!this.e.seiten.some(s => s.id === this.seite)) this.seite = this.e.seiten[0].id; this.render(); }
  async speichern() { this.dirty = true; const r = await api.aktion('digital', { op: 'web_speichern', entwurf: this.e }); this.dirty = false; if (r && r.fehler) this.shell.hinweis(r.fehler); this.d = await api.get('/api/digital'); this.render(); }
  get bs() { return this.d.web.bs; }
  get s() { return this.e.seiten.find(x => x.id === this.seite) || this.e.seiten[0]; }
  blockSuche(id) { for (const s of this.e.seiten) { const i = s.bloecke.findIndex(b => b.id === id); if (i >= 0) return { s, i, b: s.bloecke[i] }; } return null; }

  // ------------------------------------------------------------------ Gerüst
  render() {
    const w = this.d.web;
    const status = !w.live ? '<b>Noch nicht veröffentlicht</b>' : w.geaendert ? `<b>Nicht veröffentlichte Änderungen</b> · online: Version ${w.version}` : `Alles veröffentlicht · Version ${w.version} seit ${esc(w.liveSeit || '')}`;
    const kopf = `<div class="bk-hd"><img src="img/logos/ionos.png" alt="IONOS"><span class="bk-hp">MyWebsite Creator</span><span class="bk-sep"></span>
      <span class="bk-site">${ri('seiten', 15)}<select data-pgsel="1">${this.e.seiten.map(x => `<option value="${x.id}" ${x.id === this.seite ? 'selected' : ''}>${esc(x.titel)}</option>`).join('')}</select></span>
      <span class="bk-sv">${status}</span>
      <div class="bk-dev"><i class="${this.geraet === 'desktop' ? 'on' : ''}" data-a="geraet" data-v="desktop" title="Desktop">${ri('desktop', 17)}</i><i class="${this.geraet === 'mobil' ? 'on' : ''}" data-a="geraet" data-v="mobil" title="Smartphone">${ri('mobil', 17)}</i></div>
      ${w.live && w.geaendert ? '<span class="bk-b" data-a="verwerfen">Verwerfen</span>' : ''}<span class="bk-b ${this.vorschau ? 'on' : ''}" data-a="vorschau">${ri('auge', 16)} Vorschau</span><span class="bk-b p ${w.geaendert || !w.live ? '' : 'dis'}" data-a="veroeffentlichen">Veröffentlichen</span><span class="bk-av" title="Aleksandar Milovanovic">AM</span></div>`;
    if (this.vorschau) {
      return this.zeichne(`<div class="bk">${kopf}<div class="bk-body"><div class="bk-can"><div class="bk-cbar"><span>Vorschau · <b>${esc(this.s.titel)}</b> – so sehen Besucher die Seite nach dem Veröffentlichen</span><span class="bk-b" data-a="vorschau">Zurück zum Bearbeiten</span></div><div class="bk-scroll" data-s="c">${seiteHtml(this.d, this.e, this.seite, { mobil: this.geraet === 'mobil' })}</div></div></div></div>`), this.zoomen();
    }
    const rail = [['seiten', 'Seiten'], ['abschnitte', 'Abschnitte'], ['seo', 'SEO'], ['statistik', 'Statistik'], ['einst', 'Einstel­lungen']].map(([k, t]) => `<div class="${this.rail === k ? 'on' : ''}" data-a="rail" data-v="${k}">${ri(k, 21)}<span>${t}</span></div>`).join('');
    const fly = this.rail && this.rail !== 'statistik' ? `<div class="bk-fly" data-s="f">${this['fly_' + this.rail]()}</div>` : '';
    const can = this.rail === 'statistik' ? this.statsHtml() : this.canvasHtml();
    this.zeichne(`<div class="bk">${kopf}<div class="bk-body"><div class="bk-rail">${rail}<div class="bk-rsp"></div><div data-a="hilfe" title="Hilfe">${ri('info', 20)}<span>Hilfe</span></div></div>${fly}${can}<div class="bk-rp" data-s="r">${this.rechtsHtml()}</div></div></div>`);
    this.zoomen();
  }
  zoomen() {
    const mw = this.el.querySelector('.bk-scroll .mw'); const sc = this.el.querySelector('.bk-scroll'); if (!mw || !sc) return;
    if (this.geraet === 'mobil') { mw.style.setProperty('--z', this.zoom || 1); return; }
    const fit = Math.max(0.4, Math.min(1, (sc.clientWidth - 40) / 1160)); const z = this.zoom || fit; mw.style.setProperty('--z', z);
    const zl = this.el.querySelector('.bk-zoom b'); if (zl) zl.textContent = Math.round(z * 100) + ' %';
  }
  canvasHtml() {
    const sel = this.sel && this.blockSuche(this.sel);
    return `<div class="bk-can"><div class="bk-cbar"><span>${ri('haus', 14)} mkb.de › <b>${esc(this.s.titel)}</b>${sel ? ` › ${esc(this.bs[sel.b.typ].name)}` : ''}</span><span class="bk-zoom"><span data-a="zoom" data-v="-">−</span><b>100 %</b><span data-a="zoom" data-v="+">+</span><span data-a="zoom" data-v="0" title="Einpassen">⤢</span></span></div>
      <div class="bk-scroll" data-s="c">${seiteHtml(this.d, this.e, this.seite, { edit: true, sel: this.sel, bs: this.bs, mobil: this.geraet === 'mobil' })}</div>
      <div class="bk-plus" data-a="rail" data-v="abschnitte">${ri('plus', 15, 2.2)} Abschnitt einfügen</div></div>`;
  }

  // ------------------------------------------------------------------ Seitenleisten
  fly_seiten() {
    const recht = s => s.bloecke.some(b => b.typ === 'impressum' || b.typ === 'datenschutz');
    const zeile = x => `<div class="bk-pg ${x.id === this.seite ? 'on' : ''}" data-a="seite" data-v="${x.id}">${ri(x.id === 'start' ? 'haus' : 'seiten', 16)}<span>${esc(x.titel)}</span><small>${x.bloecke.length}</small></div>`;
    return `<div class="bk-ft">Seiten</div><div class="bk-fh">Hauptmenü</div>${this.e.seiten.filter(x => !recht(x)).map(zeile).join('')}<div class="bk-fh">Fußzeile</div>${this.e.seiten.filter(recht).map(zeile).join('') || '<div class="bk-mu" style="padding:4px 8px">Seiten mit Impressum oder Datenschutzerklärung erscheinen automatisch hier.</div>'}
      <div class="bk-add" data-a="seiteNeu">${ri('plus', 15, 2.2)} Seite hinzufügen</div>`;
  }
  fly_abschnitte() {
    const g = GRUPPEN[this.gruppe][1]; const liste = Object.entries(this.bs).filter(([k]) => !g || g.includes(k));
    const sel = this.sel && this.blockSuche(this.sel);
    return `<div class="bk-ft">Abschnitt hinzufügen</div><div class="bk-chips">${Object.entries(GRUPPEN).map(([k, [t]]) => `<span class="${this.gruppe === k ? 'on' : ''}" data-a="gruppe" data-v="${k}">${t}</span>`).join('')}</div>
      <div class="bk-grid">${liste.map(([k, b]) => `<div class="bk-th" data-a="neu" data-v="${k}"><div class="bk-tv">${TV[k] || ''}</div><b>${esc(b.name)}</b></div>`).join('')}</div>
      <p class="bk-mu" style="padding:12px 0 0">Ein Klick fügt den Abschnitt ${sel && sel.s === this.s ? 'unter dem markierten Abschnitt' : 'am Ende der Seite'} ein.</p>`;
  }
  fly_seo() {
    const s = this.d.web.seo;
    return `<div class="bk-ft">Suchmaschinen (SEO)</div><div class="bk-f" style="padding:4px 0"><label>Seitentitel (Title-Tag)</label><input data-seo="titel" value="${esc(this.e.seo.titel)}" placeholder="z. B. Ihre Bank in Siegburg | MKB"></div>
      <div class="bk-f" style="padding:8px 0"><label>Beschreibung (Meta Description)</label><textarea data-seo="beschreibung" rows="4" placeholder="Wofür steht die MKB? Was finden Besucher hier?">${esc(this.e.seo.beschreibung)}</textarea></div>
      <div class="bk-fh">So erscheint mkb.de bei Google</div>${this.snippet()}
      <div class="bk-fh">Ergebnis</div><div class="bk-score" style="padding:0"><b>${s.score}</b><small>von 100 Punkten</small></div><p class="bk-mu" style="padding:0">Die einzelnen Punkte stehen rechts unter „Seitencheck“.</p>`;
  }
  fly_einst() {
    const w = this.d.web;
    return `<div class="bk-ft">Einstellungen</div><div class="bk-f" style="padding:4px 0"><label>Besucherstatistik</label><select data-ein="analytics">${Object.entries(w.analytics).map(([k, t]) => `<option value="${k}" ${this.e.analytics === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
      <div class="bk-f" style="padding:8px 0"><label>Cookie-Hinweis</label><select data-ein="cookie">${Object.entries(w.cookie).map(([k, t]) => `<option value="${k}" ${this.e.cookie === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
      <div class="bk-fh">Paket</div><table class="bk-t"><tr><td>Domain</td><td class="r">mkb.de</td></tr><tr><td>SSL-Zertifikat</td><td class="r">aktiv</td></tr><tr><td>Tarif</td><td class="r">MyWebsite Now Plus</td></tr><tr><td>Preis</td><td class="r">18,99 € / Monat</td></tr></table>
      <p class="bk-mu" style="padding:10px 0 0">Einstellungen gelten wie alles andere erst nach dem Veröffentlichen.</p>`;
  }

  // ------------------------------------------------------------------ rechte Leiste
  rechtsHtml() {
    const s = this.d.web.seo; const offen = s.punkte.filter(p => !p[1]).length;
    const tab = (k, t) => `<span class="${this.rtab === k ? 'on' : ''}" data-a="rtab" data-v="${k}">${t}</span>`;
    const kopf = `<div class="bk-rt">${tab('abschnitt', 'Bearbeiten')}${tab('check', `Seitencheck${offen ? `<em>${offen}</em>` : ''}`)}${tab('stat', 'Statistik')}</div>`;
    if (this.rtab === 'check') return kopf + this.checkHtml();
    if (this.rtab === 'stat') return kopf + this.kurzStatHtml();
    const sel = this.sel && this.blockSuche(this.sel);
    if (!sel) {
      const p = this.s;
      return kopf + `<div class="bk-rh"><b>Seite „${esc(p.titel)}“</b></div><div class="bk-f"><label>Name im Menü</label><input data-sf="titel" value="${esc(p.titel)}"></div><div class="bk-f"><label>Adresse</label><input value="www.mkb.de/${esc(p.id === 'start' ? '' : p.id)}" disabled style="background:#f4f6fa;color:#6b7891"></div>
        ${p.id !== 'start' ? `<div class="bk-del" data-a="seiteWeg">${ri('muell', 16, 1.8)} Seite löschen</div>` : ''}<div class="bk-h">Tipp</div><p class="bk-mu">Klicken Sie in der Seite auf einen Abschnitt, um Texte, Bilder und Inhalte zu bearbeiten. Neue Abschnitte fügen Sie links unter „Abschnitte“ ein.</p>`;
    }
    const def = this.bs[sel.b.typ];
    return kopf + `<div class="bk-rh"><b>${esc(def.name)}</b><i data-a="abwahl" title="Schließen">${ri('zu', 16, 2)}</i></div>${def.felder.map(([k, label, typ, opts]) => this.feld(sel.b, k, label, typ, opts)).join('')}
      <div class="bk-h">Anordnung</div><div style="display:flex;gap:6px;padding:0 14px"><span class="bk-b" data-a="hoch" data-v="${sel.b.id}">Nach oben</span><span class="bk-b" data-a="runter" data-v="${sel.b.id}">Nach unten</span></div>
      <div class="bk-del" data-a="weg" data-v="${sel.b.id}">${ri('muell', 16, 1.8)} Abschnitt entfernen</div>`;
  }
  feld(b, k, label, typ, opts) {
    const v = b[k] ?? '';
    const lab = `<label>${esc(label)}</label>`;
    if (typ === 'bild') return `<div class="bk-f"><span class="lb">${esc(label)}</span><div class="bk-imgs">${BILDER.map(([id, t]) => `<div class="${(v || 'vorlage') === id ? 'on' : ''}" data-a="bild" data-v="${id}" title="${esc(t)}">${BILD[id]()}</div>`).join('')}</div></div>`;
    if (typ === 'icon') return `<div class="bk-f"><span class="lb">${esc(label)}</span><div class="bk-ics">${ICONWAHL.map(x => `<i class="${(v || ['schild', 'haende', 'blitz'][Number(k.slice(1)) - 1]) === x ? 'on' : ''}" data-a="icon" data-v="${k}:${x}">${ic(x, 18, 1.7)}</i>`).join('')}</div></div>`;
    if (typ === 'area') return `<div class="bk-f">${lab}<textarea data-f="${k}" rows="${k === 'text' || k === 'beispiel' ? 5 : 3}">${esc(v)}</textarea></div>`;
    if (typ === 'select') return `<div class="bk-f">${lab}<select data-f="${k}">${opts.map(o => { const [w, t] = o.split(':'); return `<option value="${w}" ${String(v) === w ? 'selected' : ''}>${esc(t)}</option>`; }).join('')}</select></div>`;
    if (typ === 'seite') return `<div class="bk-f">${lab}<select data-f="${k}"><option value="">— kein Link —</option>${this.e.seiten.map(s => `<option value="${s.id}" ${v === s.id ? 'selected' : ''}>${esc(s.titel)}</option>`).join('')}</select></div>`;
    if (typ === 'produkte') return `<div class="bk-f"><span class="lb">${esc(label)}</span>${Object.entries(this.d.produkte).map(([pid, p]) => `<label class="bk-cb"><input type="checkbox" data-prod="${pid}" ${(b.auswahl || []).includes(pid) ? 'checked' : ''}> ${esc(p.name)}</label>`).join('')}</div>`;
    if (typ === 'zins') return b.zins === 'manuell' ? `<div class="bk-f"><span class="lb">${esc(label)}</span>${(b.auswahl || []).filter(p => p !== 'giro').map(pid => `<label class="bk-zr">${esc(this.d.produkte[pid].name)}<input data-zins="${pid}" value="${esc((b.manuell || {})[pid] ?? '')}" placeholder="z. B. 1,75"></label>`).join('') || '<span class="bk-mu" style="padding:0">Erst Produkte auswählen.</span>'}</div>` : '';
    if (typ === 'hervor') return `<div class="bk-f">${lab}<select data-f="${k}"><option value="">— keins —</option>${(b.auswahl || []).map(pid => `<option value="${pid}" ${v === pid ? 'selected' : ''}>${esc(this.d.produkte[pid].name)}</option>`).join('')}</select></div>`;
    return `<div class="bk-f">${lab}<input data-f="${k}" value="${esc(v)}"></div>`;
  }
  checkHtml() {
    const s = this.d.web.seo;
    return `<div class="bk-score"><b>${s.score}</b><small>/ 100 · SEO-Check des Entwurfs</small></div>${s.punkte.map(p => `<div class="bk-w ${p[1] ? 'g' : 'o'}">${ri(p[1] ? 'ok' : 'warn', 17, 1.8)}<div><b>${esc(p[0])}</b>${p[1] ? '' : esc(p[2])}</div></div>`).join('')}
      <p class="bk-mu" style="padding-top:8px">Der Check prüft nur die Auffindbarkeit bei Google – nicht, ob Ihre Angaben rechtlich vollständig oder richtig sind.</p>`;
  }
  kurzStatHtml() {
    const w = this.d.web; if (!w.live) return '<p class="bk-mu" style="padding-top:14px">Statistiken gibt es, sobald die Website veröffentlicht ist.</p>';
    const st = w.stats.slice(-7), vor = w.stats.slice(-14, -7); const sum = (a, k) => a.reduce((t, x) => t + (x[k] || 0), 0);
    const diff = (a, b) => b ? Math.round((a - b) / b * 100) : null; const db = diff(sum(st, 'b'), sum(vor, 'b'));
    const max = Math.max(5, ...st.map(x => x.b)); const pts = st.map((x, i) => `${(i / Math.max(1, st.length - 1) * 268 + 2).toFixed(1)},${(56 - x.b / max * 50).toFixed(1)}`).join(' ');
    return `<div class="bk-rh"><b>Letzte 7 Tage</b></div><div class="bk-k"><div><span>Besucher</span><b>${de(sum(st, 'b'))}</b>${db != null ? `<small class="${db < 0 ? 'neg' : ''}">${db >= 0 ? '+' : ''}${db} %</small>` : ''}</div><div><span>Termin­anfragen</span><b>${sum(st, 't')}</b></div></div>
      <svg class="bk-sp" viewBox="0 0 272 60"><polyline points="${pts}" fill="none" stroke="#0a73eb" stroke-width="2"/><polyline points="2,58 ${pts} 270,58" fill="#0a73eb" opacity=".08"/></svg>
      <div class="bk-add" data-a="rail" data-v="statistik" style="padding:10px 14px">Ausführliche Statistik ${ic('pfeil', 15, 2)}</div>`;
  }
  snippet() { const t = this.e.seo.titel || 'mkb.de'; const b = this.e.seo.beschreibung || 'Keine Beschreibung – Google wählt selbst einen Textausschnitt aus Ihrer Seite.'; return `<div class="bk-snip" style="margin:4px 0"><small>www.mkb.de</small><div class="t">${esc(t.length > 62 ? t.slice(0, 60) + ' …' : t)}</div><div class="d">${esc(b.length > 158 ? b.slice(0, 155) + ' …' : b)}</div></div>`; }
  statsHtml() {
    const w = this.d.web; const st = w.stats; const an = (w.live || this.e).analytics;
    if (!w.live) return '<div class="bk-can"><div class="bk-stats"><h2>Statistik</h2><p class="bk-mu" style="padding:0">Ihre Website ist noch nicht veröffentlicht.</p></div></div>';
    if (!st.length) return '<div class="bk-can"><div class="bk-stats"><h2>Statistik</h2><p class="bk-mu" style="padding:0">Die Website ist online. Die ersten Besucherzahlen erscheinen nach dem ersten vollen Tag.</p></div></div>';
    const max = Math.max(10, ...st.map(x => x.b)); const sum = k => st.reduce((t, x) => t + (x[k] || 0), 0); const W0 = 900, H0 = 180, bw = W0 / Math.max(1, st.length);
    const ach = [0, .5, 1].map(f => `<line x1="0" x2="${W0}" y1="${H0 - 20 - f * (H0 - 40)}" y2="${H0 - 20 - f * (H0 - 40)}" stroke="#eef1f5"/><text x="4" y="${H0 - 24 - f * (H0 - 40)}" font-size="10" fill="#8a94a6">${Math.round(max * f)}</text>`).join('');
    const bars = `<svg viewBox="0 0 ${W0} ${H0}" class="bk-chart" preserveAspectRatio="none">${ach}${st.map((x, i) => `<rect x="${i * bw + bw * .18}" y="${H0 - 20 - x.b / max * (H0 - 40)}" width="${bw * .64}" height="${x.b / max * (H0 - 40)}" rx="2" fill="#0a73eb"><title>${x.d}: ${x.b} Besucher</title></rect>${i % 5 === 0 ? `<text x="${i * bw + bw / 2}" y="${H0 - 5}" font-size="10" fill="#8a94a6" text-anchor="middle">${x.d.slice(8, 10)}.${x.d.slice(5, 7)}.</text>` : ''}`).join('')}</svg>`;
    const det = an === 'aus' ? '<div class="bk-cols"><div><h3>Herkunft und Seiten</h3><p class="bk-mu" style="padding:0">Herkunft, Seitenaufrufe und Absprungrate sehen Sie, wenn Sie unter „Einstellungen“ eine Besucherstatistik aktivieren.</p></div></div>' : (() => {
      const q = { google: 0, direkt: 0, vergleich: 0, anzeige: 0 }; const se = {}; for (const x of st) { for (const k in x.q) q[k] += x.q[k]; for (const k in x.s) se[k] = (se[k] || 0) + x.s[k]; }
      const qt = { google: 'Google-Suche', direkt: 'Direkt / Lesezeichen', vergleich: 'zinsvergleich.de', anzeige: 'Anzeigen' }; const qs = Object.values(q).reduce((a, b) => a + b, 0) || 1;
      const abs = Math.round(st.reduce((t, x) => t + x.abs, 0) / Math.max(1, st.length));
      return `<div class="bk-cols"><div><h3>Herkunft</h3>${Object.entries(q).map(([k, v]) => `<div class="bk-bar"><span>${qt[k]}</span><b>${de(v)}</b><i><u style="width:${(v / qs * 100).toFixed(1)}%"></u></i></div>`).join('')}</div><div><h3>Seiten</h3><table class="bk-t">${Object.entries(se).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<tr><td>/${esc(k === 'start' ? '' : k)}</td><td class="r">${de(v)}</td></tr>`).join('')}</table></div><div style="flex:.6"><h3>Absprungrate</h3><div style="font-size:30px;font-weight:700;color:#0b2a63">${abs} %</div><p class="bk-mu" style="padding:0">Anteil der Besuche, die nach einer Seite enden.</p></div></div>`;
    })();
    return `<div class="bk-can"><div class="bk-stats" data-s="c"><h2>Besucher der letzten ${st.length} Tage</h2><div class="bk-sk"><div><b>${de(sum('b'))}</b><small>Besucher</small></div><div><b>${de(Math.round(sum('b') / Math.max(1, st.length)))}</b><small>pro Tag</small></div><div><b>${de(sum('t'))}</b><small>Terminanfragen</small></div><div><b>${this.d.web.seo.score}</b><small>SEO-Punkte (Entwurf)</small></div></div>${bars}${det}</div></div>`;
  }

  // ------------------------------------------------------------------ Eingaben
  aenderung(e) {
    const t = e.target;
    if (t.dataset.pgsel) { this.seite = t.value; this.sel = null; this.render(); this.edge && this.edge.leiste(); return; }
    if (t.dataset.sf) { const s = this.s; s.titel = t.value.trim() || s.titel; return this.speichern(); }
    if (t.dataset.seo) { this.e.seo[t.dataset.seo] = t.value; return this.speichern(); }
    if (t.dataset.ein) { this.e[t.dataset.ein] = t.value; return this.speichern(); }
    const sel = this.sel && this.blockSuche(this.sel); if (!sel) return;
    if (t.dataset.f) sel.b[t.dataset.f] = t.value;
    else if (t.dataset.prod) { const a = new Set(sel.b.auswahl || []); t.checked ? a.add(t.dataset.prod) : a.delete(t.dataset.prod); sel.b.auswahl = Object.keys(this.d.produkte).filter(p => a.has(p)); if (sel.b.hervor && !a.has(sel.b.hervor)) sel.b.hervor = ''; }
    else if (t.dataset.zins) { sel.b.manuell = { ...(sel.b.manuell || {}), [t.dataset.zins]: t.value.trim() }; }
    else return;
    this.speichern();
  }
  eingabe(e) { if (e.target.dataset.seo) { this.e.seo[e.target.dataset.seo] = e.target.value; const v = this.el.querySelector('.bk-snip'); if (v) v.outerHTML = this.snippet(); } }

  a_rail(v) { this.rail = this.rail === v && v !== 'statistik' ? null : v; if (v === 'seo') this.rtab = 'check'; this.render(); this.edge && this.edge.leiste(); }
  a_gruppe(v) { this.gruppe = v; this.render(); }
  a_rtab(v) { this.rtab = v; this.render(); }
  a_geraet(v) { this.geraet = v; this.zoom = null; this.render(); }
  a_vorschau() { this.vorschau = !this.vorschau; this.render(); }
  a_zoom(v) { const sc = this.el.querySelector('.bk-scroll .mw'); const cur = Number(sc && getComputedStyle(sc).getPropertyValue('--z')) || 0.76; this.zoom = v === '0' ? null : Math.max(0.4, Math.min(1.2, cur + (v === '+' ? 0.1 : -0.1))); this.zoomen(); }
  a_hilfe() { this.shell.dialog({ titel: 'Hilfe · MyWebsite Creator', html: '<p>Links wählen Sie Seiten und fügen Abschnitte ein. Ein Klick auf einen Abschnitt in der Seite öffnet rechts seine Inhalte.</p><p>Alles wird automatisch gespeichert, ist aber erst nach <b>Veröffentlichen</b> unter www.mkb.de zu sehen.</p>', knoepfe: [['OK', 'pri']] }); }
  a_seite(v) { this.seite = v; this.sel = null; this.render(); this.edge && this.edge.leiste(); }
  a_abwahl() { this.sel = null; this.render(); }
  a_blk(v) { this.sel = v; this.rtab = 'abschnitt'; this.render(); }
  a_bild(v) { const x = this.sel && this.blockSuche(this.sel); if (x) { x.b.bild = v; this.speichern(); } }
  a_icon(v) { const x = this.sel && this.blockSuche(this.sel); const [k, i] = v.split(':'); if (x) { x.b[k] = i; this.speichern(); } }
  a_hoch(v) { const x = this.blockSuche(v); if (x && x.i > 0) { x.s.bloecke.splice(x.i - 1, 0, x.s.bloecke.splice(x.i, 1)[0]); this.speichern(); } }
  a_runter(v) { const x = this.blockSuche(v); if (x && x.i < x.s.bloecke.length - 1) { x.s.bloecke.splice(x.i + 1, 0, x.s.bloecke.splice(x.i, 1)[0]); this.speichern(); } }
  a_weg(v) { const x = this.blockSuche(v); if (!x) return; x.s.bloecke.splice(x.i, 1); this.sel = null; this.speichern(); }
  a_neu(typ) {
    const s = this.s; const b = { id: 'w' + Date.now().toString(36) + Math.floor(Math.random() * 1e4), typ, ...kopie(VORLAGE[typ] || {}) };
    const x = this.sel && this.blockSuche(this.sel); if (x && x.s === s) s.bloecke.splice(x.i + 1, 0, b); else s.bloecke.push(b);
    this.sel = b.id; this.rtab = 'abschnitt'; this.speichern();
  }
  async a_seiteNeu() {
    const r = await this.shell.dialog({ titel: 'Seite hinzufügen', html: '<label>Name der Seite<input name="t" placeholder="z. B. Produkte, Über uns, Datenschutz"></label>', knoepfe: [['Hinzufügen', 'pri'], ['Abbrechen']] });
    if (r.knopf !== 0 || !String(r.werte.t || '').trim()) return; const t = r.werte.t.trim();
    let id = t.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'seite'; while (this.e.seiten.some(s => s.id === id)) id += '-2';
    this.e.seiten.push({ id, titel: t, bloecke: [] }); this.seite = id; this.sel = null; this.rail = 'abschnitte'; this.speichern();
  }
  async a_seiteWeg() {
    const s = this.s; const r = await this.shell.dialog({ titel: 'Seite löschen', html: `<p>„${esc(s.titel)}“ mit allen Abschnitten löschen?</p>`, knoepfe: [['Löschen', 'pri'], ['Abbrechen']] }); if (r.knopf !== 0) return;
    this.e.seiten = this.e.seiten.filter(x => x !== s); this.seite = this.e.seiten[0].id; this.speichern();
  }
  async a_veroeffentlichen() {
    const r = await this.shell.dialog({ titel: 'Website veröffentlichen', html: `<p>Der aktuelle Stand wird sofort unter <b>www.mkb.de</b> sichtbar – für alle Besucherinnen und Besucher.</p>`, knoepfe: [['Jetzt veröffentlichen', 'pri'], ['Abbrechen']] }); if (r.knopf !== 0) return;
    const x = await this.aktion('digital', { op: 'web_veroeffentlichen' }); if (x && x.text) this.shell.hinweis(x.text); await this.aktualisieren();
  }
  async a_verwerfen() { const r = await this.shell.dialog({ titel: 'Änderungen verwerfen', html: '<p>Den Entwurf auf den veröffentlichten Stand zurücksetzen?</p>', knoepfe: [['Verwerfen', 'pri'], ['Abbrechen']] }); if (r.knopf !== 0) return; await this.aktion('digital', { op: 'web_verwerfen' }); this.e = null; this.sel = null; await this.aktualisieren(); }
}
