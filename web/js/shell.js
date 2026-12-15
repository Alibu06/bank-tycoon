// Windows-Oberfläche: Fenster, Taskleiste, Startmenü, Uhr, Benachrichtigungen
import { api, esc, $, $$ } from './lib.js';
import { APP } from './icons.js';

const PROGRAMME = {
  filiale: { titel: 'Beratungsplatz', icon: 'filiale', modul: './apps/filiale.js', pos: [40, 14, 1500, 880] },
  bankos: { titel: 'BankOS', icon: 'bankos', modul: './apps/bankos.js', pos: [60, 20, 1660, 920] },
  outlook: { titel: 'Outlook', icon: 'outlook', modul: './apps/outlook.js', pos: [70, 30, 1500, 860] },
  teams: { titel: 'Microsoft Teams', icon: 'teams', modul: './apps/teams.js', pos: [140, 60, 1400, 820] },
  edge: { titel: 'Microsoft Edge', icon: 'edge', modul: './apps/edge.js', pos: [40, 20, 1700, 920] },
  acrobat: { titel: 'Adobe Acrobat', icon: 'acrobat', modul: './apps/acrobat.js', pos: [200, 30, 1300, 900] },
  word: { titel: 'Word', icon: 'word', modul: './apps/word.js', pos: [260, 40, 1150, 900] },
  excel: { titel: 'Excel', icon: 'excel', modul: './apps/excel.js', pos: [120, 30, 1560, 900] },
  explorer: { titel: 'Explorer', icon: 'explorer', modul: './apps/explorer.js', pos: [180, 70, 1180, 720] },
  anruf: { titel: 'Anruf', icon: 'teams', modul: './apps/anruf.js', pos: [560, 120, 640, 640] },
};
const TASKLEISTE = ['explorer', 'filiale', 'bankos', 'edge', 'outlook', 'teams', 'acrobat', 'word', 'excel'];

