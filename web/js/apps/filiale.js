// Beratungsplatz in der Filiale Siegburg: Gespräch führen, Ausweis und Unterlagen entgegennehmen
import { App, api, esc, $, farbe } from '../lib.js';

const KURZ = { anliegen: 'Anliegen', altkonto: 'Bisherige Bank / IBAN', person: 'Ausweis / Personalien', beruf: 'Beruf, Arbeitgeber', einkommen: 'Nettoeinkommen', wohnen: 'Wohnsituation', familie: 'Haushalt', partner: 'Partner/in', p_beruf: 'Beruf Partner/in', p_einkommen: 'Netto Partner/in', kredite: 'Laufende Kredite', zweck: 'Verwendungszweck', betrag: 'Betrag', laufzeit: 'Laufzeit / Rate', sicherheit: 'Sicherheiten / Eigenkapital', herkunft: 'Herkunft des Geldes', vergleich: 'Konkurrenzangebot', firma: 'Umsatz und Gewinn' };
const TYP = { konto: 'Girokonto', anlage: 'Geldanlage', kredit: 'Privatkredit', baufi: 'Baufinanzierung', firma: 'Firmenkunde', service: 'Service' };

function szene(a) {
  // gezeichnete Filiale: Fenster mit Schnee, MKB-Wand, Schreibtisch, Kunde gegenüber
  const haut = a ? ['#f1c7a5', '#e0ac85', '#c98f68', '#8d5a3b'][a.id % 4] : '#f1c7a5';
  const haar = a ? (a.alter > 60 ? '#cfcfcf' : ['#3b2a1e', '#6b4a2b', '#1d1d1d', '#a3742f', '#8a2f1d'][a.id % 5]) : '#3b2a1e';
  const jacke = a ? farbe('j' + a.id) : '#6b7787';
  const kunde = a ? `<g transform="translate(470,70)">
    <path d="M-62 260 C-60 170 -40 150 0 150 C40 150 60 170 62 260 Z" fill="${jacke}"/>
    <rect x="-13" y="128" width="26" height="28" fill="${haut}"/>
    <ellipse cx="0" cy="96" rx="38" ry="44" fill="${haut}"/>
    ${a.g === 'w' ? `<path d="M-42 98 C-46 40 46 40 42 98 L46 150 L30 150 L34 92 C20 66 -20 66 -34 92 L-30 150 L-46 150 Z" fill="${haar}"/>` : `<path d="M-38 86 C-40 46 40 46 38 86 C30 66 -30 66 -38 86 Z" fill="${haar}"/>`}
    <circle cx="-13" cy="98" r="3.4" fill="#222"/><circle cx="13" cy="98" r="3.4" fill="#222"/>
    <path d="M-10 118 Q0 ${a.stimmung < 50 ? 112 : 124} 10 118" stroke="#7a3a2a" stroke-width="2.4" fill="none"/>
    ${a.firma ? '<rect x="-8" y="156" width="16" height="60" fill="#0b2447"/>' : ''}
  </g>` : '';
  return `<svg viewBox="0 0 940 330" preserveAspectRatio="xMidYMid slice" style="width:100%;height:100%;display:block">
    <rect width="940" height="330" fill="#e9edf2"/>
    <rect x="0" y="0" width="940" height="40" fill="#0b2447"/><rect x="0" y="40" width="313" height="5" fill="#000"/><rect x="313" y="40" width="314" height="5" fill="#D70000"/><rect x="627" y="40" width="313" height="5" fill="#FFCC00"/>
    <g transform="translate(40,70)"><rect width="220" height="150" fill="#bcd3ea" stroke="#fff" stroke-width="8"/><rect x="0" y="105" width="220" height="45" fill="#fff"/><path d="M0 105 Q60 92 120 104 T220 98 L220 150 L0 150Z" fill="#f7f9fb"/>
      ${Array.from({ length: 26 }, (_, i) => `<circle cx="${(i * 37) % 214 + 4}" cy="${(i * 53) % 100 + 4}" r="${1.5 + (i % 3)}" fill="#fff"/>`).join('')}<line x1="110" y1="0" x2="110" y2="150" stroke="#fff" stroke-width="6"/></g>
    <image href="img/mkb.png" x="660" y="70" width="230" height="70" preserveAspectRatio="xMidYMid meet"/>
    <text x="775" y="165" text-anchor="middle" font-family="Source Sans 3,Segoe UI" font-size="15" fill="#1A5FAB">Sicher. Digital. Persönlich.</text>
    <rect x="300" y="60" width="2" height="230" fill="#d5dbe3"/>
    ${kunde}
    <rect x="0" y="262" width="940" height="68" fill="#6d5640"/><rect x="0" y="262" width="940" height="10" fill="#87705a"/>
    <rect x="610" y="214" width="190" height="52" rx="4" fill="#20252b"/><rect x="618" y="220" width="174" height="40" fill="#2f4f7a"/>
    <rect x="160" y="246" width="110" height="20" rx="3" fill="#fff" opacity=".85"/><rect x="172" y="236" width="86" height="12" rx="2" fill="#e8e8e8"/>
    <circle cx="840" cy="250" r="14" fill="#fff"/><path d="M832 250 h16" stroke="#002B5C" stroke-width="3"/>
  </svg>`;
}

