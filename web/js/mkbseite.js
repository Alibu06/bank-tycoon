// Darstellung der Website www.mkb.de (Editor-Vorschau und öffentliche Seite nutzen denselben Renderer)
import { esc } from './lib.js';

const pz = x => (x == null || isNaN(x) ? '—' : Number(x).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' %');
const eur = (x, d = 2) => Number(x).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d }) + ' €';
const nl = t => esc(t || '').replace(/\n/g, '<br>');

export const I = {
  pin: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  phone: '<path d="M6.5 4h3l1.5 4.5-2 1.3a10 10 0 0 0 5.2 5.2l1.3-2L20 14.5v3a1.6 1.6 0 0 1-1.7 1.6A15 15 0 0 1 4.9 5.7 1.6 1.6 0 0 1 6.5 4z"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/><path d="M12 14.5v2.5"/>',
  schild: '<path d="M12 3l7.5 3v5.5c0 4.6-3.2 8-7.5 9.5-4.3-1.5-7.5-4.9-7.5-9.5V6z"/><path d="M8.8 12l2.3 2.3 4.2-4.6"/>',
  haende: '<path d="M3 12l4-4 4 3 2-1.5"/><path d="M21 12l-4-4-5 3.5a1.5 1.5 0 0 0 2 2.2l2-1.4 3.5 3.2"/><path d="M7 15l2 2M9.5 13l2.5 2.5M12 16.5l1.5 1.5"/>',
  blitz: '<path d="M13 3L5 13.5h6L10 21l8-10.5h-6z"/>',
  haus: '<path d="M4 11l8-6.5 8 6.5"/><path d="M6 9.5V19h12V9.5"/><path d="M10 19v-5h4v5"/>',
  euro: '<path d="M17.5 6.5A7 7 0 1 0 17.5 17.5"/><path d="M4.5 10.5h8M4.5 13.5h8"/>',
  karte: '<rect x="3" y="6" width="18" height="12.5" rx="2"/><path d="M3 10h18M6.5 15h4"/>',
  uhr: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  person: '<circle cx="12" cy="8" r="3.6"/><path d="M5 20c.8-4 3.6-6 7-6s6.2 2 7 6"/>',
  mail: '<rect x="3.5" y="6" width="17" height="12" rx="1.5"/><path d="M4 7l8 6 8-6"/>',
  cal: '<rect x="4" y="5.5" width="16" height="14" rx="1.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
  check: '<path d="M5 12.5l4.2 4.2L19 7"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 8h.01"/>',
  pfeil: '<path d="M5 12h13M13 6.5l5.5 5.5-5.5 5.5"/>',
  tausch: '<path d="M4 8.5h14M14.5 5l3.5 3.5-3.5 3.5M20 15.5H6M9.5 12L6 15.5 9.5 19"/>',
  kamera: '<path d="M4 8.5h3.2L9 6h6l1.8 2.5H20v10H4z"/><circle cx="12" cy="13.2" r="3.3"/>',
  handy: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>',
  faceid: '<path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16"/><path d="M9 9.5v1M15 9.5v1M12 9.5v3.5h-1M9.5 15.5c1.5 1.2 3.5 1.2 5 0"/>',
  liste: '<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="5" cy="6.5" r=".9"/><circle cx="5" cy="12" r=".9"/><circle cx="5" cy="17.5" r=".9"/>',
  ziel: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8"/>',
  text: '<path d="M5 6.5h14M5 11h14M5 15.5h9"/>',
  knopf: '<rect x="3.5" y="8" width="17" height="8" rx="4"/>',
  schalter: '<rect x="3" y="7.5" width="18" height="9" rx="4.5"/><circle cx="16.5" cy="12" r="2.8"/>',
  warn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4.5M12 17.5h.01"/>',
};
export const ic = (k, s = 20, w = 1.7) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${I[k] || ''}</svg>`;

// ---------- Titelbilder (gezeichnet im Markenstil, Siegburg im Winter)
const rnd0 = s => { let r = s; return () => ((r = (r * 9301 + 49297) % 233280) / 233280); };
function sterne(seed, n, h) { const rnd = rnd0(seed); return Array.from({ length: n }, () => `<circle cx="${(rnd() * 1160).toFixed(0)}" cy="${(rnd() * h).toFixed(0)}" r="${(rnd() * 1.1 + .4).toFixed(2)}" fill="#fff" opacity="${(rnd() * .5 + .3).toFixed(2)}"/>`).join(''); }
function haus(x, y, w, h, s, nacht) {
  const dach = nacht ? '#163a6b' : '#8f4a3c'; const wand = nacht ? '#0f2d57' : '#efe7da'; const fl = nacht ? (k => k % 4 ? '#ffd27a' : '#ffbf47') : () => '#9fb7cf';
  const rf = `<path d="M${x - 4} ${y} L${x + w / 2} ${y - h * .62} L${x + w + 4} ${y} Z" fill="${dach}"/><path d="M${x - 4} ${y} L${x + w / 2} ${y - h * .62} L${x + w + 4} ${y} L${x + w + 1} ${y - 3} L${x + w / 2} ${y - h * .62 + 4} L${x - 1} ${y - 3}Z" fill="#f2f6fb" opacity=".92"/>`;
  const win = [0, 1].map(i => `<rect x="${x + 5 + i * (w - 19)}" y="${y + 6}" width="9" height="10" rx="1" fill="${fl(x + i + s)}" opacity="${nacht && (x + i + s) % 5 === 0 ? .35 : 1}"/>`).join('');
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${wand}"/>${rf}${win}`;
}
function abtei(nacht) { // Abtei Michaelsberg auf dem Berg
  const w = nacht ? '#0f2d57' : '#efe7da', d = nacht ? '#0a2246' : '#5d6f86', f = nacht ? '#ffd27a' : '#9fb7cf';
  return `<g transform="translate(760 150)"><rect x="0" y="40" width="190" height="62" fill="${w}"/><path d="M-6 44 L95 12 L196 44Z" fill="${d}"/><path d="M-6 44 L95 12 L196 44 L190 40 L95 16 L0 40Z" fill="#f2f6fb" opacity=".9"/>
    <rect x="72" y="-18" width="44" height="64" fill="${w}"/><path d="M68 -16 L94 -58 L120 -16Z" fill="${d}"/><path d="M94 -58v-14M88 -66h12" stroke="#FFCC00" stroke-width="2.2"/>
    ${[12, 34, 56, 128, 150, 170].map(x => `<rect x="${x}" y="58" width="9" height="16" rx="4.5" fill="${f}" opacity="${x % 3 ? 1 : .55}"/>`).join('')}<rect x="88" y="4" width="12" height="18" rx="6" fill="${f}"/>
    <rect x="-40" y="72" width="40" height="30" fill="${w}"/><rect x="190" y="72" width="44" height="30" fill="${w}"/></g>`;
}
export const BILD = {
  abend() {
    const H = [[470, 318, 40, 30], [520, 312, 46, 34], [580, 322, 36, 26], [628, 306, 44, 34], [690, 316, 38, 28], [990, 306, 44, 34], [1046, 314, 40, 28], [1096, 306, 44, 32], [560, 360, 44, 32], [624, 366, 40, 28], [690, 356, 46, 34], [960, 362, 42, 30], [1020, 358, 46, 32], [1080, 364, 40, 28]];
    const licht = 'M450 408 C560 398 610 370 680 372 S800 392 880 388 S1000 360 1160 368';
    return `<svg class="mw-ill" viewBox="0 0 1160 520" preserveAspectRatio="xMidYMax slice"><defs><linearGradient id="hS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#061a36"/><stop offset=".55" stop-color="#002B5C"/><stop offset="1" stop-color="#28579b"/></linearGradient><linearGradient id="hN" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9d7ea"/><stop offset="1" stop-color="#eef3fa"/></linearGradient><linearGradient id="hF" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#061a36"/><stop offset=".1" stop-color="#061a36" stop-opacity=".96"/><stop offset=".42" stop-color="#071d3c" stop-opacity=".84"/><stop offset=".62" stop-color="#002B5C" stop-opacity="0"/></linearGradient><filter id="hG" x="-10%" y="-50%" width="120%" height="200%"><feGaussianBlur stdDeviation="4"/></filter><radialGradient id="hM"><stop offset="0" stop-color="#fff6dc"/><stop offset=".25" stop-color="#fff6dc" stop-opacity=".5"/><stop offset="1" stop-color="#fff6dc" stop-opacity="0"/></radialGradient></defs>
    <rect width="1160" height="520" fill="url(#hS)"/>${sterne(11, 50, 200)}<circle cx="1060" cy="80" r="70" fill="url(#hM)" opacity=".55"/><circle cx="1060" cy="80" r="17" fill="#fff4d6"/>
    <path d="M520 330 C640 300 700 190 860 180 S1080 280 1160 300 V520 H520Z" fill="#12396f"/>${abtei(true)}
    <path d="M0 340 C180 310 330 322 470 302 S700 280 860 300 S1040 286 1160 300 V520 H0Z" fill="#0d3060"/>
    <path d="M0 384 C200 364 360 374 520 354 S800 344 960 354 S1100 346 1160 350 V520 H0Z" fill="url(#hN)" opacity=".96"/>
    ${H.map((h, i) => haus(...h, i, true)).join('')}
    <path d="${licht}" stroke="#FFCC00" stroke-width="9" fill="none" opacity=".4" filter="url(#hG)"/><path d="${licht}" stroke="#ffe27a" stroke-width="2.4" fill="none"/>
    ${[520, 600, 680, 760, 840, 920, 1000, 1080].map((x, i) => `<circle cx="${x}" cy="${[400, 384, 372, 380, 389, 380, 366, 366][i]}" r="3.6" fill="#fff3c4"/>`).join('')}
    <rect width="1160" height="520" fill="url(#hF)"/></svg>`;
  },
  tag() {
    const H = [[470, 318, 40, 30], [520, 312, 46, 34], [580, 322, 36, 26], [628, 306, 44, 34], [990, 306, 44, 34], [1046, 314, 40, 28], [1096, 306, 44, 32], [560, 360, 44, 32], [624, 366, 40, 28], [1020, 358, 46, 32]];
    return `<svg class="mw-ill" viewBox="0 0 1160 520" preserveAspectRatio="xMidYMax slice"><defs><linearGradient id="tS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fb2e5"/><stop offset="1" stop-color="#dfeaf6"/></linearGradient><linearGradient id="tF" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#002B5C"/><stop offset=".1" stop-color="#002B5C" stop-opacity=".95"/><stop offset=".42" stop-color="#002B5C" stop-opacity=".8"/><stop offset=".64" stop-color="#002B5C" stop-opacity="0"/></linearGradient></defs>
    <rect width="1160" height="520" fill="url(#tS)"/><circle cx="1040" cy="90" r="34" fill="#fff8de" opacity=".9"/>
    <path d="M520 330 C640 300 700 190 860 180 S1080 280 1160 300 V520 H520Z" fill="#9db1c6"/><path d="M640 250 C700 205 760 186 860 182 S1000 220 1060 262Z" fill="#eef3fa" opacity=".9"/>${abtei(false)}
    <path d="M0 340 C180 310 330 322 470 302 S700 280 860 300 S1040 286 1160 300 V520 H0Z" fill="#c7d5e5"/><path d="M0 384 C200 364 360 374 520 354 S800 344 960 354 S1100 346 1160 350 V520 H0Z" fill="#f4f7fb"/>
    ${H.map((h, i) => haus(...h, i, false)).join('')}<rect width="1160" height="520" fill="url(#tF)"/></svg>`;
  },
  filiale() {
    return `<svg class="mw-ill" viewBox="0 0 1160 520" preserveAspectRatio="xMidYMax slice"><defs><linearGradient id="fS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a2246"/><stop offset="1" stop-color="#1f4c88"/></linearGradient><linearGradient id="fW" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe7a8"/><stop offset="1" stop-color="#ffc861"/></linearGradient><linearGradient id="fF" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#061a36"/><stop offset=".1" stop-color="#061a36" stop-opacity=".96"/><stop offset=".42" stop-color="#071d3c" stop-opacity=".82"/><stop offset=".6" stop-color="#002B5C" stop-opacity="0"/></linearGradient><filter id="fG"><feGaussianBlur stdDeviation="14"/></filter></defs>
    <rect width="1160" height="520" fill="url(#fS)"/>${sterne(5, 30, 120)}
    <rect x="560" y="70" width="560" height="380" fill="#e8dfcf"/><rect x="560" y="70" width="560" height="22" fill="#cdbfa8"/>${[620, 720, 820, 920, 1020].map(x => `<rect x="${x}" y="112" width="56" height="74" fill="#2a4a78"/><rect x="${x + 4}" y="116" width="48" height="66" fill="${x % 200 ? '#ffd88a' : '#35588a'}" opacity=".9"/>`).join('')}
    <rect x="560" y="214" width="560" height="54" fill="#002B5C"/><text x="840" y="250" text-anchor="middle" font-family="Source Sans 3,Arial" font-size="30" font-weight="700" fill="#fff">MKB Milovanovic Kreditbank</text>
    <rect x="560" y="268" width="560" height="6" fill="#000"/><rect x="747" y="268" width="187" height="6" fill="#D70000"/><rect x="934" y="268" width="186" height="6" fill="#FFCC00"/>
    <rect x="600" y="300" width="170" height="150" fill="url(#fW)"/><rect x="910" y="300" width="170" height="150" fill="url(#fW)"/><rect x="800" y="300" width="80" height="150" fill="#2a4a78"/><rect x="806" y="306" width="68" height="144" fill="#ffd88a" opacity=".85"/>
    <ellipse cx="840" cy="470" rx="320" ry="40" fill="#ffd27a" opacity=".35" filter="url(#fG)"/><path d="M640 330h90M640 350h70M950 330h90" stroke="#b9863a" stroke-width="3" opacity=".5"/>
    <rect x="0" y="450" width="1160" height="70" fill="#e9eff7"/><path d="M0 450 H1160" stroke="#c9d6e6" stroke-width="3"/>
    <rect x="500" y="250" width="6" height="200" fill="#1b2b44"/><path d="M490 250h26l-6-16h-14z" fill="#1b2b44"/><circle cx="503" cy="256" r="26" fill="#ffe7a8" opacity=".45" filter="url(#fG)"/>
    <rect width="1160" height="520" fill="url(#fF)"/></svg>`;
  },
  vorlage() { return `<svg class="mw-ill" viewBox="0 0 1160 520" preserveAspectRatio="xMidYMid slice"><rect width="1160" height="520" fill="#e3e8ef"/><rect x="640" y="90" width="420" height="300" rx="8" fill="#d3dae4"/><path d="M720 340l90-110 70 80 45-45 95 75z" fill="#bcc6d3"/><circle cx="930" cy="180" r="28" fill="#bcc6d3"/><text x="850" y="430" text-anchor="middle" font-family="Arial" font-size="20" fill="#8a96a6">Bild austauschen</text></svg>`; },
};
export const BILDER = [['abend', 'Siegburg am Abend'], ['tag', 'Siegburg im Schnee'], ['filiale', 'Filiale Kaiserstraße'], ['vorlage', 'Vorlagenbild']];