class Shell {
  constructor() {
    this.fenster = {}; this.z = 10; this.stand = null; this.sigs = {}; this.gezeigt = new Set(); this.ladeSperre = false;
    this.desk = $('#desk'); this.tb = $('#taskbar');
    this.taskleiste();
    this.desk.addEventListener('mousedown', e => { if (e.target === this.desk) this.flyZu(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') this.flyZu(); if (e.key === ' ' && e.ctrlKey) { e.preventDefault(); this.zeit({ pause: !this.stand.pause }); } });
    // Zweiter Bildschirm: ein Programm allein in einem eigenen Browserfenster (?fenster=edge&tab=webuntis)
    const q = new URLSearchParams(location.search); this.solo = PROGRAMME[q.get('fenster')] ? q.get('fenster') : null;
    if (this.solo) document.body.classList.add('solo');
    this.tb.addEventListener('contextmenu', e => { const p = e.target.closest('[data-p]'); if (!p) return; e.preventDefault(); this.tkMenue(p.dataset.p, e.clientX); });
    this.poll(); setInterval(() => this.poll(), 700); if (!this.solo) setTimeout(() => this.intro(), 600);
    if (this.solo) { const opt = {}; for (const [k, v] of q) if (k !== 'fenster') opt[k] = v; this.oeffne(this.solo, opt).then(() => { const f = this.fenster[this.solo]; f.el.classList.add('max'); document.title = `${PROGRAMME[this.solo].titel} – Bank-Tycoon`; }); }
    else this.oeffne('bankos').then(() => this.oeffne('outlook'));
  }
  taskleiste() {
    this.tb.innerHTML = `<div class="tb-mid"><div class="tk" data-start><div class="win"><i></i><i></i><i></i><i></i></div></div><div class="tbsearch">⌕ Suche</div>${TASKLEISTE.map(p => `<div class="tk" data-p="${p}" title="${PROGRAMME[p].titel}">${APP[PROGRAMME[p].icon]}<span class="badge" style="display:none"></span></div>`).join('')}</div>
      <div class="tray"><div class="ti" data-sz title="Laufende Sitzung" style="display:none;gap:5px;align-items:center;padding:0 8px;background:#1d3b5c;border-radius:4px;color:#cfe3fa;font-size:12px">${APP.sitzung.replace('<svg', '<svg width="16" height="16"')}<span>Sitzung läuft</span></div><div class="ti tb-kz" data-kz title="Gesamtkapitalquote und LCR (BankOS)"></div><div class="ti" data-ki title="Gesprächs-KI"><span>KI</span></div><div class="ti" data-uhr><span class="run p"></span><div class="clk"><span class="u">--:--</span><small class="d"></small></div></div></div>`;
    this.tb.addEventListener('click', e => {
      const p = e.target.closest('[data-p]'); if (p) return this.tkKlick(p.dataset.p);
      if (e.target.closest('[data-start]')) return this.startmenue();
      if (e.target.closest('[data-uhr]')) return this.uhrFlyout();
      if (e.target.closest('[data-ki]')) return this.einstellungen('ki');
      if (e.target.closest('[data-kz]')) return this.oeffne('bankos', { bereich: 'start' });
      if (e.target.closest('[data-sz]')) return this.oeffne('sitzung');
    });
  }
  tkKlick(p) { const f = this.fenster[p]; if (f && !f.el.classList.contains('min') && f.el.classList.contains('fokus')) { f.el.classList.add('min'); this.markiere(); } else this.oeffne(p); }

  async oeffne(p, opt = {}) {
    // gleichzeitige Aufrufe (Toast + Abfrage) dürfen kein zweites Fenster erzeugen
    while (this.laedt && this.laedt[p]) await this.laedt[p];
    this.laedt = this.laedt || {};
    const pr = this._oeffne(p, opt); this.laedt[p] = pr;
    try { return await pr; } finally { if (this.laedt[p] === pr) delete this.laedt[p]; }
  }
  async _oeffne(p, opt = {}) {
    this.flyZu();
    let f = this.fenster[p];
    if (!f) {
      const def = PROGRAMME[p]; const Mod = (await import(def.modul)).default;
      const app = new Mod(this, opt); const el = document.createElement('div'); el.className = 'w';
      const [x, y, w, h] = def.pos; const W = this.desk.clientWidth, H = this.desk.clientHeight;
      const bw = Math.min(w, W - 20), bh = Math.min(h, H - 20); el.style.left = Math.max(0, Math.min(x, W - bw - 10)) + 'px'; el.style.top = Math.max(0, Math.min(y, H - bh - 6)) + 'px'; el.style.width = bw + 'px'; el.style.height = bh + 'px';
      el.innerHTML = `<div class="wt">${APP[def.icon]}<span class="t">${def.titel}</span><span class="ctl"><span data-w="pop" title="Auf zweitem Bildschirm öffnen">⧉</span><span data-w="min">&#xE921;</span><span data-w="max">&#xE922;</span><span data-w="x" class="x">&#xE8BB;</span></span></div><div class="wb"></div><div class="grip"></div>`;
      $$('.ctl span', el).forEach(s => { s.textContent = { pop: '⧉', min: '─', max: '☐', x: '✕' }[s.dataset.w]; });
      $('.wb', el).appendChild(app.el); this.desk.appendChild(el);
      f = this.fenster[p] = { el, app, p };
      this.ziehbar(f);
      if (W < 1500 || p === 'edge') el.classList.add('max');
      app.titelSetzen = t => { $('.t', el).textContent = t; };
      await app.aktualisieren?.();
    } else if (opt && Object.keys(opt).length && f.app.oeffnen) f.app.oeffnen(opt);
    f.el.classList.remove('min'); this.fokus(f);
    return f.app;
  }
  // Programm in ein eigenes Browserfenster (zweiter Bildschirm) verschieben
  auslagern(p, opt) {
    const f = this.fenster[p]; const o = opt || {};
    if (!opt && p === 'edge' && f && f.app.aktiv) o.tab = f.app.aktiv;
    if (!opt && p === 'datei' && f && f.app.tabs[f.app.akt]) { const t = f.app.tabs[f.app.akt]; if (t.p) o.p = t.p; else { o.m = t.m; o.i = t.i; } }
    const url = `/?${new URLSearchParams({ fenster: p, ...o })}`;
    const w = window.open(url, 'sv-' + p + (o.tab ? '-' + o.tab : ''), 'popup,width=1500,height=900');
    if (!w) return this.hinweis('Der Browser hat das neue Fenster blockiert. Bitte Pop-ups für localhost:4630 erlauben.');
    if (f && !this.solo) this.schliesse(p);
  }
  tkMenue(p, x) {
    for (const alt of $$('.tkm')) alt.parentNode.removeChild(alt);
    const m = document.createElement('div'); m.className = 'tkm'; m.style.left = Math.max(8, x - 110) + 'px';
    const weg = () => { if (m.parentNode) m.parentNode.removeChild(m); };
    m.innerHTML = `<div data-m="auf">Öffnen</div><div data-m="pop">Auf zweitem Bildschirm öffnen</div>${this.fenster[p] ? '<div data-m="zu">Fenster schließen</div>' : ''}`;
    m.addEventListener('click', e => { const a = e.target.dataset.m; weg(); if (a === 'auf') this.oeffne(p); if (a === 'pop') this.auslagern(p); if (a === 'zu') this.schliesse(p); });
    document.body.appendChild(m); setTimeout(() => addEventListener('mousedown', function aus(ev) { if (!m.contains(ev.target)) { weg(); removeEventListener('mousedown', aus); } }), 0);
  }
  schliesse(p) { const f = this.fenster[p]; if (!f) return; f.el.remove(); delete this.fenster[p]; this.markiere(); }
  fokus(f) { for (const x of Object.values(this.fenster)) x.el.classList.remove('fokus'); f.el.classList.add('fokus'); f.el.style.zIndex = ++this.z; this.markiere(); }
  markiere() { for (const p of TASKLEISTE) { const t = $(`[data-p="${p}"]`, this.tb); const f = this.fenster[p]; t.classList.toggle('run', !!f); t.classList.toggle('on', !!f && f.el.classList.contains('fokus') && !f.el.classList.contains('min')); } }
  ziehbar(f) {
    const el = f.el, wt = $('.wt', el);
    el.addEventListener('mousedown', () => this.fokus(f), true);
    wt.addEventListener('dblclick', e => { if (!e.target.closest('.ctl')) el.classList.toggle('max'); });
    wt.addEventListener('click', e => { const b = e.target.closest('[data-w]'); if (!b) return; if (b.dataset.w === 'x') { if (this.solo === f.p) return window.close(); this.schliesse(f.p); } if (b.dataset.w === 'pop') return this.auslagern(f.p); if (b.dataset.w === 'max') el.classList.toggle('max'); if (b.dataset.w === 'min') { el.classList.add('min'); this.markiere(); } });
    wt.addEventListener('mousedown', e => {
      if (e.target.closest('.ctl')) return; const r = el.getBoundingClientRect(); const dx = e.clientX - r.left, dy = e.clientY - r.top;
      const mv = ev => { if (el.classList.contains('max')) { el.classList.remove('max'); } el.style.left = Math.max(-r.width + 120, ev.clientX - dx) + 'px'; el.style.top = Math.max(0, ev.clientY - dy) + 'px'; };
      const up = () => { removeEventListener('mousemove', mv); removeEventListener('mouseup', up); }; addEventListener('mousemove', mv); addEventListener('mouseup', up);
    });
    $('.grip', el).addEventListener('mousedown', e => { e.preventDefault(); const r = el.getBoundingClientRect(); const mv = ev => { el.style.width = Math.max(420, ev.clientX - r.left) + 'px'; el.style.height = Math.max(260, ev.clientY - r.top) + 'px'; }; const up = () => { removeEventListener('mousemove', mv); removeEventListener('mouseup', up); }; addEventListener('mousemove', mv); addEventListener('mouseup', up); });
  }

  // ---------- Abfrage
  async poll() {
    if (this.ladeSperre) return; this.ladeSperre = true;
    try { const s = await api.get('/api/stand'); this.stand = s; this.anzeigen(s); } catch { } finally { this.ladeSperre = false; }
  }
  async sofort() { this.ladeSperre = false; await this.poll(); }
  anzeigen(s) {
    $('.u', this.tb).textContent = s.uhr; $('.d', this.tb).textContent = s.datum;
    $('.run', this.tb).classList.toggle('p', s.pause);
    $('[data-ki]', this.tb).style.color = s.ki && s.ki.ok ? '#9fdcae' : '#8a8a8a';
    const b = { outlook: s.zaehler.mails, teams: s.zaehler.teams, filiale: s.zaehler.filiale, bankos: s.zaehler.bankos, edge: s.zaehler.extranet };
    for (const p of TASKLEISTE) { const x = $(`[data-p="${p}"] .badge`, this.tb); const n = b[p] || 0; x.style.display = n ? 'flex' : 'none'; x.textContent = n > 99 ? '99+' : n; }
    if (this.solo) { for (const f of Object.values(this.fenster)) { const k = f.app.sigKey && f.app.sigKey(); if (!k) continue; const sig = [].concat(k).map(x => s.sig[x]).join('|'); if (this.sigs[f.p] !== sig) { this.sigs[f.p] = sig; f.app.aktualisieren?.(); } } return; }
    for (const t of s.toasts) if (!this.gezeigt.has(t.id)) { this.gezeigt.add(t.id); this.toast(t); }
    // Anruf
    const a = s.zaehler.anruf;
    if (a && a.status === 'klingelt' && !this.gezeigt.has('call' + a.id)) { this.gezeigt.add('call' + a.id); this.anrufToast(a); }
    if (a && a.status === 'aktiv' && !this.gezeigt.has('auf' + a.id)) { this.gezeigt.add('auf' + a.id); this.oeffne('anruf'); }
    // Filiale: jemand kommt herein -> Türglocke
    if (s.zaehler.filiale > (this.filialeVorher || 0)) this.glocke(); this.filialeVorher = s.zaehler.filiale;
    this.kennzahlen(s);
    // Programme aktualisieren
    for (const f of Object.values(this.fenster)) { const k = f.app.sigKey && f.app.sigKey(); if (!k) continue; const sig = [].concat(k).map(x => s.sig[x]).join('|'); if (this.sigs[f.p] !== sig) { this.sigs[f.p] = sig; f.app.aktualisieren?.(); } }
    this.pauseBanner(s);
    if (this.uhrOffen) this.uhrFlyout(true);
  }
  async intro() {
    if (localStorage.getItem('mkb-intro')) return; localStorage.setItem('mkb-intro', '1');
    await this.dialog({ titel: 'Freitag, 2. Januar 2026, 7:45 Uhr', breite: 680, html: `<p><img src="img/mkb.png" style="height:52px;float:right;margin:0 0 8px 14px">Du bist <b>Aleksandar Milovanovic</b>, Gründer und einziger Vorstand der <b>Milovanovic Kreditbank AG</b>. Heute öffnet deine Filiale in der Kaiserstraße 12 in Siegburg. Du hast 1,0 Mio € Eigenkapital, eine Kernbanklizenz und eine Bundesbank-Kontonummer. Personal hast du keins.</p>
      <p><b>Beratungsplatz:</b> Kundinnen und Kunden kommen herein. Du erfährst nur, wonach du fragst. Ausweis, Gehaltsabrechnungen und Kontoauszüge landen als Belege in BankOS, du öffnest sie in Acrobat.</p>
      <p><b>BankOS:</b> Kunden anlegen (Legitimation!), Konten eröffnen, Kasse, Kreditakte mit SCHUFA, Haushaltsrechnung und Votum, Mahnwesen, Treasury, Meldewesen und Eingangsrechnungen. Achte auf die Ampeln: Kapitalquote mindestens 12 %, LCR mindestens 100 %.</p>
      <p><b>Aufsicht:</b> Die BaFin will bis 30. Januar deine Kapitalplanung im MVP-Portal sehen, die Bundesbank ab Ende Januar jeden Monat Meldungen im ExtraNet (Edge). Die Zahlen tippst du selbst ab, Abweichungen fallen auf.</p>
      <p><b>Zeit:</b> Das Spiel startet pausiert. „Weiter“ (oder Strg+Leertaste) startet den Tag. Die Filiale hat 9 bis 12:30 und 14 bis 17 Uhr geöffnet. Während eines Beratungsgesprächs oder Telefonats steht die Uhr. Ab 17 Uhr geht es über die Uhr unten rechts in den Feierabend.</p>`, knoepfe: [['Filiale aufschließen', 'pri']] });
  }
  kennzahlen(s) {
    let el = $('[data-kz]', this.tb); if (!el || !s.kz) return;
    const p = x => (Math.min(9.99, x) * 100).toFixed(1).replace('.', ',') + ' %';
    const html = `<span class="a ${s.kz.ampel.quote}"></span>Quote ${p(s.kz.quote)} <span class="a ${s.kz.ampel.lcr}" style="margin-left:8px"></span>LCR ${s.kz.lcr > 9 ? '> 900 %' : p(s.kz.lcr)}`;
    if (el.innerHTML !== html) el.innerHTML = html;
  }
  glocke() {
    try { const ctx = new AudioContext(); [[1318, 0], [988, 0.22]].forEach(([f, t]) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.9); o.connect(g); g.connect(ctx.destination); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 1); }); setTimeout(() => ctx.close(), 1600); } catch { }
  }
  pauseBanner(s) {
    let el = $('.pausebanner'); const zeigen = s.pause && !s.zaehler.anruf && !s.zaehler.gespraech;
    if (!zeigen) { if (el) el.remove(); return; }
    const txt = !s.diensttag ? `${s.feiertag || 'Wochenende'} · Filiale geschlossen` : s.uhr >= '18:30' ? 'Geschäftsschluss. Feierabend: weiter zum nächsten Arbeitstag.' : 'Spiel pausiert';
    if (!el) { el = document.createElement('div'); el.className = 'pausebanner'; this.desk.appendChild(el); el.addEventListener('click', e => { if (e.target.dataset.go === 'weiter') this.zeit({ pause: false }); if (e.target.dataset.go === 'fa') this.feierabend(); }); }
    const html = `<span>${esc(txt)}</span>${s.uhr >= '18:30' || !s.diensttag ? '<button data-go="fa">Nächster Arbeitstag</button>' : '<button data-go="weiter">Weiter ▶</button>'}`;
    if (el.innerHTML !== html) el.innerHTML = html;
  }
  async zeit(d) { await api.aktion('tempo', d); this.sofort(); }
  async feierabend() { const r = await api.aktion('feierabend'); if (r.fehler) this.hinweis(r.fehler); this.flyZu(); this.sofort(); }

