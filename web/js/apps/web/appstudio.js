// App-Studio: Banking-App gestalten, absichern, testen und ausliefern
import { App, api, esc } from '../../lib.js';
import { ic } from '../../mkbseite.js';
const BS_IC = { login: 'faceid', kontostand: 'euro', umsatzliste: 'liste', empfaenger: 'person', iban: 'karte', name: 'check', betrag: 'euro', zweck: 'text', foto: 'kamera', echtzeit: 'schalter', hinweis: 'info', button: 'knopf', pushtan: 'handy', karte: 'karte', postfach: 'mail', sparziel: 'ziel', banner: 'blitz' };
const PG_IC = { login: 'lock', start: 'haus', umsaetze: 'liste', ueberweisung: 'tausch', bestaetigen: 'handy', karten: 'karte', postfach: 'mail', sparziele: 'ziel' };

const kopie = x => JSON.parse(JSON.stringify(x));
const eur = x => Number(x).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
const de = x => String(x).replace('.', ',');
const sterne = n => '★★★★★'.slice(0, Math.round(n)) + '<span style="opacity:.3">' + '★★★★★'.slice(Math.round(n)) + '</span>';
const NEU = {
  login: { biometrie: 'an', text: 'Willkommen zurück' }, kontostand: { konto: 'giro' }, umsatzliste: { anzahl: '3' }, empfaenger: { titel: 'Letzte Empfänger' }, iban: { label: 'IBAN' }, name: { label: 'Empfänger', vop: 'an' }, betrag: { label: 'Betrag' }, zweck: { label: 'Verwendungszweck' },
  foto: { text: 'Rechnung fotografieren' }, echtzeit: { label: 'Echtzeit-Überweisung', standard: 'aus' }, hinweis: { text: 'Hinweis', stil: 'info' }, button: { text: 'Weiter', farbe: '#1A5FAB', aktion: '' }, pushtan: { text: 'Freigabe in der MKB-App' }, karte: { sperren: 'an', limit: 'an' }, postfach: {}, sparziel: { titel: 'Sparziel', ziel: '1000' }, banner: { text: 'Jetzt Tagesgeld eröffnen', produkt: 'tagesgeld' },
};

export default class AppStudio extends App {
  constructor(shell) { super(shell); this.modus = 'seiten'; this.seite = 'ueberweisung'; this.sel = null; }
  sigKey() { return 'appstudio'; }
  url() { return `appstudio.mkb.de/banking-app/${this.modus === 'seiten' ? 'seiten/' + this.seite : this.modus}`; }
  async aktualisieren() { this.d = await api.get('/api/digital'); if (this.d.app && (!this.e || !this.dirty)) this.e = kopie(this.d.app.entwurf); this.render(); }
  async speichern() { this.dirty = true; const r = await api.aktion('digital', { op: 'app_speichern', entwurf: this.e }); this.dirty = false; if (r && r.fehler) { this.shell.hinweis(r.fehler); this.e = null; } this.d = await api.get('/api/digital'); if (!this.e) this.e = kopie(this.d.app.entwurf); this.render(); }
  get a() { return this.d.app; }
  blockSuche(id) { for (const [s, l] of Object.entries(this.e.seiten)) { const i = l.findIndex(b => b.id === id); if (i >= 0) return { s, l, i, b: l[i] }; } return null; }