const MERKMALE = {
  giro: ['Girocard und Apple Pay', 'Echtzeitüberweisung inklusive', 'Persönliche Beratung in Siegburg'], tagesgeld: ['Täglich verfügbar', 'Keine Mindestanlage', 'Einlagensicherung bis 100.000 €'],
  festgeld12: ['Fester Zins für 12 Monate', 'Ab 2.500 € Anlage', 'Einlagensicherung bis 100.000 €'], festgeld36: ['Fester Zins für 3 Jahre', 'Ab 5.000 € Anlage', 'Einlagensicherung bis 100.000 €'],
  raten: ['2.000 bis 50.000 €', 'Laufzeit 12 bis 96 Monate', 'Entscheidung im Gespräch'], baufi: ['10 Jahre Zinsbindung', 'Sondertilgung 5 % jährlich', 'Begleitung bis zum Notar'],
  firma: ['Für Handwerk und Mittelstand', 'Laufzeit bis 10 Jahre', 'Entscheidung vor Ort'], kontokorrent: ['Flexibler Rahmen', 'Zinsen nur auf Inanspruchnahme', 'Für Geschäftskunden'],
};
function zinsHtml(d, b, pid) {
  const p = d.produkte[pid]; if (!p) return '';
  const z = b.zins === 'manuell' ? parseFloat(String((b.manuell || {})[pid] ?? '').replace(',', '.')) : p.zins;
  if (pid === 'giro') return `${eur(p.gebuehr)}<small> /Monat</small>`;
  if (p.art === 'kredit') return `${pz(z)}<small> Sollzins p. a.</small>`;
  return `${pz(z)}<small> p. a.</small>`;
}
const rate = (betrag, zins, monate) => { const i = zins / 100 / 12; return i ? betrag * i / (1 - Math.pow(1 + i, -monate)) : betrag / monate; };
const verlinkt = (z, t, cls, icon) => t ? `<span class="${cls}" data-mkseite="${esc(z || '')}">${icon ? ic(icon, 16) : ''}${esc(t)}</span>` : '';

