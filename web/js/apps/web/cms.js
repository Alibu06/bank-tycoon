// IONOS MyWebsite: Baukasten für www.mkb.de. Seiten und Bausteine selbst zusammenstellen, Texte schreiben, veröffentlichen.
import { App, api, esc } from '../../lib.js';
import { seiteHtml } from '../../mkbseite.js';

const kopie = x => JSON.parse(JSON.stringify(x));
const VORLAGE = {
  hero: { titel: 'Neue Überschrift', text: '', bild: 'filiale', knopf: '', ziel: '' },
  vorteile: { t1: '', p1: '', t2: '', p2: '', t3: '', p3: '' },
  text: { titel: '', text: '' },
  produkte: { titel: 'Unsere Produkte', auswahl: [], zins: 'bankos', manuell: {} },
  rechner: { titel: 'Kreditrechner', produkt: 'raten', beispiel: '' },
  oeffnung: { zeiten: '' }, kontakt: { adresse: '', tel: '', mail: '' }, termin: { titel: 'Termin vereinbaren', themen: 'Girokonto, Sparen, Kredit, Baufinanzierung' },
  filialen: { titel: 'Unsere Filialen' }, zitat: { text: '', name: '' }, preise: { stand: '', hinweis: '' },
  impressum: { firma: '', anschrift: '', vertreten: '', aufsichtsrat: '', register: '', ustid: '', aufsicht: '', kontakt: '' },
  datenschutz: { verantwortlich: '', dsb: '', text: '' },
};

export default class Cms extends App {
  constructor(shell) { super(shell); this.seite = 'start'; this.sel = null; this.modus = 'editor'; this.geraet = 'desktop'; }
  sigKey() { return 'cms'; }
  url() { return 'mywebsite.ionos.de/editor/mkb.de/' + (this.modus === 'editor' ? this.seite : this.modus); }
  async aktualisieren() { this.d = await api.get('/api/digital'); if (!this.e || !this.dirty) this.e = kopie(this.d.web.entwurf); if (!this.e.seiten.some(s => s.id === this.seite)) this.seite = this.e.seiten[0].id; this.render(); }
  async speichern() { this.dirty = true; const r = await api.aktion('digital', { op: 'web_speichern', entwurf: this.e }); this.dirty = false; if (r && r.fehler) this.shell.hinweis(r.fehler); this.d = await api.get('/api/digital'); this.render(); }
  get bs() { return this.d.web.bs; }
  blockSuche(id) { for (const s of this.e.seiten) { const i = s.bloecke.findIndex(b => b.id === id); if (i >= 0) return { s, i, b: s.bloecke[i] }; } return null; }

  render() {
    const w = this.d.web; const tab = (k, t) => `<span class="ion-tab ${this.modus === k ? 'on' : ''}" data-a="modus" data-v="${k}">${t}</span>`;
    const status = w.live ? `${w.geaendert ? '<b style="color:#b45309">Nicht veröffentlichte Änderungen</b> · ' : ''}Online seit ${esc(w.liveSeit || '')} (Version ${w.version})` : '<b style="color:#b45309">Noch nicht veröffentlicht</b> · mkb.de zeigt eine Platzhalterseite';
    let inhalt = '';
    if (this.modus === 'editor') inhalt = this.editorHtml();
    if (this.modus === 'seo') inhalt = this.seoHtml();
    if (this.modus === 'stats') inhalt = this.statsHtml();
    if (this.modus === 'einst') inhalt = this.einstHtml();
    this.zeichne(`<div class="ion"><div class="ion-kopf"><img src="img/logos/ionos.png" alt="IONOS"><span class="ion-dom">mkb.de</span>${tab('editor', 'Seiten bearbeiten')}${tab('seo', 'SEO')}${tab('stats', 'Statistik')}${tab('einst', 'Einstellungen')}
      <span class="ion-st">${status}</span>${this.modus === 'editor' ? `<span class="ion-sw"><span class="${this.geraet === 'desktop' ? 'on' : ''}" data-a="geraet" data-v="desktop">🖥</span><span class="${this.geraet === 'mobil' ? 'on' : ''}" data-a="geraet" data-v="mobil">📱</span></span>` : ''}
      ${w.geaendert && w.live ? '<span class="ion-b" data-a="verwerfen">Änderungen verwerfen</span>' : ''}<span class="ion-b pri ${w.geaendert || !w.live ? '' : 'dis'}" data-a="veroeffentlichen">Veröffentlichen</span></div>${inhalt}</div>`);
  }