  render() {
    if (!this.a) return this.zeichne(`<div class="as"><div class="as-kopf"><img src="img/mkb-weiss.png" alt="MKB"><b>App-Studio</b></div><div class="as-leer"><h2>Noch keine Banking-App</h2><p>Die MKB-App entsteht mit dem Projekt <b>Onlinebank</b> (BankOS › Konzern, ab der Regionalbank).</p><p>Bis dahin erreichen Kundinnen und Kunden die MKB über die Filiale und die Website <b>www.mkb.de</b>.</p></div></div>`);
    const a = this.a; const tab = (k, t) => `<span class="${this.modus === k ? 'on' : ''}" data-a="modus" data-v="${k}">${t}</span>`;
    const roteTests = a.tests && a.tests.aktuell ? a.tests.rot.length : null;
    let inhalt = '';
    if (this.modus === 'seiten' || this.modus === 'design') inhalt = this.seitenHtml();
    if (this.modus === 'sicherheit') inhalt = this.sicherheitHtml();
    if (this.modus === 'tests') inhalt = this.testsHtml();
    if (this.modus === 'release') inhalt = this.releaseHtml();
    if (this.modus === 'bewertungen') inhalt = this.bewertungenHtml();
    this.zeichne(`<div class="as"><div class="as-kopf"><img src="img/mkb-weiss.png" alt="MKB"><b>App-Studio</b><span class="as-br">Banking-App · ${esc(a.wahlName)} · ${a.live ? 'im Store: <b>' + esc(a.version) + '</b>' : 'Go-live geplant ' + esc(a.golive || '')}${a.geaendert ? ' · <b style="color:#FFCC00">Entwurf geändert</b>' : ''}</span>
      <nav>${tab('seiten', 'Seiten')}${tab('design', 'Design')}${tab('sicherheit', 'Sicherheit')}${tab('tests', `Tests${roteTests ? ` <i class="as-badge">${roteTests}</i>` : ''}`)}${tab('release', 'Release')}${tab('bewertungen', 'Bewertungen')}</nav>
      ${a.geaendert ? '<span class="as-kb" data-a="verwerfen">Verwerfen</span>' : ''}<span class="as-kg" data-a="testsKopf">Tests ausführen</span></div>${a.vorfall ? `<div class="as-alarm">${ic('warn', 17, 2)} Fehler nach Release ${esc(a.vorfall.v)}: ${esc(a.vorfall.art.split(' › ')[1] || a.vorfall.art)} – Rollback oder Hotfix im Bereich „Release“.</div>` : ''}${inhalt}</div>`);
  }