  toast(t) {
    if (t.app === 'filiale' || t.app === 'bankos') {
      const el = document.createElement('div'); el.className = 'toast';
      el.innerHTML = `<div class="h">${APP[t.app]}<span>${t.app === 'filiale' ? 'Filiale Siegburg' : 'BankOS'}</span><span class="x">✕</span></div><b>${esc(t.titel)}</b><p>${esc(t.text)}</p>`;
      el.addEventListener('click', e => { el.remove(); if (e.target.classList.contains('x')) return; this.oeffne(t.app, t.ref && t.ref.kredit ? { bereich: 'bestand' } : t.ref && t.ref.konto ? { bereich: 'kunden' } : {}); });
      $('#toasts').appendChild(el); setTimeout(() => el.remove(), 8000); while ($('#toasts').children.length > 4) $('#toasts').firstChild.remove(); return;
    }
    if (t.app === 'buero') {
      const el = document.createElement('div'); el.className = 'toast';
      el.innerHTML = `<div class="h">${APP[t.ref && t.ref.mappe ? 'mappe' : 'buero']}<span>${t.ref && t.ref.mappe ? 'Postmappe' : 'Büro'}</span><span class="x">✕</span></div><b>${esc(t.titel)}</b><p>${esc(t.text)}</p>`;
      el.addEventListener('click', e => { el.remove(); if (e.target.classList.contains('x')) return; this.oeffne(t.ref && t.ref.mappe ? 'mappe' : 'buero'); });
      $('#toasts').appendChild(el); setTimeout(() => el.remove(), 9000); while ($('#toasts').children.length > 4) $('#toasts').firstChild.remove(); return;
    }
    if (false) {
      const el = document.createElement('div'); el.className = 'toast'; const sm = t.app === 'schulmanager';
      el.innerHTML = `<div class="h">${APP[sm ? 'sm' : 'wu']}<span>${sm ? 'Schulmanager Online' : 'WebUntis'}</span><span class="x">✕</span></div><b>${esc(t.titel)}</b><p>${esc(t.text)}</p>`;
      el.addEventListener('click', e => { el.remove(); if (e.target.classList.contains('x')) return; this.oeffne('edge', sm ? { tab: 'schulmanager', bereich: 'nachrichten', sm: t.ref && t.ref.sm } : { tab: 'webuntis', ...((t.ref && t.ref.seite) ? { seite: t.ref.seite } : {}) }); });
      $('#toasts').appendChild(el); setTimeout(() => el.remove(), 7000); while ($('#toasts').children.length > 4) $('#toasts').firstChild.remove(); return;
    }
    if (t.app === 'edge') {
      const el = document.createElement('div'); el.className = 'toast';
      el.innerHTML = `<div class="h">${APP.edge}<span>Microsoft Edge · ${esc(t.titel)}</span><span class="x">✕</span></div><b>${esc(t.text)}</b>`;
      el.addEventListener('click', e => { el.remove(); if (e.target.classList.contains('x')) return; this.oeffne('edge', t.ref || {}); });
      $('#toasts').appendChild(el); setTimeout(() => el.remove(), 9000); return;
    }
    if (t.app === 'sitzung') {
      const el = document.createElement('div'); el.className = 'toast';
      el.innerHTML = `<div class="h">${APP.sitzung}<span>Sitzung</span><span class="x">✕</span></div><b>${esc(t.titel)}</b><p>${esc(t.text)}</p>`;
      el.addEventListener('click', e => { el.remove(); if (e.target.classList.contains('x')) return; this.oeffne('sitzung', t.ref || {}); });
      $('#toasts').appendChild(el); setTimeout(() => el.remove(), 9000); return;
    }
    const app = { outlook: 'outlook', teams: 'teams', todo: 'todo' }[t.app] || 'outlook';
    const el = document.createElement('div'); el.className = 'toast';
    const [titel, ...rest] = t.text.split('\n');
    el.innerHTML = `<div class="h">${APP[app]}<span>${app === 'teams' ? 'Microsoft Teams' : app === 'todo' ? 'Microsoft To Do' : 'Outlook'}</span><span class="x">✕</span></div><b>${esc(t.titel)}</b><p>${esc(app === 'outlook' ? titel + '\n' + rest.join(' ') : t.text)}</p>`;
    el.addEventListener('click', e => { el.remove(); if (e.target.classList.contains('x')) return; this.oeffne(app, t.ref || {}); });
    $('#toasts').appendChild(el); setTimeout(() => el.remove(), 7000);
    while ($('#toasts').children.length > 4) $('#toasts').firstChild.remove();
  }
  anrufToast(a) {
    const el = document.createElement('div'); el.className = 'toast call';
    el.innerHTML = `<div class="h">${APP.teams}<span>Microsoft Teams · Anruf</span></div><b><span class="ring">📞</span> ${esc(a.name)}</b><p>${esc(a.nummer || '')} ruft an …</p><div class="btns"><button class="ok">Annehmen</button><button class="no">Ablehnen</button></div>`;
    el.addEventListener('click', async e => { if (e.target.classList.contains('ok')) { el.remove(); await api.aktion('anruf_annehmen', { id: a.id }); this.sofort(); this.oeffne('anruf'); } if (e.target.classList.contains('no')) { el.remove(); await api.aktion('anruf_ablehnen', { id: a.id }); this.sofort(); } });
    $('#toasts').appendChild(el); this.klingel(a.id);
    const t = setInterval(() => { if (!this.stand.zaehler.anruf || this.stand.zaehler.anruf.id !== a.id || this.stand.zaehler.anruf.status !== 'klingelt') { el.remove(); clearInterval(t); } }, 500);
  }
  klopf() {
    try { const ctx = new AudioContext(); [0, 0.16, 0.32].forEach(t => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = 150; g.gain.setValueAtTime(0.12, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.09); o.connect(g); g.connect(ctx.destination); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.1); }); setTimeout(() => ctx.close(), 800); } catch { }
  }
  klingel(id) {
    try { const ctx = new AudioContext(); let n = 0; const ton = () => { if (!this.stand.zaehler.anruf || this.stand.zaehler.anruf.id !== id || this.stand.zaehler.anruf.status !== 'klingelt' || n++ > 12) return ctx.close(); for (const [f, t] of [[880, 0], [660, 0.18]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; g.gain.value = 0.04; o.connect(g); g.connect(ctx.destination); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.15); } setTimeout(ton, 1800); }; ton(); } catch { }
  }
  hinweis(text) { this.dialog({ titel: 'Hinweis', html: `<p>${esc(text)}</p>`, knoepfe: [['OK', 'pri']] }); }
  dialog({ titel, html, knoepfe = [['OK', 'pri']], breite, beimOeffnen }) {
    return new Promise(res => {
      const bg = document.createElement('div'); bg.className = 'dlg-bg';
      bg.innerHTML = `<div class="dlg" ${breite ? `style="width:${breite}px"` : ''}><div class="hd">${esc(titel)}</div><div class="bd">${html}</div><div class="ft">${knoepfe.map(([t, c], i) => `<button class="btn ${c || ''}" data-i="${i}">${esc(t)}</button>`).join('')}</div></div>`;
      bg.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; const werte = {}; $$('[name]', bg).forEach(x => { if (x.type === 'radio' && !x.checked) return; werte[x.name] = x.type === 'checkbox' ? x.checked : x.value; }); bg.remove(); res({ knopf: +b.dataset.i, werte }); });
      document.body.appendChild(bg); const f = $('input,select,textarea', bg); if (f) f.focus(); if (beimOeffnen) beimOeffnen(bg);
      bg.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { const b = $('.btn.pri', bg); if (b) b.click(); } });
    });
  }

  // ---------- Flyouts
  flyZu() { $$('.flyout').forEach(x => x.remove()); this.uhrOffen = false; }
  startmenue() {
    if ($('.start')) return this.flyZu(); this.flyZu();
    const pins = [['filiale', 'Beratungsplatz', 'filiale'], ['bankos', 'BankOS', 'bankos'], ['edge', 'ExtraNet', 'extranet', { tab: 'extranet' }], ['edge', 'MVP-Portal', 'mvp', { tab: 'mvp' }], ['edge', 'Handelsregister', 'hr', { tab: 'hr' }], ['edge', 'Zinsvergleich', 'vergleich', { tab: 'vergleich' }], ['edge', 'Website-Baukasten', 'ionos', { tab: 'cms' }], ['edge', 'www.mkb.de', 'mkbde', { tab: 'mkbde' }], ['edge', 'App-Studio', 'appstudio', { tab: 'appstudio' }], ['outlook', 'Outlook', 'outlook'], ['teams', 'Teams', 'teams'], ['acrobat', 'Acrobat', 'acrobat'], ['word', 'Word', 'word'], ['excel', 'Excel', 'excel'], ['anruf', 'Telefon', 'phone', { waehlen: true }]];
    const el = document.createElement('div'); el.className = 'flyout start';
    el.innerHTML = `<div class="srch">⌕ Hier eingeben, um zu suchen</div><h4>Angeheftet</h4><div class="pins">${pins.map((p, i) => `<div class="pin" data-i="${i}">${APP[p[2]]}${p[1]}</div>`).join('')}</div>
      <h4>Spiel</h4><div class="rec"><div data-s="speichern"><span class="ico">💾</span><span>Spiel speichern<small>Spielstand unter eigenem Namen</small></span></div><div data-s="laden"><span class="ico">📂</span><span>Spiel laden<small>Gespeicherte Spielstände</small></span></div><div data-s="neu"><span class="ico">✚</span><span>Neues Spiel<small>Eröffnung Fr 02.01.2026</small></span></div><div data-s="ki"><span class="ico">✦</span><span>Gesprächs-KI<small>Ollama einrichten und testen</small></span></div><div data-s="update"><span class="ico">⟳</span><span>Nach Updates suchen<small>Neue Version von GitHub laden</small></span></div><div data-s="hilfe"><span class="ico">?</span><span>So funktioniert dein Job<small>Kurze Einführung</small></span></div></div>
      <div class="foot"><span class="av">AM</span><span>Aleksandar Milovanovic<br><span class="mu">Vorstand · Milovanovic Kreditbank AG</span></span><div class="r"><span data-s="update" title="Update">⟳</span></div></div>`;
    el.addEventListener('click', e => { const p = e.target.closest('[data-i]'); if (p) { const x = pins[+p.dataset.i]; this.oeffne(x[0], x[3] || {}); } const s = e.target.closest('[data-s]'); if (s) { this.flyZu(); this.spielmenue(s.dataset.s); } });
    document.body.appendChild(el);
  }
  uhrFlyout(nurUpdate) {
    const s = this.stand; if (!s) return;
    let el = $('.uhrfly'); if (!nurUpdate) { if (el) return this.flyZu(); this.flyZu(); }
    if (!el) { if (nurUpdate) return; el = document.createElement('div'); el.className = 'flyout uhrfly'; document.body.appendChild(el); el.addEventListener('click', e => { const t = e.target.closest('[data-t]'); if (t) this.zeit({ tempo: +t.dataset.t, pause: false }); if (e.target.closest('[data-p]')) this.zeit({ pause: !this.stand.pause }); if (e.target.closest('[data-fa]')) this.feierabend(); if (e.target.closest('[data-w]')) api.aktion('warten', { min: +e.target.closest('[data-w]').dataset.w }).then(() => this.sofort()); }); }
    this.uhrOffen = true;
    const frei = !s.diensttag ? (s.feiertag || 'Wochenende') : null;
    el.innerHTML = `<div class="k"><b>${esc(s.datumLang)}</b><small>KW ${s.kw}${frei ? ' · ' + esc(frei) : ''}</small></div><div class="zeit">${s.uhr}</div>
      <div class="seg"><span data-p class="${s.pause ? 'on' : ''}">⏸ Pause</span>${[[1 / 60, '▶ Echtzeit'], [1, '▶▶ 1 Min/s'], [10, '▶▶▶ 10 Min/s']].map(([t, l]) => `<span data-t="${t}" class="${!s.pause && Math.abs(s.tempo - t) < 1e-6 ? 'on' : ''}">${l}</span>`).join('')}</div>
      <div class="btns"><button data-w="15">15 Minuten warten<small>Zeit springt sofort weiter</small></button><button data-fa>Feierabend<small>Ab 17:00 Uhr: weiter zum nächsten Arbeitstag, 07:45 Uhr</small></button></div>
      <div class="kal">Echtzeit: eine Spielminute ist eine echte Minute. Schneller: 1 oder 10 Spielminuten pro Sekunde. Während eines Telefonats oder eines Beratungsgesprächs steht die Uhr.</div>`;
  }

  // ---------- Spielmenü
  async spielmenue(was) {
    if (was === 'speichern') { const r = await this.dialog({ titel: 'Spiel speichern', html: '<label>Name des Spielstands</label><input name="n" value="Spielstand ' + esc(this.stand.datum) + '">', knoepfe: [['Speichern', 'pri'], ['Abbrechen']] }); if (r.knopf === 0) { await api.post('/api/spiel/speichern', { name: r.werte.n }); this.hinweis('Gespeichert.'); } }
    if (was === 'laden') { const l = await api.get('/api/spiel/liste'); const r = await this.dialog({ titel: 'Spiel laden', html: `<label>Spielstand</label><select name="n">${l.map(x => `<option>${esc(x.name)}</option>`).join('')}</select><p class="mu">„autosave“ wird alle zwei Minuten und bei Feierabend geschrieben.</p>`, knoepfe: [['Laden', 'pri'], ['Abbrechen']] }); if (r.knopf === 0) { const x = await api.post('/api/spiel/laden', { name: r.werte.n }); if (x.fehler) this.hinweis(x.fehler); else location.reload(); } }
    if (was === 'neu') { const r = await this.dialog({ titel: 'Neues Spiel', html: '<p>Die MKB öffnet neu am Freitag, 02.01.2026. Der aktuelle Stand wird überschrieben, wenn du ihn nicht vorher unter eigenem Namen speicherst.</p><label>Startwert (gleiche Zahl = gleiche Kunden)</label><input name="seed" value="20260102">', knoepfe: [['Neu starten', 'pri'], ['Abbrechen']] }); if (r.knopf === 0) { await api.post('/api/spiel/neu', { seed: r.werte.seed }); location.reload(); } }
    if (was === 'ki' || was === 'update') this.einstellungen(was);
    if (was === 'hilfe') this.dialog({ titel: 'Dein Job: Vorstand der MKB', breite: 660, html: `<p><b>Kunden gewinnen:</b> Am Beratungsplatz fragen, Ausweis zeigen lassen, in BankOS anlegen, Konto eröffnen. Deine Konditionen (BankOS › Produkte) entscheiden, wie viele kommen. Der Zinsvergleich in Edge zeigt die Konkurrenz.</p><p><b>Kredite:</b> Belege anfordern, in Acrobat prüfen (auch Datei › Eigenschaften), Arbeitgeber im Handelsregister nachsehen, SCHUFA abfragen, Haushaltsrechnung ausfüllen, Rating setzen, Votum mit Begründung. Wer zu lange wartet, geht zur Konkurrenz.</p><p><b>Geld:</b> Einlagen liegen zuerst auf dem Bundesbankkonto. Gewinn entsteht aus Zinsspanne und Gebühren minus Kosten und Ausfällen. Treasury: Bundesanleihen, Refinanzierung, Bargeld.</p><p><b>Pflichten:</b> Monatsmeldungen im ExtraNet, Rechnungen prüfen und bezahlen, Mahnungen, Behördenpost. Die Ampeln in der Taskleiste zeigen Kapitalquote und LCR.</p>` });
  }
  async einstellungen(tab) {
    const e = await api.get('/api/einstellungen');
    const ki = e.ki || {};
    const html = tab === 'update' ? `<p>Der Update-Knopf lädt die neueste Version direkt von GitHub. Spielstände und Einstellungen bleiben erhalten.</p><p class="mu">Installierte Version: ${esc(e.version && e.version.sha ? e.version.sha.slice(0, 7) + ' · ' + (e.version.nachricht || '') : 'unbekannt')}</p><label>GitHub-Token (nur Lesezugriff auf das Repository)</label><input name="token" placeholder="${e.token ? esc(e.token) : 'github_pat_…'}"><div id="upd" class="mu" style="margin-top:10px"></div>`
      : `<p>Die Figuren antworten mit einem lokalen Sprachmodell über Ollama. Was passiert, entscheidet weiter die Simulation, die KI formuliert nur.</p><label><input type="checkbox" name="ki" ${e.ki !== false ? 'checked' : ''} style="width:auto"> Gesprächs-KI benutzen</label><label>Ollama-Adresse</label><input name="ollama" value="${esc(e.ollama || 'http://127.0.0.1:11434')}"><label>Modell (leer = automatisch)</label><input name="modell" value="${esc(e.modell || '')}" placeholder="${esc(ki.modell || 'qwen2.5:7b')}"><p class="mu" style="margin-top:12px">Status: ${ki.ok ? 'verbunden, Modell ' + esc(ki.modell) : esc(ki.fehler || 'noch nicht geprüft')}${ki.modelle ? '<br>Installiert: ' + esc(ki.modelle.join(', ')) : ''}</p><div id="kitest" class="mu"></div>`;
    const knoepfe = tab === 'update' ? [['Speichern', ''], ['Nach Updates suchen', 'pri'], ['Schließen']] : [['Speichern', 'pri'], ['Testen'], ['Schließen']];
    const r = await this.dialog({ titel: tab === 'update' ? 'Update' : 'Gesprächs-KI (Ollama)', html, knoepfe, breite: 560 });
    if (tab === 'ki') { if (r.knopf <= 1) await api.post('/api/einstellungen', { ki: r.werte.ki, ollama: r.werte.ollama, modell: r.werte.modell }); if (r.knopf === 1) { const t = await api.post('/api/ki/test'); this.hinweis(t.ok ? `KI antwortet (${t.modell}): ${t.probe}` : 'KI nicht erreichbar: ' + (t.fehler || '')); } }
    if (tab === 'update') {
      if (r.werte.token) await api.post('/api/einstellungen', { token: r.werte.token.trim() });
      if (r.knopf === 1) {
        const p = await api.post('/api/update/pruefen');
        if (p.fehler) return this.hinweis(p.fehler);
        if (!p.neu) return this.hinweis(`Du hast die neueste Version (${p.kurz}).`);
        const q = await this.dialog({ titel: 'Update verfügbar', html: `<p>Neue Version ${esc(p.kurz)} vom ${new Date(p.datum).toLocaleString('de-DE')}:<br><b>${esc(p.nachricht)}</b></p><p>Das Spiel wird gespeichert, aktualisiert und neu gestartet.</p>`, knoepfe: [['Jetzt installieren', 'pri'], ['Später']] });
        if (q.knopf === 0) { const i = await api.post('/api/update/installieren'); if (i.fehler) return this.hinweis(i.fehler); this.dialog({ titel: 'Update installiert', html: `<p>${i.dateien} Dateien aktualisiert. Das Spiel startet neu …</p>`, knoepfe: [] }); setTimeout(() => location.reload(), 6000); }
      }
    }
  }
}

window.shell = new Shell();
