// BankOS: Kernbanksystem der MKB (Kunden, Konten, Kasse, Kredit, Mahnwesen, Treasury, Meldewesen, Eigenbetrieb, Produkte)
import { App, api, esc, $, $$ } from '../lib.js';
import { KontoAnsicht } from './kontoansicht.js';

const eur = (x, d = 2) => (x == null || isNaN(x) ? '–' : (+x).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d }) + ' €');
const pz = (x, d = 1) => x == null ? '–' : (Math.min(9.99, x) * 100).toFixed(d).replace('.', ',') + ' %';
const zp = x => (+x).toFixed(2).replace('.', ',') + ' %';
const ST = { in_pruefung: ['In Prüfung', 'b'], zugesagt_angebot: ['Angebot raus', 'o'], zugesagt: ['Zugesagt', 'g'], abgelehnt: ['Abgelehnt', 'n'], zurueckgezogen: ['Zurückgezogen', 'n'], laufend: ['Laufend', 'g'], rueckstand: ['Rückstand', 'r'], gekuendigt: ['Gekündigt', 'r'], getilgt: ['Getilgt', 'n'], abgeschrieben: ['Abgeschrieben', 'n'], offen: ['Offen', 'o'], bezahlt: ['Bezahlt', 'g'], reklamiert: ['Reklamiert', 'b'], storniert: ['Storniert', 'n'], aktiv: ['Aktiv', 'g'], aufgeloest: ['Aufgelöst', 'n'] };
const tag = s => { const x = ST[s] || [s, 'n']; return `<span class="bo-tag ${x[1]}">${x[0]}</span>`; };
const NAV = [['start', 'Cockpit'], ['kunden', 'Kunden'], ['kasse', 'Kasse'], ['kredit', 'Kreditanträge'], ['bestand', 'Kreditbestand'], ['gwg', 'Geldwäsche (GwG)'], ['treasury', 'Treasury'], ['meldewesen', 'Meldewesen'], ['eigen', 'Eigenbetrieb'], ['produkte', 'Produkte & Konditionen']];
const BELEG = { ausweis: 'Ausweis', gehalt: 'Gehaltsabrechnung', kontoauszug: 'Kontoauszug', expose: 'Exposé', bwa: 'BWA', jahresabschluss: 'Jahresabschluss', schufa: 'SCHUFA', bareinzahlung: 'Bargeld' };

export default class BankOS extends App {
  constructor(shell, opt = {}) { super(shell); this.b = opt.bereich || 'start'; this.id = null; this.tab = 'uebersicht'; this.neu = !!opt.besuch; this.msg = null; this.sel = null; this.stichtag = 'aktuell'; }
  sigKey() { return 'bankos'; }
  oeffnen(opt = {}) { if (opt.bereich) this.b = opt.bereich; if (opt.besuch) { this.b = 'kunden'; this.neu = true; this.id = null; this.wiz = null; } if (opt.id) this.id = opt.id; this.aktualisieren(); }
  async aktualisieren() {
    if (this.b !== 'kunden') this.wiz = null;
    if (this.wiz) this.id = this.wiz.bid;
    const q = { bereich: this.b }; if (this.id) q.id = this.id; if (this.q) q.q = this.q;
    this.d = await api.get('/api/bankos', q);
    // Kunde am Beratungsplatz: Neukunde -> Kontoeröffnung als Vorgang, Bestandskunde -> Kundenakte
    if (this.b === 'kunden' && this.neu) { const b = this.d.besuch; this.neu = false; if (b && !b.stamm) { this.wiz = { bid: b.bid, schritt: 1 }; return this.aktualisieren(); } if (b) { this.id = b.bid; return this.aktualisieren(); } }
    this.fd = this.wiz && this.d.besuch && this.d.besuch.bid === this.wiz.bid ? await api.get('/api/filiale') : null;
    this.render();
  }
  async tu(typ, daten, ok) { const r = await api.aktion(typ, daten); if (r.fehler) { this.msg = { err: r.fehler, liste: r.liste }; } else { this.msg = ok ? { ok: typeof ok === 'function' ? ok(r) : ok } : null; } await this.shell.sofort(); await this.aktualisieren(); return r; }
  wert(k) { const x = $(`[data-k="${k}"]`, this.el); return x ? (x.type === 'checkbox' ? x.checked : x.value) : ''; }
  render() {
    const d = this.d; if (!d) return;
    const auf = d.cockpit ? d.cockpit.aufgaben.length : '';
    const body = ({ start: () => this.start(), kunden: () => this.kunden(), kasse: () => this.kasse(), kredit: () => this.kredit(), bestand: () => this.bestand(), gwg: () => this.gwg(), treasury: () => this.treasury(), meldewesen: () => this.melde(), eigen: () => this.eigen(), produkte: () => this.produkte() }[this.b] || (() => this.ausbau()))();
    const nav = NAV.concat((d.phase >= 1 ? [['personal', 'Personal'], ['filialen', 'Filialen']] : [])).concat([['konzern', d.phase >= 2 ? 'Konzern & Strategie' : 'Ziele & Prüfungen']]);
    this.zeichne(`<div class="bo"><div class="bo-side"><div class="bo-logo"><img src="img/mkb-weiss.png" alt="MKB"></div>${nav.map(([k, t]) => `<div class="bo-nv ${this.b === k ? 'on' : ''}" data-a="nav" data-v="${k}">${t}${k === 'start' && auf ? `<i>${auf}</i>` : ''}</div>`).join('')}
      <div style="margin-top:auto;font-size:11.5px;color:#7f97b8;padding:10px">BankOS 7.4 · Lindner Banksoftware<br>Mandant 0001 MKB</div></div>
      <div class="bo-main"><div class="bo-top"><input data-k="suche" placeholder="Kunde, Kontonummer, Darlehen … (Enter)" value="${esc(this.q || '')}">${d.besuch ? `<span class="bo-bes" data-a="besuch">Am Platz: ${esc(d.besuch.name)}</span>` : ''}<div class="r"><span>${d.heute} · ${d.uhr}</span><span class="bo-me">AM</span></div></div>
      <div class="bo-body" data-s="body-${this.b}">${this.msg ? (this.msg.err ? `<div class="bo-err">${esc(this.msg.err)}${this.msg.liste ? '<ul style="margin:4px 0 0 18px;padding:0">' + this.msg.liste.map(x => `<li>${esc(x)}</li>`).join('') + '</ul>' : ''}</div>` : `<div class="bo-hint">${esc(this.msg.ok)}</div>`) : ''}${body}</div>
      <div class="bo-st"><span><i></i>Verbunden · Rechenzentrum Köln</span><span>Mandant MKB · Filiale 001 Siegburg</span><span class="rt">Benutzer MILOVANOVIC (Vorstand)</span></div></div>${this.modal || (this.kontoM ? this.kontoModal() : '')}</div>`);
    const ws = $('[data-k="wsag"]', this.el); if (ws) ws.onkeydown = e => { if (e.key === 'Enter') this.a_wSagen(); };
    const s = $('[data-k="suche"]', this.el); if (s) s.onkeydown = e => { if (e.key === 'Enter') { this.q = s.value.trim(); this.b = 'kunden'; this.id = null; this.neu = false; this.msg = null; this.aktualisieren(); } };
  }
  a_nav(v) { this.b = v; this.id = null; this.wiz = null; this.neu = false; this.msg = null; this.modal = null; this.kontoM = null; this.sel = null; this.tab = 'uebersicht'; this.aktualisieren(); }
  a_besuch() { this.b = 'kunden'; this.msg = null; this.modal = null; this.kontoM = null; const b = this.d.besuch; if (this.wiz && this.wiz.bid === b.bid) return this.render(); this.wiz = null; if (b.stamm) { this.id = b.bid; this.neu = false; } else { this.wiz = { bid: b.bid, schritt: 1 }; } this.aktualisieren(); }
  a_zu() { this.modal = null; this.render(); }
  a_beleg(v) { this.shell.oeffne('acrobat', { beleg: +v }); }
  a_rechnungPdf(v) { this.shell.oeffne('acrobat', { rechnung: +v }); }

