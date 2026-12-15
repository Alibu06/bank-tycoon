'use strict';
const test = require('node:test');
const assert = require('node:assert');
const G = require('../sim/spiel.js');
const B = require('../sim/bank.js');
const A = require('../sim/aktionen.js');
const PE = require('../sim/personal.js');
const AB = require('../sim/ausbau.js');
const T = require('../tools/testbot.js');

const bilanzOk = S => { const b = B.bilanz(S); const s = l => l.reduce((a, x) => a + x[1], 0); return Math.abs(s(b.aktiva) - s(b.passiva)) < 0.05; };

test('Phase 1: Anzeige, Bewerbungen, Einstellung, Lohnlauf, Filiale, Kapitalerhöhung – Bilanz bleibt ausgeglichen', () => {
  const S = G.neuesSpiel(11); S.pause = false;
  for (let i = 0; i < 20; i++) T.tag(S);
  assert.ok(A.aktion(S, 'personal', { was: 'anzeige', rolle: 'service', gehalt: 3500 }).fehler, 'Personal vor Phase 1 muss gesperrt sein');
  S.phase = 1;
  for (const [r, g] of [['kredit', 4600], ['rewe', 4300], ['filialleiter', 5600]]) assert.ok(A.aktion(S, 'personal', { was: 'anzeige', rolle: r, gehalt: g, text: 'x'.repeat(130) }).ok);
  for (let i = 0; i < 12; i++) T.tag(S);
  const P = PE.P(S); assert.ok(P.bewerber.length >= 3, 'zu wenige Bewerbungen');
  assert.ok(P.bewerber.every(b => b.belege.length === 2), 'Lebenslauf/Zeugnis fehlen');
  for (const r of ['kredit', 'rewe', 'filialleiter']) { const b = P.bewerber.filter(b => b.rolle === r).sort((a, c) => c.skill - a.skill)[0]; if (b) A.aktion(S, 'personal', { was: 'einstellen', id: b.id, gehalt: b.wunsch }); }
  let filiale = false;
  for (let i = 0; i < 120; i++) {
    for (const l of P.lohnlaeufe.filter(l => l.status === 'offen')) { const d = { was: 'lohn', id: l.id }; for (const pos of l.positionen) d[`ue_${l.id}_${pos.ma}`] = pos.soll.ueberstunden; assert.ok(A.aktion(S, 'personal', d).ok); }
    const m = (S.welt.ma || []).find(m => m.rolle === 'filialleiter' && m.eintritt <= S.zeit && !AB.filialen(S).some(f => f.leiter === m.id));
    if (m && !filiale) { const a = AB.angebote(S)[0]; assert.ok(A.aktion(S, 'ausbau', { was: 'eroeffnen', standort: a.id, typ: 'standard', leiter: m.id }).ok); filiale = true; }
    T.tag(S); assert.ok(bilanzOk(S), 'Bilanz ' + i);
  }
  assert.ok(P.lohnlaeufe.some(l => l.status === 'bezahlt'), 'kein Lohnlauf bezahlt');
  // Umbau dauert 30–45 Diensttage: ggf. bis zur Eröffnung und einem Monatsabschluss weiterspielen
  for (let i = 0; i < 120 && filiale && !(AB.offen(S).length && AB.offen(S)[0].kunden > 0); i++) { T.tag(S); assert.ok(bilanzOk(S)); }
  if (filiale) assert.ok(AB.offen(S).length === 1 && AB.offen(S)[0].kunden > 0, 'Filiale ohne Kunden');
  assert.ok(require('../sim/kredit.js').A(S).some(a => a.marktfolge), 'keine Marktfolge-Voten');
  const vorher = B.B(S).kapital; assert.ok(A.aktion(S, 'ausbau', { was: 'kapital', betrag: '500.000' }).ok); assert.equal(B.B(S).kapital, vorher + 500000); assert.ok(bilanzOk(S));
});

test('Jahresabschlussprüfung findet fehlende Legitimation', () => {
  const S = G.neuesSpiel(5); S.pause = false;
  for (let i = 0; i < 10; i++) T.tag(S);
  const k = S.buerger.find(p => p.stamm); k.stamm.abweichungen = ['Geburtsdatum'];
  S.zeit = require('../sim/kalender.js').zeitVon('2027-02-01') + 8 * 60;
  AB.pruefungStarten(S); AB.pruefungEnde(S, 2026);
  const p = AB.A(S).pruefungen[0]; assert.equal(p.status, 'fertig'); assert.ok(p.befunde.some(b => b[1].includes('Kundenstammdaten')));
});
