// Bundesbank ExtraNet: Meldewesen (BISTA, COREP, LCR) einreichen
import { App, api, esc } from '../../lib.js';
const fmt = x => x == null ? '' : Number(x).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const ST = { offen: ['o', 'offen'], eingereicht: ['b', 'in Prüfung'], rueckfrage: ['r', 'Rückfrage'], abgelehnt: ['r', 'abgelehnt'], angenommen: ['g', 'angenommen'] };

export default class ExtraNet extends App {
  constructor(shell, opt) { super(shell); this.sel = opt && opt.meldung || null; this.fehler = null; }
  sigKey() { return 'extranet'; }
  oeffnen(opt) { if (opt.meldung) this.sel = +opt.meldung; this.aktualisieren(); }
  async aktualisieren() { this.d = await api.get('/api/extranet'); this.render(); }
  render() {
    const d = this.d; const offen = d.meldungen.filter(m => m.status !== 'angenommen');
    if (!this.sel && d.meldungen.length) this.sel = (offen.length ? offen[offen.length - 1] : d.meldungen[0]).id;
    const m = d.meldungen.find(x => x.id === this.sel);
    this.zeichne(`<div class="bw bw-bbk"><div class="bw-kopf"><b>Deutsche Bundesbank</b><span>ExtraNet · Allgemeiner Meldeportal Statistik (AMS)</span><span class="r">Angemeldet: A. Milovanovic · ${esc(d.institut.name)} · BLZ ${esc(d.institut.blz)}</span></div>
    <div class="bw-body"><div class="bw-side"><h4>Meldungen</h4>${d.meldungen.map(x => `<div class="bw-item ${x.id === this.sel ? 'on' : ''}" data-a="sel" data-v="${x.id}"><b>${esc(x.name)}</b><small>Stichtag ${x.stichtag} · fällig ${x.faellig}</small><span class="bo-tag ${x.ueberfaellig ? 'r' : ST[x.status][0]}">${x.ueberfaellig ? 'überfällig' : ST[x.status][1]}</span></div>`).join('') || '<p class="bw-mu">Noch keine Meldungen fällig. Die erste BISTA kommt nach dem ersten Monatsabschluss.</p>'}</div>
    <div class="bw-main" data-s="m">${m ? `<h2>${esc(m.name)}</h2><p class="bw-mu">Meldestichtag ${m.stichtag} · Einreichungsfrist ${m.faellig} · Versuche ${m.versuche}${m.eingereicht ? ' · zuletzt eingereicht ' + m.eingereicht : ''}</p>
      ${m.status === 'angenommen' ? '<div class="bw-ok">Die Meldung wurde formal und inhaltlich angenommen.</div>' : ''}
      ${this.fehler ? `<div class="bw-err"><b>Prüfung fehlgeschlagen</b><br>${esc(this.fehler)}</div>` : ''}
      <table class="bw-form">${m.felder.map(([k, l]) => `<tr><td>${esc(l)}</td><td><input data-k="m${m.id}_${k}" value="${m.werte && m.werte[k] != null ? fmt(m.werte[k]) : ''}" ${m.status === 'angenommen' ? 'disabled' : ''} placeholder="0,00"></td></tr>`).join('')}</table>
      ${m.status !== 'angenommen' ? `<button class="bo-btn pri" data-a="senden">Prüfen und einreichen</button>` : ''}
      <p class="bw-mu" style="margin-top:14px">Die Werte stehen in BankOS › Meldewesen (Stichtagsbilanz und Kennzahlen). Beträge in Euro, Quoten in Prozent.</p>` : '<p class="bw-mu">Links eine Meldung wählen.</p>'}</div></div></div>`);
  }
  a_sel(v) { this.sel = +v; this.fehler = null; this.render(); }
  async a_senden() {
    const m = this.d.meldungen.find(x => x.id === this.sel); const werte = {};
    for (const [k] of m.felder) werte[k] = this.el.querySelector(`[data-k="m${m.id}_${k}"]`).value;
    const r = await api.aktion('meldung', { id: m.id, werte }); this.fehler = r && r.fehler || null;
    if (!this.fehler) this.shell.hinweis('Meldung übermittelt. Die Bundesbank prüft sie.');
    await this.shell.sofort(); await this.aktualisieren();
  }
}