  // ---------- Cockpit
  start() {
    const c = this.d.cockpit; const k = c.kz;
    const kpi = (t, w, sub, amp) => `<div class="bo-kpi">${amp ? `<span class="amp ${amp}"></span>` : ''}<span>${t}</span><b>${w}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
    const mo = c.monate; const max = Math.max(1, ...mo.map(m => Math.abs(m.guv ? (m.guv.zinsertrag - m.guv.zinsaufwand + m.guv.provision - m.guv.personal - m.guv.sach - m.guv.afa - m.guv.risiko - m.guv.sonstAufwand + m.guv.sonstErtrag) : 0)));
    const bars = mo.map((m, i) => { const e = m.guv.zinsertrag - m.guv.zinsaufwand + m.guv.provision - m.guv.personal - m.guv.sach - m.guv.afa - m.guv.risiko - m.guv.sonstAufwand + m.guv.sonstErtrag + (m.guv.provAufwand ? -m.guv.provAufwand : 0); const h = Math.abs(e) / max * 60; return `<rect x="${i * 46 + 10}" y="${e >= 0 ? 70 - h : 70}" width="30" height="${Math.max(1, h)}" fill="${e >= 0 ? '#1A5FAB' : '#D70000'}"><title>${m.iso}: ${eur(e, 0)}</title></rect><text x="${i * 46 + 25}" y="148" font-size="10" text-anchor="middle" fill="#6b7787">${m.iso.slice(5, 7)}/${m.iso.slice(2, 4)}</text>`; }).join('');
    return `<div class="bo-h1">Cockpit <small>Milovanovic Kreditbank AG · Phase ${c.phase}</small></div>
      <div class="bo-g5">${kpi('Gesamtkapitalquote', pz(k.quote), 'Mindestanforderung 12 %', k.ampel.quote)}${kpi('LCR', k.lcr > 9 ? '> 900 %' : pz(k.lcr, 0), 'Mindestens 100 %', k.ampel.lcr)}${kpi('Leverage Ratio', pz(k.leverage), 'Mindestens 3 %', k.ampel.leverage)}${kpi('Größter Kreditnehmer', pz(k.grossQuote), 'Grenze 25 % des Eigenkapitals', k.ampel.gross)}${kpi('Bundesbankkonto', eur(k.bundesbank, 0), 'Mindestreserve ' + eur(k.mindestreserve, 0), k.ampel.mr)}</div>
      <div class="bo-g5" style="margin-top:10px">${kpi('Bilanzsumme', eur(k.aktiva, 0))}${kpi('Eigenkapital', eur(k.ek, 0), 'Kernkapital ' + eur(k.kernkapital, 0))}${kpi('Ergebnis lfd. Jahr', `<span class="${k.ergebnis < 0 ? 'bo-rd' : 'bo-gr'}">${eur(k.ergebnis, 0)}</span>`)}${kpi('Kundeneinlagen', eur(k.einlagen, 0))}${kpi('Kundenkredite', eur(k.kredite, 0), k.kunden + ' Kunden')}</div>
      <div class="bo-g2" style="margin-top:10px"><div class="bo-card"><h3>Aufgaben <small>${c.aufgaben.length}</small></h3><div style="max-height:330px;overflow:auto">${c.aufgaben.map(a => `<div class="bo-auf ${a.dringend ? 'drg' : ''}" data-a="aufgabe" data-v="${a.art}:${a.id}"><span class="d"></span><span>${esc(a.text)}</span>${a.frist ? `<small>bis ${a.frist}</small>` : ''}</div>`).join('') || '<div class="bo-mu">Keine offenen Aufgaben.</div>'}</div></div>
      <div><div class="bo-card"><h3>Monatsergebnis <small>nach Risikovorsorge, vor Steuern</small></h3><svg class="bo-chart" viewBox="0 0 560 155"><line x1="0" y1="70" x2="560" y2="70" stroke="#c9d3df"/>${bars}</svg></div>
      <div class="bo-card"><h3>Markt <small>EZB-Einlagefazilität ${zp(c.leitzins)} · 10-j. Bund ${zp(c.kapital)}</small></h3>${c.zuege.map(z => `<div style="font-size:12.5px;padding:2px 0">${z.datum} · ${esc(z.text)}</div>`).join('') || '<div class="bo-mu">Keine Konditionsänderungen der Konkurrenz.</div>'}</div>
      <div class="bo-card"><h3>Lage</h3>${[['Kundenzufriedenheit', c.werte.kunden], ['Ruf in der Region', c.werte.ruf], ['Vertrauen der Aufsicht', c.werte.aufsicht]].map(([t, w]) => `<div style="display:flex;gap:10px;align-items:center;font-size:12.5px;margin:4px 0"><span style="width:160px">${t}</span><div class="bo-bar" style="flex:1"><i style="width:${w}%;background:${w < 35 ? '#D70000' : w < 50 ? '#f0a020' : '#1A5FAB'}"></i></div><b style="width:30px;text-align:right">${Math.round(w)}</b></div>`).join('')}</div>
      ${c.ziele ? `<div class="bo-card"><h3>Ziele ${esc(c.ziele.titel)}</h3>${c.ziele.liste.map(z => `<div style="font-size:12.5px;padding:2px 0">${z.ok ? '✅' : '⬜'} ${esc(z.text)} <span class="bo-mu">${esc(z.stand || '')}</span></div>`).join('')}</div>` : ''}</div></div>`;
  }
  a_aufgabe(v) { const [art, id] = v.split(':'); this.msg = null; if (art === 'antrag') { this.b = 'kredit'; this.id = +id; this.tab = 'uebersicht'; } else if (art === 'rechnung') { this.b = 'eigen'; this.sel = +id; } else if (art === 'meldung') { this.shell.oeffne('edge', { tab: 'extranet' }); return; } else if (art === 'mvp') { this.shell.oeffne('edge', { tab: 'mvp' }); return; } else if (art === 'gwg') { this.b = 'gwg'; } else { this.b = 'bestand'; this.sel = +id; } this.aktualisieren(); }

  // ---------- Kunden
  kunden() {
    const d = this.d; const liste = d.kunden || [];
    if (this.wiz) return this.wizard();
    if (this.neu) return `<div class="bo-split"><div class="l">${this.kundenListe(liste)}</div><div class="m">${this.kundeForm()}</div></div>`;
    if (d.kunde && !d.kunde.fehler && this.id) return this.kundeDetail(d.kunde);
    return this.kundenListe(liste, true);
  }
  kundenListe(liste, voll) {
    return `<div class="bo-card" style="padding:0"><div style="display:flex;gap:6px;padding:10px;align-items:center"><b style="flex:1;font-size:14.5px;color:#0b2447">Kunden <span class="bo-mu" style="font-weight:400">${liste.length}</span></b>${this.d.besuch && !this.d.besuch.stamm ? `<button class="bo-btn pri" data-a="kundeNeu">Neukunde am Platz: Kontoeröffnung starten</button>` : ''}</div>
      <div style="max-height:calc(100vh - 230px);overflow:auto"><table class="bo-t"><tr><th>Name</th><th>Kd.-Nr.</th>${voll ? '<th>Ort</th><th>Kunde seit</th><th class="r">Konten</th><th class="r">Kredite</th>' : ''}<th class="r">Saldo</th></tr>${liste.map(k => `<tr class="k ${this.id === k.id ? 'on' : ''}" data-a="kunde" data-v="${k.id}"><td>${esc(k.name)}${k.firma ? ' <span class="bo-tag n">Firma</span>' : ''}${!k.legit ? ' <span class="bo-tag r" title="Legitimation fehlt">GwG</span>' : ''}${k.gekuendigt ? ' <span class="bo-tag r">gekündigt</span>' : ''}${voll ? '' : `<div class="bo-mu" style="font-size:11.5px">${esc(k.ort)}</div>`}</td><td class="bo-mono">${k.nr}</td>${voll ? `<td>${esc(k.ort)}</td><td>${k.seit}</td><td class="r">${k.konten}</td><td class="r">${k.kredite}</td>` : ''}<td class="r">${eur(k.saldo)}</td></tr>`).join('') || `<tr><td colspan="7" class="bo-mu">Noch keine Kunden.</td></tr>`}</table></div></div>`;
  }
  async a_kuendDlg() {
    const r = await this.shell.dialog({ titel: 'Geschäftsbeziehung kündigen', html: `<p>Kündigt alle Konten und Karten (Nr. 19 AGB-Banken). Guthaben geht zum Stichtag an das Konto bei der bisherigen Bank. Die Daten bleiben wegen der Aufbewahrungsfristen gespeichert, der Kunde verschwindet aber aus der Kundenliste (über die Suche weiter auffindbar).</p>
      <label style="display:block;margin:6px 0"><input type="radio" name="art" value="ordentlich" checked> Ordentlich, mit zwei Monaten Frist</label>
      <label style="display:block;margin:6px 0"><input type="radio" name="art" value="fristlos"> Fristlos aus wichtigem Grund (z. B. Täuschung, gefälschte Unterlagen) – mit Sperrvermerk</label>
      <label style="display:block;margin-top:8px">Grund (bei fristlos Pflicht, steht im Kündigungsschreiben)</label><textarea name="grund" rows="3" style="width:100%"></textarea>`, breite: 560, knoepfe: [['Kündigen', 'pri'], ['Abbrechen']] });
    if (!r || r.knopf !== 0) return; const x = await this.aktion('kunde_kuendigen', { bid: this.id, art: r.werte.art, grund: r.werte.grund }); if (x && x.ok) this.shell.hinweis(`Gekündigt zum ${x.wirksam}. Kündigungsschreiben liegt in der Kundenakte.`); this.aktualisieren();
  }
  a_kunde(v) { this.id = +v; this.neu = false; this.wiz = null; this.msg = null; this.aktualisieren(); }
  a_kundeNeu() { this.neu = true; this.id = null; this.wiz = null; this.msg = null; this.aktualisieren(); }
  kundeForm() {
    const b = this.d.besuch; const firma = b && b.firma; const bd = this.besuchDetail;
    if (!b) return '<div class="bo-card"><h3>Neuer Kunde</h3><div class="bo-hint">Kunden werden am Beratungsplatz angelegt: Bitte zuerst den Kunden ansprechen und den Ausweis vorlegen lassen.</div></div>';
    const f = (k, t, ph = '') => `<label>${t}</label><input data-k="nk_${k}" placeholder="${ph}">`;
    return `<div class="bo-card"><h3>Neuer Kunde <small>Legitimation nach § 11 GwG · Person am Beratungsplatz</small></h3>
      ${bd && bd.belege.length ? `<div style="margin-bottom:8px">${bd.belege.map(x => `<div class="bo-beleg" data-a="beleg" data-v="${x.id}"><span class="pdf">PDF</span>${esc(x.titel)}<span class="bo-mu" style="margin-left:auto">${x.datum}</span></div>`).join('')}</div>` : '<div class="bo-hint">Noch kein Ausweis vorgelegt. Ohne Ausweis ist keine Legitimation möglich.</div>'}
      <div class="bo-f">${firma ? f('firma', 'Firma (laut Register)') + f('register', 'Registernummer', 'z. B. HRB 12345') + f('wb', 'Wirtschaftlich Berechtigte/r') : ''}${f('name', firma ? 'Name Inhaber/GF' : 'Name')}${f('vorname', 'Vorname')}${f('geb', 'Geburtsdatum', 'TT.MM.JJJJ')}${f('strasse', 'Straße, Hausnr.')}${f('plz', 'PLZ')}${f('ort', 'Ort')}${firma ? '' : f('ausweis', 'Ausweisnummer')}${f('tel', 'Telefon')}${f('mail', 'E-Mail')}${firma ? '' : f('beruf', 'Beruf')}
      <label>PEP-Abfrage</label><label style="color:#1a2433"><input type="checkbox" data-k="nk_pep" style="width:auto"> Keine politisch exponierte Person (Selbstauskunft)</label></div>
      <div style="margin-top:10px;display:flex;gap:8px"><button class="bo-btn pri" data-a="kundeAnlegen">Kunde anlegen</button></div></div>`;
  }
  async a_kundeAnlegen() {
    const k = ['firma', 'register', 'wb', 'name', 'vorname', 'geb', 'strasse', 'plz', 'ort', 'ausweis', 'tel', 'mail', 'beruf', 'pep']; const d = { bid: this.d.besuch.bid }; for (const x of k) d[x] = this.wert('nk_' + x);
    const r = await this.tu('kunde_anlegen', d, r => `Kunde angelegt: Kundennummer ${r.nr}.${r.hinweis ? ' ' + r.hinweis : ''}`);
    if (!r.fehler) { this.neu = false; this.id = this.d.besuch ? this.d.besuch.bid : null; this.aktualisieren(); }
  }
  kundeDetail(k) {
    const s = k.stamm || {}; const pr = k.profil || {}; const firma = k.typ === 'firma';
    const ini = (k.anzeige.split(', ').reverse().join(' ').split(' ').filter(Boolean).map(x => x[0]).slice(0, 2).join('') || '?').toUpperCase();
    const kurz = t => t ? esc(t.length > 90 ? t.slice(0, 88) + '…' : t) : '<span class="bo-mu">–</span>';
    const fehlt = '<span class="ka-fehlt">fehlt – im Gespräch erfragen</span>';
    const tags = [s.legitimiert ? '<span class="ka-st g">legitimiert</span>' : '<span class="ka-st r">Legitimation fehlt</span>', `<span class="ka-st n">${firma ? 'Firmenkunde' : 'Privatkunde'}</span>`, k.konten.some(x => x.produkt === 'giro' && x.status === 'aktiv') ? '<span class="ka-st n">Girokonto</span>' : '', k.beziehung ? `<span class="ka-st r">${k.beziehung.status === 'beendet' ? 'Beziehung beendet' : 'gekündigt zum ' + esc(k.beziehung.wirksam)}</span>` : '', k.beziehung && k.beziehung.sperre ? '<span class="ka-st r">Sperrvermerk</span>' : '', k.verstorben ? `<span class="ka-st r">† ${esc(k.verstorben)}</span>` : ''].join('');
    const kls = x => x.produkt === 'giro' ? 'giro' : 'fest';
    const kachel = x => `<div class="mk-k ${kls(x)} ${x.status !== 'aktiv' ? 'aus' : ''}" data-a="konto" data-v="${x.id}" title="Online-Banking-Ansicht öffnen"><small>${esc(x.name)} · ${x.nr}</small><b>${eur(x.saldo)}</b><span>${esc(x.iban)}</span><em>${x.produkt === 'giro' ? `Dispo ${eur(x.dispo, 0)} · ${eur(x.gebuehr)}/Monat` : `${zp(x.zins)} p. a.${x.faelligText ? ' · fällig ' + x.faelligText : ''}`}${x.status !== 'aktiv' ? ' · ' + (ST[x.status] || [x.status])[0] : ''}${(x.sperrenListe || []).length ? ' · gesperrt' : ''}${x.pkonto ? ' · P-Konto' : ''}</em></div>`;
    const kKredit = x => `<div class="mk-k kred" data-a="kreditBestand" data-v="${x.id}"><small>${esc(x.artName || x.art)} ${x.nr}</small><b>−${eur(x.rest)}</b><span>Rate ${eur(x.rate)} · ${zp(x.zins)}</span><em>${x.rueckstand ? `${x.rueckstand} Rate(n) Rückstand` : (ST[x.status] || [x.status])[0]}</em></div>`;
    const kacheln = k.konten.filter(x => x.status === 'aktiv' || x.saldo).map(kachel).join('') + k.kredite.filter(x => ['laufend', 'rueckstand', 'zugesagt', 'gekuendigt'].includes(x.status)).map(kKredit).join('') + (k.beziehung ? '' : `<div class="mk-k neu" data-a="vorgang" data-v="konto">＋<span>Konto oder Karte eröffnen</span></div>`);
    const karten = k.konten.flatMap(x => (x.karten || []).filter(c => !['gesperrt', 'abgelehnt', 'ersetzt'].includes(c.status)).map(c => ({ ...c, konto: x.id })));
    const giro = k.konten.find(x => x.produkt === 'giro' && x.status === 'aktiv');
    const ums = giro ? giro.umsaetze.slice(0, 6) : [];
    const hw = (k.hinweise || []).map(h => `<div class="${h.w ? 'hw-w' : ''}">${h.w ? '⚠' : 'ⓘ'} ${esc(h.text)}</div>`).join('') || '<div class="bo-mu" style="background:none">Keine Hinweise.</div>';
    const hist = (k.historie || []).map(h => `<div ${h.mail ? `data-a="mailOeffnen" data-v="${h.mail}" class="kl"` : h.antrag ? `data-a="antrag" data-v="${h.antrag}" class="kl"` : ''}><b>${h.datum} ${h.uhr} · ${esc(h.art)}</b>${esc(h.text)}</div>`).join('') || '<div class="bo-mu">Noch keine Kontakte.</div>';
    const vg = (k.vorgaenge || []).map(v => `<div class="ka-ul" ${v.antrag ? `data-a="antrag" data-v="${v.antrag}"` : v.konto ? `data-a="konto" data-v="${v.konto}"` : ''}><span class="ka-ul-n"><b>${esc(v.titel)}</b> ${esc(v.text)}</span><span class="ka-st ${v.st}">${esc(v.stText)}</span></div>`).join('') || '<div class="bo-mu">Keine offenen Vorgänge.</div>';
    const lg = k.legit;
    return `<div class="ka">
      <div class="ka-bar"><span class="bo-btn" data-a="kundenListe">‹ Kunden</span>${k.beziehung ? '' : '<button class="bo-btn pri" data-a="vorgangMenu">＋ Neuer Vorgang ▾</button>'}<button class="bo-btn" data-a="mailAn" ${s.mail ? '' : 'title="Keine E-Mail hinterlegt"'}>✉ Mail an Kunde</button><button class="bo-btn" data-a="anrufen" ${s.tel ? '' : 'title="Keine Telefonnummer hinterlegt"'}>☎ Anrufen</button><button class="bo-btn" data-a="kontaktDlg">Kontaktdaten ändern</button>${k.besuch ? '<span class="bo-tag b" style="align-self:center">sitzt gerade am Beratungsplatz</span>' : ''}${k.beziehung ? '' : '<button class="bo-btn rot" style="margin-left:auto" data-a="kuendDlg">Geschäftsbeziehung kündigen …</button>'}</div>
      <div class="ka-g kd">
       <div class="ka-links">
        <div class="bo-card"><div style="display:flex;gap:10px;align-items:center"><div class="mk-av">${esc(ini)}</div><div><div class="ka-tit" style="font-size:16px">${esc(firma ? (s.firma || k.anzeige) : k.anzeige.split(', ').reverse().join(' '))}</div><div class="bo-mu">Kd.-Nr. ${s.nr || '–'} · seit ${s.seit || ''}</div></div></div><div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:8px">${tags}</div></div>
        <div class="bo-card"><h3>Stammdaten</h3><table class="ka-t">
         <tr><td class="bo-mu">Anschrift</td><td>${esc(s.strasse || '')}<br>${esc((s.plz || '') + ' ' + (s.ort || ''))}</td></tr>
         ${firma ? `<tr><td class="bo-mu">Register</td><td>${esc(s.register || '–')}</td></tr><tr><td class="bo-mu">Inhaber/GF</td><td>${esc(s.vorname + ' ' + s.name)}</td></tr><tr><td class="bo-mu">Wirtsch. Ber.</td><td>${esc(s.wb || '–')}</td></tr>` : `<tr><td class="bo-mu">Geboren</td><td>${esc(s.geb || '')}${k.alter ? ` (${k.alter})` : ''}</td></tr>`}
         <tr><td class="bo-mu">Beruf</td><td>${s.beruf ? esc(s.beruf) : kurz(pr.beruf)}</td></tr>
         ${firma ? '' : `<tr><td class="bo-mu">Netto</td><td>${kurz(pr.netto)}</td></tr><tr><td class="bo-mu">Haushalt</td><td>${kurz(pr.familie)}</td></tr><tr><td class="bo-mu">Wohnen</td><td>${kurz(pr.wohnen)}</td></tr>`}
         <tr><td class="bo-mu">Telefon</td><td>${s.tel ? esc(s.tel) : fehlt}</td></tr><tr><td class="bo-mu">E-Mail</td><td style="word-break:break-all">${s.mail ? esc(s.mail) : fehlt}</td></tr></table>
         <div class="bo-mu" style="font-size:11px;margin-top:6px">Netto, Haushalt usw. stammen aus Gesprächen (Selbstauskunft).</div></div>
        <div class="bo-card"><h3>Legitimation</h3>${lg ? `<div style="display:flex;gap:10px;cursor:pointer" data-a="beleg" data-v="${lg.beleg}"><div class="mk-pa"><div></div></div><div style="font-size:12px">Personalausweis<br><b class="bo-mono">${esc(lg.nr || '')}</b><br>gültig bis ${esc(lg.gueltig || '')}<br>${lg.abgelaufen ? '<span class="ka-st r">abgelaufen</span>' : `<span class="ka-st g">geprüft ${lg.datum.slice(0, 6)}</span>`}</div></div>` : '<div class="ka-fehlt">Kein Ausweis vorgelegt.</div>'}</div>
       </div>
       <div class="ka-mitte">
        <div class="mk-kacheln">${kacheln}</div>
        <div class="ka-drei" style="grid-template-columns:minmax(0,1.3fr) minmax(0,1fr)">
         <div class="bo-card"><h3>Offene Vorgänge</h3>${vg}</div>
         <div class="bo-card"><h3>Karten</h3>${karten.length ? `<div style="display:flex;gap:8px;flex-wrap:wrap">${karten.map(c => `<div class="mk-mini ${c.art === 'visa' ? 'visa' : 'giro'}" data-a="konto" data-v="${c.konto}" title="${esc(c.stufeName)} · ${esc(c.status)}">${c.art === 'visa' ? 'VISA' : 'girocard'}<br>·· ${esc(String(c.nr || '').slice(-4))}<br><small style="font-weight:400">${esc(c.status)}</small></div>`).join('')}</div>` : `<div class="bo-mu">Keine Karten.</div>`}</div>
        </div>
        ${giro ? `<div class="bo-card"><div class="ka-h"><h3>Letzte Umsätze Girokonto</h3><span class="ka-link" style="margin-left:auto;border:0" data-a="konto" data-v="${giro.id}">Online-Banking-Ansicht öffnen ›</span></div><table class="ka-t" style="margin-top:6px">${ums.map(u => `<tr><td>${u.datum.slice(0, 6)}</td><td>${esc(u.text)}</td><td class="r ${u.betrag > 0 ? 'bo-gr' : ''}">${eur(u.betrag)}</td></tr>`).join('') || '<tr><td class="bo-mu">Noch keine Umsätze.</td></tr>'}</table></div>` : ''}
        <div class="ka-drei" style="grid-template-columns:1fr 1fr">
         <div class="bo-card"><h3>Kredite & Anträge</h3>${k.kredite.map(x => `<div class="ka-ul" data-a="kreditBestand" data-v="${x.id}"><span class="ka-ul-n"><b>${x.nr}</b> ${esc(x.artName || '')} · Rest ${eur(x.rest)}</span>${tag(x.status)}</div>`).join('')}${k.antraege.map(a => `<div class="ka-ul" data-a="antrag" data-v="${a.id}"><span class="ka-ul-n"><b>${a.nr}</b> Antrag ${eur(a.betrag, 0)}</span>${tag(a.status)}</div>`).join('') || (k.kredite.length ? '' : '<div class="bo-mu">Keine.</div>')}</div>
         <div class="bo-card"><h3>Dokumente <small>${k.belege.length}</small></h3><div style="max-height:190px;overflow:auto">${k.belege.slice().reverse().map(x => `<div class="bo-beleg" data-a="beleg" data-v="${x.id}"><span class="pdf">PDF</span>${esc(x.titel)}<span class="bo-mu" style="margin-left:auto">${x.datum}</span></div>`).join('') || '<div class="bo-mu">Keine Dokumente.</div>'}</div></div>
        </div>
       </div>
       <div class="ka-rechts">
        <div class="bo-card mk-hw"><h3>Hinweise</h3>${hw}</div>
        <div class="bo-card"><h3>Kontakthistorie</h3><div class="ka-tl" style="max-height:calc(100vh - 470px);min-height:160px;overflow:auto" data-s="khist">${hist}</div>
         <textarea data-k="knotiz" rows="2" placeholder="Notiz zum Kunden …" style="width:100%;margin-top:8px;box-sizing:border-box"></textarea><button class="bo-btn" style="margin-top:4px" data-a="notiz">Notiz speichern</button></div>
       </div>
      </div></div>`;
  }
  a_kundenListe() { this.id = null; this.neu = false; this.msg = null; this.aktualisieren(); }
  a_kreditBestand(v) { this.b = 'bestand'; this.sel = +v; this.id = null; this.aktualisieren(); }
  a_mailOeffnen(v) { this.shell.oeffne('outlook', { mail: +v }); }
  a_mailAn() { const k = this.d.kunde; if (!k.stamm.mail) return this.shell.hinweis('Für diesen Kunden ist keine E-Mail-Adresse hinterlegt. Im nächsten Gespräch erfragen oder über „Kontaktdaten ändern“ eintragen.'); this.shell.oeffne('outlook', { neu: { an: 'b:' + k.id, betreff: '' } }); }
  async a_anrufen() { const k = this.d.kunde; if (!k.stamm.tel) return this.shell.hinweis('Für diesen Kunden ist keine Telefonnummer hinterlegt.'); const r = await this.aktion('anruf_starten', { an: 'b:' + k.id }); if (r && r.anruf) this.shell.oeffne('anruf'); }
  async a_kontaktDlg() {
    const s = this.d.kunde.stamm;
    const r = await this.shell.dialog({ titel: 'Kontaktdaten ändern', breite: 420, html: `<label>Telefon</label><input name="tel" value="${esc(s.tel || '')}" style="width:100%"><label style="display:block;margin-top:8px">E-Mail</label><input name="mail" value="${esc(s.mail || '')}" style="width:100%"><p class="bo-mu" style="font-size:12px">Nur übernehmen, was der Kunde selbst angegeben hat. Eine falsche Adresse führt zu Unzustellbar-Meldungen.</p>`, knoepfe: [['Speichern', 'pri'], ['Abbrechen']] });
    if (r && r.knopf === 0) await this.tu('kunde_kontakt', { bid: this.id, tel: r.werte.tel, mail: r.werte.mail }, 'Kontaktdaten gespeichert.');
  }
  async a_notiz() { const t = this.wert('knotiz'); if (!t.trim()) return; const x = $('[data-k="knotiz"]', this.el); if (x) x.value = ''; await this.tu('kunde_notiz', { bid: this.id, text: t }); }
  async a_vorgangMenu() {
    const k = this.d.kunde; const am = k.besuch;
    const r = await this.shell.dialog({ titel: 'Neuer Vorgang', breite: 460, html: `<label style="display:block;margin:6px 0"><input type="radio" name="v" value="konto" checked> Konto oder Karte eröffnen${am ? '' : ' <span class="bo-mu">(Karten/Kontowechsel nur am Beratungsplatz)</span>'}</label><label style="display:block;margin:6px 0"><input type="radio" name="v" value="kredit"> Kreditantrag anlegen</label>`, knoepfe: [['Weiter', 'pri'], ['Abbrechen']] });
    if (r && r.knopf === 0) this.a_vorgang(r.werte.v);
  }
  async a_vorgang(v) {
    const k = this.d.kunde;
    if (v === 'konto') { this.wiz = { bid: k.id, schritt: 2, bestand: true }; this.msg = null; return this.aktualisieren(); }
    const r = await this.shell.dialog({ titel: 'Kreditantrag anlegen', breite: 460, html: `<label>Kreditart</label><select name="art" style="width:100%">${[['raten', 'Privatkredit'], ['baufi', 'Baufinanzierung'], ['firma', 'Firmenkredit'], ['kontokorrent', 'Kontokorrent']].map(([w, t]) => `<option value="${w}" ${k.wunschArt === w ? 'selected' : ''}>${t}</option>`).join('')}</select><label style="display:block;margin-top:8px">Betrag (€)</label><input name="betrag" style="width:100%"><label style="display:block;margin-top:8px">Laufzeit (Monate)</label><input name="lz" style="width:100%"><label style="display:block;margin-top:8px">Verwendungszweck</label><input name="zweck" style="width:100%">`, knoepfe: [['Anlegen', 'pri'], ['Abbrechen']] });
    if (!r || r.knopf !== 0) return;
    const x = await this.tu('antrag_neu', { bid: k.id, art: r.werte.art, betrag: r.werte.betrag, lz: r.werte.lz || 0, zweck: r.werte.zweck }, x => `Kreditantrag ${x.nr} angelegt.`); if (!x.fehler) this.a_antrag(x.id);
  }
  // ---------- Kontoeröffnung als Vorgang (5 Schritte) mit Ausweisleser und Gespräch daneben
  wizard() {
    const w = this.wiz; const k = this.d.kunde; if (!k || k.fehler) { this.wiz = null; return this.kundenListe(this.d.kunden || [], true); }
    const s = k.stamm; const firma = k.typ === 'firma'; const a = this.fd && this.fd.aktuell && this.fd.aktuell.bid === w.bid ? this.fd.aktuell : null;
    const giro = k.konten.find(x => x.produkt === 'giro' && x.status === 'aktiv');
    const fertig = { 1: !!s, 2: k.konten.some(x => x.status === 'aktiv'), 3: !!(giro && (giro.karten || []).length), 4: !!(giro && giro.zv && giro.zv.wechsel), 5: !!w.unterschrieben };
    const NAMEN = ['Legitimation', 'Produkt & Konditionen', 'Karten & Zusatz', 'Kontowechsel', 'Unterschrift'];
    const steps = NAMEN.map((n, i) => `<div class="${w.schritt === i + 1 ? 'on' : fertig[i + 1] ? 'ok' : ''}" data-a="wSchritt" data-v="${i + 1}">${fertig[i + 1] && w.schritt !== i + 1 ? '✓ ' : ''}${i + 1} ${n}</div>`).join('');
    const name = s ? (firma ? s.firma : `${s.vorname} ${s.name}`) : a ? a.person : 'Kunde am Beratungsplatz';
    const karte = [, () => this.wSchritt1(k, a), () => this.wSchritt2(k), () => this.wSchritt3(k, giro, a), () => this.wSchritt4(k, giro, a), () => this.wSchritt5(k, giro, fertig)][w.schritt]();
    return `<div class="ka">
      <div class="ka-bar"><span class="bo-btn" data-a="wZu">‹ ${s ? 'Kundenakte' : 'Kunden'}</span><b style="align-self:center;margin-left:6px;color:#002B5C">Neuer Vorgang: Kontoeröffnung · ${esc(name)}</b>${a ? `<span class="ka-pill" style="margin-left:auto">● ${a.g === 'w' ? 'Kundin sitzt' : 'Kunde sitzt'} am Beratungsplatz</span>` : '<span class="bo-tag o" style="margin-left:auto;align-self:center">nicht am Platz</span>'}</div>
      <div class="mk-steps">${steps}</div>
      <div class="ka-g wz"><div class="ka-mitte">${karte}</div>
       <div class="ka-rechts">${this.wGespraech(a, k)}
        <div style="display:flex;gap:6px">${w.schritt > 1 ? `<button class="bo-btn" data-a="wSchritt" data-v="${w.schritt - 1}">‹ Zurück</button>` : ''}${w.schritt < 5 ? `<button class="bo-btn pri" style="flex:1" data-a="wSchritt" data-v="${w.schritt + 1}" ${w.schritt === 1 && !s ? 'disabled title="Erst Legitimation abschließen"' : ''}>Weiter zu Schritt ${w.schritt + 1} ›</button>` : ''}</div></div></div></div>`;
  }
  wGespraech(a, k) {
    if (!a) return `<div class="bo-card"><h3>Gespräch</h3><div class="bo-mu">Die Person sitzt gerade nicht am Beratungsplatz. Karten und Kontowechsel muss sie selbst unterschreiben.</div></div>`;
    const W = { anliegen: 'Anliegen', person: 'Ausweis', kontakt: 'Telefon / E-Mail', altkonto: 'Bisherige Bank / IBAN', beruf: 'Beruf' };
    const wuensche = [];
    if (a.fakten.anliegen) wuensche.push([a.fakten.anliegen.length > 70 ? a.fakten.anliegen.slice(0, 68) + '…' : a.fakten.anliegen, k.konten.some(x => x.status === 'aktiv') ? 'g' : 'n', k.konten.some(x => x.status === 'aktiv') ? '✓' : 'Schritt 2']);
    const giro = k.konten.find(x => x.produkt === 'giro');
    if (a.fakten.altkonto) wuensche.push(['Kontowechsel', giro && giro.zv && giro.zv.wechsel ? 'g' : 'n', giro && giro.zv && giro.zv.wechsel ? '✓' : 'Schritt 4']);
    if (a.wunsch && a.wunsch.visa) wuensche.push(['Visa-Kreditkarte', a.visa ? 'g' : 'n', a.visa ? '✓' : 'Schritt 3']);
    if (a.visaNein) wuensche.push(['Visa: zu teuer, abgelehnt', 'n', '–']);
    return `<div class="bo-card"><h3>Gespräch</h3><div class="mk-chat" data-s="wchat" data-unten>${a.dialog.slice(-30).map(m => `<div class="${m.von === 'MIL' ? 'i' : 'k'}">${m.wartet && Date.now() - m.wartet < 60000 ? '<span class="bp-tippt"><i></i><i></i><i></i></span>' : esc(m.text)}</div>`).join('')}</div>
      <div class="wz-chips">${Object.entries(W).map(([q, t]) => `<span class="${a.fakten[q] ? 'da' : ''}" data-a="wFrage" data-v="${q}">${t}</span>`).join('')}</div>
      <input data-k="wsag" placeholder="Sagen … (Enter)" style="width:100%;margin-top:6px;box-sizing:border-box"></div>
      ${wuensche.length ? `<div class="bo-card"><h3>Wünsche ${a.g === 'w' ? 'der Kundin' : 'des Kunden'}</h3>${wuensche.map(([t, c, x]) => `<div class="ka-ul"><span class="ka-ul-n" style="cursor:default;text-decoration:none;color:inherit">${esc(t)}</span><span class="ka-st ${c}">${x}</span></div>`).join('')}</div>` : ''}`;
  }
  wSchritt1(k, a) {
    const s = k.stamm; const lg = k.legit; const firma = k.typ === 'firma'; const p = 'w' + k.id + '_';
    if (s) return `<div class="bo-card"><h3>1 · Legitimation <span class="ka-st g" style="float:right">abgeschlossen</span></h3><table class="ka-t"><tr><td class="bo-mu">Kunde</td><td>${esc(firma ? s.firma : s.vorname + ' ' + s.name)} · Kd.-Nr. ${s.nr}</td></tr><tr><td class="bo-mu">Anschrift</td><td>${esc(s.strasse)}, ${esc(s.plz + ' ' + s.ort)}</td></tr><tr><td class="bo-mu">Kontakt</td><td>${esc(s.tel || '–')} · ${esc(s.mail || '–')}</td></tr><tr><td class="bo-mu">Status</td><td>${s.legitimiert ? '<span class="ka-st g">legitimiert</span>' : '<span class="ka-st r">Legitimation fehlt</span>'}</td></tr></table></div>`;
    if (!lg) return `<div class="bo-card"><h3>1 · Legitimation</h3><div class="mk-scan" style="align-items:flex-start;flex-direction:row;gap:14px"><div class="mk-pa big" style="opacity:.35"><div></div></div><div style="font-size:13px"><b>Ausweisleser bereit.</b><br>Noch kein Ausweis aufgelegt. Bitte den Ausweis verlangen (rechts „Ausweis“ oder selbst fragen).<br><br><span class="bo-mu">Ohne gültigen Ausweis keine Kontoeröffnung (§ 11 GwG).</span></div></div></div>`;
    const ai = lg.inhalt || {}; const [plzOrt = '', strA = ''] = String(ai.adresse || '').split('\n'); const plzA = plzOrt.split(' ')[0]; const ortA = plzOrt.slice(plzA.length + 1);
    const tc = t => String(t || '').toLowerCase().replace(/(^|[\s-])(\S)/g, (m, x, y) => x + y.toUpperCase()).replace(/strasse\b/g, 'straße').replace(/Strasse\b/g, 'Straße');
    const vorbel = { name: tc(ai.name), vorname: tc(ai.vorname), geb: ai.geb, ausweis: ai.nr, strasse: tc(strA), plz: plzA, ort: tc(ortA) };
    const kf = a && a.fakten.kontakt; const telF = kf && (kf.match(/0[\d ]{6,}\d/) || [])[0]; const mailF = kf && (kf.match(/[^\s,]+@[^\s,]+\.[a-z]{2,}/i) || [])[0];
    const pf = a && a.fakten.person;
    const zeile = (f, t, ausw) => { const v = this.wert(p + f); const cur = v !== '' ? v : vorbel[f] || ''; const gleich = String(cur).trim().toLowerCase().replace(/ß/g, 'ss') === String(ausw || '').trim().toLowerCase().replace(/ß/g, 'ss'); return `<tr><td>${t}</td><td class="bo-mono">${esc(ausw || '')}</td><td><input data-k="${p + f}" value="${esc(vorbel[f] || '')}" style="width:100%"></td><td>${gleich ? '<span class="ka-st g">✓</span>' : '<span class="ka-st o">abweichend</span>'}</td></tr>`; };
    const abgelaufen = lg.abgelaufen;
    return `<div class="bo-card"><h3>1 · Legitimation <small>Ausweisleser · Daten werden aus dem Chip übernommen</small></h3>
      <div style="display:flex;gap:14px;align-items:flex-start"><div class="mk-scan" data-a="beleg" data-v="${lg.beleg}" style="cursor:pointer"><div class="mk-pa big"><div></div></div><small>Personalausweis · Scan ansehen</small>${abgelaufen ? '<span class="ka-st r">ABGELAUFEN</span>' : `<span class="ka-st g">gültig bis ${esc(ai.gueltig || '')}</span>`}</div>
      <table class="ka-t wz-t" style="flex:1"><tr><th>Feld</th><th>Ausweis (Chip)</th><th>Erfasst</th><th></th></tr>
       ${zeile('name', 'Name', vorbel.name)}${zeile('vorname', 'Vorname', vorbel.vorname)}${zeile('geb', 'Geburtsdatum', vorbel.geb)}${zeile('ausweis', 'Ausweisnummer', vorbel.ausweis)}${zeile('strasse', 'Straße', vorbel.strasse)}${zeile('plz', 'PLZ', vorbel.plz)}${zeile('ort', 'Ort', vorbel.ort)}</table></div>
      ${pf ? `<div class="bo-hint" style="margin-top:8px">Im Gespräch gesagt: „${esc(pf)}“</div>` : `<div class="bo-mu" style="margin-top:8px;font-size:12px">Tipp: Die Anschrift im Ausweis kann veraltet sein – nach der aktuellen Adresse fragen.</div>`}
      ${abgelaufen ? '<div class="bo-err" style="margin-top:8px">Der Ausweis ist abgelaufen. Eine Legitimation damit ist nicht zulässig.</div>' : ''}</div>
      <div class="bo-card"><h3>Weitere Angaben <small>${firma ? 'Firma' : 'Selbstauskunft'}</small></h3><div class="ka-vf" style="grid-template-columns:170px 1fr">
       ${firma ? `<label>Firma (laut Register)</label><input data-k="${p}firma"><label>Registernummer</label><input data-k="${p}register" placeholder="z. B. HRB 12345"><label>Wirtschaftlich Berechtigte/r</label><input data-k="${p}wb">` : ''}
       <label>Telefon</label><div style="display:flex;gap:6px"><input data-k="${p}tel" style="flex:1" placeholder="${kf ? '' : 'noch nicht erfragt'}">${telF ? `<span class="ka-link" data-a="wUebernehmen" data-v="tel|${esc(telF)}">aus Gespräch</span>` : ''}</div>
       <label>E-Mail</label><div style="display:flex;gap:6px"><input data-k="${p}mail" style="flex:1" placeholder="${kf ? '' : 'noch nicht erfragt'}">${mailF ? `<span class="ka-link" data-a="wUebernehmen" data-v="mail|${esc(mailF)}">aus Gespräch</span>` : ''}</div>
       ${firma ? '' : `<label>Beruf</label><input data-k="${p}beruf">`}
       <label>PEP-Abfrage</label><label style="color:#1a2433;font-size:12.5px"><input type="checkbox" data-k="${p}pep"> Keine politisch exponierte Person (Selbstauskunft)</label></div>
      <div style="margin-top:10px"><button class="bo-btn pri" data-a="wLegit">Legitimation abschließen und Kunde anlegen</button></div></div>`;
  }
  a_wUebernehmen(v) { const [f, x] = v.split('|'); const el = $(`[data-k="w${this.wiz.bid}_${f}"]`, this.el); if (el) el.value = x; }
  async a_wLegit() {
    const p = 'w' + this.wiz.bid + '_'; const d = { bid: this.wiz.bid }; for (const x of ['firma', 'register', 'wb', 'name', 'vorname', 'geb', 'strasse', 'plz', 'ort', 'ausweis', 'tel', 'mail', 'beruf', 'pep']) d[x] = this.wert(p + x);
    const r = await this.tu('kunde_anlegen', d, r => `Kunde angelegt: Kundennummer ${r.nr}.${r.hinweis ? ' ' + r.hinweis : ''}`); if (!r.fehler) { this.wiz.schritt = 2; this.render(); }
  }
  wSchritt2(k) {
    const d = this.d; const pl = d.produktListe || []; const p = 'w' + k.id + '_'; const wahl = this.wiz.produkt || 'giro'; const pr = pl.find(x => x.id === wahl) || pl[0];
    const offen = k.konten.filter(x => x.status === 'aktiv');
    const giroKonk = (d.konkGiro || []).map(x => `${x.name.replace(' eG', '').replace('Kreissparkasse Köln', 'Sparkasse')} ${eur(x.gebuehr)}`).join(' · ');
    return `<div class="bo-card"><h3>2 · Produkt und Konditionen</h3>
      <div class="mk-prod">${pl.map(x => `<label class="${x.id === wahl ? 'on' : ''}" data-a="wProdukt" data-v="${x.id}"><b>${esc(x.name)}</b><span>${x.id === 'giro' ? `${eur(x.gebuehr)}/Monat · Dispo ${zp(x.dispo)}` : `${zp(x.zins)} p. a.${x.lz ? ` · ${x.lz} Monate fest` : ' · täglich verfügbar'}`}</span>${x.konk != null ? `<span class="bo-mu">bester Wettbewerber ${zp(x.konk)}</span>` : ''}</label>`).join('')}</div>
      <div class="ka-vf" style="grid-template-columns:170px 1fr;margin-top:10px">${wahl === 'giro' ? `<label>Kontoführung €/Monat</label><input data-k="${p}g_${wahl}" value="${String(pr.gebuehr).replace('.', ',')}"><label>Dispokredit €</label><select data-k="${p}d"><option value="0">kein Dispo (erst nach Gehaltseingängen)</option><option value="500">500 €</option><option value="1000">1.000 €</option><option value="2000">2.000 €</option><option value="3000">3.000 €</option></select><label>Online-Banking</label><select data-k="${p}ob"><option>ja, mit MKB-App (pushTAN)</option><option>nein, nur Filiale</option></select>` : `<label>Zinssatz % p. a.</label><input data-k="${p}z_${wahl}" value="${String(pr.zins).replace('.', ',')}">`}</div>
      ${wahl === 'giro' ? `<div class="bo-mu" style="font-size:12px;margin-top:4px">Filialumfeld: ${esc(giroKonk)}</div>` : `<div class="bo-mu" style="font-size:12px;margin-top:4px">Einzahlung per Überweisung vom Referenzkonto${k.konten.some(x => x.produkt === 'giro') ? ' oder vom MKB-Girokonto' : ''}.</div>`}
      <div style="margin-top:10px"><button class="bo-btn pri" data-a="wKonto">${esc(pr.name)} eröffnen</button></div></div>
      <div class="bo-card"><h3>Konten ${offen.length ? '' : '<small>noch keins</small>'}</h3>${offen.map(x => `<div class="ka-ul"><span class="ka-ul-n" data-a="konto" data-v="${x.id}"><b>${esc(x.name)}</b> ${x.nr} · ${esc(x.iban)}</span><span class="ka-st g">eröffnet</span></div>`).join('') || '<div class="bo-mu">Es wurde noch kein Konto eröffnet.</div>'}</div>`;
  }
  a_wProdukt(v) { this.wiz.produkt = v; this.render(); }
  async a_wKonto() {
    const k = this.d.kunde; const p = 'w' + k.id + '_'; const wahl = this.wiz.produkt || 'giro';
    const r = await this.tu('konto_eroeffnen', { bid: k.id, produkt: wahl, zins: wahl === 'giro' ? '' : this.wert(p + 'z_' + wahl).replace(',', '.'), gebuehr: wahl === 'giro' ? this.wert(p + 'g_giro').replace(',', '.') : '', dispo: wahl === 'giro' ? this.wert(p + 'd') : 0 }, r => `Konto ${r.nr} eröffnet (IBAN ${r.iban}).`);
    if (!r.fehler && wahl === 'giro' && k.typ !== 'firma') { this.wiz.schritt = 3; this.render(); }
  }
  wSchritt3(k, giro, a) {
    if (k.typ === 'firma') return '<div class="bo-card"><h3>3 · Karten und Zusatz</h3><div class="bo-mu">Firmenkarten bietet die MKB noch nicht an. Weiter mit Schritt 5.</div></div>';
    if (!giro) return '<div class="bo-card"><h3>3 · Karten und Zusatz</h3><div class="bo-mu">Karten gibt es nur zum Girokonto. Erst in Schritt 2 ein Girokonto eröffnen.</div></div>';
    const ks = giro.karten || []; const gc = ks.find(c => c.art === 'giro' && ['bestellt', 'aktiv'].includes(c.status)); const vi = ks.find(c => c.art === 'visa' && ['beantragt', 'bestellt', 'aktiv'].includes(c.status)); const p = 'w' + k.id + '_'; const V = this.d.visa || {};
    return `<div class="bo-card"><h3>3 · Karten und Zusatz <small>Abrechnung über Girokonto ${giro.nr}</small></h3>
      <div class="wz-karte"><div class="mk-mini giro">girocard<br><small style="font-weight:400">Debit · V PAY</small></div><div style="flex:1"><b>girocard</b><div class="bo-mu" style="font-size:12px">Herstellung über den Kartenservice, 4–6 Geschäftstage, PIN-Brief kommt getrennt.</div></div>${gc ? `<span class="ka-st g">${gc.status === 'aktiv' ? 'aktiv' : 'bestellt, kommt ca. ' + esc(gc.ankunftText || '')}</span>` : '<button class="bo-btn pri" data-a="wGiro">Bestellen</button>'}</div>
      <div class="wz-karte"><div class="mk-mini visa">VISA<br><small style="font-weight:400">Kreditkarte</small></div><div style="flex:1"><b>MKB Visa über PAYONE</b><div class="bo-mu" style="font-size:12px">${Object.values(V).map(x => `${x.name}: ${x.gebuehr} €/Jahr, Rahmen ${x.min.toLocaleString('de-DE')}–${x.max.toLocaleString('de-DE')} €`).join('<br>')}<br>PAYONE prüft die SCHUFA, Entscheidung am nächsten Geschäftstag. Unterschrift am Platz nötig.</div>
        ${vi ? '' : `<div style="display:flex;gap:6px;margin-top:6px"><select data-k="${p}vs">${Object.entries(V).map(([id, x]) => `<option value="${id}">${x.name}</option>`).join('')}</select><input data-k="${p}vl" placeholder="Rahmen €" style="width:110px"></div>`}</div>${vi ? `<span class="ka-st ${vi.status === 'beantragt' ? 'o' : 'g'}">${esc(vi.status)}</span>` : `<button class="bo-btn" data-a="wVisa" ${a ? '' : 'disabled'}>Beantragen</button>`}</div>
      <div class="bo-mu" style="font-size:12px;margin-top:8px">Kontoauszüge kommen elektronisch ins Online-Banking (Postfach).</div></div>`;
  }
  async a_wGiro() { const k = this.d.kunde; const g = k.konten.find(x => x.produkt === 'giro' && x.status === 'aktiv'); await this.tu('karte_giro', { konto: g.id }, r => `girocard bestellt, kommt ca. am ${r.ankunft}. PIN-Brief folgt getrennt.`); }
  async a_wVisa() { const k = this.d.kunde; const p = 'w' + k.id + '_'; const g = k.konten.find(x => x.produkt === 'giro' && x.status === 'aktiv'); await this.tu('karte_visa', { konto: g.id, stufe: this.wert(p + 'vs'), limit: this.wert(p + 'vl') }, 'Antrag an PAYONE übermittelt. Entscheidung am nächsten Geschäftstag.'); }
  wSchritt4(k, giro, a) {
    if (k.typ === 'firma') return '<div class="bo-card"><h3>4 · Kontowechselhilfe</h3><div class="bo-mu">Die Kontowechselhilfe nach § 20 ZKG gilt nur für Verbraucher. Firmen stellen ihre Zahlungen selbst um.</div></div>';
    if (!giro) return '<div class="bo-card"><h3>4 · Kontowechselhilfe</h3><div class="bo-mu">Erst ein Girokonto eröffnen.</div></div>';
    const w = giro.zv && giro.zv.wechsel; const p = 'w' + k.id + '_';
    if (w) return `<div class="bo-card"><h3>4 · Kontowechselhilfe (§ 20 ZKG) <span class="ka-st g" style="float:right">erfasst</span></h3><table class="ka-t"><tr><td class="bo-mu">Bisherige Bank</td><td>${esc(w.bankName)} · ${esc(w.ibanAlt)}</td></tr><tr><td class="bo-mu">Wechseldatum</td><td>${esc(w.datum)}</td></tr><tr><td class="bo-mu">Nächster Schritt</td><td>Bis ${esc(w.fristAnf)} bei der ${esc(w.bankName)} die Liste anfordern (Online-Banking-Ansicht › Kontowechsel).</td></tr></table><div style="margin-top:8px"><span class="ka-link" data-a="konto" data-v="${giro.id}">Kontowechsel im Online-Banking öffnen ›</span></div></div>`;
    const af = a && a.fakten.altkonto; const iban = af && (af.match(/DE\d{2}(?: ?\d{4}){4} ?\d{2}/) || [])[0];
    return `<div class="bo-card"><h3>4 · Kontowechselhilfe (§ 20 ZKG)</h3>
      ${af ? `<div class="bo-hint">Im Gespräch gesagt: „${esc(af)}“</div>` : '<div class="bo-mu" style="font-size:12.5px">Bisherige Bank und IBAN noch nicht erfragt (rechts „Bisherige Bank / IBAN“).</div>'}
      <div class="ka-vf" style="grid-template-columns:170px 1fr;margin-top:8px"><label>IBAN bisheriges Konto</label><input data-k="${p}iban" value="${esc(iban || '')}" placeholder="DE.."><label>Wechseldatum</label><input data-k="${p}wd" value="${esc(this.d.minDatum || '')}" placeholder="TT.MM.JJJJ"></div>
      <label class="ka-rad"><input type="checkbox" data-k="${p}da" checked> Daueraufträge übernehmen</label><label class="ka-rad"><input type="checkbox" data-k="${p}gl" checked> Lastschriftgläubiger informieren</label><label class="ka-rad"><input type="checkbox" data-k="${p}za" checked> Zahler (z. B. Arbeitgeber) informieren</label><label class="ka-rad"><input type="checkbox" data-k="${p}sa" checked> Restguthaben übertragen und altes Konto schließen</label>
      <div class="bo-mu" style="font-size:12px">Frühestes Wechseldatum: 12 Geschäftstage ab heute (${esc(this.d.minDatum || '')}).</div>
      <div style="margin-top:10px;display:flex;gap:6px"><button class="bo-btn pri" data-a="wWechsel" ${a ? '' : 'disabled'}>Ermächtigung erfassen</button><button class="bo-btn" data-a="wSchritt" data-v="5">Kein Kontowechsel gewünscht</button></div></div>`;
  }
  async a_wWechsel() { const k = this.d.kunde; const p = 'w' + k.id + '_'; const g = k.konten.find(x => x.produkt === 'giro' && x.status === 'aktiv'); const r = await this.tu('zkg_erfassen', { konto: g.id, iban: this.wert(p + 'iban'), datum: this.wert(p + 'wd'), da: this.wert(p + 'da'), gl: this.wert(p + 'gl'), zahler: this.wert(p + 'za'), saldo: this.wert(p + 'sa') }, 'Ermächtigung erfasst. Jetzt binnen 2 Geschäftstagen bei der bisherigen Bank anfragen.'); if (!r.fehler) { this.wiz.schritt = 5; this.render(); } }
  wSchritt5(k, giro, fertig) {
    const s = k.stamm; const liste = [[fertig[1], 'Legitimation und Stammdaten'], [fertig[2], 'Kontovertrag ' + k.konten.filter(x => x.status === 'aktiv').map(x => x.name).join(', ')], [giro && (giro.karten || []).some(c => c.art === 'giro'), 'girocard'], [giro && (giro.karten || []).some(c => c.art === 'visa'), 'Visa-Kartenantrag (SCHUFA-Klausel)'], [fertig[4], 'Ermächtigung Kontowechsel'], [s && (s.tel || s.mail), 'Kontaktdaten']];
    return `<div class="bo-card"><h3>5 · Unterschrift</h3><table class="ka-t">${liste.map(([ok, t]) => `<tr><td style="width:24px">${ok ? '<span class="ka-st g">✓</span>' : '<span class="ka-st n">–</span>'}</td><td>${esc(t)}</td></tr>`).join('')}</table>
      ${this.wiz.unterschrieben ? `<div class="mk-pad sig">✍ ${esc(s ? s.vorname + ' ' + s.name : '')}<br><small>unterschrieben am Pad · Kopien gehen ins Online-Banking-Postfach</small></div>` : `<div class="mk-pad" data-a="wUnterschrift" style="cursor:pointer">Unterschriftenpad: hier tippen, damit ${k.geschlecht === 'w' ? 'die Kundin' : 'der Kunde'} Kontovertrag, SCHUFA-Klausel und ggf. Kontowechsel-Ermächtigung unterschreibt</div>`}
      ${this.wiz.unterschrieben ? '<div style="margin-top:10px;display:flex;gap:6px"><button class="bo-btn pri" data-a="wZu">Vorgang abschließen und Kundenakte öffnen</button></div>' : ''}</div>`;
  }
  async a_wUnterschrift() {
    const k = this.d.kunde; if (!k.stamm || !k.konten.some(x => x.status === 'aktiv')) return this.shell.hinweis('Es gibt noch nichts zu unterschreiben: erst Kunde anlegen und Konto eröffnen.');
    if (!k.besuch) return this.shell.hinweis('Die Person sitzt nicht am Beratungsplatz.');
    this.wiz.unterschrieben = true; await this.tu('kunde_notiz', { bid: k.id, text: 'Kontoeröffnung abgeschlossen, Unterlagen am Pad unterschrieben: ' + k.konten.filter(x => x.status === 'aktiv').map(x => x.name).join(', '), auto: true });
  }
  a_wSchritt(v) { v = +v; if (v > 1 && !this.d.kunde.stamm) return this.shell.hinweis('Erst die Legitimation abschließen und den Kunden anlegen.'); this.wiz.schritt = v; this.msg = null; this.render(); }
  a_wZu() { const bid = this.wiz.bid; const st = this.d.kunde && this.d.kunde.stamm; this.wiz = null; this.msg = null; this.id = st ? bid : null; this.aktualisieren(); }
  async a_wFrage(q) { await this.aktion('filiale_fragen', { frage: q }); this.aktualisieren(); }
  async a_wSagen() { const i = $('[data-k="wsag"]', this.el); const t = i && i.value.trim(); if (!t) return; i.value = ''; await this.aktion('filiale_fragen', { text: t }); this.aktualisieren(); for (const ms of [800, 1600, 2500, 4000, 6000, 9000, 13000, 18000, 25000, 35000, 50000, 61000]) setTimeout(() => { if (this.wiz) this.aktualisieren(); }, ms); }
  a_konto(v) { this.sel = +v; this.kontoM = +v; this.ktab = 'umsaetze'; this.uSel = null; this.msg = null; this.render(); }
  async a_sperre() {
    const arten = [['voll', 'Vollsperre (keine Verfügungen)'], ['betrag', 'Betragssperre'], ['pfaendung', 'Pfändung (PfÜB)'], ['arrest', 'Vermögensarrest (StPO)'], ['nachlass', 'Nachlasssperre (Kunde verstorben)'], ['sanktion', 'Einfrierung nach EU-Finanzsanktionen']];
    const r = await this.shell.dialog({ titel: 'Konto sperren', breite: 480, html: `<label>Art der Sperre</label><select name="art" style="width:100%">${arten.map(([a, t]) => `<option value="${a}">${t}</option>`).join('')}</select><label style="margin-top:8px;display:block">Betrag (nur Betragssperre, Arrest, Pfändung bis Forderungshöhe)</label><input name="betrag" placeholder="z. B. 12.500,00"><label style="margin-top:8px;display:block">Aktenzeichen / Grund</label><input name="az" placeholder="z. B. 123 Js 456/26"><p class="bo-mu" style="font-size:12px;margin-top:8px">Die Sperre gilt sofort für Kasse, Lastschriften, Karten und Überweisungen.</p>`, knoepfe: [['Sperre setzen', 'pri'], ['Abbrechen']] });
    if (r.knopf === 0) await this.tu('sperre_setzen', { konto: this.sel, art: r.werte.art, betrag: r.werte.betrag, az: r.werte.az }, 'Sperre gesetzt.');
  }
  async a_entsperren(v) { const r = await this.shell.dialog({ titel: 'Sperre aufheben?', html: '<p>Die Sperre wird sofort aufgehoben. Ist die Freigabe dokumentiert (z. B. Rücknahme, Erbschein, Bundesbank)?</p>', knoepfe: [['Aufheben', 'pri'], ['Abbrechen']] }); if (r.knopf === 0) await this.tu('sperre_aufheben', { konto: this.sel, id: +v }, 'Sperre aufgehoben.'); }
  async a_pkonto() { const r = await this.shell.dialog({ titel: 'In P-Konto umwandeln?', html: '<p>Das Girokonto wird ab sofort als Pfändungsschutzkonto geführt: Der Grundfreibetrag (1.555 € im Monat) ist pfändungsfrei, der Dispo entfällt. Jeder Mensch darf nur ein P-Konto haben.</p>', knoepfe: [['Umwandeln', 'pri'], ['Abbrechen']] }); if (r.knopf === 0) await this.tu('pkonto', { konto: this.sel }, 'Konto wird als P-Konto geführt.'); }
  async a_ueberw() {
    const r = await this.shell.dialog({ titel: 'Überweisung ausführen', breite: 500, html: `<label>Empfänger</label><input name="name" placeholder="Name"><label style="margin-top:8px;display:block">IBAN</label><input name="iban" placeholder="DE.."><label style="margin-top:8px;display:block">Betrag (€)</label><input name="betrag"><label style="margin-top:8px;display:block">Verwendungszweck</label><input name="zweck"><label style="margin-top:10px;display:flex;gap:6px;align-items:center"><input type="checkbox" name="trotz"> Trotz Voll-, Betrags- oder Nachlasssperre ausführen (Rückruf, Bestatter, Erben)</label>`, knoepfe: [['Ausführen', 'pri'], ['Abbrechen']] });
    if (r.knopf === 0) await this.tu('ueberweisung', { konto: this.sel, name: r.werte.name, iban: r.werte.iban, betrag: r.werte.betrag, zweck: r.werte.zweck, trotzSperre: r.werte.trotz }, 'Überweisung ausgeführt.');
  }
  async a_kontoNeu() { await this.tu('konto_eroeffnen', { bid: this.id, produkt: this.wert('kp'), zins: this.wert('kz'), gebuehr: this.wert('kg'), dispo: this.wert('kd') }, r => `Konto ${r.nr} eröffnet (IBAN ${r.iban}).`); }
  async a_mitantrag(v) { await this.tu('antrag_mit', { id: this.id, mit: v ? +v : null }, v ? 'Mitantragsteller/in aufgenommen.' : 'Mitantragsteller/in entfernt.'); }
  async a_antragNeu() { const r = await this.tu('antrag_neu', { bid: this.id, art: this.wert('ka_' + this.id), betrag: this.wert('kb'), lz: this.wert('kl') || 0, zweck: this.wert('kzw') }, r => `Kreditantrag ${r.nr} angelegt.`); if (!r.fehler) { this.b = 'kredit'; this.id = r.id; this.tab = 'uebersicht'; this.aktualisieren(); } }
  async a_svc(art) { if (art === 'kuendigen' && !confirm) return; await this.tu('service', { art, konto: this.sel }, 'Erledigt.'); }
  async a_svcWert(art) {
    const t = { dispo: ['Neuer Dispokredit (€)', '1500'], gebuehr_erstatten: ['Erstattungsbetrag (€)', ''], adresse: ['Neue Anschrift: Straße Nr.|PLZ Ort', 'Musterstraße 1|53721 Siegburg'] }[art];
    const r = await this.shell.dialog({ titel: t[0], html: `<label>${esc(t[0])}</label><input name="w" placeholder="${esc(t[1])}">`, knoepfe: [['OK', 'pri'], ['Abbrechen']] });
    if (r.knopf === 0) await this.tu('service', { art, konto: this.sel, wert: r.werte.w }, 'Gespeichert.');
  }
  a_antrag(v) { this.b = 'kredit'; this.id = +v; this.tab = 'uebersicht'; this.vrad = 'befuerworten'; this.azSel = 0; this.msg = null; this.aktualisieren(); }

  // ---------- Kasse
  kasse() {
    const d = this.d;
    return `<div class="bo-h1">Kasse <small>Filiale 001 Siegburg</small></div><div class="bo-g3"><div class="bo-kpi"><span>Kassenbestand (Tresor)</span><b>${eur(d.kasse)}</b><small>Versicherungsgrenze über Nacht 100.000 €</small></div>
      <div class="bo-card"><h3>Ein- / Auszahlung</h3><div class="bo-f"><label>Kontonummer</label><input data-k="kk"><label>Betrag €</label><input data-k="kbt"></div><div style="display:flex;gap:6px;margin-top:8px"><button class="bo-btn pri" data-a="kasse" data-v="aus">Auszahlen</button><button class="bo-btn" data-a="kasse" data-v="ein">Einzahlen</button></div></div>
      <div class="bo-card"><h3>Werttransport (Prosegur)</h3><div class="bo-f"><label>Betrag €</label><input data-k="pb" placeholder="z. B. 30000"></div><div style="display:flex;gap:6px;margin-top:8px"><button class="bo-btn pri" data-a="bargeld" data-v="liefern">Bargeld bestellen</button><button class="bo-btn" data-a="bargeld" data-v="abholen">Überschuss abholen lassen</button></div>${d.prosegur.map(p => `<div class="bo-mu" style="font-size:12px;margin-top:6px">Geplant ${p.datum}: ${eur(p.betrag, 0)} ${p.richtung === 'liefern' ? 'Anlieferung' : 'Abholung'}</div>`).join('')}</div></div>
      <div class="bo-card"><h3>Letzte Kassenbewegungen</h3><table class="bo-t"><tr><th>Datum</th><th>Zeit</th><th>Konto</th><th>Kunde</th><th>Text</th><th class="r">Betrag</th></tr>${d.letzte.map(u => `<tr><td>${u.datum}</td><td>${u.uhr}</td><td class="bo-mono">${u.konto}</td><td>${esc(u.name)}</td><td>${esc(u.text)}</td><td class="r">${eur(u.betrag)}</td></tr>`).join('') || '<tr><td colspan="6" class="bo-mu">Keine.</td></tr>'}</table></div>`;
  }
  async a_kasse(art) { await this.tu('kasse', { art, konto: this.wert('kk'), betrag: this.wert('kbt') }, 'Kassenbuchung durchgeführt.'); }
  async a_bargeld(art) { await this.tu('bargeld', { betrag: this.wert('pb'), art }, 'Auftrag an Prosegur erteilt.'); }

  // ---------- Kredit
  kredit() {
    const d = this.d; if (this.id && d.akte) return this.akte(d.akte);
    return `<div class="bo-h1">Kreditanträge</div><div class="bo-card"><table class="bo-t"><tr><th>Antrag</th><th>Datum</th><th>Kunde</th><th>Art</th><th class="r">Betrag</th><th>Laufzeit</th><th>Frist</th><th>Status</th></tr>${d.antraege.map(a => `<tr class="k" data-a="antrag" data-v="${a.id}"><td class="bo-mono">${a.nr}</td><td>${a.datum}</td><td>${esc(a.kunde)}</td><td>${esc(a.artName)}</td><td class="r">${eur(a.betrag, 0)}</td><td>${a.lz} Mon.</td><td>${a.offen ? a.frist : ''}</td><td>${tag(a.status)}</td></tr>`).join('') || '<tr><td colspan="8" class="bo-mu">Noch keine Anträge. Anträge legst du beim Kunden an.</td></tr>'}</table></div>`;
  }
  akte(a) {
    const aw = a.auswertung; const offen = a.status === 'in_pruefung'; const st = a.pruefSt || {};
    const STAT = { geprueft: ['g', '✓ geprüft'], auffaellig: ['o', '! auffällig'], offen: ['n', 'eingegangen'] };
    // Unterlagen: vorhandene Belege mit deinem Prüfstatus, fehlende Pflichtunterlagen rot
    const da = new Set(a.belege.map(b => b.art));
    const unterlagen = a.belege.map(b => { const [c, t] = STAT[st[b.id] || 'offen']; return `<div class="ka-ul"><span class="ka-ul-n" data-a="beleg" data-v="${b.id}" title="In Acrobat öffnen">${esc(b.titel)}</span><span class="ka-st ${c}" data-a="ulStatus" data-v="${b.id}" title="Prüfstatus setzen">${t}</span></div>`; }).join('')
      + a.pflicht.filter(x => !da.has(x)).map(x => `<div class="ka-ul"><span class="ka-ul-n bo-mu">${BELEG[x] || x}</span><span class="ka-st r">✕ fehlt</span></div>`).join('');
    const s = a.schufaBeleg;
    const schufa = s ? `<div class="ka-sch"><div class="ka-badge s${s.stufe}">${s.stufe}<small>Score</small></div><div class="ka-sch-w"><div><small>Erfüllung</small><b>${String(Math.round(s.quote * 10) / 10).replace('.', ',')} %</b></div><div><small>Merkmale</small><b>${s.eintraege.length}</b></div><div><small>Negativ</small><b class="${s.eintraege.some(e => e[2] === 'negativ') ? 'bo-rd' : 'bo-gr'}">${s.eintraege.filter(e => e[2] === 'negativ').length || 'keine'}</b></div><div><small>Anfragen</small><b>${s.eintraege.filter(e => /Anfrage/.test(e[0])).length}</b></div></div></div><button class="ka-link" data-a="schufaModal">Auskunft öffnen ›</button>`
      : `<div class="bo-mu" style="margin:6px 0 10px">Noch keine Auskunft. Einwilligung liegt mit dem Antrag vor, 4,50 € je Abruf.</div><button class="bo-btn pri" data-a="schufa" ${offen ? '' : 'disabled'}>SCHUFA-Auskunft abrufen</button>`;
    const h = a.hh || {}; const hz = (t, x, neg) => `<tr><td>${t}</td><td class="r">${x == null || x === '' ? '<span class="bo-mu">–</span>' : (neg ? '−' : '') + eur(+x)}</td></tr>`;
    const haushalt = a.firma ? `<table class="ka-t">${hz('Umsatz p. a.', h.umsatz)}${hz('Ergebnis vor Steuern', h.gewinn)}${hz('Bestehender Kapitaldienst', h.kapitaldienst, 1)}${hz('Neuer Kapitaldienst p. a.', aw.rate * 12, 1)}<tr class="ka-sum ${aw.dscr < 1.2 ? 'neg' : 'pos'}"><td>Kapitaldienstdeckung</td><td class="r">${aw.dscr != null ? String(aw.dscr).replace('.', ',') : '–'}</td></tr></table>`
      : `<table class="ka-t">${hz('Netto', h.netto)}${h.netto2 ? hz('Netto Partner/in', h.netto2) : ''}${h.kindergeld ? hz('Kindergeld', h.kindergeld) : ''}${hz('Miete warm', h.miete, 1)}${hz('Lebenshaltung', h.leben, 1)}${hz('Bestehende Raten', h.kredite, 1)}${h.versicherung ? hz('Versicherungen', h.versicherung, 1) : ''}${hz('Neue Rate', aw.rate, 1)}<tr class="ka-sum ${aw.frei < 0 ? 'neg' : 'pos'}"><td>Überschuss</td><td class="r">${a.hh && Object.keys(a.hh).length ? eur(aw.frei) : '–'}</td></tr></table>`;
    // Kontoumsätze aus dem eingereichten Auszug: du markierst selbst, was dir auffällt
    const az = a.auszuege[this.azSel || 0];
    const umsaetze = az ? `<div class="bo-card ka-um"><div class="ka-h"><h3>Kontoumsätze Fremdbank <small>${esc(az.bank)}, ${esc(az.iban)}</small></h3>${a.auszuege.length > 1 ? `<select data-k="azsel">${a.auszuege.map((x, i) => `<option value="${i}" ${i === (this.azSel || 0) ? 'selected' : ''}>${esc(x.bank)}</option>`).join('')}</select>` : ''}<span class="bo-mu" style="margin-left:auto">Zeile anklicken, um einen Prüfhinweis zu setzen</span></div>
      <div class="ka-um-l" data-s="um"><table class="ka-t mono"><tr><th>Datum</th><th>Buchungstext</th><th class="r">Betrag</th><th>Prüfhinweis</th></tr>${az.zeilen.map((z, i) => { const m = a.marks.find(m => m.b === az.id && m.i === i); return `<tr class="${m ? 'mk' : ''}" data-a="umMark" data-v="${az.id}:${i}"><td>${z[0]}</td><td>${esc(z[1])}</td><td class="r ${z[2] < 0 ? '' : 'bo-gr'}">${eur(z[2])}</td><td>${m ? `<span class="ka-hw">! ${esc(m.text)}</span>` : '<span class="bo-mu">–</span>'}</td></tr>`; }).join('')}</table></div></div>`
      : `<div class="bo-card ka-um"><h3>Kontoumsätze Fremdbank</h3><div class="bo-mu">Keine Kontoauszüge eingereicht. Am Beratungsplatz anfordern oder per Mail nachfragen.</div></div>`;
    const mit = a.firma ? '' : a.mitName ? `<div class="ka-kd-l"><span class="bo-tag g">Mitantragsteller/in</span> ${esc(a.mitName)}${offen ? ' <span class="ka-link" data-a="mitantrag" data-v="">entfernen</span>' : ''}</div>` : a.partner ? `<div class="ka-kd-l bo-mu">Partner/in: ${esc(a.partner.name)}<br>${esc(a.partner.beruf)}</div>${offen ? `<button class="bo-btn" style="margin-top:6px" data-a="mitantrag" data-v="${a.partner.id}">Als Mitantragsteller/in aufnehmen</button>` : ''}` : '';
    const v = a.votum; const vr = this.vrad || 'befuerworten';
    const votum = v ? `<div class="ka-vot-erg">${tag(a.status)}<p>${esc(v.begruendung)}</p>${v.zins ? `<p class="bo-mu">${eur(v.betrag, 0)} · ${zp(v.zins)} · ${v.lz} Monate · Rating ${v.rating}</p>` : ''}</div>`
      : !offen ? `<div class="bo-mu">${tag(a.status)}</div>` : `${[['befuerworten', 'befürworten'], ['ablehnen', 'ablehnen']].map(([k, t]) => `<label class="ka-rad"><input type="radio" name="vrad" data-k="vrad_${k}" ${vr === k ? 'checked' : ''} data-a="vrad" data-v="${k}"> ${t}</label>`).join('')}
        ${vr === 'befuerworten' ? `<div class="ka-vf"><label>Rating</label><select data-k="vr"><option value="">–</option>${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => `<option ${a.hh && Object.keys(a.hh).length && i === a.vorschlag ? 'selected' : ''}>${i}</option>`).join('')}</select><label>Sollzins %</label><input data-k="vz" value="${String(a.produkt.zins).replace('.', ',')}"><label>Betrag €</label><input data-k="vb" value="${a.betrag}"><label>Laufzeit M.</label><input data-k="vl" value="${a.lz}"><label>Sicherheit</label><input data-k="vs" placeholder="${a.art === 'baufi' ? 'Grundschuld erstrangig' : 'z. B. Bürgschaft'}"></div>` : ''}
        <textarea data-k="vt" rows="4" placeholder="Begründung (Pflicht): Kapitaldienstfähigkeit, Belegprüfung, SCHUFA …"></textarea>
        <button class="bo-btn ${vr === 'ablehnen' ? 'rot' : 'pri'}" style="width:100%;margin-top:6px" data-a="votum" data-v="${vr === 'ablehnen' ? 'ablehnen' : 'genehmigen'}">${vr === 'ablehnen' ? 'Ablehnen' : 'Genehmigen und Angebot senden'}</button>
        <div class="bo-mu" style="font-size:11.5px;margin-top:6px">Kapitalquote danach ${pz(a.wasWaere.quoteNachher)}${a.wasWaere.quoteNachher < 0.12 ? ' <b class="bo-rd">unter 12 %</b>' : ''} · Rating-Vorschlag ${a.vorschlag}</div>`;
    const statusPill = offen ? `<span class="ka-pill">● Votum offen · Kunde wartet bis ${esc(a.fristText)}</span>` : tag(a.status);
    return `<div class="ka">
      <div class="ka-bar"><span class="bo-btn" data-a="nav" data-v="kredit">‹ Anträge</span><button class="bo-btn" data-a="mailKunde">✉ Rückfrage an Kunde</button><button class="bo-btn" data-a="schufa" ${offen && !s ? '' : 'disabled'}>↗ SCHUFA abrufen</button><button class="bo-btn" data-a="hhDlg" ${offen ? '' : 'disabled'}>⊞ ${a.firma ? 'Kapitaldienst' : 'Haushaltsrechnung'} erfassen</button><button class="bo-btn" data-a="kundeAus" data-v="${a.kunde}">Kundenakte</button></div>
      <div class="ka-g">
        <div class="ka-links"><div class="bo-card"><h3>Kunde</h3><div class="ka-kd"><b>${esc(a.kundeName)}</b><div class="bo-mu">${a.kundeNr ? 'Kd.-Nr. ' + a.kundeNr : 'noch nicht angelegt'} · ${a.kontenAnz} Konto/Konten</div></div>${mit}</div>
          <div class="bo-card"><h3>Antrag</h3><table class="ka-t">${[['Produkt', a.produkt.name], ['Betrag', eur(a.betrag, 0)], ['Laufzeit', a.lz + ' Monate'], ['Zins Standard', zp(a.produkt.zins)], ['Rate', eur(aw.rate)], ['Eingang', a.datumText]].map(([k, x]) => `<tr><td class="bo-mu">${k}</td><td class="r">${esc(x)}</td></tr>`).join('')}</table></div></div>
        <div class="ka-mitte">
          <div class="bo-card ka-kopf"><div class="ka-ic">⛁</div><div style="flex:1"><div class="ka-tit">${a.nr} – ${esc(a.produkt.name)} ${eur(a.betrag, 0)} – ${esc(a.kundeName)}</div><div class="bo-mu">Zweck: ${esc(a.zweck || '–')} · ${a.lz} Monate · Antrag ${a.datumText}</div></div>${statusPill}</div>
          <div class="ka-drei"><div class="bo-card"><h3>Unterlagen</h3>${unterlagen || '<div class="bo-mu">Noch keine Unterlagen.</div>'}</div><div class="bo-card"><h3>SCHUFA-Auskunft</h3>${schufa}</div><div class="bo-card"><h3>${a.firma ? 'Kapitaldienstfähigkeit' : 'Haushaltsrechnung'}</h3>${haushalt}${offen ? '<span class="ka-link" data-a="hhDlg">Werte erfassen ›</span>' : ''}</div></div>
          ${umsaetze}
        </div>
        <div class="ka-rechts"><div class="bo-card"><h3>Notizen zum Vorgang</h3><div class="ka-tl" data-s="tl">${a.notizenL.map(n => `<div><b>${esc(n.z)}</b>${esc(n.text)}</div>`).join('') || '<div><b>' + a.datumText + '</b>Antrag angelegt</div>'}</div>${offen || true ? '<textarea data-k="notiz" rows="2" placeholder="Prüfvermerk …"></textarea><button class="bo-btn" style="margin-top:6px" data-a="notiz">Notiz speichern</button>' : ''}</div>
          <div class="bo-card"><h3>Votum</h3>${votum}</div></div>
      </div></div>`;
  }
  a_vrad(v) { this.vrad = v; this.render(); }
  a_kundeAus(v) { this.b = 'kunden'; this.id = +v; this.msg = null; this.aktualisieren(); }
  a_mailKunde() { this.shell.oeffne('outlook', { neu: { an: 'b:' + this.d.akte.kunde, betreff: `Ihre Kreditanfrage ${this.d.akte.nr}` } }); }
  async a_ulStatus(v) {
    const r = await this.shell.dialog({ titel: 'Prüfstatus der Unterlage', breite: 460, html: `<label style="display:block;margin:4px 0"><input type="radio" name="st" value="geprueft" checked> geprüft, in Ordnung</label><label style="display:block;margin:4px 0"><input type="radio" name="st" value="auffaellig"> auffällig</label><label style="display:block;margin:4px 0"><input type="radio" name="st" value="offen"> zurücksetzen</label><label style="display:block;margin-top:8px">Vermerk (optional, landet in den Notizen)</label><input name="text" style="width:100%" placeholder="z. B. Brutto passt nicht zum Netto">`, knoepfe: [['Speichern', 'pri'], ['Abbrechen']] });
    if (r && r.knopf === 0) await this.tu('antrag_pruef', { id: this.id, art: 'status', beleg: +v, wert: r.werte.st, text: r.werte.text });
  }
  async a_umMark(v) {
    const [b, i] = v.split(':'); const m = this.d.akte.marks.find(m => m.b === +b && m.i === +i);
    const r = await this.shell.dialog({ titel: 'Prüfhinweis zum Umsatz', breite: 460, html: `<label>Hinweis (leer = entfernen)</label><input name="t" style="width:100%" value="${esc(m ? m.text : '')}" placeholder="z. B. Glücksspiel, Inkasso, Rücklastschrift, Rate nicht angegeben">`, knoepfe: [['Speichern', 'pri'], ['Abbrechen']] });
    if (r && r.knopf === 0) await this.tu('antrag_pruef', { id: this.id, art: 'mark', beleg: +b, zeile: +i, text: r.werte.t });
  }
  async a_hhDlg() {
    const a = this.d.akte; const h = a.hh || {}; const f = (k, t) => `<label style="display:block;margin-top:6px">${t}</label><input name="${k}" style="width:100%" value="${h[k] != null ? String(h[k]).replace('.', ',') : ''}">`;
    const html = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:0 14px">${a.firma ? f('umsatz', 'Umsatz p. a.') + f('gewinn', 'Ergebnis vor Steuern p. a.') + f('kapitaldienst', 'Bestehender Kapitaldienst p. a.') : f('netto', 'Nettoeinkommen') + f('netto2', 'Netto Mitantragsteller/in') + f('kindergeld', 'Kindergeld') + f('sonstEin', 'Sonstige Einnahmen') + f('miete', 'Warmmiete') + f('leben', 'Lebenshaltung (Pauschale)') + f('kredite', 'Bestehende Raten') + f('versicherung', 'Versicherungen') + f('sonstAus', 'Sonstige Ausgaben') + (a.art === 'baufi' ? f('wert', 'Beleihungswert Objekt') + f('ek', 'Eigenkapital') : '')}</div><div class="bo-mu" style="margin-top:8px">Werte aus Gehaltsabrechnungen und Kontoauszügen, nicht aus der Selbstauskunft übernehmen.</div>`;
    const r = await this.shell.dialog({ titel: a.firma ? 'Kapitaldienstfähigkeit erfassen' : 'Haushaltsrechnung erfassen', breite: 560, html, knoepfe: [['Berechnen und speichern', 'pri'], ['Abbrechen']] });
    if (r && r.knopf === 0) await this.tu('antrag_haushalt', { id: this.id, hh: r.werte }, 'Gespeichert.');
  }
  a_tab(v) { this.tab = v; this.msg = null; this.render(); }
  async a_notiz() { await this.tu('antrag_notiz', { id: this.id, text: this.wert('notiz') }); }
  async a_schufa() { await this.tu('antrag_schufa', { id: this.id }, 'SCHUFA-Auskunft abgerufen.'); }
  async a_haushalt() { const hh = {}; for (const x of $$('[data-k^="hh_"]', this.el)) hh[x.dataset.k.slice(3)] = x.value; await this.tu('antrag_haushalt', { id: this.id, hh }, 'Gespeichert.'); }
  async a_votum(e) { await this.tu('antrag_votum', { id: this.id, entscheidung: e, rating: this.wert('vr'), zins: this.wert('vz'), betrag: this.wert('vb'), lz: this.wert('vl'), sicherheit: this.wert('vs'), begruendung: this.wert('vt') }, e === 'ablehnen' ? 'Antrag abgelehnt. Der Kunde wird informiert.' : 'Angebot an den Kunden verschickt.'); }
  a_schufaModal() {
    const s = this.d.akte.schufaBeleg; const st = 'ABCDEFGHIKLM'.split('');
    this.modal = `<div class="bo-modal-bg"><div class="bo-modal"><div class="hd"><span class="sc-lg">SCHUFA</span><div><b>Bonitätsauskunft ${esc(s.name)}</b><div class="bo-mu">geb. ${esc(s.geb || '–')} · ${esc(s.adresse)}</div></div><span class="x" data-a="zu">✕</span></div><div class="bd"><div class="bo-g2"><div><h4>Score</h4><div class="bo-scale">${st.map(x => `<i class="${x === s.stufe ? 'on' : ''}">${x}</i>`).join('')}</div><p>Basisscore <b>${String(s.score).replace('.', ',')} %</b> · Erfüllungswahrscheinlichkeit Kredit <b>${String(Math.round(s.quote * 100) / 100).replace('.', ',')} %</b></p><div class="bo-hint">Der Score ist eine Erfahrungsgröße. Er ersetzt nicht die Prüfung der Unterlagen.</div></div>
      <div><h4>Einträge</h4><table class="bo-t"><tr><th>Art</th><th>Angaben</th><th></th></tr>${s.eintraege.map(e => `<tr><td>${esc(e[0])}</td><td>${esc(e[1])}</td><td>${e[2] === 'negativ' ? '<span class="bo-tag r">negativ</span>' : e[2] === 'positiv' ? '<span class="bo-tag g">positiv</span>' : '<span class="bo-tag n">neutral</span>'}</td></tr>`).join('')}</table></div></div></div><div class="ft"><button class="bo-btn" data-a="beleg" data-v="${s.id}">Als PDF öffnen</button><button class="bo-btn pri" data-a="zu">Schließen</button></div></div></div>`;
    this.render();
  }