export function block(d, b) {
  switch (b.typ) {
    case 'hero': { const bild = BILD[b.bild] ? b.bild : 'vorlage'; return `<section class="mw-hero ${bild === 'vorlage' ? 'hell' : ''}" style="background:${bild === 'tag' ? '#002B5C' : bild === 'vorlage' ? '#e3e8ef' : '#061a36'}">${BILD[bild]()}<div class="mw-hc">${b.hinweis ? `<div class="mw-eb">${ic('pin', 15)} ${esc(b.hinweis)}</div>` : ''}<h1>${esc(b.titel)}${b.gold ? `<span>${esc(b.gold)}</span>` : ''}</h1><p>${nl(b.text)}</p><div class="mw-bts">${verlinkt(b.ziel, b.knopf, 'mw-b1')}${verlinkt(b.ziel2, b.knopf2, 'mw-b2', 'cal')}</div></div></section>`; }
    case 'vorteile': return `<section class="mw-ben">${[1, 2, 3].map(i => `<div><i>${ic(b['i' + i] || ['schild', 'haende', 'blitz'][i - 1], 26, 1.5)}</i><b>${esc(b['t' + i])}</b><p>${esc(b['p' + i])}</p></div>`).join('')}</section>`;
    case 'text': return `<section class="mw-sec">${b.titel ? `<h2>${esc(b.titel)}</h2>` : ''}<p>${nl(b.text)}</p></section>`;
    case 'produkte': return `<section>${b.titel ? `<div class="mw-th"><h2>${esc(b.titel)}</h2><span>Konditionen Stand ${esc(d.datum)}</span></div>` : ''}<div class="mw-tar">${(b.auswahl || []).filter(p => d.produkte[p]).map(pid => { const p = d.produkte[pid]; const hi = b.hervor === pid; return `<div class="${hi ? 'hi' : ''}">${hi ? '<em>Am häufigsten gewählt</em>' : ''}<small class="k">${p.art === 'kredit' ? 'Finanzieren' : pid === 'giro' ? 'Konto' : 'Sparen'}</small><b>${esc(p.name)}</b><h3>${zinsHtml(d, b, pid)}</h3><ul>${(MERKMALE[pid] || []).map(m => `<li>${ic('check', 14, 2.2)} ${m}</li>`).join('')}</ul><i class="go">${p.art === 'kredit' ? 'Beratung anfragen' : 'Jetzt eröffnen'}</i></div>`; }).join('') || '<div style="border:2px dashed #cfd6e2;color:#8a96a6;text-align:center">Produkte im Editor auswählen</div>'}</div></section>`;
    case 'rechner': { const pid = b.produkt === 'baufi' ? 'baufi' : 'raten'; const p = d.produkte[pid]; const bt = pid === 'baufi' ? 250000 : 10000, lz = pid === 'baufi' ? 300 : 60; return `<section style="padding:20px 0 26px">${b.titel ? `<div class="mw-th" style="padding-bottom:16px"><h2>${esc(b.titel)}</h2></div>` : ''}<div class="mw-rech"><div><div class="mw-rl"><span>Kreditbetrag</span><b>${eur(bt, 0)}</b></div><div class="mw-sl"><i style="width:${pid === 'baufi' ? 42 : 20}%"></i><u style="left:${pid === 'baufi' ? 42 : 20}%"></u></div><div class="mw-rl"><span>Laufzeit</span><b>${lz} Monate</b></div><div class="mw-sl"><i style="width:${pid === 'baufi' ? 80 : 50}%"></i><u style="left:${pid === 'baufi' ? 80 : 50}%"></u></div></div><div class="mw-rr"><small>Ihre monatliche Rate</small><div>${eur(rate(bt, p.zins, lz))}</div><small>Sollzins ${pz(p.zins)} p. a., gebunden</small><br><span class="mw-b1">Jetzt anfragen</span></div></div>${b.beispiel ? `<p class="mw-kl">${nl(b.beispiel)}</p>` : ''}</section>`; }
    case 'oeffnung': return `<section class="mw-info"><div class="mw-card"><i>${ic('uhr', 24, 1.6)}</i><div><b>Öffnungszeiten</b><p>${esc(b.zeiten)}</p></div></div><div class="mw-card"><i>${ic('lock', 24, 1.6)}</i><div><b>Karte verloren?</b><p>Sperr-Notruf 116 116 – rund um die Uhr, auch am Wochenende.</p></div></div></section>`;
    case 'kontakt': return `<section class="mw-info"><div class="mw-card"><i>${ic('pin', 24, 1.6)}</i><div><b>So finden Sie uns</b><p>${esc(b.adresse)}</p></div></div><div class="mw-card"><i>${ic('phone', 24, 1.6)}</i><div><b>So erreichen Sie uns</b><p>${b.tel ? 'Telefon ' + esc(b.tel) : '—'}${b.mail ? '\n' + esc(b.mail) : ''}</p></div></div></section>`;
    case 'termin': return `<section style="padding:26px 0 10px"><div class="mw-chk" style="margin-top:0"><div class="mw-ct">${ic('cal', 26, 1.6)}<div><b>${esc(b.titel || 'Termin vereinbaren')}</b><small>${esc(String(b.themen || '').split(',').map(x => x.trim()).filter(Boolean).slice(0, 3).join(' · '))}</small></div></div><div class="mw-in">${esc(String(b.themen || 'Beratung').split(',')[0].trim())} ▾</div><div class="mw-in s">${esc(d.datum)} ▾</div><div class="mw-in s">10:00 Uhr ▾</div><span class="mw-go">Termin anfragen</span></div></section>`;
    case 'filialen': return `<section>${b.titel ? `<div class="mw-th"><h2>${esc(b.titel)}</h2><span>${d.filialen.length} ${d.filialen.length === 1 ? 'Standort' : 'Standorte'}</span></div>` : ''}<div class="mw-fil" style="padding-top:18px">${d.filialen.map(f => `<div><i>${ic('pin', 22, 1.8)}</i><div><b>${esc(f.name)}</b><small>${esc(f.adr)}</small></div></div>`).join('')}</div></section>`;
    case 'zitat': return `<section class="mw-quote"><blockquote>„${esc(b.text)}“</blockquote><div>${esc(b.name)}</div></section>`;
    case 'preise': { const g = d.produkte.giro; return `<section class="mw-sec"><h2>Preis- und Leistungsverzeichnis</h2><p style="color:#5b6b80">Stand: ${esc(b.stand || d.datum)}</p><table class="mw-tab"><tr><th>Leistung</th><th style="text-align:right">Preis</th></tr><tr><td>Kontoführung ${esc(g.name)}</td><td>${eur(g.gebuehr)} / Monat</td></tr><tr><td>Sollzins eingeräumte Überziehung (Dispositionskredit)</td><td>${pz(g.dispo)} p. a.</td></tr><tr><td>Girocard (Debitkarte)</td><td>12,00 € / Jahr</td></tr><tr><td>Echtzeitüberweisung (Online-Banking)</td><td>0,00 €</td></tr><tr><td>Beleghafte Überweisung</td><td>1,50 €</td></tr><tr><td>Bargeldauszahlung am Schalter</td><td>0,00 €</td></tr>${['tagesgeld', 'festgeld12', 'festgeld36'].map(k => `<tr><td>${esc(d.produkte[k].name)}</td><td>${pz(d.produkte[k].zins)} p. a.</td></tr>`).join('')}</table>${b.hinweis ? `<p class="mw-kl" style="margin-left:0">${nl(b.hinweis)}</p>` : ''}<p class="mw-kl" style="margin-left:0">Entgeltinformation nach § 5 ZKG und Glossar zum Download (PDF).</p></section>`; }
    case 'impressum': return `<section class="mw-sec"><h2>Impressum</h2><dl class="mw-dl"><dt>Anbieter</dt><dd>${esc(b.firma) || '—'}<br>${esc(b.anschrift)}</dd><dt>Vertreten durch</dt><dd>${esc(b.vertreten) || '—'}</dd><dt>Vorsitz Aufsichtsrat</dt><dd>${esc(b.aufsichtsrat) || '—'}</dd><dt>Registereintrag</dt><dd>${esc(b.register) || '—'}</dd><dt>Umsatzsteuer-ID</dt><dd>${esc(b.ustid) || '—'}</dd><dt>Zuständige Aufsicht</dt><dd>${esc(b.aufsicht) || '—'}</dd><dt>Kontakt</dt><dd>${esc(b.kontakt) || '—'}</dd></dl></section>`;
    case 'datenschutz': return `<section class="mw-sec"><h2>Datenschutzerklärung</h2><dl class="mw-dl" style="margin-bottom:14px"><dt>Verantwortlicher</dt><dd>${esc(b.verantwortlich) || '—'}</dd><dt>Datenschutzbeauftragte/r</dt><dd>${esc(b.dsb) || '—'}</dd></dl><p>${nl(b.text)}</p></section>`;
  }
  return '';
}

