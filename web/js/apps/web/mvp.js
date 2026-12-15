// BaFin MVP-Portal: Nachreichung Kapitalplanung zum Erlaubnisverfahren
import { App, api, esc } from '../../lib.js';
const fmt = x => Number(x).toLocaleString('de-DE', { maximumFractionDigits: 2 });

export default class Mvp extends App {
  constructor(shell) { super(shell); this.fehler = null; this.az = null; }
  sigKey() { return 'mvp'; }
  async aktualisieren() { this.d = await api.get('/api/mvp'); this.render(); }
  render() {
    const d = this.d; const j = [d.jahr, d.jahr + 1, d.jahr + 2]; const kp = d.kp;
    const zelle = (k, i) => `<td><input data-k="${k}${i}" ${kp ? 'disabled' : ''} value="${kp ? fmt(kp.zeilen[i][{ kk: 'kk', rwa: 'rwa', q: 'q', kka: 'kkA', rwaa: 'rwaA', qa: 'qA' }[k]]) : ''}"></td>`;
    this.zeichne(`<div class="bw bw-bafin"><div class="bw-kopf"><b>BaFin</b><span>MVP-Portal · Melde- und Veröffentlichungsplattform</span><span class="r">${esc(d.institut.name)}</span></div>
    <div class="bw-main" data-s="m" style="max-width:980px;margin:0 auto">
      <div class="bw-crumb">Fachverfahren › Erlaubnisverfahren § 32 KWG › Nachreichung von Unterlagen</div>
      <h2>Kapitalplanung (3 Jahre, Plan- und adverses Szenario)</h2>
      <p>Zum Erlaubnisantrag fehlt noch die mehrjährige Kapitalplanung (§ 25a KWG, MaRisk AT 4.1 Tz. 9). Frist: <b>${d.frist}</b>. Aktueller Stand laut Meldewesen: Kernkapital <b>${fmt(d.kz.kernkapital)} €</b>, RWA <b>${fmt(d.kz.rwa)} €</b>.</p>
      ${this.az || kp ? `<div class="bw-ok">Eingereicht${this.az ? ' · Aktenzeichen ' + esc(this.az) : ''}. Die Aufsicht meldet sich, falls Rückfragen bestehen.</div>` : ''}
      ${this.fehler ? `<div class="bw-err"><b>Validierungsfehler – die Einreichung wurde nicht angenommen</b><ul>${this.fehler.map(f => `<li>${esc(f)}</li>`).join('')}</ul></div>` : ''}
      <table class="bw-grid"><tr><th></th>${j.map(x => `<th>31.12.${x}</th>`).join('')}</tr>
        <tr class="sec"><td colspan="4">Planszenario</td></tr>
        <tr><td>Hartes Kernkapital (€)</td>${[0, 1, 2].map(i => zelle('kk', i)).join('')}</tr>
        <tr><td>Gesamtrisikobetrag RWA (€)</td>${[0, 1, 2].map(i => zelle('rwa', i)).join('')}</tr>
        <tr><td>Gesamtkapitalquote (%)</td>${[0, 1, 2].map(i => zelle('q', i)).join('')}</tr>
        <tr class="sec"><td colspan="4">Adverses Szenario (Rezession, Kreditausfälle steigen)</td></tr>
        <tr><td>Hartes Kernkapital (€)</td>${[0, 1, 2].map(i => zelle('kka', i)).join('')}</tr>
        <tr><td>Gesamtrisikobetrag RWA (€)</td>${[0, 1, 2].map(i => zelle('rwaa', i)).join('')}</tr>
        <tr><td>Gesamtkapitalquote (%)</td>${[0, 1, 2].map(i => zelle('qa', i)).join('')}</tr></table>
      <label class="bw-l">Erläuterung der wesentlichen Annahmen (Pflicht, mindestens 150 Zeichen)</label><textarea data-k="erl" ${kp ? 'disabled' : ''}>${kp ? esc(kp.erlaeuterung) : ''}</textarea>
      <label class="bw-l">Handlungsmaßnahmen bei Unterschreiten von 8 % im adversen Szenario</label><textarea data-k="mass" ${kp ? 'disabled' : ''}>${kp ? esc(kp.massnahmen) : ''}</textarea>
      ${kp ? '' : '<button class="bo-btn pri" data-a="senden">Validieren und einreichen</button>'}
    </div></div>`);
  }
  async a_senden() {
    const v = k => (this.el.querySelector(`[data-k="${k}"]`) || {}).value || ''; const d = { erlaeuterung: v('erl'), massnahmen: v('mass') };
    for (const k of ['kk', 'rwa', 'q', 'kka', 'rwaa', 'qa']) for (const i of [0, 1, 2]) d[k + i] = v(k + i);
    const r = await api.aktion('kapitalplanung', d);
    if (r && r.fehler) this.fehler = r.liste || [r.fehler]; else { this.fehler = null; this.az = r.az; }
    await this.shell.sofort(); await this.aktualisieren();
  }
}
