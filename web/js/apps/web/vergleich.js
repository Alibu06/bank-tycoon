// Zinsvergleichsportal: Konditionen der Konkurrenz im Blick
import { App, api, esc } from '../../lib.js';
const p = x => x.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' %';
export default class Vergleich extends App {
  constructor(shell) { super(shell); this.sel = 'tagesgeld'; }
  sigKey() { return 'vergleich'; }
  async aktualisieren() { this.d = await api.get('/api/vergleich'); this.render(); }
  render() {
    const d = this.d; const pr = d.produkte.find(x => x.id === this.sel);
    this.zeichne(`<div class="bw bw-vgl"><div class="bw-kopf"><b>zinsvergleich.de</b><span>Unabhängiger Konditionenvergleich · Region Bonn/Rhein-Sieg</span><span class="r">Stand ${d.datum} · EZB-Einlagezins ${p(d.leitzins)}</span></div>
    <div class="bw-main" data-s="m" style="max-width:900px;margin:0 auto"><div class="bw-reiter">${d.produkte.map(x => `<span class="${x.id === this.sel ? 'on' : ''}" data-a="sel" data-v="${x.id}">${esc(x.name.split(',')[0])}</span>`).join('')}</div>
      <h2>${esc(pr.name)}</h2><p class="bw-mu">${pr.kredit ? 'Sortiert nach effektivem Jahreszins, günstigster zuerst.' : 'Sortiert nach Zinssatz, höchster zuerst.'}</p>
      <table class="bo-t">${pr.banken.map((b, i) => `<tr class="${b.mkb ? 'on' : ''}"><td style="width:40px"><b>${i + 1}.</b></td><td>${esc(b.name)}${b.mkb ? ' <span class="bo-tag b">Ihre Bank</span>' : ''}</td><td class="r" style="font-size:16px"><b>${p(b.zins)}</b></td></tr>`).join('')}</table>
      <p class="bw-mu" style="margin-top:12px">Deine Konditionen änderst du in BankOS › Produkte & Konditionen. Je besser dein Platz, desto mehr Kunden kommen in die Filiale – aber jede Zehntelstelle kostet Marge.</p></div></div>`);
  }
  a_sel(v) { this.sel = v; this.render(); }
}
