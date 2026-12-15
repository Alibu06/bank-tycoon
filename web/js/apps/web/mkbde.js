// www.mkb.de – die veröffentlichte Website, so wie Kundinnen und Kunden sie sehen
import { App, api, esc } from '../../lib.js';
import { seiteHtml, cookieBanner } from '../../mkbseite.js';

export default class Mkbde extends App {
  constructor(shell) { super(shell); this.seite = null; this.cookieZu = false; this.el.addEventListener('click', e => { const t = e.target.closest('[data-mkseite]'); if (t && t.dataset.mkseite) { this.seite = t.dataset.mkseite; this.render(); this.edge && this.edge.leiste(); } }); }
  sigKey() { return 'mkbde'; }
  url() { return 'www.mkb.de/' + (this.seite && this.seite !== 'start' ? this.seite : ''); }
  tabTitel() { return this.d && this.d.web.live ? 'MKB Milovanovic Kreditbank' : 'mkb.de'; }
  async aktualisieren() { this.d = await api.get('/api/digital'); this.render(); }
  render() {
    const live = this.d.web.live;
    if (!live) return this.zeichne(`<div class="mk-park"><img src="img/logos/ionos.png" alt="IONOS"><h1>Hier entsteht in Kürze ein neuer Internetauftritt.</h1><p>Die Domain <b>mkb.de</b> wurde erfolgreich registriert.</p></div>`);
    if (!this.seite || !live.seiten.some(s => s.id === this.seite)) this.seite = live.seiten[0].id;
    this.zeichne(`<div class="mk-wrap" data-s="w">${seiteHtml(this.d, live, this.seite, {})}${this.cookieZu ? '' : cookieBanner(live.cookie)}</div>`);
  }
  a_cookieZu() { this.cookieZu = true; this.render(); }
}