export default class Filiale extends App {
  constructor(shell) { super(shell); this.unt = new Set(); }
  sigKey() { return 'filiale'; }
  async aktualisieren() { this.d = await api.get('/api/filiale'); this.render(); }
  render() {
    const d = this.d; if (!d) return; const a = d.aktuell;
    const warte = d.warte.map(v => `<div class="bp-w"><span class="av" style="background:${farbe('j' + v.id)}">${v.g === 'w' ? '♀' : '♂'}</span><div style="flex:1"><b>${esc(v.person)}</b><div class="bo-mu" style="font-size:12px">wartet seit ${v.wartet} Min.${v.kunde ? ' · Kunde' : ''}</div></div><button class="bo-btn pri" data-a="ansprechen" data-v="${v.id}" ${a ? 'disabled' : ''}>Ansprechen</button></div>`).join('') || '<div class="bp-w bo-mu">Niemand wartet.</div>';
    const heute = d.heute.length ? `<h4>Heute</h4><div style="max-height:180px;overflow:auto">${d.heute.slice().reverse().map(v => `<div class="bp-w" style="font-size:12.5px"><span style="flex:1">${esc(v.person)} · ${TYP[v.typ]}</span>${v.status === 'gegangen' ? '<span class="bo-tag r">gegangen</span>' : v.maengel.length ? `<span class="bo-tag o" title="${esc(v.maengel.join(', '))}">${v.maengel.length} offen</span>` : '<span class="bo-tag g">erledigt</span>'}</div>`).join('')}</div>` : '';
    if (!a) {
      this.zeichne(`<div class="bp"><div class="bp-szene"><div class="bp-bild">${szene(null)}</div><div class="bp-leer"><b>${d.offen ? 'Der Beratungsplatz ist frei.' : 'Die Filiale ist geschlossen.'}</b><span>Öffnungszeiten: Mo–Fr 9:00–12:30 und 14:00–17:00 Uhr, Do bis 18:00 Uhr</span></div></div>
        <div class="bp-rechts"><h4>Wartebereich (${d.warte.length})</h4>${warte}${heute}</div></div>`);
      return;
    }
    const gefragt = new Set(Object.keys(a.fakten));
    const fk = Object.entries(a.fakten).map(([k, t]) => `<div><b>${KURZ[k] || k}</b>${esc(t)}</div>`).join('') || '<div class="bo-mu">Noch nichts erfahren.</div>';
    const belegListe = Object.entries(d.belege).filter(([k]) => k !== 'bareinzahlung');
    this.zeichne(`<div class="bp"><div class="bp-szene"><div class="bp-bild">${szene(a)}</div>
      <div class="bp-dlg" data-s="dlg" data-unten>${a.dialog.map(m => `<div class="bp-m ${m.von === 'MIL' ? 'ich' : ''}"><b>${esc(m.von === 'MIL' ? 'Ich' : a.person)}</b>${esc(m.text)}</div>`).join('')}</div>
      <div class="bp-chips">${Object.entries(d.fragen).map(([k, t]) => `<span class="${gefragt.has(k) ? 'da' : ''}" data-a="frage" data-v="${k}" title="${esc(t)}">${KURZ[k]}</span>`).join('')}</div>
      <div class="bp-ein"><input data-k="frei" placeholder="Eigene Frage oder Antwort … (Enter)"><button class="bo-btn" data-a="sagen">Sagen</button></div></div>
      <div class="bp-rechts"><h4>${esc(a.person)} <span class="bo-tag b" style="margin-left:6px">${a.typBekannt ? TYP[a.typ] || '' : 'Anliegen?'}</span></h4>
        <div class="bp-fk">${fk}
          <div style="border:0;margin-top:10px"><b>Unterlagen anfordern</b>${belegListe.map(([k, n]) => `<label style="display:flex;gap:6px;align-items:center;font-size:12.5px;padding:2px 0"><input type="checkbox" data-k="u_${k}" ${this.unt.has(k) ? 'checked' : ''}> ${esc(n)}</label>`).join('')}<button class="bo-btn" style="margin-top:6px" data-a="unterlagen">Anfordern</button></div>
          ${a.konten.length ? `<div style="border:0;margin-top:8px"><b>Konten bei der MKB</b>${a.konten.map(k => `${k.nr} · ${k.produkt} · ${k.saldo.toLocaleString('de-DE', { minimumFractionDigits: 2 })} €`).join('<br>')}</div>` : ''}
        </div>
        <div class="bp-akt"><button class="bo-btn" data-a="bankos">In BankOS öffnen</button><button class="bo-btn pri" data-a="ende">Verabschieden</button></div>
        <h4>Wartebereich (${d.warte.length})</h4><div style="max-height:150px;overflow:auto">${warte}</div></div></div>`);
    const inp = $('[data-k="frei"]', this.el); if (inp) inp.onkeydown = e => { if (e.key === 'Enter') this.a_sagen(); };
  }
  async a_ansprechen(v) { await this.aktion('filiale_ansprechen', { id: +v }); this.aktualisieren(); }
  async a_frage(k) { await this.aktion('filiale_fragen', { frage: k }); this.aktualisieren(); }
  async a_sagen() { const i = $('[data-k="frei"]', this.el); const t = i.value.trim(); if (!t) return; i.value = ''; await this.aktion('filiale_fragen', { text: t }); this.aktualisieren(); setTimeout(() => this.aktualisieren(), 2500); setTimeout(() => this.aktualisieren(), 6000); }
  async a_unterlagen() { const l = Object.keys(this.d.belege).filter(k => { const c = $(`[data-k="u_${k}"]`, this.el); return c && c.checked; }); if (!l.length) return this.shell.hinweis('Bitte mindestens eine Unterlage ankreuzen.'); await this.aktion('filiale_unterlagen', { liste: l }); this.aktualisieren(); }
  async a_ende() { const r = await this.aktion('filiale_ende', {}); this.aktualisieren(); }
  a_bankos() { this.shell.oeffne('bankos', { bereich: 'kunden', besuch: true }); }
}
