// Gemeinsames Registerportal der Länder: Handelsregister-Suche
import { App, api, esc } from '../../lib.js';
export default class Hr extends App {
  constructor(shell, opt) { super(shell); this.q = opt && opt.q || ''; this.d = null; }
  sigKey() { return 'hr'; }
  oeffnen(opt) { if (opt.q) { this.q = opt.q; this.suchen(); } }
  async aktualisieren() { if (this.q && !this.d) return this.suchen(); this.render(); }
  async suchen() { this.d = await api.get('/api/handelsregister', { q: this.q }); this.render(); }
  render() {
    this.zeichne(`<div class="bw bw-hr"><div class="bw-kopf"><b>Handelsregister</b><span>Gemeinsames Registerportal der Länder</span></div>
    <div class="bw-main" data-s="m" style="max-width:960px;margin:0 auto"><h2>Normale Suche</h2>
      <div style="display:flex;gap:8px"><input data-k="q" value="${esc(this.q)}" placeholder="Firma, z. B. Bäckerei Schmitz" style="flex:1"><button class="bo-btn pri" data-a="suche">Suchen</button></div>
      ${this.d ? `<p class="bw-mu">${this.d.treffer.length} Treffer für „${esc(this.d.q)}“</p><table class="bo-t"><tr><th>Firma</th><th>Sitz</th><th>Register</th><th>Status</th></tr>${this.d.treffer.map(t => `<tr><td><b>${esc(t.name)}</b></td><td>${esc(t.sitz)}</td><td>${esc(t.register)}</td><td>${t.status === 'aktuell' ? '<span class="bo-tag g">aktuell</span>' : `<span class="bo-tag r">${esc(t.status)}</span>`}</td></tr>`).join('') || '<tr><td colspan="4">Keine Einträge gefunden. Ein Arbeitgeber, den es im Register nicht gibt, ist ein Warnsignal (bei Einzelunternehmen ohne Eintrag normal).</td></tr>'}</table>` : '<p class="bw-mu">Hier prüfst du Arbeitgeber und Firmenkunden: Gibt es die Firma, ist sie aufgelöst oder in Insolvenz?</p>'}
    </div></div>`);
  }
  a_suche() { this.q = this.el.querySelector('[data-k="q"]').value.trim(); if (this.q.length < 3) return this.shell.hinweis('Mindestens 3 Zeichen.'); this.suchen(); }
  taste(e) { if (e.key === 'Enter' && e.target.dataset.k === 'q') this.a_suche(); }
}
