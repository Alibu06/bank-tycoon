'use strict';
const test = require('node:test');
const assert = require('node:assert');
const G = require('../sim/spiel.js');
const B = require('../sim/bank.js');
const A = require('../sim/aktionen.js');
const KO = require('../sim/konzern.js');
const T = require('../tools/testbot.js');

const bilanzOk = S => { const b = B.bilanz(S); const s = l => l.reduce((a, x) => a + x[1], 0); return Math.abs(s(b.aktiva) - s(b.passiva)) < 0.05; };
const projekt = (S, d) => A.aktion(S, 'ausbau', Object.assign({ was: 'projekt' }, d));

test('Phase 2–4: Onlinebank, AML, Börse, Übernahme, Auslandstochter – Bilanz bleibt ausgeglichen', () => {
  const S = G.neuesSpiel(21); S.pause = false;
  for (let i = 0; i < 10; i++) T.tag(S);
  assert.ok(projekt(S, { art: 'online', wahl: 'lindner' }).fehler, 'Onlinebank vor Phase 2 muss gesperrt sein');
  // Eigenkapital zuführen (Bilanz: Kapital und Bundesbankguthaben gleich hoch)
  B.B(S).kapital += 300e6; B.B(S).bundesbank += 300e6; assert.ok(bilanzOk(S));
  S.phase = 2;
  assert.ok(projekt(S, { art: 'online', wahl: 'lindner' }).ok);
  assert.ok(projekt(S, { art: 'aml', wahl: 'siron' }).ok);
  assert.ok(projekt(S, { art: 'ipo', wahl: 'general' }).fehler, 'Börse vor Phase 3 muss gesperrt sein');
  S.phase = 3;
  assert.ok(projekt(S, { art: 'ipo', wahl: 'general' }).ok);
  const vorher = KO.KZ(S).einheiten.length;
  assert.ok(projekt(S, { art: 'uebernahme', wahl: 'bergbank' }).ok); assert.ok(bilanzOk(S), 'Bilanz nach Übernahme');
  assert.equal(KO.KZ(S).einheiten.length, vorher + 1);
  S.phase = 4;
  assert.ok(projekt(S, { art: 'ausland', wahl: 'at' }).ok); assert.ok(bilanzOk(S), 'Bilanz nach Auslandstochter');
  for (let i = 0; i < 230; i++) { T.tag(S); assert.ok(bilanzOk(S), 'Bilanz Tag ' + i); }
  const k = KO.KZ(S);
  assert.ok(k.aml, 'AML-System nicht produktiv');
  assert.ok(k.einheiten.some(e => e.art === 'online'), 'Onlinebank nicht live');
  assert.ok(k.boerse && k.boerse.historie.length > 1, 'keine Börsennotiz');
  assert.ok(k.einheiten.some(e => e.land === 'at'), 'Tochter Österreich fehlt');
  assert.ok(KO.html(S).includes('Ausgabekurs'));
});

test('Phasenziele: Phase 0 hat Ziele für Phase 1', () => {
  const S = G.neuesSpiel(3);
  const z = require('../sim/ausbau.js').ziele(S);
  assert.equal(z.phase, 0); assert.ok(z.ziele.length >= 3 && z.ziele.every(x => !x.ok));
});