  // ---------- Telefon-Vorschau
  telefon(seite) {
    const cfg = this.e; const l = cfg.seiten[seite] || []; const titel = (this.a.seiten.find(s => s[0] === seite) || [, seite])[1].split(' / ')[0];
    const f = cfg.farbe; const dunkel = this.modus === 'design' && this.dunkelVorschau;
    const comp = b => {
      switch (b.typ) {
        case 'login': return `<div class="ph-login"><div class="ph-logo">MKB</div><b>${esc(b.text)}</b><div class="ph-pin">● ● ● ● ○</div>${b.biometrie !== 'aus' ? `<div class="ph-fid">${ic('faceid', 18)} Face ID</div>` : ''}</div>`;
        case 'kontostand': return `<div class="ph-card"><small>${b.konto === 'tagesgeld' ? 'Tagesgeld ··· 2210' : 'Girokonto ··· 4417'}</small><div class="ph-row"><b>${b.konto === 'tagesgeld' ? 'MKB Tagesgeld' : 'MKB Girokonto'}</b><b style="color:${f}">${b.konto === 'tagesgeld' ? '8.150,00 €' : '2.418,20 €'}</b></div></div>`;
        case 'umsatzliste': return `<div class="ph-card">${[['REWE Siegburg', '-48,37'], ['Gehalt Stadtwerke', '+2.940,00'], ['Netflix', '-13,99'], ['Bäckerei Kerp', '-6,40'], ['Miete Mai', '-890,00'], ['PayPal', '-24,99'], ['Tankstelle Aral', '-71,20'], ['dm Drogerie', '-18,45'], ['Telekom', '-39,95'], ['Kindergeld', '+255,00']].slice(0, +b.anzahl || 3).map(([t, v]) => `<div class="ph-row ph-u"><span>${t}</span><span style="color:${v[0] === '+' ? '#2e7d32' : 'inherit'}">${v} €</span></div>`).join('')}</div>`;
        case 'empfaenger': return `<div class="ph-card"><small>${esc(b.titel)}</small><div class="ph-chips"><span>KH</span><span>SM</span><span>VM</span><span>+</span></div></div>`;
        case 'iban': return `<div class="ph-card"><small>${esc(b.label)}</small><b>DE12 3806 0186 4410 2217 00</b></div>`;
        case 'name': return `<div class="ph-card"><small>${esc(b.label)}</small><b>Kevin Hoffmann</b>${b.vop !== 'aus' ? `<div class="ph-ok">${ic('check', 13, 2.4)} Name passt zur IBAN</div>` : ''}</div>`;
        case 'betrag': return `<div class="ph-betrag" style="color:${dunkel ? '#fff' : '#002B5C'}">150,00 €</div>`;
        case 'zweck': return `<div class="ph-card"><small>${esc(b.label)}</small><b>Grillabend</b></div>`;
        case 'foto': return `<div class="ph-card ph-row"><span class="ph-ic">${ic('kamera', 17)} ${esc(b.text)}</span><span>›</span></div>`;
        case 'echtzeit': return `<div class="ph-card ph-row"><span>${esc(b.label)}</span><span class="ph-sw ${b.standard === 'an' ? 'on' : ''}" style="${b.standard === 'an' ? 'background:' + f : ''}"><i></i></span></div>`;
        case 'hinweis': return `<div class="ph-hin ${b.stil === 'warn' ? 'warn' : ''}">${esc(b.text)}</div>`;
        case 'button': return `<div class="ph-btn" style="background:${esc(b.farbe || f)}">${esc(b.text)}</div>`;
        case 'pushtan': return `<div class="ph-card ph-tan"><div class="ph-tanic" style="color:${f}">${ic('handy', 30, 1.5)}</div><b>${esc(b.text)}</b><small>Auftrag 150,00 € an Kevin Hoffmann</small><div class="ph-btn" style="background:${f}">Freigeben</div></div>`;
        case 'karte': return `<div class="ph-karte" style="background:linear-gradient(135deg,${f},#002B5C)"><b>MKB</b><span>girocard</span><small>•••• 4417</small></div><div class="ph-card">${b.sperren !== 'aus' ? `<div class="ph-row"><span class="ph-ic">${ic('lock', 16)} Karte sperren</span><span>›</span></div>` : ''}${b.limit !== 'aus' ? '<div class="ph-row"><span>Limit ändern</span><span>›</span></div>' : ''}<div class="ph-row"><span>PIN anzeigen</span><span>›</span></div></div>`;
        case 'postfach': return `<div class="ph-card">${['Kontoauszug 05/2026', 'Änderung Preisverzeichnis', 'Jahressteuerbescheinigung'].map(t => `<div class="ph-row ph-u"><span class="ph-ic">${ic('mail', 16)} ${t}</span><span>›</span></div>`).join('')}</div>`;
        case 'sparziel': return `<div class="ph-card"><div class="ph-row"><b>${esc(b.titel)}</b><span>620 / ${esc(b.ziel)} €</span></div><div class="ph-bar"><i style="width:${Math.min(100, 62000 / Math.max(1, +b.ziel || 1))}%;background:${f}"></i></div></div>`;
        case 'banner': return `<div class="ph-banner" style="background:${f}">${esc(b.text)} ›</div>`;
      }
      return '';
    };
    const inhalt = l.map(b => `<div class="ph-c ${this.sel === b.id ? 'on' : ''}" data-a="blk" data-v="${b.id}">${comp(b)}${this.sel === b.id ? `<span class="ph-tag">${esc(this.a.bs[b.typ].name)}</span>` : ''}</div>`).join('') || '<div class="ph-leer">Leere Seite</div>';
    return `<div class="ph ${dunkel ? 'dunkel' : ''} ${cfg.schrift === 'gross' ? 'gross' : ''}"><div class="ph-status"><span>09:41</span><span class="ph-st">5G <svg width="22" height="11" viewBox="0 0 22 11"><rect x=".5" y=".5" width="18" height="10" rx="2.5" fill="none" stroke="currentColor" opacity=".5"/><rect x="2" y="2" width="12" height="7" rx="1.2" fill="currentColor"/><rect x="19.5" y="3.5" width="1.5" height="4" rx=".7" fill="currentColor" opacity=".5"/></svg></span></div>${seite === 'login' ? '' : `<div class="ph-head" style="background:#002B5C"><span>${ic('pfeil', 18, 2).replace('<svg ', '<svg style="transform:scaleX(-1)" ')}</span><b>${esc(titel)}</b><span></span></div>`}<div class="ph-body">${inhalt}</div>${seite === 'login' ? '' : `<div class="ph-nav">${[['start', ic('haus', 20), 'Übersicht'], ['ueberweisung', ic('tausch', 20), 'Zahlen'], ['karten', ic('karte', 20), 'Karten'], ['postfach', ic('mail', 20), 'Postfach']].map(([k, i, t]) => `<span class="${k === seite ? 'on' : ''}" style="${k === seite ? 'color:' + f : ''}">${i}<small>${t}</small></span>`).join('')}</div>`}</div>`;
  }