  // ---------- Bestand / Mahnwesen
  bestand() {
    const l = this.d.bestand; const sel = l.find(k => k.id === this.sel);
    return `<div class="bo-h1">Kreditbestand <small>${l.filter(k => ['laufend', 'rueckstand', 'gekuendigt'].includes(k.status)).length} laufend · ${eur(l.reduce((a, k) => a + k.rest, 0), 0)} Restschuld</small></div>
      ${sel ? `<div class="bo-card"><h3>Darlehen ${sel.nr} <small>${esc(sel.kundeName)} · ${esc(sel.artName)}</small>${tag(sel.status)}</h3><div class="bo-g4" style="font-size:12.5px"><div>Restschuld<br><b>${eur(sel.rest)}</b></div><div>Rate<br><b>${eur(sel.rate)}</b></div><div>Rückstand<br><b class="${sel.rueckstand ? 'bo-rd' : ''}">${sel.rueckstand} Raten · ${eur(sel.rueckBetrag)}</b></div><div>Risikovorsorge<br><b>${eur(sel.ewb)}</b></div></div>
        ${sel.grund ? `<div class="bo-hint" style="margin-top:8px">Aus dem Telefonat: „${esc(sel.grund)}“</div>` : ''}${sel.status === 'zugesagt' ? `<div style="margin-top:8px"><button class="bo-btn pri" data-a="auszahlen">Auszahlung freigeben</button> ${sel.art === 'baufi' && !sel.grundschuld ? '<span class="bo-mu">Grundschuld noch nicht eingetragen.</span>' : ''}</div>` : ''}
        ${sel.rueckstand || sel.status === 'gekuendigt' ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px"><button class="bo-btn" data-a="mahn" data-v="anrufen">Kunden anrufen</button><button class="bo-btn" data-a="mahn" data-v="mahnung">Mahnung (Stufe ${sel.mahnstufe + 1})</button><button class="bo-btn ${sel.ratenpauseGenutzt ? 'dis' : ''}" data-a="mahn" data-v="ratenpause">Ratenpause 3 Monate</button><button class="bo-btn ${sel.gestreckt ? 'dis' : ''}" data-a="mahn" data-v="streckung">Laufzeit strecken (+24 Mon.)</button><button class="bo-btn rot" data-a="mahn" data-v="kuendigen">Kündigen</button><button class="bo-btn rot ${sel.status !== 'gekuendigt' || sel.inkasso ? 'dis' : ''}" data-a="mahn" data-v="inkasso">${sel.art === 'baufi' ? 'Zwangsversteigerung' : 'An Inkasso abgeben'}</button></div>` : ''}</div>` : ''}
      <div class="bo-card"><table class="bo-t"><tr><th>Darlehen</th><th>Kunde</th><th>Art</th><th class="r">Betrag</th><th class="r">Rest</th><th class="r">Zins</th><th class="r">Rate</th><th>Rating</th><th>Status</th></tr>${l.map(k => `<tr class="k ${this.sel === k.id ? 'on' : ''}" data-a="kredit" data-v="${k.id}"><td class="bo-mono">${k.nr}</td><td>${esc(k.kundeName)}</td><td>${esc(k.artName)}</td><td class="r">${eur(k.betrag, 0)}</td><td class="r">${eur(k.rest)}</td><td class="r">${zp(k.zins)}</td><td class="r">${eur(k.rate)}</td><td>${k.rating}</td><td>${tag(k.status)}${k.rueckstand ? ` <span class="bo-tag r">${k.rueckstand}×</span>` : ''}</td></tr>`).join('') || '<tr><td colspan="9" class="bo-mu">Noch keine Kredite.</td></tr>'}</table></div>`;
  }
  a_kredit(v) { this.sel = +v; this.msg = null; this.render(); }
  async a_auszahlen() { await this.tu('kredit_auszahlen', { kredit: this.sel }, 'Darlehen ausgezahlt.'); }
  async a_mahn(v) { const r = await this.tu('kredit_mahnen', { kredit: this.sel, aktion: v }, v === 'anrufen' ? 'Anruf läuft …' : 'Erledigt.'); if (v === 'anrufen' && !r.fehler) this.shell.oeffne('anruf'); }

  // ---------- GwG
  gwg() {
    return `<div class="bo-h1">Geldwäsche-Prävention <small>Bartransaktionen und Monitoring-Alarme</small></div>${this.d.gwgHinweis ? `<div class="bo-hint" style="margin-bottom:10px">${esc(this.d.gwgHinweis)}</div>` : ''}<div class="bo-card"><table class="bo-t"><tr><th>Datum</th><th>Kunde</th><th>Sachverhalt</th><th class="r">Betrag</th><th>Status</th><th></th></tr>${this.d.gwg.map(g => `<tr><td>${g.datum}</td><td>${esc(g.name)}</td><td>${esc(g.art)}${g.anhalten ? `<br><small style="color:#b00020">Zahlung ${eur(g.anhalten.betrag, 0)} an ${esc(g.anhalten.ziel)}: ${esc(g.anhalten.status)} (Frist bis ${esc(g.anhalten.bis)})</small>` : ''}${g.gwb && g.status === 'offen' ? `<br><small style="color:#a26200">${esc(g.gwb.text)}</small>` : g.durchGwb ? `<br><small class="bo-mu">${esc(g.text)}</small>` : ''}</td><td class="r">${eur(g.betrag, 0)}</td><td>${g.status === 'offen' ? '<span class="bo-tag o">offen</span>' : `<span class="bo-tag ${g.status === 'gemeldet' ? 'r' : 'g'}">${g.status}</span>`}</td><td>${g.status === 'offen' ? `<button class="bo-btn" data-a="gwg" data-v="${g.id}:dokumentiert">${g.sanktion ? 'Namensgleichheit, dokumentieren' : 'Herkunft plausibel, dokumentieren'}</button> <button class="bo-btn rot" data-a="gwg" data-v="${g.id}:gemeldet">${g.sanktion ? 'Treffer: an Bundesbank melden' : 'Verdachtsmeldung (goAML)'}</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="6" class="bo-mu">Keine Fälle.</td></tr>'}</table><div class="bo-hint" style="margin-top:8px">Ab 10.000 € Bareinzahlung ist die Herkunft der Mittel zu klären und zu dokumentieren (§ 10 GwG). Bei Verdacht: unverzüglich Meldung an die FIU (§ 43 GwG).</div></div>`;
  }
  async a_gwg(v) { const [id, e] = v.split(':'); let text = ''; if (e === 'dokumentiert') { const r = await this.shell.dialog({ titel: 'Herkunft dokumentieren', html: '<label>Nachweis / Begründung</label><textarea name="t" style="width:100%;height:80px"></textarea>', knoepfe: [['Speichern', 'pri'], ['Abbrechen']] }); if (r.knopf) return; text = r.werte.t; } await this.tu('gwg', { id: +id, entscheidung: e, text }, e === 'gemeldet' ? 'Verdachtsmeldung an die FIU übermittelt.' : 'Dokumentiert.'); }

  // ---------- Treasury
  treasury() {
    const t = this.d.treasury; const k = t.kz;
    return `<div class="bo-h1">Treasury <small>EZB-Einlagesatz ${zp(t.leitzins)}</small></div><div class="bo-g4"><div class="bo-kpi"><span>Bundesbankkonto</span><b>${eur(k.bundesbank, 0)}</b><small>verzinst mit ${zp(t.leitzins)} über der Mindestreserve</small></div><div class="bo-kpi"><span>Mindestreserve (1 %)</span><b>${eur(k.mindestreserve, 0)}</b></div><div class="bo-kpi"><span>Liquiditätspuffer (HQLA)</span><b>${eur(k.hqla, 0)}</b></div><div class="bo-kpi"><span>LCR</span><b>${k.lcr > 9 ? '> 900 %' : pz(k.lcr, 0)}</b></div></div>
      <div class="bo-g2" style="margin-top:10px"><div class="bo-card"><h3>Bundesanleihen</h3><table class="bo-t"><tr><th>Laufzeit</th><th>Rendite</th></tr>${t.rendite.map(([j, r]) => `<tr><td>${j} Jahr${j > 1 ? 'e' : ''}</td><td>${zp(r)}</td></tr>`).join('')}</table><div style="display:flex;gap:6px;margin-top:8px;align-items:center"><select data-k="al">${t.rendite.map(([j]) => `<option value="${j}">${j} J.</option>`).join('')}</select><input data-k="ab" placeholder="Nominal €" style="width:130px"><button class="bo-btn pri" data-a="anleihe">Kaufen</button></div>
        <table class="bo-t" style="margin-top:8px"><tr><th>Anleihe</th><th class="r">Nominal</th><th>Fällig</th><th></th></tr>${t.anleihen.map(a => `<tr><td>${esc(a.name)}</td><td class="r">${eur(a.nominal, 0)}</td><td>${a.faelligText}</td><td><button class="bo-btn" data-a="anleiheVerk" data-v="${a.id}">Verkaufen</button></td></tr>`).join('') || '<tr><td colspan="4" class="bo-mu">Keine Anleihen im Bestand.</td></tr>'}</table></div>
      <div class="bo-card"><h3>Refinanzierung <small>Termingeld unter Banken ab ${zp(t.refiZins)}</small></h3><div style="display:flex;gap:6px;align-items:center"><input data-k="rb" placeholder="Betrag €" style="width:130px"><select data-k="rt"><option value="30">30 Tage</option><option value="90" selected>90 Tage</option><option value="180">180 Tage</option><option value="360">1 Jahr</option></select><button class="bo-btn pri" data-a="refi">Aufnehmen</button></div>
        <table class="bo-t" style="margin-top:8px"><tr><th>Art</th><th class="r">Betrag</th><th>Zins</th><th>Fällig</th></tr>${t.refi.map(x => `<tr><td>${esc(x.art)}</td><td class="r">${eur(x.betrag, 0)}</td><td>${zp(x.zins)}</td><td>${x.faelligText}</td></tr>`).join('') || '<tr><td colspan="4" class="bo-mu">Keine Refinanzierung.</td></tr>'}</table></div></div>`;
  }
  async a_anleihe() { await this.tu('anleihe_kaufen', { laufzeit: this.wert('al'), betrag: String(this.wert('ab')).replace(/\./g, '') }, 'Anleihe gekauft.'); }
  async a_anleiheVerk(v) { await this.tu('anleihe_verkaufen', { id: +v }, r => `Verkauft, Erlös ${eur(r.erloes)}.`); }
  async a_refi() { await this.tu('refi', { betrag: String(this.wert('rb')).replace(/\./g, ''), tage: this.wert('rt') }, r => `Aufgenommen zu ${zp(r.zins)}.`); }

  // ---------- Meldewesen
  melde() {
    const m = this.d.meldewesen; const st = this.stichtag === 'aktuell' ? { ...m.aktuell, iso: 'aktuell' } : m.stichtage.find(x => x.iso === this.stichtag) || m.aktuell;
    const k = st.kz; const b = st.bilanz;
    const zeile = (t, v) => `<tr><td>${t}</td><td class="r">${eur(v)}</td></tr>`;
    return `<div class="bo-h1">Meldewesen <small>Werte für BISTA, COREP und LCR</small><select data-k="stt" style="margin-left:auto">${[['aktuell', 'Aktueller Stand (' + m.aktuell.datum + ')'], ...m.stichtage.map(s => [s.iso, 'Stichtag ' + s.datum])].map(([v, t]) => `<option value="${v}" ${this.stichtag === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div class="bo-g2"><div class="bo-card"><h3>Bilanz</h3><table class="bo-t"><tr><th>Aktiva</th><th class="r"></th></tr>${b.aktiva.map(([t, v]) => zeile(t, v)).join('')}<tr class="sum"><td>Summe Aktiva</td><td class="r">${eur(b.summe)}</td></tr><tr><th>Passiva</th><th></th></tr>${b.passiva.map(([t, v]) => zeile(t, v)).join('')}<tr class="sum"><td>Summe Passiva</td><td class="r">${eur(b.passiva.reduce((a, x) => a + x[1], 0))}</td></tr></table></div>
      <div><div class="bo-card"><h3>Aufsichtskennzahlen</h3><table class="bo-t">${[['Hartes Kernkapital (CET1)', eur(k.kernkapital)], ['Eigenkapital inkl. lfd. Ergebnis', eur(k.ek)], ['RWA Kreditrisiko', eur(k.rwaKredit, 0)], ['RWA operationelles Risiko', eur(k.rwaOp, 0)], ['Gesamtrisikobetrag (RWA)', eur(k.rwa, 0)], ['Gesamtkapitalquote', (k.quote * 100).toFixed(2).replace('.', ',') + ' %'], ['Leverage Ratio', (k.leverage * 100).toFixed(2).replace('.', ',') + ' %'], ['Liquiditätspuffer (HQLA)', eur(k.hqla)], ['Netto-Liquiditätsabflüsse 30 Tage', eur(k.abfluss)], ['LCR', (Math.min(9.99, k.lcr) * 100).toFixed(2).replace('.', ',') + ' %'], ['Forderungen an Kunden (netto)', eur(k.kredite - k.rv)], ['Risikovorsorge', eur(k.rv)]].map(([t, v]) => `<tr><td>${t}</td><td class="r bo-mono">${v}</td></tr>`).join('')}</table></div>
      ${st.guv ? `<div class="bo-card"><h3>GuV des Monats</h3><table class="bo-t">${Object.entries(m.guvArten).map(([kk, t]) => `<tr><td>${t}</td><td class="r">${eur(st.guv[kk] || 0)}</td></tr>`).join('')}</table></div>` : ''}</div></div>
      <div class="bo-card"><h3>Buchungsjournal Aufwand/Ertrag <small>letzte 60</small></h3><table class="bo-t"><tr><th>Datum</th><th>Konto</th><th>Text</th><th class="r">Betrag</th></tr>${m.journal.map(j => `<tr><td>${j.datum}</td><td>${m.guvArten[j.art]}</td><td>${esc(j.text)}</td><td class="r">${eur(j.betrag)}</td></tr>`).join('')}</table></div>`;
  }
  aenderung(e) { if (this.obAenderung) this.obAenderung(e); if (e.target.dataset.k === 'azsel') { this.azSel = +e.target.value; this.render(); return; } if (e.target.dataset.k === 'stt') { this.stichtag = e.target.value; this.render(); } }

  // ---------- Eigenbetrieb
  eigen() {
    const e = this.d.eigen; const sel = e.rechnungen.find(x => x.id === this.sel);
    return `<div class="bo-h1">Eigenbetrieb <small>Eingangsrechnungen · Vorsteuer nicht abziehbar (§ 4 Nr. 8 UStG)</small></div><div class="bo-split"><div class="l" style="width:560px"><div class="bo-card" style="padding:0"><table class="bo-t"><tr><th>Datum</th><th>Lieferant / Text</th><th class="r">Brutto</th><th>Fällig</th><th></th></tr>${e.rechnungen.slice(0, 120).map(x => `<tr class="k ${this.sel === x.id ? 'on' : ''}" data-a="rechnung" data-v="${x.id}"><td>${x.datumText}</td><td>${esc(x.text).slice(0, 70)}<div class="bo-mu bo-mono" style="font-size:11px">${x.nr}</div></td><td class="r">${eur(x.betrag)}</td><td class="${x.ueberfaellig ? 'bo-rd' : ''}">${x.faelligText}</td><td>${tag(x.status)}${x.mahnstufe ? ` <span class="bo-tag r">M${x.mahnstufe}</span>` : ''}</td></tr>`).join('') || '<tr><td colspan="5" class="bo-mu">Keine Rechnungen.</td></tr>'}</table></div></div>
      <div class="m">${sel ? `<div class="bo-card"><h3>Rechnung ${sel.nr} ${tag(sel.status)}</h3><table class="bo-t"><tr><th>Position</th><th class="r">Menge</th><th class="r">Einzelpreis netto</th><th class="r">Summe</th></tr>${sel.positionen.map(p => `<tr><td>${esc(p[0])}</td><td class="r">${p[1]}</td><td class="r">${eur(p[2])}</td><td class="r">${eur(p[1] * p[2])}</td></tr>`).join('')}<tr><td colspan="3">Umsatzsteuer 19 %</td><td class="r">${eur(sel.ust)}</td></tr><tr class="sum"><td colspan="3">Rechnungsbetrag</td><td class="r">${eur(sel.betrag)}</td></tr></table>
        <div style="display:flex;gap:6px;margin-top:8px"><button class="bo-btn" data-a="rechnungPdf" data-v="${sel.id}">PDF öffnen</button>${sel.status === 'offen' ? `${this.d.vierAugen && !sel.weiter ? '<button class="bo-btn" data-a="weiter">An Rechnungswesen (Vier-Augen)</button>' : ''}<button class="bo-btn pri" data-a="freigeben">Freigeben und überweisen</button>` : ''}</div>${sel.zweiteText ? `<div class="bo-hint" style="margin-top:8px">${esc(sel.zweiteText)}</div>` : sel.weiter && sel.status === 'offen' ? '<div class="bo-hint" style="margin-top:8px">Liegt beim Rechnungswesen zur Prüfung.</div>' : ''}
        ${sel.status === 'offen' ? '<div style="margin-top:10px"><b style="font-size:12.5px">Reklamieren</b><textarea data-k="rekl" placeholder="Was stimmt nicht? (wird an den Lieferanten gemailt)"></textarea><button class="bo-btn rot" style="margin-top:6px" data-a="reklamieren">Reklamation senden</button></div>' : ''}</div>` : ''}
        <div class="bo-card"><h3>Verträge <small>${e.konten} aktive Konten (für BankOS-Abrechnung)</small></h3><table class="bo-t">${e.vertraege.map(v => `<tr><td><b>${esc(v.name)}</b><div class="bo-mu">${esc(v.partner)}</div></td><td style="font-size:12px">${esc(v.konditionen)}</td></tr>`).join('')}</table></div></div></div>`;
  }
  a_rechnung(v) { this.sel = +v; this.msg = null; this.render(); }
  async a_weiter() { await this.tu('rechnung_weiter', { id: this.sel }, 'An das Rechnungswesen weitergeleitet.'); }
  async a_freigeben() { await this.tu('rechnung_freigeben', { id: this.sel }, 'Überweisung ausgeführt.'); }
  async a_reklamieren() { await this.tu('rechnung_reklamieren', { id: this.sel, text: this.wert('rekl') }, 'Reklamation gesendet.'); }

  // ---------- Produkte
  produkte() {
    const p = this.d.produkte;
    return `<div class="bo-h1">Produkte & Konditionen <small>Einlagefazilität ${zp(p.markt.leitzins)} · 10-j. Bund ${zp(p.markt.kapital)}</small></div><div class="bo-card"><table class="bo-t"><tr><th>Produkt</th><th>Art</th><th>Unser Zins / Entgelt</th><th>Bester Wettbewerber</th><th>Abstand</th><th></th></tr>${p.produkte.map(x => `<tr><td><b>${esc(x.name)}</b></td><td>${x.art === 'kredit' ? 'Kredit' : 'Einlage'}</td><td>${x.id === 'giro' ? `<input data-k="pg_${x.id}" value="${String(x.gebuehr).replace('.', ',')}" style="width:70px"> €/Monat · Dispo <input data-k="pd_${x.id}" value="${String(x.dispo).replace('.', ',')}" style="width:60px"> %` : `<input data-k="pz_${x.id}" value="${String(x.zins).replace('.', ',')}" style="width:70px"> %`}</td><td>${x.id === 'giro' ? eur(x.bester) + '/Monat' : zp(x.bester)}</td><td class="${x.vorsprung > 0 ? 'bo-gr' : 'bo-rd'}">${x.vorsprung > 0 ? '+' : ''}${String(x.vorsprung).replace('.', ',')}</td><td><button class="bo-btn" data-a="produkt" data-v="${x.id}">Speichern</button></td></tr>`).join('')}</table><div class="bo-mu" style="margin-top:6px">Abstand: positive Werte bedeuten ein besseres Angebot als der beste Wettbewerber. Bessere Konditionen bringen mehr Kunden, kosten aber Marge.</div></div>
      <div class="bo-card"><h3>Wettbewerb in Siegburg</h3><table class="bo-t"><tr><th>Bank</th><th>Tagesgeld</th><th>Festgeld 12</th><th>Festgeld 36</th><th>Privatkredit</th><th>Baufi 10 J.</th><th>Firmenkredit</th><th>Kontoführung</th></tr>${p.konkurrenz.map(k => `<tr><td>${esc(k.name)}</td>${['tagesgeld', 'festgeld12', 'festgeld36', 'raten', 'baufi', 'firma'].map(x => `<td>${zp(k.werte[x])}</td>`).join('')}<td>${eur(k.gebuehr)}</td></tr>`).join('')}</table></div>`;
  }
  async a_produkt(id) { await this.tu('produkt', { id, zins: this.wert('pz_' + id), gebuehr: this.wert('pg_' + id), dispo: this.wert('pd_' + id) }, 'Kondition gespeichert. Gilt für neue Abschlüsse.'); }

  // ---------- Ausbau (Phase 1+)
  ausbau() { const x = this.d.ausbau; if (!x) return '<div class="bo-card bo-mu">Noch nicht verfügbar.</div>'; return x.html || ''; }
  felder(el) { const d = JSON.parse(el.dataset.d || '{}'); const f = (el.dataset.felder || '').split(',').filter(Boolean); const m = (el.dataset.map || '').split(','); f.forEach((k, i) => { d[m[i] || k] = this.wert(k); }); return d; }
  async a_ausbau(v, el) { if (v === 'schliessen' && (await this.shell.dialog({ titel: 'Filiale schließen?', html: '<p>Ein Teil der Kundschaft zieht ihr Geld ab. Wirklich schließen?</p>', knoepfe: [['Schließen', 'pri'], ['Abbrechen']] })).knopf) return; await this.tu('ausbau', { was: v, ...this.felder(el) }, r => r.text || 'Erledigt.'); }
  async a_personal(v, el) { if (v === 'kuendigen' && (await this.shell.dialog({ titel: 'Kündigung aussprechen?', html: '<p>Das Team bekommt das mit. Wirklich kündigen?</p>', knoepfe: [['Kündigen', 'pri'], ['Abbrechen']] })).knopf) return; await this.tu('personal', { was: v, ...this.felder(el) }, r => r.text || 'Erledigt.'); }
}
Object.assign(BankOS.prototype, KontoAnsicht);
// Legitimation: Abgleich Ausweis/Erfasst direkt beim Tippen (ohne neu zu zeichnen, sonst geht der nächste Klick ins Leere)
{ const ein = BankOS.prototype.eingabe; BankOS.prototype.eingabe = function (e) {
  const k = String(e.target.dataset.k || ''); if (this.wiz && /^w\d+_(name|vorname|geb|ausweis|strasse|plz|ort)$/.test(k)) { const tr = e.target.closest('tr'); const n = x => String(x || '').trim().toLowerCase().replace(/ß/g, 'ss').replace(/str\./g, 'strasse'); if (tr) tr.lastElementChild.innerHTML = n(e.target.value) === n(tr.children[1].textContent) ? '<span class="ka-st g">✓</span>' : '<span class="ka-st o">abweichend</span>'; }
  if (ein) ein.call(this, e); }; }