  editorHtml() {
    const s = this.e.seiten.find(x => x.id === this.seite); const sel = this.sel && this.blockSuche(this.sel);
    const links = `<div class="ion-l" data-s="l"><h4>Seiten</h4>${this.e.seiten.map(x => `<div class="ion-pg ${x.id === this.seite ? 'on' : ''}" data-a="seite" data-v="${x.id}">📄 ${esc(x.titel)}</div>`).join('')}<div class="ion-add" data-a="seiteNeu">＋ Seite hinzufügen</div>
      <h4>Bausteine</h4><div class="ion-bs">${Object.entries(this.bs).map(([k, b]) => `<span data-a="neu" data-v="${k}">${esc(b.name)}</span>`).join('')}</div><p class="ion-mu">Klick fügt den Baustein ${sel ? 'unter dem markierten' : 'am Ende der Seite'} ein.</p></div>`;
    const mitte = `<div class="ion-m" data-s="m"><div class="ion-frame ${this.geraet}">${seiteHtml(this.d, this.e, this.seite, { edit: true, sel: this.sel, bs: this.bs, mobil: this.geraet === 'mobil' })}</div></div>`;
    let rechts;
    if (sel) {
      const def = this.bs[sel.b.typ];
      rechts = `<h4>${esc(def.name)}</h4>${def.felder.map(([k, label, typ, opts]) => this.feld(sel.b, k, label, typ, opts)).join('')}<div class="ion-hr"></div><span class="ion-b" data-a="weg" data-v="${sel.b.id}">Baustein entfernen</span>`;
    } else rechts = `<h4>Seite „${esc(s.titel)}“</h4><label class="ion-lab">Name im Menü<input data-sf="titel" value="${esc(s.titel)}"></label><p class="ion-mu">Adresse: www.mkb.de/${esc(s.id === 'start' ? '' : s.id)}</p>${s.id !== 'start' ? '<span class="ion-b" data-a="seiteWeg">Seite löschen</span>' : ''}<div class="ion-hr"></div><p class="ion-mu">Klicken Sie in der Vorschau auf einen Baustein, um ihn zu bearbeiten.</p>`;
    return `<div class="ion-body">${links}${mitte}<div class="ion-r" data-s="r">${rechts}</div></div>`;
  }
  feld(b, k, label, typ, opts) {
    const v = b[k] ?? '';
    if (typ === 'area') return `<label class="ion-lab">${esc(label)}<textarea data-f="${k}" rows="5">${esc(v)}</textarea></label>`;
    if (typ === 'select') return `<label class="ion-lab">${esc(label)}<select data-f="${k}">${opts.map(o => { const [w, t] = o.split(':'); return `<option value="${w}" ${String(v) === w ? 'selected' : ''}>${esc(t)}</option>`; }).join('')}</select></label>`;
    if (typ === 'seite') return `<label class="ion-lab">${esc(label)}<select data-f="${k}"><option value="">—</option>${this.e.seiten.map(s => `<option value="${s.id}" ${v === s.id ? 'selected' : ''}>${esc(s.titel)}</option>`).join('')}</select></label>`;
    if (typ === 'produkte') return `<div class="ion-lab">${esc(label)}${Object.entries(this.d.produkte).map(([pid, p]) => `<label class="ion-cb"><input type="checkbox" data-prod="${pid}" ${(b.auswahl || []).includes(pid) ? 'checked' : ''}> ${esc(p.name)}</label>`).join('')}</div>`;
    if (typ === 'zins') return b.zins === 'manuell' ? `<div class="ion-lab">${esc(label)}${(b.auswahl || []).filter(p => p !== 'giro').map(pid => `<label class="ion-zr">${esc(this.d.produkte[pid].name)}<input data-zins="${pid}" value="${esc((b.manuell || {})[pid] ?? '')}" placeholder="z. B. 1,75"></label>`).join('') || '<span class="ion-mu">Erst Produkte auswählen.</span>'}</div>` : '';
    return `<label class="ion-lab">${esc(label)}<input data-f="${k}" value="${esc(v)}"></label>`;
  }
  aenderung(e) {
    const t = e.target;
    if (t.dataset.sf) { const s = this.e.seiten.find(x => x.id === this.seite); s.titel = t.value.trim() || s.titel; return this.speichern(); }
    if (t.dataset.seo) { this.e.seo[t.dataset.seo] = t.value; return this.speichern(); }
    if (t.dataset.ein) { this.e[t.dataset.ein] = t.value; return this.speichern(); }
    const sel = this.sel && this.blockSuche(this.sel); if (!sel) return;
    if (t.dataset.f) sel.b[t.dataset.f] = t.value;
    else if (t.dataset.prod) { const a = new Set(sel.b.auswahl || []); t.checked ? a.add(t.dataset.prod) : a.delete(t.dataset.prod); sel.b.auswahl = Object.keys(this.d.produkte).filter(p => a.has(p)); }
    else if (t.dataset.zins) { sel.b.manuell = { ...(sel.b.manuell || {}), [t.dataset.zins]: t.value.trim() }; }
    else return;
    this.speichern();
  }
  eingabe(e) { if (e.target.dataset.seo) { this.e.seo[e.target.dataset.seo] = e.target.value; const v = this.el.querySelector('.ion-snip'); if (v) v.outerHTML = this.snippet(); } }