  seitenHtml() {
    const a = this.a; const sel = this.sel && this.blockSuche(this.sel); const sperre = a.wahl !== 'eigen';
    const links = `<div class="as-l" data-s="l"><h4>Seiten</h4>${a.seiten.map(([k, t]) => `<div class="as-pg ${k === this.seite ? 'on' : ''}" data-a="seite" data-v="${k}">${ic(PG_IC[k] || 'handy', 16)}<span>${esc(t)}</span><small>${(this.e.seiten[k] || []).length}</small></div>`).join('')}
      <h4>Bausteine</h4>${sperre ? `<p class="as-mu">${a.wahl === 'lindner' ? 'BankOS Digital: Bausteine sind fest vorgegeben. Texte, Ziele und Farben lassen sich ändern.' : 'White-Label: Seiten gibt der Anbieter vor. Nur Design und Sicherheit sind einstellbar.'}</p>` : `<div class="as-bs2">${Object.entries(a.bs).map(([k, b]) => `<div data-a="neu" data-v="${k}"><i>${ic(BS_IC[k] || 'knopf', 18)}</i><span>${esc(b.name)}</span></div>`).join('')}</div>`}
      ${a.nutzung ? `<h4>Nutzung (Live-Version)</h4><table class="as-t"><tr><td>Nutzer</td><td class="r">${a.nutzung.nutzer.toLocaleString('de-DE')}</td></tr><tr><td>Aufrufe pro Tag</td><td class="r">${a.nutzung.aufrufeTag.toLocaleString('de-DE')}</td></tr><tr><td>Abbruch Überweisung</td><td class="r">${de(a.nutzung.abbruch)} %</td></tr><tr><td>Hotline-Anrufe dazu</td><td class="r">${a.nutzung.hotlineWoche} / Woche</td></tr><tr><td>Phishing-Meldungen</td><td class="r">${a.nutzung.phishingWoche} / Woche</td></tr></table>` : ''}</div>`;
    let rechts;
    if (this.modus === 'design') rechts = `<h4>Design</h4><label class="as-lab">Hauptfarbe<select data-g="farbe">${Object.entries(a.farben).map(([h, n]) => `<option value="${h}" ${this.e.farbe === h ? 'selected' : ''}>${n}</option>`).join('')}</select></label><label class="as-lab">Dunkelmodus unterstützen<select data-g="dunkel"><option value="1" ${this.e.dunkel ? 'selected' : ''}>ja</option><option value="0" ${this.e.dunkel ? '' : 'selected'}>nein</option></select></label><label class="as-lab">Schriftgröße<select data-g="schrift"><option value="normal" ${this.e.schrift !== 'gross' ? 'selected' : ''}>normal</option><option value="gross" ${this.e.schrift === 'gross' ? 'selected' : ''}>groß (Barrierefreiheit)</option></select></label><label class="as-cb"><input type="checkbox" data-a="dunkelVorschau" ${this.dunkelVorschau ? 'checked' : ''}> Vorschau dunkel</label>`;
    else if (sel) { const def = a.bs[sel.b.typ]; rechts = `<h4>Eigenschaften · ${esc(def.name)}</h4>${def.felder.map(([k, label, typ, opts]) => this.feld(sel.b, k, label, typ, opts)).join('') || '<p class="as-mu">Keine Einstellungen.</p>'}${sperre ? '' : `<div class="as-row"><span class="as-kb2" data-a="hoch" data-v="${sel.b.id}">↑</span><span class="as-kb2" data-a="runter" data-v="${sel.b.id}">↓</span><span class="as-kb2" data-a="weg" data-v="${sel.b.id}">Entfernen</span></div>`}`; }
    else rechts = '<h4>Eigenschaften</h4><p class="as-mu">Baustein im Telefon anklicken.</p>';
    rechts += this.sicherKurz();
    return `<div class="as-body">${links}<div class="as-m" data-s="m">${this.telefon(this.seite)}</div><div class="as-r" data-s="r">${rechts}</div></div>`;
  }
  sicherKurz() { const s = this.e.sicherheit; const o = this.a.sichOpt; const t = k => (o[k].find(x => x[0] === s[k]) || [, '—'])[1]; return `<h4>Sicherheit für diesen Ablauf</h4><table class="as-t"><tr><td>Freigabe</td><td>${t('tanAb')}</td></tr><tr><td>Tageslimit</td><td>${t('tageslimit')}</td></tr><tr><td>Neues Gerät</td><td>${s.geraetBetrag ? t('geraetBetrag') + ' für ' + t('geraetStunden') : 'keine Begrenzung'}</td></tr><tr><td>Neuer Empfänger</td><td>${t('neuEmpf')}</td></tr></table><span class="as-lnk" data-a="modus" data-v="sicherheit">Ändern ›</span>`; }
  feld(b, k, label, typ, opts) {
    const v = b[k] ?? '';
    if (typ === 'area') return `<label class="as-lab">${esc(label)}<textarea data-f="${k}" rows="4">${esc(v)}</textarea></label>`;
    if (typ === 'select') return `<label class="as-lab">${esc(label)}<select data-f="${k}">${opts.map(o => { const [w, t] = o.split(':'); return `<option value="${w}" ${String(v) === w ? 'selected' : ''}>${esc(t)}</option>`; }).join('')}</select></label>`;
    if (typ === 'farbe') return `<label class="as-lab">${esc(label)}<select data-f="${k}">${Object.entries(this.a.farben).map(([h, n]) => `<option value="${h}" ${v === h ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
    if (typ === 'seite') return `<label class="as-lab">${esc(label)}<select data-f="${k}"><option value="">—</option>${this.a.seiten.map(([s, t]) => `<option value="${s}" ${v === s ? 'selected' : ''}>→ ${esc(t)}</option>`).join('')}</select></label>`;
    return `<label class="as-lab">${esc(label)}<input data-f="${k}" value="${esc(v)}"></label>`;
  }
  aenderung(e) {
    const t = e.target;
    if (t.dataset.g) { this.e[t.dataset.g] = t.dataset.g === 'dunkel' ? t.value === '1' : t.value; return this.speichern(); }
    if (t.dataset.s) { const def = this.e.sicherheit[t.dataset.s]; this.e.sicherheit[t.dataset.s] = typeof def === 'number' ? +t.value : t.value; return this.speichern(); }
    if (t.dataset.f) { const x = this.blockSuche(this.sel); if (!x) return; x.b[t.dataset.f] = t.value; return this.speichern(); }
  }
  a_modus(v) { this.modus = v; this.render(); this.edge && this.edge.leiste(); }
  a_seite(v) { this.seite = v; this.sel = null; this.render(); this.edge && this.edge.leiste(); }
  a_blk(v) { this.sel = v; this.render(); }
  a_dunkelVorschau() { this.dunkelVorschau = !this.dunkelVorschau; this.render(); }
  a_hoch(v) { const x = this.blockSuche(v); if (x && x.i > 0) { x.l.splice(x.i - 1, 0, x.l.splice(x.i, 1)[0]); this.speichern(); } }
  a_runter(v) { const x = this.blockSuche(v); if (x && x.i < x.l.length - 1) { x.l.splice(x.i + 1, 0, x.l.splice(x.i, 1)[0]); this.speichern(); } }
  a_weg(v) { const x = this.blockSuche(v); if (!x) return; x.l.splice(x.i, 1); this.sel = null; this.speichern(); }
  a_neu(typ) { const l = this.e.seiten[this.seite]; const b = { id: 'a' + Date.now().toString(36) + Math.floor(Math.random() * 1e4), typ, ...kopie(NEU[typ] || {}) }; const x = this.sel && this.blockSuche(this.sel); if (x && x.s === this.seite) l.splice(x.i + 1, 0, b); else l.push(b); this.sel = b.id; this.speichern(); }
  async a_verwerfen() { const r = await this.shell.dialog({ titel: 'Entwurf verwerfen', html: '<p>Alle Änderungen seit der Version im Store verwerfen?</p>', knoepfe: [['Verwerfen', 'pri'], ['Abbrechen']] }); if (r.knopf !== 0) return; await this.aktion('digital', { op: 'app_verwerfen' }); this.e = null; this.sel = null; await this.aktualisieren(); }

  // ---------- Sicherheit
  sicherheitHtml() {
    const a = this.a; const s = this.e.sicherheit; const o = a.sichOpt;
    const sel = (k, label, hilfe) => `<div class="as-si"><div><b>${label}</b><small>${hilfe}</small></div><select data-s="${k}">${o[k].map(([v, t]) => `<option value="${v}" ${s[k] === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>`;
    const ab = a.ab; const abHtml = !a.live ? '<p class="as-mu">A/B-Tests sind möglich, sobald die App im Store ist.</p>' : ab && !ab.ergebnis ? `<p>Läuft bis ${esc(ab.endeText)}: A = ${ab.a === '2schritte' ? '2 Schritte' : '1 Schritt'}, B = ${ab.b === '2schritte' ? '2 Schritte' : '1 Schritt'} (je 50 % der Nutzer).</p>` : `${ab && ab.ergebnis ? `<div class="as-ab">${['a', 'b'].map(v => `<div><b>${v.toUpperCase()} · ${ab.ergebnis[v].variante === '2schritte' ? '2 Schritte' : '1 Schritt'}</b><br>Abbrüche ${de(ab.ergebnis[v].abbruch)} %<br>Betrugsfälle ${ab.ergebnis[v].betrug}</div>`).join('')}</div><p class="as-mu">14 Tage · je 50 % der Nutzer · ${ab.ergebnis.a.ueberweisungen.toLocaleString('de-DE')} Überweisungen je Gruppe. Entscheiden müssen Sie selbst – oben bei „Bestätigung“.</p>` : ''}<span class="as-kb2" data-a="abStart">A/B-Test „Bestätigen in einem Schritt“ starten</span>`;
    return `<div class="as-body"><div class="as-m as-pad" data-s="m"><h2>Sicherheit und Abläufe</h2><p class="as-mu">Gilt für den Entwurf. Erst mit dem nächsten Release erreichen die Einstellungen die Nutzer.</p>
      ${sel('tanAb', 'Freigabe von Überweisungen', 'Kleinbeträge ohne TAN sind bequem – und beliebt bei Betrügern mit gestohlenen Zugängen.')}
      ${sel('tageslimit', 'Tageslimit Online-Überweisung', 'Begrenzt den Schaden pro Betrugsfall. Zu niedrig: Miete geht nicht, Hotline läuft heiß.')}
      ${sel('geraetBetrag', 'Neues Gerät: Höchstbetrag', 'Nach Einrichtung eines neuen Handys gilt eine Zeit lang ein niedrigeres Limit (Kontoübernahme).')}
      ${sel('geraetStunden', 'Neues Gerät: Dauer', '')}
      ${sel('neuEmpf', 'Neuer Empfänger', 'Warnung vor Überweisungen an unbekannte Empfänger (Schockanruf, falscher Bankmitarbeiter).')}
      ${sel('bestaetigung', 'Bestätigung', 'Eigene Bestätigungsseite: weniger Fehlüberweisungen und Betrug, mehr Abbrüche.')}
      ${sel('timeout', 'Automatische Abmeldung', '')}
      ${sel('root', 'Gerüstete Geräte (Root/Jailbreak)', '')}</div>
      <div class="as-r as-pad" data-s="r"><h4>A/B-Test</h4>${abHtml}${a.monate.length ? `<h4>Letzte Monate (Live)</h4><table class="as-t"><tr><th>Monat</th><th class="r">Betrug</th><th class="r">Erstattet</th><th class="r">Abbruch</th></tr>${a.monate.slice().reverse().map(m => `<tr><td>${m.iso}</td><td class="r">${m.betrugsfaelle}</td><td class="r">${eur(m.erstattet)}</td><td class="r">${de(m.abbruch)} %</td></tr>`).join('')}</table>` : ''}</div></div>`;
  }
  async a_abStart() { const r = await this.aktion('digital', { op: 'app_ab' }); if (r && r.text) this.shell.hinweis(r.text); await this.aktualisieren(); }

  // ---------- Tests
  testsHtml() {
    const t = this.a.tests;
    const kopf = `<div class="as-row"><span class="as-kg2" data-a="tests">Tests für den aktuellen Entwurf ausführen</span>${t ? `<span class="as-mu">Letzter Lauf ${esc(t.zeit)}${t.aktuell ? '' : ' · <b style="color:#b45309">veraltet – Entwurf wurde seitdem geändert</b>'}</span>` : ''}</div>`;
    if (!t) return `<div class="as-body"><div class="as-m as-pad" data-s="m"><h2>Automatisierte Tests</h2>${kopf}<p class="as-mu">Vor jedem Release müssen die Tests für genau diesen Stand gelaufen sein.</p></div></div>`;
    return `<div class="as-body"><div class="as-m as-pad" data-s="m"><h2>Automatisierte Tests · <span style="color:${t.rot.length ? '#c62828' : '#2e7d32'}">${t.gruen} von ${t.gesamt} grün</span></h2>${kopf}
      <table class="as-t as-suites"><tr><th>Testsuite</th><th class="r">Tests</th><th class="r">rot</th></tr>${t.suites.map(s => `<tr><td>${esc(s.name)}</td><td class="r">${s.n}</td><td class="r" style="color:${s.rot ? '#c62828' : '#2e7d32'}">${s.rot || '✓'}</td></tr>`).join('')}</table>
      ${t.rot.length ? `<h3>Fehlgeschlagen</h3>${t.rot.map(x => `<div class="as-rot"><code>${esc(x)}</code>${this.a.tickets.includes(x) ? '<span class="as-mu">bei der Entwicklung</span>' : `<span class="as-kb2" data-a="melden" data-v="${esc(x)}">An Entwicklung melden</span>`}</div>`).join('')}` : ''}</div></div>`;
  }
  async a_tests() { await this.aktion('digital', { op: 'app_tests' }); await this.aktualisieren(); }
  async a_testsKopf() { this.modus = 'tests'; this.edge && this.edge.leiste(); await this.a_tests(); }
  async a_melden(v) { await this.aktion('digital', { op: 'app_melden', test: v }); await this.aktualisieren(); }

  // ---------- Release
  releaseHtml() {
    const a = this.a; const morgen = (() => { const d = new Date(this.d.iso + 'T00:00'); d.setDate(d.getDate() + 1); return d.toISOString().slice(0, 10) + 'T10:00'; })();
    const t = a.tests; const bereit = t && t.aktuell;
    const plan = !a.live ? '<p class="as-mu">Die erste Version geht mit dem Go-live des Onlinebank-Projekts in die Stores.</p>' : a.geplant ? `<div class="as-box">Geplant: <b>${esc(a.geplant.datum)}, ${esc(a.geplant.uhr)} Uhr</b> · ${a.geplant.stufe} % der Nutzer${a.geplant.spitze ? '<br><b style="color:#c62828">Achtung: Lastspitze (Gehaltstag, 6–10 Uhr)</b>' : ''}</div>` : !a.geaendert ? '<p class="as-mu">Keine Änderungen gegenüber der Version im Store.</p>' : `<label class="as-lab">Zeitpunkt<input type="datetime-local" data-k="wann" value="${morgen}"></label><label class="as-lab">Stufenweise ausrollen<select data-k="stufe"><option value="10">10 % der Nutzer, dann automatisch mehr</option><option value="50">50 %</option><option value="100" selected>100 % sofort</option></select></label><label class="as-lab">Was ist neu (Store-Text)<textarea data-k="notiz" rows="3" placeholder="z. B. Überweisung schneller, Fehler behoben"></textarea></label>${bereit && t.rot.length ? `<label class="as-cb"><input type="checkbox" data-k="trotz"> trotz ${t.rot.length} roter Tests ausliefern</label>` : ''}<span class="as-kg2 ${bereit ? '' : 'dis'}" data-a="release">Release planen</span>${bereit ? '' : '<p class="as-mu">Erst Tests für den aktuellen Entwurf ausführen.</p>'}`;
    const ro = a.rollout && a.rollout.stufe < 100 ? `<div class="as-box">Rollout ${esc(a.version)}: <b>${a.rollout.stufe} %</b> der Nutzer${a.rollout.gestoppt ? ' (angehalten)' : ''} ${a.rollout.gestoppt ? '' : '<span class="as-kb2" data-a="stopp">Rollout anhalten</span>'}</div>` : '';
    return `<div class="as-body"><div class="as-m as-pad" data-s="m"><h2>Release ${a.live ? 'nach ' + esc(a.version) : ''}</h2>${ro}${plan}${a.vorher ? `<div class="as-hr"></div><span class="as-kb2" data-a="rollback">Rollback auf die Vorversion</span>` : ''}</div>
      <div class="as-r as-pad" data-s="r"><h4>Store</h4><p>App Store <b>${de(a.sterne.ios)}</b> ${sterne(a.sterne.ios)}<br>Google Play <b>${de(a.sterne.android)}</b> ${sterne(a.sterne.android)}<br><span class="as-mu">${a.sterne.n.toLocaleString('de-DE')} Bewertungen</span></p><h4>Versionen</h4>${a.historie.map(h => `<div class="as-ver"><b>${esc(h.v)}</b> <span class="as-mu">${esc(h.datum)}${h.stufe && h.stufe < 100 ? ' · ' + h.stufe + ' %' : ''}${h.rot ? ' · ' + h.rot + ' rote Tests' : ''}</span><br>${esc(h.notiz || '')}</div>`).join('') || '<p class="as-mu">—</p>'}</div></div>`;
  }
  async a_release() {
    const v = k => { const x = this.el.querySelector(`[data-k="${k}"]`); return x ? (x.type === 'checkbox' ? x.checked : x.value) : ''; };
    const r = await this.aktion('digital', { op: 'app_release', wann: v('wann'), stufe: v('stufe'), notiz: v('notiz'), trotzRot: v('trotz') });
    if (r && r.text) this.shell.hinweis(r.text); await this.aktualisieren();
  }
  async a_stopp() { const r = await this.aktion('digital', { op: 'app_stopp' }); if (r && r.text) this.shell.hinweis(r.text); await this.aktualisieren(); }
  async a_rollback() { const q = await this.shell.dialog({ titel: 'Rollback', html: '<p>Die vorherige Version sofort wieder an alle Nutzer ausliefern? Der aktuelle Entwurf wird dabei verworfen.</p>', knoepfe: [['Rollback', 'pri'], ['Abbrechen']] }); if (q.knopf !== 0) return; const r = await this.aktion('digital', { op: 'app_rollback' }); if (r && r.text) this.shell.hinweis(r.text); this.e = null; await this.aktualisieren(); }

  bewertungenHtml() {
    const a = this.a;
    return `<div class="as-body"><div class="as-m as-pad" data-s="m"><h2>Bewertungen</h2><div class="as-kpi"><div><b>${de(a.sterne.ios)}</b>${sterne(a.sterne.ios)}<small>App Store</small></div><div><b>${de(a.sterne.android)}</b>${sterne(a.sterne.android)}<small>Google Play</small></div><div><b>${a.sterne.n.toLocaleString('de-DE')}</b><small>Bewertungen gesamt</small></div></div>
      ${a.bewertungen.map(b => `<div class="as-rev ${b.sterne <= 2 ? 'schlecht' : ''}"><div><span class="st">${sterne(b.sterne)}</span> <b>„${esc(b.text)}“</b></div><small>${esc(b.store)} · ${esc(b.wer)} · ${esc(b.datum)} · ${b.hilfreich} fanden das hilfreich</small></div>`).join('') || '<p class="as-mu">Noch keine Bewertungen.</p>'}</div>
      <div class="as-r as-pad" data-s="r"><h4>Monate</h4><table class="as-t"><tr><th>Monat</th><th class="r">Nutzer</th><th class="r">Hotline</th><th class="r">★</th></tr>${a.monate.slice().reverse().map(m => `<tr><td>${m.iso}</td><td class="r">${m.nutzer.toLocaleString('de-DE')}</td><td class="r">${m.hotline.toLocaleString('de-DE')}</td><td class="r">${de(m.sterne)}</td></tr>`).join('')}</table></div></div>`;
  }
}