const RECHT = s => s.bloecke.some(b => b.typ === 'impressum' || b.typ === 'datenschutz');
export function seiteHtml(d, cfg, seiteId, o = {}) {
  const s = cfg.seiten.find(x => x.id === seiteId) || cfg.seiten[0]; if (!s) return '';
  const recht = cfg.seiten.filter(RECHT); const nav = cfg.seiten.filter(x => !RECHT(x));
  const tag = b => `<div class="mw-tag">${esc(o.bs[b.typ].name)}<span><i data-a="hoch" data-v="${b.id}" title="Nach oben">${ic('pfeil', 15, 2).replace('<svg ', '<svg style="transform:rotate(-90deg)" ')}</i><i data-a="runter" data-v="${b.id}" title="Nach unten">${ic('pfeil', 15, 2).replace('<svg ', '<svg style="transform:rotate(90deg)" ')}</i><i data-a="weg" data-v="${b.id}" title="Entfernen"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/></svg></i></span></div>`;
  const bl = s.bloecke.map(b => o.edit ? `<div class="mw-ed ${o.sel === b.id ? 'on' : ''}" data-a="blk" data-v="${b.id}">${o.sel === b.id ? tag(b) : ''}${block(d, b)}</div>` : block(d, b)).join('') || '<div class="mw-leer">Diese Seite ist noch leer.</div>';
  return `<div class="mw ${o.mobil ? 'mobil' : ''}" ${o.zoom ? `style="--z:${o.zoom}"` : ''}><div class="mw-top"><span>Privatkunden</span><span>Firmenkunden</span><span>Über die MKB</span><span class="sp"></span><span>${ic('lock', 14)} Sperr-Notruf 116 116</span><span>${ic('pin', 14)} Filiale &amp; Öffnungszeiten</span></div>
  <div class="mw-nav"><img src="img/mkb.png" alt="MKB">${nav.map(x => `<span class="${x.id === s.id ? 'on' : ''}" data-mkseite="${x.id}">${esc(x.titel)}</span>`).join('')}<span class="sp"></span><span class="mw-ob">${ic('lock', 16, 2)} Online-Banking</span></div>
  <main>${bl}</main>
  <footer class="mw-foot"><div class="mw-fg"><div><img src="img/mkb-weiss.png" alt="MKB"><br>${esc(d.bank.strasse)} · ${esc(d.bank.ort)}<br>Telefon ${esc(d.bank.tel || '')}</div><div><b>Service</b>Karte sperren: 116 116<br>Filiale &amp; Termine<br>Online-Banking</div><div><b>Die MKB</b>${nav.slice(0, 4).map(x => `<span data-mkseite="${x.id}">${esc(x.titel)}</span>`).join('')}</div><div><b>Rechtliches</b>${recht.map(x => `<span data-mkseite="${x.id}">${esc(x.titel)}</span>`).join('') || '—'}</div></div>
  <div class="mw-fb"><span>© ${d.iso.slice(0, 4)} Milovanovic Kreditbank AG</span><span>Mitglied der Entschädigungseinrichtung deutscher Banken GmbH</span></div></footer></div>`;
}
export function cookieBanner(art) {
  if (art === 'keins') return '';
  const kn = art === 'nur_ok' ? '<span class="mw-cb1" data-a="cookieZu">OK</span>' : art === 'vorausgewaehlt' ? '<label><input type="checkbox" checked disabled> Notwendig</label><label><input type="checkbox" checked> Statistik</label><label><input type="checkbox" checked> Marketing</label><span class="mw-cb1" data-a="cookieZu">Auswahl speichern</span>' : '<span class="mw-cb1" data-a="cookieZu">Alle akzeptieren</span><span class="mw-cb2" data-a="cookieZu">Nur notwendige</span><span style="color:#1A5FAB;font-weight:600;margin-left:6px">Einstellungen</span>';
  return `<div class="mw-cookie"><b>Ihre Privatsphäre ist uns wichtig</b><p>Wir verwenden Cookies und ähnliche Technologien, um unsere Website zu verbessern und die Nutzung auszuwerten. Details finden Sie in der Datenschutzerklärung.</p><div class="row">${kn}</div></div>`;
}