  a_modus(v) { this.modus = v; this.sel = null; this.render(); this.edge && this.edge.leiste(); }
  a_geraet(v) { this.geraet = v; this.render(); }
  a_seite(v) { this.seite = v; this.sel = null; this.render(); this.edge && this.edge.leiste(); }
  a_blk(v, el, e) { if (e.target.closest('[data-mkseite]') && !e.target.closest('.mk-edbar')) { /* Links im Editor nicht folgen */ } if (e.target.closest('.mk-edbar i')) return; this.sel = v; this.render(); }
  a_hoch(v) { const x = this.blockSuche(v); if (x && x.i > 0) { x.s.bloecke.splice(x.i - 1, 0, x.s.bloecke.splice(x.i, 1)[0]); this.speichern(); } }
  a_runter(v) { const x = this.blockSuche(v); if (x && x.i < x.s.bloecke.length - 1) { x.s.bloecke.splice(x.i + 1, 0, x.s.bloecke.splice(x.i, 1)[0]); this.speichern(); } }
  a_weg(v) { const x = this.blockSuche(v); if (!x) return; x.s.bloecke.splice(x.i, 1); this.sel = null; this.speichern(); }
  a_neu(typ) {
    const s = this.e.seiten.find(x => x.id === this.seite); const b = { id: 'w' + Date.now().toString(36) + Math.floor(Math.random() * 1e4), typ, ...kopie(VORLAGE[typ] || {}) };
    const x = this.sel && this.blockSuche(this.sel); if (x && x.s === s) s.bloecke.splice(x.i + 1, 0, b); else s.bloecke.push(b);
    this.sel = b.id; this.speichern();
  }
  async a_seiteNeu() {
    const r = await this.shell.dialog({ titel: 'Seite hinzufügen', html: '<label>Name der Seite<input name="t" placeholder="z. B. Produkte, Über uns, Datenschutz"></label>', knoepfe: [['Hinzufügen', 'pri'], ['Abbrechen']] });
    if (r.knopf !== 0 || !String(r.werte.t || '').trim()) return; const t = r.werte.t.trim();
    let id = t.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'seite'; while (this.e.seiten.some(s => s.id === id)) id += '-2';
    this.e.seiten.push({ id, titel: t, bloecke: [] }); this.seite = id; this.sel = null; this.speichern();
  }
  async a_seiteWeg() {
    const s = this.e.seiten.find(x => x.id === this.seite); const r = await this.shell.dialog({ titel: 'Seite löschen', html: `<p>„${esc(s.titel)}“ mit allen Bausteinen löschen?</p>`, knoepfe: [['Löschen', 'pri'], ['Abbrechen']] }); if (r.knopf !== 0) return;
    this.e.seiten = this.e.seiten.filter(x => x !== s); this.seite = this.e.seiten[0].id; this.speichern();
  }
  async a_veroeffentlichen() {
    const r = await this.shell.dialog({ titel: 'Website veröffentlichen', html: `<p>Der aktuelle Stand wird sofort unter <b>www.mkb.de</b> sichtbar – für alle Besucherinnen und Besucher.</p>`, knoepfe: [['Jetzt veröffentlichen', 'pri'], ['Abbrechen']] }); if (r.knopf !== 0) return;
    const x = await this.aktion('digital', { op: 'web_veroeffentlichen' }); if (x && x.text) this.shell.hinweis(x.text); await this.aktualisieren();
  }
  async a_verwerfen() { const r = await this.shell.dialog({ titel: 'Änderungen verwerfen', html: '<p>Den Entwurf auf den veröffentlichten Stand zurücksetzen?</p>', knoepfe: [['Verwerfen', 'pri'], ['Abbrechen']] }); if (r.knopf !== 0) return; await this.aktion('digital', { op: 'web_verwerfen' }); this.e = null; this.sel = null; await this.aktualisieren(); }

