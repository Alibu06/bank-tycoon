// BankOS › Kunde › Konto: Ansicht wie im Online-Banking (Umsätze, Daueraufträge, Lastschriften, Kontowechsel, Karten, Service)
// mit den Vorgängen, die eine Bank am Schalter für die Kundschaft erledigt.
import { esc, $ } from '../lib.js';

const eur = (x, d = 2) => (x == null || isNaN(x) ? '–' : (+x).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d }) + ' €');
const TYP = { ls: 'SEPA-Lastschrift', da: 'Dauerauftrag', ein: 'Gutschrift', karte: 'Kartenzahlung (girocard)', ga: 'Geldautomat', ueb: 'Überweisung', rueck: 'Lastschriftrückgabe', rueckbel: 'Rückbelastung', visa: 'Visa-Abrechnung' };
const FILTER = [['alle', 'Alle Umsätze'], ['ls', 'Lastschriften'], ['da', 'Daueraufträge'], ['ein', 'Eingänge'], ['karte', 'Kartenzahlungen']];
const ini = n => String(n || '?').replace(/^(SEPA-LASTSCHRIFT|DAUERAUFTRAG|KARTENZAHLUNG|LOHN\/GEHALT)\s*/i, '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const farbe = n => { let h = 0; for (const c of String(n)) h = (h * 31 + c.charCodeAt(0)) % 360; return `hsl(${h},45%,42%)`; };
const ST_W = { erfasst: ['Ermächtigung liegt vor', 'o'], angefordert: ['Bei bisheriger Bank angefragt', 'b'], abgelehnt: ['Rückfrage der bisherigen Bank', 'r'], liste: ['Liste da – umsetzen', 'o'], abgeschlossen: ['Gewechselt', 'g'], fertig: ['Abgeschlossen', 'g'], gescheitert: ['Gescheitert', 'r'] };
const tag = ([t, c]) => `<span class="bo-tag ${c}">${t}</span>`;

export const KontoAnsicht = {
  kontoModal() {
    const k = (this.d.kunde && this.d.kunde.konten || []).find(x => x.id === this.kontoM); if (!k) return '';
    const z = k.zv; const giro = k.produkt === 'giro';
    const tabs = giro ? [['umsaetze', 'Umsätze'], ['da', `Daueraufträge (${z.da.length})`], ['ls', `Lastschriften (${z.glaeubiger.length})`], ['wechsel', 'Kontowechsel'], ['karten', 'Karten'], ['service', 'Service']] : [['umsaetze', 'Umsätze'], ['service', 'Service']];
    if (!tabs.some(t => t[0] === this.ktab)) this.ktab = 'umsaetze';
    const body = { umsaetze: () => this.obUmsaetze(k), da: () => this.obDa(k), ls: () => this.obLs(k), wechsel: () => this.obWechsel(k), karten: () => this.obKarten(k), service: () => this.obService(k) }[this.ktab]();
    const anl = z && z.anliegen.length ? `<div class="ob-anl">${z.anliegen.map(a => `<div><b>${a.kanal === 'mail' ? 'Mail' : 'Am Schalter'} · ${esc(a.datum)}</b> ${esc(a.text)}</div>`).join('')}</div>` : '';
    const err = this.msg ? (this.msg.err ? `<div class="bo-err" style="margin:0 0 10px">${esc(this.msg.err)}</div>` : `<div class="bo-hint" style="margin:0 0 10px">${esc(this.msg.ok)}</div>`) : '';
    return `<div class="bo-modal-bg"><div class="bo-modal ob" style="width:min(1180px,94%);height:88%">
      <div class="ob-kopf"><img src="img/mkb-weiss.png" alt="MKB"><div class="ob-k1"><span>${esc(k.name)}${giro && z && !z.zvAktiv ? (z.wechsel && !['gescheitert', 'fertig'].includes(z.wechsel.status) ? ' <span class="bo-tag o">Kontowechsel läuft</span>' : ' <span class="bo-tag o">ohne Kontowechsel</span>') : ''}</span><b>${esc(this.d.kunde.anzeige)}</b><small class="bo-mono">${esc(k.iban)} · Konto ${k.nr}</small></div>
        <div class="ob-saldo"><small>Kontostand</small><b class="${k.saldo < 0 ? 'neg' : ''}">${eur(k.saldo)}</b><small>verfügbar ${eur(k.verfuegbar != null ? k.verfuegbar : k.saldo + (k.dispo || 0))}${k.dispo ? ' · Dispo ' + eur(k.dispo, 0) : ''}</small></div><span class="x" data-a="kontoZu">✕</span></div>
      <div class="ob-tabs">${tabs.map(([t, n]) => `<span class="${this.ktab === t ? 'on' : ''}" data-a="ktab" data-v="${t}">${n}</span>`).join('')}<span class="ob-hin">Ansicht Kundenberater · BankOS Online-Banking-Spiegel</span></div>
      <div class="bd ob-bd" data-s="ob-${this.ktab}">${err}${anl}${body}</div></div></div>`;
  },
  a_kontoZu() { this.kontoM = null; this.uSel = null; this.msg = null; this.render(); },
  a_ktab(v) { this.ktab = v; this.uSel = null; this.msg = null; this.render(); },
  async kt(typ, daten, ok) { const r = await this.tu(typ, daten, ok); return r; },

  // ---------- Umsätze
  obUmsaetze(k) {
    const z = k.zv; let l = z ? z.umsaetze : k.umsaetze.map(u => ({ ...u, typ: null }));
    const f = this.ufilter || 'alle'; const q = (this.usuche || '').toLowerCase();
    if (f !== 'alle') l = l.filter(u => u.typ === f); if (q) l = l.filter(u => (u.text + ' ' + (u.name || '') + ' ' + u.betrag).toLowerCase().includes(q));
    let tagAlt = ''; const zeilen = l.map(u => {
      const kopf = u.datum !== tagAlt ? `<div class="ob-tag">${u.datum}</div>` : ''; tagAlt = u.datum;
      const on = this.uSel === u.id;
      return `${kopf}<div class="ob-u ${on ? 'on' : ''} ${u.zurueck ? 'rueck' : ''}" data-a="usel" data-v="${u.id}"><span class="ob-av" style="background:${farbe(u.name || u.text)}">${esc(ini(u.name || u.text))}</span><span class="ob-ut"><b>${esc(u.name || u.text)}</b><small>${esc(TYP[u.typ] || u.text)}${u.zurueck ? ' · zurückgegeben am ' + u.zurueck.datum : ''}${u.anliegen ? ' · <span class="ob-rot">Kunde reklamiert</span>' : ''}</small></span><span class="ob-b ${u.betrag < 0 ? '' : 'pos'}">${eur(u.betrag)}</span></div>${on ? this.obDetail(k, u) : ''}`;
    }).join('');
    return `<div class="ob-leiste"><input data-k="usuche" placeholder="Umsätze durchsuchen (Name, Betrag, Text)" value="${esc(this.usuche || '')}"><select data-k="ufilter">${FILTER.map(([v, t]) => `<option value="${v}" ${f === v ? 'selected' : ''}>${t}</option>`).join('')}</select><button class="bo-btn" data-a="auszugDlg">Kontoauszug drucken …</button></div>
      <div class="ob-liste">${zeilen || '<div class="bo-mu" style="padding:20px">Keine Umsätze.</div>'}</div>`;
  },
  obDetail(k, u) {
    const f = (t, v) => v ? `<div><span>${t}</span><b>${esc(v)}</b></div>` : '';
    const ls = u.typ === 'ls' && !u.zurueck;
    const acht = u.alterTage <= 56; const dreizehn = u.alterTage <= 395;
    return `<div class="ob-det"><div class="ob-felder">${f('Buchungstext', u.text)}${f('Buchungstag', u.datum)}${f(u.betrag < 0 ? 'Empfänger' : 'Auftraggeber', u.name)}${f('IBAN', u.iban)}${f('Gläubiger-ID', u.ci)}${f('Mandatsreferenz', u.mref)}${u.typ === 'ls' ? f('Alter der Belastung', `${u.alterTage} Tage (${acht ? 'innerhalb 8 Wochen' : dreizehn ? 'älter als 8 Wochen, unter 13 Monaten' : 'älter als 13 Monate'})`) : ''}${u.zurueck ? f('Rückgabe', `${u.zurueck.datum} · ${u.zurueck.grund === 'autorisiert' ? 'Erstattung § 675x BGB' : 'nicht autorisiert'}`) : ''}</div>
      ${ls ? `<div class="ob-akt"><button class="bo-btn pri" data-a="rueckDlg" data-v="${u.id}">Lastschrift zurückgeben …</button><button class="bo-btn" data-a="glSperren" data-v="${u.id}">Gläubiger sperren</button><button class="bo-btn" data-a="glLimit" data-v="${u.id}">Höchstbetrag festlegen …</button>${u.anliegen ? `<button class="bo-btn rot" data-a="ablehnDlg" data-v="${u.id}">Rückgabe ablehnen …</button>` : ''}</div>` : ''}</div>`;
  },
  a_usel(v) { this.uSel = this.uSel === +v ? null : +v; this.render(); },
  obAenderung(e) { const k = e.target.dataset.k; if (k === 'ufilter') { this.ufilter = e.target.value; this.render(); } },
  eingabe(e) { if (e.target.dataset.k === 'usuche') { clearTimeout(this.usT); const v = e.target.value; this.usT = setTimeout(() => { this.usuche = v; this.render(); const i = $('[data-k="usuche"]', this.el); if (i) { i.focus(); i.setSelectionRange(v.length, v.length); } }, 300); } },
  uVon(id) { const k = this.d.kunde.konten.find(x => x.id === this.kontoM); return k.zv.umsaetze.find(u => u.id === +id); },
  async a_rueckDlg(v) {
    const u = this.uVon(v);
    const r = await this.shell.dialog({ titel: 'SEPA-Lastschrift zurückgeben', breite: 560, html: `<p><b>${esc(u.name)}</b> · ${eur(-u.betrag)} · belastet am ${u.datum} (vor ${u.alterTage} Tagen)<br><span class="bo-mono" style="font-size:12px">Gläubiger-ID ${esc(u.ci || '–')} · Mandat ${esc(u.mref || '–')}</span></p>
      <label style="display:flex;gap:8px;align-items:flex-start;margin:8px 0"><input type="radio" name="grund" value="autorisiert" checked style="width:auto;margin-top:3px"><span><b>Erstattung ohne Angabe von Gründen</b><br><span class="bo-mu">Basislastschrift mit Mandat · bis 8 Wochen nach Belastung (§ 675x Abs. 2, 4 BGB)</span></span></label>
      <label style="display:flex;gap:8px;align-items:flex-start;margin:8px 0"><input type="radio" name="grund" value="unautorisiert" style="width:auto;margin-top:3px"><span><b>Nicht autorisierte Lastschrift (kein Mandat)</b><br><span class="bo-mu">bis 13 Monate (§ 676b BGB) · die Bank des Gläubigers kann eine Mandatskopie vorlegen und zurückbelasten</span></span></label>`, knoepfe: [['Zurückgeben', 'pri'], ['Abbrechen']] });
    if (r.knopf !== 0) return; await this.tu('zv_rueckgabe', { konto: this.kontoM, umsatz: u.id, grund: r.werte.grund }, 'Lastschrift zurückgegeben, Betrag wieder gutgeschrieben.');
  },
  async a_glSperren(v) { const u = this.uVon(v); const r = await this.shell.dialog({ titel: 'Gläubiger sperren', html: `<p>Künftig werden alle Lastschriften von <b>${esc(u.name)}</b> (Gläubiger-ID ${esc(u.ci)}) abgewiesen (Art. 5 Abs. 3 SEPA-Verordnung).</p>`, knoepfe: [['Sperren', 'pri'], ['Abbrechen']] }); if (r.knopf === 0) await this.tu('zv_sperren', { konto: this.kontoM, ci: u.ci, name: u.name }, 'Gläubiger gesperrt.'); },
  async a_glLimit(v) { const u = this.uVon(v); const r = await this.shell.dialog({ titel: 'Höchstbetrag für Lastschriften', html: `<p>${esc(u.name)}: Lastschriften über dem Höchstbetrag werden nicht eingelöst.</p><label>Höchstbetrag (€)</label><input name="max" placeholder="z. B. 60,00">`, knoepfe: [['Speichern', 'pri'], ['Abbrechen']] }); if (r.knopf === 0) await this.tu('zv_sperren', { konto: this.kontoM, ci: u.ci, name: u.name, max: r.werte.max }, 'Höchstbetrag gespeichert.'); },
  async a_ablehnDlg(v) { const u = this.uVon(v); const r = await this.shell.dialog({ titel: 'Rückgabe ablehnen', breite: 520, html: `<p>Der Kundin/dem Kunden erklären, warum die Lastschrift nicht zurückgegeben wird:</p><textarea name="t" rows="4" style="width:100%" placeholder="z. B. Die 8-Wochen-Frist ist abgelaufen …"></textarea>`, knoepfe: [['Mitteilen', 'pri'], ['Abbrechen']] }); if (r.knopf === 0) await this.tu('zv_ablehnen', { konto: this.kontoM, umsatz: u.id, text: r.werte.t }, 'Mitgeteilt.'); },
  async a_auszugDlg() {
    const h = this.d.heute; const r = await this.shell.dialog({ titel: 'Kontoauszug drucken', html: `<label>Von (TT.MM.JJJJ)</label><input name="von" placeholder="z. B. 01.10.2026"><label>Bis</label><input name="bis" value="${esc(h)}"><p class="bo-mu" style="font-size:12px">Der Auszug wird als PDF erzeugt und liegt danach bei den Belegen des Kunden.</p>`, knoepfe: [['Drucken', 'pri'], ['Abbrechen']] });
    if (r.knopf !== 0) return; const x = await this.tu('zv_auszug', { konto: this.kontoM, von: r.werte.von, bis: r.werte.bis }, 'Kontoauszug erstellt.'); if (x && x.beleg) this.shell.oeffne('acrobat', { beleg: x.beleg });
  },

  // ---------- Daueraufträge
  obDa(k) {
    const l = k.zv.da;
    return `<div class="ob-leiste"><b style="flex:1">Daueraufträge</b><button class="bo-btn pri" data-a="daDlg">Neuer Dauerauftrag …</button></div>
      <table class="bo-t"><tr><th>Empfänger</th><th>IBAN</th><th>Verwendungszweck</th><th class="r">Betrag</th><th>Turnus</th><th>Erste/nächste Ausführung</th><th></th></tr>${l.map(d => `<tr><td><b>${esc(d.name)}</b>${d.pause ? ' <span class="bo-tag o">ausgesetzt</span>' : ''}${d.fehlschlag ? ` <span class="bo-tag r" title="Keine Deckung">nicht ausgeführt ${d.fehlschlag}</span>` : ''}</td><td class="bo-mono" style="font-size:11.5px">${esc(d.iban)}</td><td>${esc(d.zweck)}</td><td class="r">${eur(d.betrag)}</td><td>monatlich zum ${d.tag}.</td><td>${d.abText}</td><td style="white-space:nowrap"><button class="bo-btn" data-a="daDlg" data-v="${d.id}">Ändern</button> <button class="bo-btn" data-a="daPause" data-v="${d.id}">${d.pause ? 'Fortsetzen' : 'Aussetzen'}</button> <button class="bo-btn rot" data-a="daWeg" data-v="${d.id}">Löschen</button></td></tr>`).join('') || '<tr><td colspan="7" class="bo-mu">Keine Daueraufträge.</td></tr>'}</table>`;
  },
  async a_daDlg(v) {
    const k = this.d.kunde.konten.find(x => x.id === this.kontoM); const d = v ? k.zv.da.find(x => x.id === +v) : null;
    const r = await this.shell.dialog({ titel: d ? 'Dauerauftrag ändern' : 'Neuer Dauerauftrag', breite: 520, html: `<label>Empfänger</label><input name="name" value="${esc(d ? d.name : '')}" ${d ? 'disabled' : ''}><label>IBAN</label><input name="iban" value="${esc(d ? d.iban : '')}" ${d ? 'disabled' : ''} placeholder="DE.."><label>Betrag (€)</label><input name="betrag" value="${d ? String(d.betrag).replace('.', ',') : ''}"><label>Ausführung am (Tag des Monats)</label><input name="tag" value="${d ? d.tag : '1'}"><label>Erste Ausführung ab (TT.MM.JJJJ)</label><input name="ab" value="${d ? esc(d.abText) : ''}" placeholder="leer = morgen"><label>Verwendungszweck</label><input name="zweck" value="${esc(d ? d.zweck : '')}">`, knoepfe: [[d ? 'Ändern' : 'Anlegen', 'pri'], ['Abbrechen']] });
    if (r.knopf === 0) await this.tu('zv_dauerauftrag', { konto: this.kontoM, id: d ? d.id : null, ...r.werte }, d ? 'Dauerauftrag geändert.' : 'Dauerauftrag angelegt.');
  },
  async a_daPause(v) { const k = this.d.kunde.konten.find(x => x.id === this.kontoM); const d = k.zv.da.find(x => x.id === +v); await this.tu('zv_dauerauftrag', { konto: this.kontoM, id: d.id, pause: !d.pause }, d.pause ? 'Dauerauftrag läuft wieder.' : 'Dauerauftrag ausgesetzt.'); },
  async a_daWeg(v) { const k = this.d.kunde.konten.find(x => x.id === this.kontoM); const d = k.zv.da.find(x => x.id === +v); const r = await this.shell.dialog({ titel: 'Dauerauftrag löschen?', html: `<p>${esc(d.name)} · ${eur(d.betrag)} · ${esc(d.zweck)}</p>`, knoepfe: [['Löschen', 'pri'], ['Abbrechen']] }); if (r.knopf === 0) await this.tu('zv_dauerauftrag', { konto: this.kontoM, id: d.id, loeschen: true }, 'Dauerauftrag gelöscht.'); },

  // ---------- Lastschriften
  obLs(k) {
    const z = k.zv;
    return `<div class="ob-leiste"><b style="flex:1">Lastschriftgläubiger und Mandate</b><button class="bo-btn" data-a="ciSperrDlg">Gläubiger-ID sperren …</button></div>
      <table class="bo-t"><tr><th>Gläubiger</th><th>Gläubiger-ID</th><th>Mandatsreferenz</th><th class="r">zuletzt</th><th>Turnus</th><th>Status</th><th></th></tr>${z.glaeubiger.map(g => `<tr><td><b>${esc(g.name)}</b>${g.ohneMandat ? ' <span class="bo-tag r">kein Mandat bekannt</span>' : ''}</td><td class="bo-mono" style="font-size:11.5px">${esc(g.ci)}</td><td class="bo-mono" style="font-size:11.5px">${esc(g.mref || '')}</td><td class="r">${eur(g.betrag)}</td><td>${{ monat: 'monatlich', quartal: 'vierteljährlich', jahr: 'jährlich', einmalig: 'einmalig' }[g.rhythmus] || ''}</td><td>${g.gesperrt ? '<span class="bo-tag r">gesperrt</span>' : '<span class="bo-tag g">zugelassen</span>'}${z.limit && z.limit.ci === g.ci ? ` <span class="bo-tag o">max. ${eur(z.limit.max)}</span>` : ''}</td><td>${g.gesperrt ? `<button class="bo-btn" data-a="ciFrei" data-v="${esc(g.ci)}">Freigeben</button>` : `<button class="bo-btn rot" data-a="ciSperr" data-v="${esc(g.ci)}|${esc(g.name)}">Sperren</button>`}</td></tr>`).join('') || '<tr><td colspan="7" class="bo-mu">Noch keine Lastschriften.</td></tr>'}</table>
      <p class="bo-mu" style="font-size:12px;margin-top:10px">Rückgabe einzelner Lastschriften unter „Umsätze“ (Buchung anklicken). Sperren wirken auf künftige Lastschriften (Art. 5 Abs. 3 SEPA-VO).</p>`;
  },
  async a_ciSperr(v) { const [ci, name] = v.split('|'); await this.tu('zv_sperren', { konto: this.kontoM, ci, name }, 'Gläubiger gesperrt.'); },
  async a_ciFrei(v) { await this.tu('zv_entsperren', { konto: this.kontoM, ci: v }, 'Gläubiger wieder zugelassen.'); },
  async a_ciSperrDlg() { const r = await this.shell.dialog({ titel: 'Gläubiger-ID sperren', html: '<label>Gläubiger-Identifikationsnummer</label><input name="ci" placeholder="DE98ZZZ09999999999"><label>Name (optional)</label><input name="name">', knoepfe: [['Sperren', 'pri'], ['Abbrechen']] }); if (r.knopf === 0) await this.tu('zv_sperren', { konto: this.kontoM, ci: r.werte.ci, name: r.werte.name }, 'Gläubiger gesperrt.'); },

  // ---------- Kontowechsel (ZKG)
  obWechsel(k) {
    const z = k.zv; const w = z.wechsel;
    const form = (titel, knopf, aktion, werte = {}) => `<div class="bo-card"><h3>${titel}</h3><div class="bo-f"><label>Bisherige Bank</label><input disabled value="${esc(werte.bank || 'wird aus der IBAN ermittelt')}"><label>IBAN bisheriges Konto</label><input data-k="zk_iban" placeholder="DE.." value="${esc(werte.iban || '')}"><label>Wechseldatum</label><input data-k="zk_datum" placeholder="leer = frühestmöglich (${z.minDatum})" value="${esc(werte.datum || '')}"></div>
      ${aktion === 'zkErfassen' ? `<div style="margin:10px 0 4px;font-size:12.8px;display:grid;gap:4px">${[['da', 'Daueraufträge übernehmen'], ['gl', 'Lastschriftgläubiger informieren'], ['zahler', 'Zahler (Arbeitgeber, Rente, Kindergeld) informieren'], ['saldo', 'Altes Konto schließen, Restguthaben übertragen']].map(([n, t]) => `<label style="display:flex;gap:6px;align-items:center;color:#1a2433"><input type="checkbox" data-k="zk_${n}" checked style="width:auto"> ${t}</label>`).join('')}</div>` : ''}
      <div style="display:flex;gap:8px;margin-top:10px"><button class="bo-btn pri" data-a="${aktion}">${knopf}</button></div><p class="bo-mu" style="font-size:12px;margin-top:8px">Ablauf: Anfrage bei der bisherigen Bank binnen 2 Geschäftstagen, Antwort binnen 5, Umsetzung binnen 5 Geschäftstagen (§§ 21, 22 ZKG). Die Ermächtigung unterschreibt die Kundin/der Kunde am Beratungsplatz.</p></div>`;
    if (z.wechselMoeglich) return `${w ? `<div class="bo-hint" style="margin-bottom:10px">Letzter Kontowechsel: ${tag(ST_W[w.status])}</div>` : ''}${form('Kontowechselhilfe nach §§ 20 ff. ZKG', 'Ermächtigung unterschreiben lassen', 'zkErfassen')}`;
    const links = `${w.beleg ? `<span class="bo-beleg" data-a="beleg" data-v="${w.beleg}"><span class="pdf">PDF</span>Ermächtigung</span>` : ''}${w.listeBeleg ? `<span class="bo-beleg" data-a="beleg" data-v="${w.listeBeleg}"><span class="pdf">PDF</span>Übermittlung ${esc(w.bankName)}</span>` : ''}`;
    const kopf = `<div class="bo-card"><h3>Kontowechsel von ${esc(w.bankName)} <span class="r">${tag(ST_W[w.status])}</span></h3><div class="bo-g3" style="font-size:12.8px"><div><b>Bisheriges Konto</b><br><span class="bo-mono">${esc(w.ibanAlt)}</span></div><div><b>Wechseldatum</b><br>${w.datum}</div><div><b>Frist</b><br>${w.status === 'erfasst' ? 'Anfrage bis ' + w.fristAnf + ' 17:00' : w.status === 'liste' ? 'Umsetzung bis ' + w.fristUmsetzung : '–'}</div></div>${w.hinweis ? `<div class="bo-hint" style="margin-top:8px">Notiz aus dem Gespräch: ${esc(w.hinweis)}</div>` : ''}<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">${links}</div>
      ${w.status === 'erfasst' ? `<div style="margin-top:10px"><button class="bo-btn pri" data-a="zkAnf" data-v="${w.id}">Informationen bei ${esc(w.bankName)} anfordern (§ 21 ZKG)</button></div>` : ''}
      ${w.status === 'angefordert' ? '<div class="bo-mu" style="margin-top:10px">Warte auf die Liste der bisherigen Bank (höchstens 5 Geschäftstage).</div>' : ''}</div>`;
    const korr = w.status === 'abgelehnt' ? form('Angaben korrigieren und erneut anfragen', 'Erneut anfragen', 'zkKorr', { bank: w.bankName, iban: w.ibanAlt, datum: w.datum }) : '';
    const art = { ein: 'Eingang', da: 'Dauerauftrag', ls: 'Lastschrift' };
    const liste = w.liste.length ? `<div class="bo-card"><h3>Liste der bisherigen Bank <small>${w.liste.filter(x => x.erledigt || x.weg).length} von ${w.liste.length} bearbeitet</small></h3><table class="bo-t"><tr><th>Art</th><th>Name</th><th>IBAN / Gläubiger-ID</th><th class="r">Betrag</th><th>Termin</th><th>Erledigt</th><th></th></tr>${w.liste.map(x => `<tr><td>${art[x.art]}</td><td><b>${esc(x.name)}</b>${x.zweck ? `<div class="bo-mu" style="font-size:11.5px">${esc(x.zweck)}</div>` : ''}</td><td class="bo-mono" style="font-size:11.5px">${esc(x.iban || x.ci || '')}${x.mref ? '<br>' + esc(x.mref) : ''}</td><td class="r">${eur(x.betrag)}</td><td>${x.rhythmus && x.rhythmus !== 'monat' ? (x.rhythmus === 'quartal' ? 'vierteljährl.' : 'jährlich') : 'monatl.'} zum ${x.tag}.</td><td>${x.erledigt ? `<span class="bo-tag g">${x.erledigt}</span>` : x.weg ? '<span class="bo-tag n">nicht übernommen</span>' : '<span class="bo-tag o">offen</span>'}</td><td style="white-space:nowrap">${!x.erledigt && !x.weg && ['liste', 'abgeschlossen'].includes(w.status) ? `${x.art === 'da' ? `<button class="bo-btn pri" data-a="zkDa" data-v="${x.id}">Einrichten …</button>` : `<button class="bo-btn pri" data-a="zkOk" data-v="${x.id}">${x.art === 'ls' ? 'Gläubiger informieren' : 'Zahler informieren'}</button>`} <button class="bo-btn" data-a="zkWeg" data-v="${x.id}">Nicht übernehmen</button>` : ''}</td></tr>`).join('')}</table></div>` : '';
    const log = `<div class="bo-card"><h3>Verlauf</h3>${w.log.map(l => `<div style="font-size:12.5px;padding:2px 0"><span class="bo-mu">${l.datum}</span> · ${esc(l.text)}</div>`).join('')}</div>`;
    return kopf + korr + liste + log;
  },
  wwert(n) { const x = $(`[data-k="${n}"]`, this.el); return x ? (x.type === 'checkbox' ? x.checked : x.value) : ''; },
  async a_zkErfassen() { const k = this.d.kunde.konten.find(x => x.id === this.kontoM); await this.tu('zkg_erfassen', { konto: this.kontoM, iban: this.wwert('zk_iban'), datum: this.wwert('zk_datum') || (k && k.zv && k.zv.minDatum) || '', da: this.wwert('zk_da'), gl: this.wwert('zk_gl'), zahler: this.wwert('zk_zahler'), saldo: this.wwert('zk_saldo') }, 'Ermächtigung unterschrieben. Jetzt binnen 2 Geschäftstagen bei der bisherigen Bank anfragen.'); },
  async a_zkAnf(v) { await this.tu('zkg_anfordern', { id: +v }, 'Anfrage an die bisherige Bank gesendet.'); },
  async a_zkKorr() { const k = this.d.kunde.konten.find(x => x.id === this.kontoM); await this.tu('zkg_korrigieren', { id: k.zv.wechsel.id, iban: this.wwert('zk_iban'), datum: this.wwert('zk_datum') }, 'Korrigiert und erneut angefragt.'); },
  async a_zkOk(v) { const k = this.d.kunde.konten.find(x => x.id === this.kontoM); await this.tu('zkg_umsetzen', { id: k.zv.wechsel.id, item: v }, 'Mitteilung mit der neuen IBAN versendet.'); },
  async a_zkWeg(v) { const k = this.d.kunde.konten.find(x => x.id === this.kontoM); await this.tu('zkg_umsetzen', { id: k.zv.wechsel.id, item: v, aktion: 'weg' }, 'Wird nicht übernommen.'); },
  async a_zkDa(v) {
    const k = this.d.kunde.konten.find(x => x.id === this.kontoM); const w = k.zv.wechsel; const x = w.liste.find(i => i.id === v);
    const r = await this.shell.dialog({ titel: 'Dauerauftrag aus der Liste einrichten', breite: 520, html: `<label>Empfänger</label><input disabled value="${esc(x.name)}"><label>IBAN</label><input disabled value="${esc(x.iban)}"><label>Betrag (€)</label><input name="betrag" value="${String(x.betrag).replace('.', ',')}"><label>Ausführung am (Tag des Monats)</label><input name="tag" value="${x.tag}"><label>Erste Ausführung (TT.MM.JJJJ)</label><input name="ab" value="${w.datum}"><p class="bo-mu" style="font-size:12px">Bis zum Wechseldatum führt die bisherige Bank den Dauerauftrag noch aus.</p>`, knoepfe: [['Einrichten', 'pri'], ['Abbrechen']] });
    if (r.knopf === 0) await this.tu('zkg_umsetzen', { id: w.id, item: v, ...r.werte }, 'Dauerauftrag eingerichtet.');
  },

  // ---------- Karten (girocard, Visa)
  obKarten(k) {
    const l = k.karten || []; const st = { bestellt: ['in Produktion/Versand', 'o'], beantragt: ['bei PAYONE in Prüfung', 'b'], aktiv: ['aktiv', 'g'], gesperrt: ['gesperrt', 'r'], abgelehnt: ['abgelehnt', 'n'] };
    const karte = c => `<div style="display:flex;gap:16px;align-items:flex-start;padding:12px;border:1px solid #e3e8ef;border-radius:10px">
      <div class="ob-karte ${c.art} ${['gesperrt', 'abgelehnt'].includes(c.status) ? 'aus' : ''}"><span class="lg">${c.art === 'giro' ? 'MKB' : 'MKB'}</span><div class="chip"></div><div class="nr">${c.art === 'giro' ? 'girocard · ' + esc(c.nr) : esc(c.nr)}</div>${c.ablauf ? `<div class="ab">gültig bis ${esc(c.ablauf)}</div>` : ''}<div class="nm"><span>${esc(c.name)}</span></div>${c.art === 'visa' ? '<span class="vs">VISA</span>' : '<span class="vs" style="font-size:13px;font-style:normal;font-weight:700">girocard</span>'}</div>
      <div style="font-size:12.8px;display:grid;gap:3px"><b style="font-size:14px;color:#002B5C">${esc(c.stufeName)}</b><span>${tag(st[c.status] || [c.status, 'n'])}</span><span>Bestellt ${c.bestelltText}${c.ankunftText && c.status === 'bestellt' ? ` · Karte kommt ca. ${c.ankunftText}, PIN-Brief ca. ${c.pinText}` : ''}</span>${c.art === 'visa' ? `<span>Verfügungsrahmen <b>${eur(c.limit, 0)}</b> · Jahresentgelt ${eur(c.gebuehr, 0)} · Abrechnung monatlich per Lastschrift</span>` : ''}${c.grund ? `<span class="ob-rot">${esc(c.grund)}${c.verlust ? ' · Ausfall ' + eur(c.verlust) : ''}</span>` : ''}
      <div style="display:flex;gap:6px;margin-top:6px">${c.schufa ? `<button class="bo-btn" data-a="beleg" data-v="${c.schufa}">SCHUFA-Auskunft</button>` : ''}${['aktiv', 'bestellt'].includes(c.status) ? `<button class="bo-btn rot" data-a="karteSperr" data-v="${c.id}">Karte sperren …</button>` : ''}${c.art === 'giro' && c.status === 'gesperrt' && !l.some(x => x.art === 'giro' && ['bestellt', 'aktiv'].includes(x.status)) ? '<button class="bo-btn pri" data-a="girocard" data-v="ersatz">Ersatzkarte bestellen</button>' : ''}</div></div></div>`;
    const hatGiro = l.some(c => c.art === 'giro' && ['bestellt', 'aktiv'].includes(c.status)); const hatVisa = l.some(c => c.art === 'visa' && ['beantragt', 'bestellt', 'aktiv'].includes(c.status));
    return `<div class="ob-leiste"><b style="flex:1">Karten zum Konto</b>${hatGiro || l.some(c => c.art === 'giro') ? '' : '<button class="bo-btn pri" data-a="girocard">girocard bestellen</button>'}${hatVisa ? '' : '<button class="bo-btn" data-a="visaDlg">Visa-Kreditkarte beantragen …</button>'}</div>
      <div style="display:grid;gap:12px">${l.map(karte).join('') || '<div class="bo-hint">Noch keine Karte. Zu jedem Girokonto gehört eine girocard (Herstellung 7,50 € über den Kartenservice, Versand 4–6 Geschäftstage, PIN-Brief getrennt).</div>'}</div>
      <p class="bo-mu" style="font-size:12px;margin-top:12px">Visa über Kartenpartner PAYONE: Die MKB gibt die Karte heraus und trägt das Ausfallrisiko aus dem Verfügungsrahmen. Erträge: Jahresentgelt und Interchange, Aufwand 1,50 € je Karte und Monat.</p>`;
  },
  async a_girocard(v) { await this.tu('karte_giro', { konto: this.kontoM, ersatz: v === 'ersatz' }, r => `girocard bestellt, kommt ca. am ${r.ankunft}. PIN-Brief folgt getrennt.`); },
  async a_karteSperr(v) { const r = await this.shell.dialog({ titel: 'Karte sperren', html: '<label>Grund</label><select name="g" style="width:100%"><option>Verlust</option><option>Diebstahl</option><option>Missbrauchsverdacht</option><option>Kundenwunsch</option></select><p class="bo-mu" style="font-size:12px">Die Sperre gilt sofort und kann nicht aufgehoben werden. Danach Ersatzkarte bestellen.</p>', knoepfe: [['Sperren', 'pri'], ['Abbrechen']] }); if (r.knopf === 0) await this.tu('karte_sperren', { konto: this.kontoM, karte: +v, grund: r.werte.g }, 'Karte gesperrt.'); },
  async a_visaDlg() {
    const r = await this.shell.dialog({ titel: 'Visa-Kreditkarte beantragen (PAYONE)', breite: 540, html: `<label>Karte</label><select name="stufe" style="width:100%"><option value="classic">MKB Visa Classic · 29 €/Jahr · Rahmen 500–2.500 €</option><option value="gold">MKB Visa Gold · 79 €/Jahr · Rahmen 2.500–10.000 €</option></select><label style="margin-top:8px;display:block">Verfügungsrahmen (€)</label><input name="limit" placeholder="z. B. 1500"><p class="bo-mu" style="font-size:12px;margin-top:8px">Mit dem Antrag wird die SCHUFA abgefragt. PAYONE lehnt nur bei schlechter Bonität ab – ob der Rahmen zum Einkommen passt, entscheidest du. Fällt die Person aus, trägt die MKB den Kartenumsatz.</p>`, knoepfe: [['Beantragen', 'pri'], ['Abbrechen']] });
    if (r.knopf === 0) await this.tu('karte_visa', { konto: this.kontoM, stufe: r.werte.stufe, limit: r.werte.limit }, 'Antrag an PAYONE übermittelt. Entscheidung am nächsten Geschäftstag.');
  },

  // ---------- Service (bisherige Knöpfe)
  obService(k) {
    const giro = k.produkt === 'giro';
    return `${(k.sperrenListe || []).length ? `<div class="bo-hint" style="background:#fdeaea;border-color:#e7a0a0;margin-bottom:8px"><b>Gesperrt</b> · verfügbar ${eur(k.verfuegbar)}${k.pkonto ? ' · P-Konto (Freibetrag 1.555 €/Monat)' : ''}${k.sperrenListe.map(s => `<div style="display:flex;gap:8px;align-items:center;margin-top:4px"><span>${esc(s.name)}${s.betrag ? ' · ' + eur(s.betrag) : ''} · ${esc(s.az)} · seit ${s.seitText}</span><button class="bo-btn" style="margin-left:auto" data-a="entsperren" data-v="${s.id}">Aufheben</button></div>`).join('')}</div>` : ''}
      <div class="ob-svc">${[
        ['ueberw', 'Überweisung ausführen', 'Einzelüberweisung, auch trotz Sperre (Rückruf, Bestatter, Erben)'],
        ...(giro ? [['svcWert:dispo', 'Dispo ändern', `Aktuell ${eur(k.dispo || 0, 0)}`], ['svc:karte_sperren', 'Girocard sperren', 'Bei Verlust oder Diebstahl (Sperr-Notruf 116 116)'], ...(!k.pkonto ? [['pkonto', 'In P-Konto umwandeln', 'Pfändungsschutz, Freibetrag 1.555 €']] : [])] : []),
        ['auszugDlg', 'Kontoauszug drucken', 'PDF für einen Zeitraum'],
        ['svcWert:gebuehr_erstatten', 'Entgelt erstatten', 'Kulanzgutschrift'],
        ['svcWert:adresse', 'Adresse ändern', 'Neue Anschrift im Stamm'],
        ['sperre', 'Konto sperren …', 'Voll-, Betrags-, Nachlass-, Pfändungs- oder Sanktionssperre'],
        ['svc:kuendigen', 'Konto auflösen', 'Saldo muss ausgeglichen sein'],
      ].map(([a, t, s]) => { const [fn, val] = a.split(':'); return `<div class="ob-sv" data-a="${fn}" ${val ? `data-v="${val}"` : ''}><b>${t}</b><small>${s}</small></div>`; }).join('')}</div>`;
  },
};