  snippet() { const t = this.e.seo.titel || 'mkb.de'; const b = this.e.seo.beschreibung || 'Keine Beschreibung – Google wählt selbst einen Textausschnitt.'; return `<div class="ion-snip"><small>https://www.mkb.de</small><div class="t">${esc(t.length > 62 ? t.slice(0, 60) + ' …' : t)}</div><div class="d">${esc(b.length > 158 ? b.slice(0, 155) + ' …' : b)}</div></div>`; }
  seoHtml() {
    const s = this.d.web.seo;
    return `<div class="ion-body"><div class="ion-m" style="padding:24px 34px" data-s="m"><h2>Suchmaschinen-Optimierung</h2><div class="ion-cols"><div style="flex:1.2"><label class="ion-lab">Seitentitel (Title-Tag)<input data-seo="titel" value="${esc(this.e.seo.titel)}"></label><label class="ion-lab">Beschreibung (Meta Description)<textarea data-seo="beschreibung" rows="3">${esc(this.e.seo.beschreibung)}</textarea></label><div class="ion-lab">So erscheint mkb.de bei Google</div>${this.snippet()}</div>
      <div style="flex:1"><div class="ion-score"><b>${s.score}</b><span>/ 100</span><small>SEO-Check (Entwurf)</small></div>${s.punkte.map(p => `<div class="ion-pk ${p[1] ? 'ok' : ''}"><i>${p[1] ? '✓' : '!'}</i><div><b>${esc(p[0])}</b>${p[1] ? '' : `<small>${esc(p[2])}</small>`}</div></div>`).join('')}</div></div></div></div>`;
  }
  statsHtml() {
    const w = this.d.web; const st = w.stats; const an = (w.live || this.e).analytics;
    if (!w.live) return '<div class="ion-body"><div class="ion-m" style="padding:30px"><h2>Statistik</h2><p class="ion-mu">Ihre Website ist noch nicht veröffentlicht.</p></div></div>';
    const max = Math.max(10, ...st.map(x => x.b)); const sum = k => st.reduce((t, x) => t + (x[k] || 0), 0);
    const bars = `<svg viewBox="0 0 ${st.length * 22} 160" class="ion-chart" preserveAspectRatio="none">${st.map((x, i) => `<rect x="${i * 22 + 3}" y="${150 - x.b / max * 140}" width="16" height="${x.b / max * 140}" fill="#0b6bcb"><title>${x.d}: ${x.b} Besucher</title></rect>`).join('')}</svg>`;
    const det = an === 'aus' ? '<p class="ion-mu">Herkunft, Seitenaufrufe und Absprungrate sehen Sie, wenn Sie in den Einstellungen eine Besucherstatistik aktivieren.</p>' : (() => {
      const q = { google: 0, direkt: 0, vergleich: 0, anzeige: 0 }; const se = {}; for (const x of st) { for (const k in x.q) q[k] += x.q[k]; for (const k in x.s) se[k] = (se[k] || 0) + x.s[k]; }
      const qt = { google: 'Google-Suche', direkt: 'Direkt / Lesezeichen', vergleich: 'zinsvergleich.de', anzeige: 'Anzeigen' };
      const abs = Math.round(st.reduce((t, x) => t + x.abs, 0) / Math.max(1, st.length));
      return `<div class="ion-cols"><div style="flex:1"><h3>Herkunft</h3><table class="ion-t">${Object.entries(q).map(([k, v]) => `<tr><td>${qt[k]}</td><td class="r">${v.toLocaleString('de-DE')}</td></tr>`).join('')}</table></div><div style="flex:1"><h3>Seiten</h3><table class="ion-t">${Object.entries(se).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<tr><td>/${esc(k === 'start' ? '' : k)}</td><td class="r">${v.toLocaleString('de-DE')}</td></tr>`).join('')}</table><p>Absprungrate: <b>${abs} %</b></p></div></div>`;
    })();
    return `<div class="ion-body"><div class="ion-m" style="padding:24px 34px" data-s="m"><h2>Besucher der letzten ${st.length} Tage</h2><div class="ion-kpi"><div><b>${sum('b').toLocaleString('de-DE')}</b><small>Besucher</small></div><div><b>${Math.round(sum('b') / Math.max(1, st.length))}</b><small>pro Tag</small></div><div><b>${sum('t')}</b><small>Terminanfragen</small></div></div>${bars}${det}</div></div>`;
  }
  einstHtml() {
    const w = this.d.web;
    return `<div class="ion-body"><div class="ion-m" style="padding:24px 34px" data-s="m"><h2>Einstellungen</h2><div style="max-width:620px"><label class="ion-lab">Besucherstatistik<select data-ein="analytics">${Object.entries(w.analytics).map(([k, t]) => `<option value="${k}" ${this.e.analytics === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
      <label class="ion-lab">Cookie-Hinweis<select data-ein="cookie">${Object.entries(w.cookie).map(([k, t]) => `<option value="${k}" ${this.e.cookie === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
      <div class="ion-hr"></div><table class="ion-t"><tr><td>Domain</td><td>mkb.de, www.mkb.de</td></tr><tr><td>SSL-Zertifikat</td><td>aktiv (automatisch verlängert)</td></tr><tr><td>Tarif</td><td>MyWebsite Now Plus · 18,99 € / Monat</td></tr></table><p class="ion-mu">Einstellungen gelten wie alles andere erst nach dem Veröffentlichen.</p></div></div></div>`;
  }
}
