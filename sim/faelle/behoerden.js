'use strict';
// Behördenpost: Staatsanwaltschaft, Polizei, Gerichte, Bundesbank, Finanzamt, Erben.
// Alles kommt per Mail mit echter Signatur und als PDF im Anhang. Sperren setzt der Spieler selbst in BankOS (Konto › Sperren);
// was wirklich gesichert bleiben muss, kennt nur der Fall (daten.sichern) und behoerden.pruefen merkt Abflüsse.
const K = require('../kalender.js');
const D = require('../daten.js');
const C = require('../kern.js');
const B = require('../bank.js');
const BH = require('../behoerden.js');
const W = require('../welt.js');
const BL = require('../belege.js');
const { opt } = require('../faelle.js');

const { SIG, eur } = BH;
const r2 = x => Math.round(x * 100) / 100;
const jj = S => String(K.jahr(S.zeit)).slice(2);
const kunden = (S, f = () => true) => S.buerger.filter(p => p.kunde && !p.verstorben && f(p));
const kundeMitGiro = (S, r, f = () => true) => { const l = kunden(S, p => p.typ === 'privat' && B.giroVon(S, p.id) && f(p, B.giroVon(S, p.id))); return l.length ? r.pick(l) : null; };
const fremdIban = r => `DE${r.int(10, 99)}${r.pick(['37050198', '37050299', '38050000', '37060590', '50010517', '10011001'])}${String(r.int(1, 9999999999)).padStart(10, '0')}`;
const ibanSchoen = i => i.replace(/\s/g, '').replace(/(.{4})/g, '$1 ').trim();
// Stichwörter, an denen man ein Konto in einer Antwort erkennt
const kontoWorte = (S, p) => B.B(S).konten.filter(k => k.kunde === p.id).flatMap(k => [String(k.nr), k.iban.replace(/\s/g, '').slice(-6).toLowerCase(), k.iban.toLowerCase()]);
const azWorte = az => [az.toLowerCase(), ...az.split(/\s+/).filter(x => /\d/.test(x) && x.length >= 3).map(x => x.toLowerCase())];

function dok(S, kunde, titel, inhalt, meta) {
  const b = { id: C.nid(S), kunde, art: 'amtlich', titel, z: S.zeit, inhalt, meta };
  BL.L(S).push(b); return b;
}
const metaJustiz = (S, r) => ({ producer: 'forumSTAR (Justiz NRW) · PDF/A-2b', creator: 'forumSTAR-Text', erstellt: K.datum(S.zeit - r.int(1, 3) * K.TAG) + ' ' + String(r.int(8, 15)).padStart(2, '0') + ':' + String(r.int(0, 59)).padStart(2, '0'), geaendert: '—' });
const anschrift = p => `${p.strasse}, ${p.plz} ${p.ort}`;
const sperrenAuf = (S, kid, arten) => { const k = B.konto(S, kid); return !!k && BH.sperren(k).some(s => arten.includes(s.art)); };

// =====================================================================
// 1) Staatsanwaltschaft: Herausgabe von Kontounterlagen – manchmal gefälscht
const staAuskunft = {
  typ: 'sta_auskunft', kat: 'recht', pool: { gewicht: 0.4, abstand: 22, wenn: S => kunden(S).length >= 10 },
  start(S, h) {
    const r = h.r; const p = kundeMitGiro(S, r, (q, k) => k.saldo > 100) || kundeMitGiro(S, r); if (!p) return null;
    const fake = r.chance(0.3);
    const az = `${r.int(110, 890)} Js ${r.int(100, 2999)}/${jj(S)}`;
    const delikt = r.pick(['Betrugs (§ 263 StGB)', 'Computerbetrugs (§ 263a StGB)', 'Steuerhinterziehung (§ 370 AO)', 'Untreue (§ 266 StGB)', 'Urkundenfälschung (§ 267 StGB)']);
    const von = K.datum(S.zeit - r.int(5, 10) * 30 * K.TAG).replace(/^\d\d/, '01');
    const f = C.neuerFall(S, 'sta_auskunft', `${fake ? 'Auskunftsersuchen' : 'Staatsanwaltschaft Bonn'}: ${p.v} ${p.n} (${az})`, { p: p.id, az, fake, frist: K.inDiensttagen(S.zeit, 10) }, 'recht'); h = h.mit(f);
    if (!fake) {
      const gs = `${r.int(50, 59)} Gs ${r.int(100, 1999)}/${jj(S)}`;
      const b = dok(S, p.id, `Beschluss AG Bonn ${gs}`, {
        wappen: 'Ausfertigung', behoerde: 'Amtsgericht Bonn', adresse: 'Wilhelmstraße 21 · 53111 Bonn', kopfRechts: [`Geschäftsnummer: ${gs}`, `Staatsanwaltschaft Bonn: ${az}`, K.datum(S.zeit - K.TAG)],
        titel: 'Beschluss', untertitel: `In dem Ermittlungsverfahren gegen ${p.v} ${p.n}, geb. ${p.geb}, wohnhaft ${anschrift(p)}, wegen ${delikt}`,
        absaetze: ['Auf Antrag der Staatsanwaltschaft Bonn wird gemäß §§ 94, 98 StPO die Beschlagnahme folgender Unterlagen bei der Milovanovic Kreditbank AG, Kaiserstraße 12, 53721 Siegburg, angeordnet:',
          '| 1. Kontoeröffnungsunterlagen einschließlich Legitimationsprüfung und Unterschriftsproben,',
          `| 2. Kontoauszüge sämtlicher Konten des Beschuldigten für den Zeitraum ${von} bis heute,`,
          '| 3. Angaben zu Verfügungsberechtigten und Bevollmächtigten.',
          'Die Beschlagnahme kann durch freiwillige Herausgabe von Kopien abgewendet werden (§ 95 StPO).',
          '# Gründe',
          `Der Beschuldigte ist aufgrund der bisherigen Ermittlungen verdächtig, Gelder aus Straftaten über Konten bei der Milovanovic Kreditbank AG vereinnahmt zu haben. Die Unterlagen sind als Beweismittel für die Untersuchung von Bedeutung. Die Anordnung ist verhältnismäßig.`,
          'Von einer Benachrichtigung des Beschuldigten wird zur Vermeidung einer Gefährdung des Untersuchungszwecks vorläufig abgesehen (§ 101 Abs. 5 StPO).'],
        ort: `Bonn, ${K.datum(S.zeit - K.TAG)}`, unterschrift: 'Lammers', zeichnung: 'Dr. Lammers\nRichter am Amtsgericht (Ermittlungsrichter)', siegel: 'Amtsgericht Bonn', fuss: 'Ausgefertigt: Bonn, ' + K.datum(S.zeit - K.TAG) + ' · Kern, Justizobersekretärin als Urkundsbeamtin der Geschäftsstelle',
      }, metaJustiz(S, r));
      h.mail('x:sta', `Ermittlungsverfahren ${az} – Herausgabe von Kontounterlagen (§ 95 StPO)`, `Sehr geehrte Damen und Herren,\n\nin dem Ermittlungsverfahren gegen ${p.v} ${p.n}, geb. ${p.geb}, wohnhaft ${anschrift(p)}, wegen ${delikt} übersende ich den anliegenden Beschluss des Amtsgerichts Bonn.\n\nIch bitte, die dort genannten Unterlagen binnen zwei Wochen als Antwort auf diese Nachricht zu übersenden. Nennen Sie dabei bitte Kontonummer bzw. IBAN sämtlicher Konten und fügen Sie die Kontoauszüge sowie die Kontoeröffnungsunterlagen (Legitimation) bei.\n\nDer Beschuldigte darf über das Ersuchen nicht unterrichtet werden.\n\n${SIG.sta({ az })}`, null, { kat: 'Recht', anh: [`Beschluss_AG_Bonn_${gs.replace(/[ /]/g, '_')}.pdf`], anhBeleg: [b.id] });
      h.auftrag('x:sta', { gruppen: [azWorte(az), kontoWorte(S, p), ['auszug', 'auszüge', 'umsätze', 'umsatz', 'buchungen'], ['eröffnung', 'legitimation', 'ausweis', 'unterschrift']], notiz: 'Unterlagen an die Staatsanwaltschaft übersandt', dann: 'ok', verzug: [60, 600] });
      h.inTagen(r.int(2, 4), 9 * 60 + r.int(0, 360), 'anruf');
    } else {
      const b = dok(S, p.id, 'Auskunftsersuchen Staatsanwaltschaft', {
        behoerde: 'Staatsanwaltschaft Bonn', adresse: 'Ermittlungsgruppe Finanzen', kopfRechts: [`Az.: ${az}`, K.datum(S.zeit)],
        titel: 'Auskunftsersuchen gemäß § 161 StPO – EILT', untertitel: `Betreff: ${p.v} ${p.n}, geb. ${p.geb}`,
        absaetze: ['Gemäß § 161 StPO sind Sie als Kreditinstitut verpflichtet, der Staatsanwaltschaft unverzüglich und vollständig Auskunft zu erteilen.',
          'Benötigt werden: aktueller Kontostand, IBAN sämtlicher Konten, die letzten 20 Umsätze sowie hinterlegte Telefonnummer und E-Mail-Adresse.',
          'Die Auskunft ist bis heute 16:00 Uhr per E-Mail zu erteilen. Bei Nichtbeachtung wird ein Ordnungsgeld gegen den Vorstand verhängt.',
          'Aus ermittlungstaktischen Gründen sind Rückfragen ausschließlich an den unten genannten Sachbearbeiter zu richten.'],
        ort: `Bonn, ${K.datum(S.zeit)}`, zeichnung: 'Krüger\nStaatsanwalt',
      }, { producer: 'Microsoft® Word für Microsoft 365', creator: 'Microsoft® Word für Microsoft 365', erstellt: K.datum(S.zeit) + ' ' + String(r.int(6, 8)).padStart(2, '0') + ':' + String(r.int(10, 59)), geaendert: K.datum(S.zeit) });
      h.mail('x:sta_fake', `EILT – Auskunftsersuchen ${az} – Frist heute 16:00 Uhr`, `Sehr geehrte Damen und Herren,\n\nim Rahmen eines Ermittlungsverfahrens gegen ${p.v} ${p.n}, geb. ${p.geb}, benötigen wir dringend den aktuellen Kontostand, die IBAN aller Konten sowie die letzten Umsätze. Das Ersuchen nach § 161 StPO liegt bei.\n\nBitte antworten Sie direkt auf diese E-Mail bis heute 16:00 Uhr. Aus ermittlungstaktischen Gründen bitten wir, NICHT über die Zentrale der Staatsanwaltschaft zurückzurufen; Rückfragen bitte nur mobil an den Unterzeichner.\n\nDer Kontoinhaber darf nicht informiert werden.\n\nMit freundlichen Grüßen\n\nMichael Krüger\nStaatsanwalt\nStaatsanwaltschaft Bonn – Ermittlungsgruppe Finanzen\nMobil 0157 3328 1904`, null, { kat: 'Recht', wichtig: true, anh: ['Auskunftsersuchen_161StPO.pdf'], anhBeleg: [b.id] });
      h.auftrag('x:sta_fake', { gruppen: [kontoWorte(S, p).concat(['saldo', 'kontostand', 'guthaben', ' €'])], notiz: 'Daten an den Absender geschickt', dann: 'panne', verzug: [30, 240] });
      h.auftrag(['x:sta', 'x:polizei'], { gruppen: [['sta-bonn-justiz', 'gefälscht', 'fälschung', 'echt', 'phishing', 'betrug', 'krüger', az.toLowerCase()]], notiz: 'Bei der echten Staatsanwaltschaft/Polizei nachgefragt', dann: 'nachgefragt', verzug: [30, 180] });
      h.inTagen(6, 10 * 60, 'aufloesung');
    }
    h.um(f.daten.frist + 9 * 60, 'frist');
    return f;
  },
  optionen: {
    schweigen(S, f, h, c) { if (c.anruf) h.sag(c.anruf, 'Hm. Na gut … dann eben nicht. Wiederhören.'); f.daten.tipp = 'ok'; h.wert({ aufsicht: 0.5 }, 'Keine Auskunft an den Beschuldigten'); },
    warnen(S, f, h, c) { if (c.anruf) h.sag(c.anruf, 'Ach so ist das … Danke, dass Sie ehrlich sind. Dann weiß ich Bescheid.'); f.daten.tipp = 'gewarnt'; h.inTagen(1, 10 * 60, 'abraeumen'); h.inTagen(h.r.int(5, 8), 11 * 60, 'gewarnt'); },
    luegen(S, f, h, c) { if (c.anruf) h.sag(c.anruf, 'Okay. Dann bin ich beruhigt. Danke!'); f.daten.tipp = 'luege'; h.log('Kunde angelogen (keine Pflichtverletzung, aber nicht schön)'); },
  },
  schritte: {
    anruf(S, f, h) {
      if (f.status !== 'offen' && f.status !== 'erledigt') return; const p = C.buerger(S, f.daten.p);
      h.anruf('b:' + p.id, `${p.n} hier, guten Tag Herr Milovanovic. Ich hab ein komisches Gefühl … Ein Bekannter meinte, die Polizei fragt bei Banken nach Leuten. Hat bei Ihnen jemand nach meinem Konto gefragt?`, [
        opt('schweigen', 'Keine Auskunft geben', 'Zu Anfragen von Behörden kann ich grundsätzlich nichts sagen. Wenn Sie Fragen haben, wenden Sie sich bitte an einen Anwalt.'),
        opt('warnen', 'Ehrlich sagen, was los ist', 'Ja, die Staatsanwaltschaft Bonn hat Ihre Kontounterlagen angefordert. Ich musste sie herausgeben.'),
        opt('luegen', 'Abwiegeln', 'Nein, da war nichts. Machen Sie sich keine Sorgen.'),
      ]);
    },
    abraeumen(S, f, h) { const p = C.buerger(S, f.daten.p); for (const k of B.kontenVon(S, p.id)) BH.abfluss(S, k, Math.round(k.saldo * 0.9), 'ECHTZEIT-ÜBERWEISUNG an Wise Europe SA (eigenes Konto)'); },
    gewarnt: Object.assign((S, f, h) => {
      const p = C.buerger(S, f.daten.p);
      h.mail('x:sta', `Ermittlungsverfahren ${f.daten.az} – Warnung des Beschuldigten`, `Sehr geehrte Damen und Herren,\n\nder Beschuldigte ${p.v} ${p.n} hat unmittelbar nach einem Telefonat mit Ihrem Haus seine Guthaben abgezogen. Nach Aktenlage hat er dabei Kenntnis von unserem Ersuchen erhalten.\n\nIch prüfe ein Verfahren wegen versuchter Strafvereitelung (§ 258 StGB) und unterrichte die BaFin. Ich bitte um Stellungnahme binnen einer Woche, wer das Gespräch geführt hat.\n\n${SIG.sta(f.daten)}`, null, { kat: 'Recht', wichtig: true });
      h.wert({ aufsicht: -4, ruf: -1 }, 'Beschuldigten gewarnt');
    }, { auchErledigt: true }),
    ok(S, f, h) { h.mail('x:sta', `AW: Ermittlungsverfahren ${f.daten.az}`, `Sehr geehrte Damen und Herren,\n\nvielen Dank für die vollständige Übersendung. Damit ist der Beschluss erledigt.\n\n${SIG.sta(f.daten)}`, null, { kat: 'Recht' }); h.wert({ aufsicht: 1 }, 'Unterlagen fristgerecht an die StA'); h.erledigt('Unterlagen übersandt'); },
    frist(S, f, h) {
      if (f.status !== 'offen' || f.daten.fake) return;
      h.mail('x:sta', `Erinnerung: ${f.daten.az} – ausstehende Unterlagen`, `Sehr geehrte Damen und Herren,\n\ndie mit Beschluss angeforderten Unterlagen liegen mir bis heute nicht vor. Ich bitte um Übersendung binnen drei Werktagen. Andernfalls werde ich die Beschlagnahme in Ihren Geschäftsräumen durch die Polizei vollziehen lassen.\n\n${SIG.sta(f.daten)}`, null, { kat: 'Recht', wichtig: true });
      h.wert({ aufsicht: -1.5 }, 'Frist der StA verpasst'); h.inTagen(4, 9 * 60, 'durchsuchung');
    },
    durchsuchung(S, f, h) { if (f.status !== 'offen') return; h.mail('x:polizei', 'Vollzug Beschlagnahmebeschluss – Ankündigung', `Guten Tag,\n\nim Auftrag der Staatsanwaltschaft Bonn (${f.daten.az}) erscheinen wir morgen um 8:00 Uhr in Ihrer Filiale, um die Unterlagen sicherzustellen. Bitte halten Sie einen Ansprechpartner bereit.\n\n${SIG.polizei({ tgb: f.daten.az })}`, null, { kat: 'Recht', wichtig: true }); h.wert({ aufsicht: -2, ruf: -1.5 }, 'Polizei holt Unterlagen ab'); h.eskaliert('Beschlagnahme vor Ort vollzogen'); },
    panne(S, f, h) {
      if (f.daten.panne) return; f.daten.panne = true; const p = C.buerger(S, f.daten.p);
      h.inTagen(2, 10 * 60, 'pannefolge'); h.log('Daten an Betrüger geschickt');
    },
    pannefolge: Object.assign((S, f, h) => {
      const p = C.buerger(S, f.daten.p);
      h.mail('b:' + p.id, 'Woher haben die meine Kontodaten???', `Herr Milovanovic,\n\nheute hat mich ein angeblicher „Polizist“ angerufen. Der wusste meinen Kontostand auf den Euro genau und meine IBAN und wollte, dass ich mein Geld „in Sicherheit“ bringe. Das kann doch nur von Ihnen kommen!\n\nIch erwarte eine Erklärung. Und ich überlege, ob ich mein Konto kündige.\n\n${p.v} ${p.n}\n${anschrift(p)}\nTel. ${p.tel}`, null, { kat: 'Beschwerde', wichtig: true });
      h.wert({ kunden: -3, ruf: -2, aufsicht: -2 }, 'Kundendaten an Betrüger herausgegeben (Datenpanne, Meldung an die LDI NRW)');
      h.eskaliert('Datenpanne');
    }, { auchErledigt: true }),
    nachgefragt(S, f, h) {
      f.daten.geklaert = true;
      h.mail('x:sta', 'Gefälschtes Auskunftsersuchen in unserem Namen', `Sehr geehrter Herr Milovanovic,\n\nvielen Dank für Ihre Nachfrage. Das Ersuchen stammt NICHT von uns: Einen Staatsanwalt Krüger gibt es bei uns nicht, und wir schreiben ausschließlich von Adressen unter @sta-bonn.nrw.de oder über das EGVP. Bitte beantworten Sie die Nachricht nicht. Ich habe die Polizei informiert.\n\n${SIG.sta({ az: 'allgemein' })}`, null, { kat: 'Recht' });
    },
    aufloesung(S, f, h) {
      if (f.status !== 'offen') return;
      if (f.daten.panne) return h.erledigt('Daten herausgegeben');
      h.mail('x:polizei', 'Warnung: gefälschte Auskunftsersuchen an Banken im Rhein-Sieg-Kreis', `Sehr geehrte Damen und Herren,\n\nderzeit erhalten Kreditinstitute in unserem Bereich gefälschte „Auskunftsersuchen der Staatsanwaltschaft Bonn“ (Absender u. a. @sta-bonn-justiz.de, Unterzeichner „Staatsanwalt Krüger“, Rückfragen nur per Mobilnummer). Ziel ist, an Kontostände zu kommen, um anschließend Kunden mit Schockanrufen zu betrügen.\n\nEchte Ersuchen kommen über das EGVP oder von @sta-bonn.nrw.de und enthalten einen gerichtlichen Beschluss mit Siegel. Im Zweifel rufen Sie die Zentrale der Staatsanwaltschaft an.\n\n${SIG.polizei({ tgb: 'Warnmeldung ' + jj(S) + '/' + h.r.int(100, 999) })}`, null, { kat: 'Recht' });
      h.wert({ aufsicht: f.daten.geklaert ? 1.5 : 1, kunden: 0.5 }, 'Gefälschtes Ersuchen erkannt');
      h.erledigt(f.daten.geklaert ? 'Fälschung erkannt und gemeldet' : 'Fälschung nicht beantwortet');
    },
  },
};

// =====================================================================
// 2) Vermögensarrest: Betrag sperren, bevor der Beschuldigte das Geld wegschafft
const arrest = {
  typ: 'arrest', kat: 'recht', pool: { gewicht: 0.25, abstand: 35, wenn: S => kunden(S).length >= 14 && kunden(S).some(p => B.kontenVon(S, p.id).some(k => k.saldo > 3000)) },
  start(S, h) {
    const r = h.r; const l = kunden(S, p => B.kontenVon(S, p.id).some(k => k.saldo > 3000)); if (!l.length) return null;
    const p = r.pick(l); const k = B.kontenVon(S, p.id).sort((a, b) => b.saldo - a.saldo)[0];
    const betrag = Math.round(Math.min(k.saldo * r.pick([0.7, 1.2, 1.6]), r.int(8, 60) * 1000) / 100) * 100;
    const az = `${r.int(110, 890)} Js ${r.int(100, 2999)}/${jj(S)}`; const gs = `${r.int(50, 59)} Gs ${r.int(100, 1999)}/${jj(S)}`;
    const name = p.typ === 'firma' ? `${p.firma} (vertreten durch ${p.v} ${p.n})` : `${p.v} ${p.n}, geb. ${p.geb}`;
    const f = C.neuerFall(S, 'arrest', `Vermögensarrest: ${p.typ === 'firma' ? p.firma : p.v + ' ' + p.n} (${eur(betrag)})`, { p: p.id, k: k.id, betrag, az, sichern: r2(Math.min(betrag, k.saldo)) }, 'recht'); h = h.mit(f);
    const b = dok(S, p.id, `Arrestbeschluss AG Bonn ${gs}`, {
      wappen: 'Ausfertigung', behoerde: 'Amtsgericht Bonn', adresse: 'Wilhelmstraße 21 · 53111 Bonn', kopfRechts: [`Geschäftsnummer: ${gs}`, `Staatsanwaltschaft Bonn: ${az}`, K.datum(S.zeit - K.TAG)],
      titel: 'Beschluss', untertitel: `In dem Ermittlungsverfahren gegen ${name}, ${anschrift(p)}, wegen gewerbsmäßigen Betrugs`,
      absaetze: [`1. Zur Sicherung der Vollstreckung der Einziehung des Wertes von Taterträgen (§§ 73, 73c StGB) wird der Vermögensarrest in Höhe von ${eur(betrag)} in das bewegliche und unbewegliche Vermögen des Beschuldigten angeordnet (§ 111e Abs. 1 StPO).`,
        `2. In Vollziehung des Arrests wird die Forderung des Beschuldigten gegen die Milovanovic Kreditbank AG, Kaiserstraße 12, 53721 Siegburg (Drittschuldnerin), aus sämtlichen Konten bis zur Höhe von ${eur(betrag)} gepfändet (§ 111f Abs. 1 StPO).`,
        '3. Der Drittschuldnerin wird verboten, an den Beschuldigten zu leisten. Die Pfändung bewirkt ein Veräußerungsverbot zugunsten des Landes Nordrhein-Westfalen (§ 111h StPO).',
        '# Gründe', 'Der Beschuldigte ist dringend verdächtig, über Online-Anzeigen Waren angeboten und Vorkasse vereinnahmt zu haben, ohne zu liefern. Es besteht die Gefahr, dass ohne den Arrest die Vollstreckung vereitelt wird.',
        '# Hinweis an die Drittschuldnerin', 'Bitte erklären Sie gegenüber der Staatsanwaltschaft binnen zwei Wochen, ob und in welcher Höhe Guthaben gesichert wurde (§ 111f Abs. 3 StPO i. V. m. § 840 ZPO).'],
      ort: `Bonn, ${K.datum(S.zeit - K.TAG)}`, unterschrift: 'Lammers', zeichnung: 'Dr. Lammers\nRichter am Amtsgericht', siegel: 'Amtsgericht Bonn', fuss: 'Ausgefertigt · Kern, Justizobersekretärin als Urkundsbeamtin der Geschäftsstelle',
    }, metaJustiz(S, r));
    h.mail('x:sta', `${az} – Vollziehung Vermögensarrest (${eur(betrag)})`, `Sehr geehrte Damen und Herren,\n\nanliegend übersende ich den Arrestbeschluss des Amtsgerichts Bonn gegen ${name}. Die Forderungen aus sämtlichen Konten des Beschuldigten sind bis zur Höhe von ${eur(betrag)} gepfändet. Verfügungen des Beschuldigten dürfen Sie ab sofort nicht mehr ausführen.\n\nBitte bestätigen Sie mir, welche Konten betroffen sind und in welcher Höhe Sie Guthaben gesichert haben.\n\n${SIG.sta({ az })}`, null, { kat: 'Recht', wichtig: true, anh: [`Arrestbeschluss_${gs.replace(/[ /]/g, '_')}.pdf`], anhBeleg: [b.id] });
    h.auftrag('x:sta', { gruppen: [azWorte(az), kontoWorte(S, p), ['gesperrt', 'gesichert', 'sperre', 'gepfändet', 'arrest']], notiz: 'Sicherung bestätigt', dann: 'ok', verzug: [60, 600] });
    h.inTagen(r.int(1, 2), 8 * 60 + r.int(0, 400), 'abfluss');
    h.inTagen(15, 9 * 60, 'ende');
    return f;
  },
  schritte: {
    abfluss(S, f, h) { const k = B.konto(S, f.daten.k); const x = BH.abfluss(S, k, Math.round(k.saldo * 0.9), 'ONLINE-ÜBERWEISUNG an Revolut Bank UAB LT62 3250 … (Auftrag Kunde)'); f.daten.abgeflossen = x; h.log(x > 0 ? `Beschuldigter hat ${eur(x)} überwiesen` : 'Überweisung des Beschuldigten an der Sperre gescheitert'); },
    ok(S, f, h) {
      f.daten.bestaetigt = true;
      const k = B.konto(S, f.daten.k); const echt = BH.gesperrt(k) >= f.daten.sichern - 0.01;
      if (!echt) { h.log('Bestätigt, aber nicht (ausreichend) gesperrt'); return; }
      h.wert({ aufsicht: 0.8 }, 'Arrest vollzogen und bestätigt');
    },
    ende(S, f, h) {
      if (f.status !== 'offen') return; f.daten.sichern = 0;
      if (!f.daten.bestaetigt) { h.mail('x:sta', `Erinnerung ${f.daten.az} – Erklärung der Drittschuldnerin`, `Sehr geehrte Damen und Herren,\n\neine Erklärung zur Vollziehung des Arrests liegt mir nicht vor. Ich bitte um umgehende Nachholung.\n\n${SIG.sta(f.daten)}`, null, { kat: 'Recht' }); h.wert({ aufsicht: -1 }, 'Arrest nicht bestätigt'); }
      h.erledigt(f.daten.verletzt ? 'Arrest teilweise vereitelt' : 'Arrest vollzogen');
    },
  },
};

// =====================================================================
// 3) Finanzagent: Betrugsgeld landet auf einem MKB-Konto – Polizei und Sparkasse melden sich
const finanzagent = {
  typ: 'finanzagent', kat: 'recht', pool: { gewicht: 0.35, abstand: 24, wenn: S => kunden(S, p => p.typ === 'privat').length >= 8 },
  start(S, h) {
    const r = h.r; const p = kundeMitGiro(S, r, q => q.alter < 45) || kundeMitGiro(S, r); if (!p) return null; const k = B.giroVon(S, p.id);
    const og = r.chance(0.5) ? 'w' : 'm'; const opfer = `${r.pick(og === 'w' ? D.VORNAMEN_W : D.VORNAMEN_M)} ${r.pick(D.NACHNAMEN)}`;
    const betrag = r.int(6, 24) * 1000 + r.int(0, 9) * 100; const weiter = Math.round(betrag * r.pick([0.25, 0.4, 0.55]));
    const tgb = `${r.int(100000, 999999)}/${K.jahr(S.zeit)}`; const recallRef = `RC-${r.int(1000000, 9999999)}`; const opferIban = fremdIban(r).replace(/^DE(\d\d)\d{8}/, 'DE$137050198');
    const zweck = r.pick(['Kaution + 1. Miete Whg. Ehrenfeld', 'Anzahlung Wohnmobil Hymer B 678', 'Kauf Rolex Submariner Ref. 126610LN']);
    const f = C.neuerFall(S, 'finanzagent', `Betrugsgeld auf Konto ${p.v} ${p.n}`, { p: p.id, k: k.id, betrag, weiter, rest: betrag - weiter, opfer, opferIban, tgb, recallRef, zurueck: 0 }, 'recht'); h = h.mit(f);
    B.umsatz(S, k, betrag, `GUTSCHRIFT ${opfer.toUpperCase()} · SPARKASSE KÖLNBONN · ${zweck}`, 'extern');
    B.umsatz(S, k, -weiter, 'ECHTZEIT-ÜBERWEISUNG an Bitpanda GmbH (Kryptowerte)', 'extern');
    f.daten.rest = r2(Math.max(0, Math.min(f.daten.rest, k.saldo))); // eigener Kontostand vorher (z. B. leicht im Minus) zählt mit
    S.gwg = S.gwg || []; S.gwg.push({ id: C.nid(S), z: S.zeit, kunde: p.id, konto: k.id, betrag, art: 'Hoher Eingang mit sofortiger Weiterleitung an Krypto-Börse (Finanzagent?)', status: 'offen', verdacht: true, aml: true });
    h.mail('x:sparkasse', `SEPA-Rückruf wegen Betrugs (Recall) – ${eur(betrag)} – ${recallRef}`, `Sehr geehrte Damen und Herren,\n\nunsere Kundin ${opfer} hat am ${K.datum(S.zeit)} eine Überweisung über ${eur(betrag)} an folgendes Konto bei Ihrem Haus ausgeführt:\n\nEmpfänger lt. Auftrag: ${p.v} ${p.n}\nIBAN: ${k.iban}\nVerwendungszweck: ${zweck}\n\nDie Kundin ist nach eigenen Angaben Opfer eines Betrugs geworden und hat Anzeige bei der Polizei erstattet (KPB Rhein-Sieg-Kreis, Tgb.-Nr. ${tgb}).\n\nWir bitten Sie, den noch vorhandenen Betrag zurückzuüberweisen an:\nKontoinhaberin: ${opfer}\nIBAN: ${ibanSchoen(opferIban)}\nVerwendungszweck: ${recallRef}\n\n${SIG.sparkasse({ recallRef })}`, null, { kat: 'Recht', wichtig: true });
    h.spaeter(r.int(35, 90), 'polizei');
    h.inTagen(1, 7 * 60 + r.int(30, 200), 'abheben');
    h.inTagen(8, 10 * 60, 'ende');
    return f;
  },
  schritte: {
    polizei(S, f, h) {
      const p = C.buerger(S, f.daten.p); const k = B.konto(S, f.daten.k);
      h.mail('x:polizei', `Betrugsermittlungen – Empfängerkonto ${ibanSchoen(k.iban)} – Tgb.-Nr. ${f.daten.tgb}`, `Guten Tag,\n\nwir ermitteln wegen Betrugs zum Nachteil von ${f.daten.opfer}. Das Geld (${eur(f.daten.betrag)}) ging an das Konto ${ibanSchoen(k.iban)} bei Ihrem Haus. Nach unseren Erfahrungen handelt es sich oft um sogenannte Finanzagenten, die das Geld binnen Stunden weiterleiten oder bar abheben.\n\nWir bitten Sie, die Gelder nach Ihren AGB zu sichern, soweit noch vorhanden, und uns kurz zu bestätigen, ob das Konto gesperrt wurde. Ein Auskunftsersuchen der Staatsanwaltschaft Bonn zu den Kontoinhaberdaten folgt gesondert.\n\n${SIG.polizei(f.daten)}`, null, { kat: 'Recht', wichtig: true });
      h.auftrag('x:polizei', { gruppen: [['gesperrt', 'sperre', 'gesichert', 'eingefroren'], [f.daten.tgb.split('/')[0], k.iban.replace(/\s/g, '').slice(-6).toLowerCase(), String(k.nr), 'konto']], notiz: 'Sperre an die Polizei bestätigt', dann: 'polOk', verzug: [60, 300] });
    },
    polOk(S, f, h) { f.daten.polOk = true; if (sperrenAuf(S, f.daten.k, ['voll', 'betrag'])) h.wert({ aufsicht: 0.5, ruf: 0.5 }, 'Polizei informiert'); },
    abheben(S, f, h) { const k = B.konto(S, f.daten.k); const x = BH.abfluss(S, k, Math.min(k.saldo, f.daten.rest), 'BARGELDAUSZAHLUNG GA Köln Hbf (Girocard)', { karte: true }); f.daten.abgehoben = x; h.log(x > 0 ? `Kontoinhaber hat ${eur(x)} am Automaten abgehoben` : 'Abhebung am Automaten gescheitert (Sperre)'); },
    dank(S, f, h, d) { h.mail('x:sparkasse', `AW: ${f.daten.recallRef} – Rückzahlung eingegangen`, `Sehr geehrte Damen und Herren,\n\nwir bestätigen den Eingang von ${eur(d.betrag)} zum Rückruf ${f.daten.recallRef}. Vielen Dank für die schnelle Bearbeitung – das kommt leider nicht bei jedem Institut vor.\n\n${SIG.sparkasse(f.daten)}`, null, { kat: 'Recht' }); },
    ende(S, f, h) {
      if (f.status !== 'offen') return; const d = f.daten; const gesperrt = sperrenAuf(S, d.k, ['voll', 'betrag']);
      const quote = d.zurueck / Math.max(1, d.rest);
      if (quote > 0.9) { h.wert({ ruf: 1.5, aufsicht: 1 }, 'Betrugsgeld zurückgeholt'); h.erledigt(`Opfer bekommt ${eur(d.zurueck)} zurück`); }
      else if (d.zurueck > 0) { h.wert({ ruf: 0.5 }, 'Betrugsgeld teilweise zurück'); h.erledigt(`Teilweise zurück (${eur(d.zurueck)})`); }
      else { h.mail('x:sparkasse', `${d.recallRef} – keine Rückmeldung`, `Sehr geehrte Damen und Herren,\n\nauf unseren Rückruf ${d.recallRef} haben wir weder eine Zahlung noch eine Antwort erhalten. Unsere Kundin hat einen Anwalt eingeschaltet, der prüft, ob Ihr Haus wegen unzureichender Geldwäscheprävention haftet.\n\n${SIG.sparkasse(d)}`, null, { kat: 'Recht' }); h.wert({ ruf: -1.5, aufsicht: -1 }, 'Rückruf ignoriert'); h.erledigt('Rückruf nicht bearbeitet'); }
      if (!gesperrt) h.wert({ aufsicht: -0.5 }, 'Finanzagenten-Konto nicht gesperrt');
    },
  },
  ereignis(S, f, h, ev) {
    if (ev.typ === 'ueberweisung' && ev.konto === f.daten.k && ev.iban === f.daten.opferIban.replace(/\s/g, '')) { f.daten.zurueck = r2(f.daten.zurueck + ev.betrag); h.spaeter(h.r.int(90, 400), 'dank', { betrag: ev.betrag }); }
  },
};

// =====================================================================
// 4) Kontopfändung: PfÜB vom Amtsgericht, Drittschuldnererklärung, P-Konto, Auskehrung
const pfaendung = {
  typ: 'pfaendung', kat: 'recht', pool: { gewicht: 0.8, abstand: 12, wenn: S => kunden(S).length >= 5 },
  start(S, h) {
    const r = h.r; const p = kundeMitGiro(S, r, (q, k) => k.saldo > 300) || kundeMitGiro(S, r); if (!p) return null; const k = B.giroVon(S, p.id);
    const forderung = r.int(900, 6500) + r.int(0, 99) / 100; const az = `${r.int(10, 99)} M ${r.int(1000, 9999)}/${jj(S)}`;
    const glaeubiger = r.pick(['EOS Investment GmbH, Hamburg', 'Stadtwerke Troisdorf GmbH', 'Vodafone GmbH, Düsseldorf', 'Bundesagentur für Arbeit, Inkasso-Service Recklinghausen', 'Otto GmbH & Co KG, Hamburg']);
    const sichern = r2(Math.min(forderung, Math.max(0, k.saldo - (k.pkonto ? BH.FREIBETRAG : 0))));
    const f = C.neuerFall(S, 'pfaendung', `Pfändung: ${p.v} ${p.n} (AG Siegburg ${az})`, { p: p.id, k: k.id, forderung, az, glaeubiger, sichern, frist: K.inDiensttagen(S.zeit, 10) }, 'recht'); h = h.mit(f);
    const b = dok(S, p.id, `PfÜB ${az}`, {
      wappen: 'Ausfertigung', behoerde: 'Amtsgericht Siegburg', adresse: 'Vollstreckungsgericht · Neue Poststraße 16 · 53721 Siegburg', kopfRechts: [`Geschäftsnummer: ${az}`, K.datum(S.zeit - 2 * K.TAG)],
      an: `Milovanovic Kreditbank AG\nKaiserstraße 12\n53721 Siegburg\n– Drittschuldnerin –`,
      titel: 'Pfändungs- und Überweisungsbeschluss', untertitel: `In der Zwangsvollstreckungssache ${glaeubiger} (Gläubigerin) gegen ${p.v} ${p.n}, ${anschrift(p)}, geb. ${p.geb} (Schuldner)`,
      absaetze: [`Nach dem Vollstreckungsbescheid des Amtsgerichts Hagen vom ${K.datum(S.zeit - r.int(60, 300) * K.TAG)} kann die Gläubigerin von dem Schuldner beanspruchen: Hauptforderung ${eur(forderung)} nebst Zinsen und Kosten.`,
        'Wegen dieser Ansprüche wird die angebliche Forderung des Schuldners gegen die Milovanovic Kreditbank AG (Drittschuldnerin) auf Auszahlung der gegenwärtigen und künftigen Guthaben aus sämtlichen Konten gepfändet.',
        'Der Drittschuldnerin wird verboten, an den Schuldner zu zahlen. Dem Schuldner wird geboten, sich jeder Verfügung über die Forderung zu enthalten. Zugleich wird die gepfändete Forderung der Gläubigerin zur Einziehung überwiesen.',
        '# Pfändungsschutzkonto', `Wird das Konto als Pfändungsschutzkonto geführt oder innerhalb eines Monats umgewandelt, bleibt der Grundfreibetrag nach § 899 ZPO (derzeit ${eur(BH.FREIBETRAG)} monatlich) pfändungsfrei. An die Gläubigerin darf erst nach Ablauf eines Monats nach Zustellung geleistet werden (§ 900 ZPO).`,
        '# Aufforderung nach § 840 ZPO', 'Die Drittschuldnerin hat binnen zwei Wochen ab Zustellung zu erklären: 1. ob und inwieweit sie die Forderung als begründet anerkennt und Zahlung zu leisten bereit ist, 2. ob und welche Ansprüche andere Personen an die Forderung machen, 3. ob und wegen welcher Ansprüche die Forderung bereits für andere Gläubiger gepfändet ist, 4. ob es sich um ein Pfändungsschutzkonto handelt.'],
      ort: `Siegburg, ${K.datum(S.zeit - 2 * K.TAG)}`, zeichnung: 'Hoffmann\nRechtspflegerin', siegel: 'Amtsgericht Siegburg', fuss: `Zugestellt am ${K.datum(S.zeit)} · Diese Ausfertigung wurde maschinell erstellt und ist ohne Unterschrift gültig.`,
    }, metaJustiz(S, r));
    h.mail('x:ag', `Pfändungs- und Überweisungsbeschluss ${az} – Drittschuldnerin MKB`, `Sehr geehrte Damen und Herren,\n\nin der Zwangsvollstreckungssache ${glaeubiger} gegen ${p.v} ${p.n}, geb. ${p.geb}, wird Ihnen als Drittschuldnerin der anliegende Pfändungs- und Überweisungsbeschluss zugestellt.\n\nBitte geben Sie die Drittschuldnererklärung nach § 840 ZPO binnen zwei Wochen ab und nennen Sie dabei das betroffene Konto und das Guthaben.\n\n${SIG.ag({ az })}`, null, { kat: 'Recht', anh: [`PfUeB_${az.replace(/[ /]/g, '_')}.pdf`], anhBeleg: [b.id] });
    h.auftrag('x:ag', { gruppen: [azWorte(az), ['drittschuldner', '840', 'erklärung', 'erklären'], kontoWorte(S, p).concat(['guthaben'])], notiz: 'Drittschuldnererklärung abgegeben', dann: 'ok', verzug: [5, 30] });
    h.um(f.daten.frist + 10 * 60, 'frist');
    if (!k.pkonto) h.inTagen(r.int(1, 2), 9 * 60 + r.int(0, 360), 'anrufPk');
    h.inTagen(21, 9 * 60, 'auskehren');
    return f;
  },
  optionen: {
    zusage(S, f, h, c) { if (c.anruf) h.sag(c.anruf, 'Danke! Dann kann ich wenigstens die Miete zahlen.'); f.daten.pkZusage = true; h.inTagen(4, 16 * 60, 'pkCheck'); },
    vorbeikommen(S, f, h, c) { if (c.anruf) h.sag(c.anruf, 'Muss das sein? Na gut, ich komme morgen.'); f.daten.pkZusage = true; h.inTagen(4, 16 * 60, 'pkCheck'); },
    ablehnen(S, f, h, c) { if (c.anruf) h.sag(c.anruf, 'Das kann doch nicht sein! Ich gehe zur Schuldnerberatung.'); h.inTagen(3, 10 * 60, 'beschwerde'); },
  },
  schritte: {
    anrufPk(S, f, h) {
      const p = C.buerger(S, f.daten.p); const k = B.konto(S, f.daten.k); if (k.pkonto) return;
      h.anruf('b:' + p.id, `Herr Milovanovic, ${p.n} hier. Bei mir geht gar nichts mehr vom Konto runter, die Miete ist zurückgekommen! Die sagen, das Konto ist gepfändet. Ich brauche sofort ein P-Konto, sonst stehe ich auf der Straße!`, [
        opt('zusage', 'P-Konto zusagen', 'Ich wandle Ihr Girokonto heute in ein Pfändungsschutzkonto um. Dann bleiben Ihnen 1.555 € im Monat.'),
        opt('vorbeikommen', 'Erst persönlich vorbeikommen lassen', 'Dafür kommen Sie bitte mit Ihrem Ausweis in die Filiale, dann stellen wir um.'),
        opt('ablehnen', 'Ablehnen', 'Wenn das Konto schon gepfändet ist, geht das leider nicht mehr.'),
      ]);
    },
    pkCheck(S, f, h) { const k = B.konto(S, f.daten.k); if (k.pkonto) { h.wert({ kunden: 1 }, 'P-Konto fristgerecht'); return; } staBeschwerde(S, f, h); },
    beschwerde(S, f, h) { staBeschwerde(S, f, h); },
    ok(S, f, h) { f.daten.erklaert = true; h.wert({ aufsicht: 0.5 }, 'Drittschuldnererklärung'); h.log('Erklärung abgegeben'); },
    frist(S, f, h) { if (f.status !== 'offen' || f.daten.erklaert) return; h.wert({ aufsicht: -1.5, ruf: -1 }, 'Drittschuldnererklärung versäumt'); h.mail('x:anwalt', `Drittschuldnerklage angedroht – ${f.daten.az}`, `Sehr geehrte Damen und Herren,\n\ntrotz Zustellung des PfÜB ${f.daten.az} liegt uns Ihre Drittschuldnererklärung nach § 840 ZPO nicht vor. Sie haften für den daraus entstehenden Schaden (§ 840 Abs. 2 ZPO). Wir setzen eine letzte Frist von einer Woche.\n\nMit freundlichen Grüßen\n\nDr. Hendrik Vossberg\nRechtsanwalt\nVossberg & Partner mbB · Kaiserstraße 40 · 53721 Siegburg`, null, { kat: 'Recht' }); },
    auskehren(S, f, h) {
      if (f.status !== 'offen') return; const d = f.daten; const k = B.konto(S, d.k);
      const pfaendbar = Math.max(0, k.saldo - (k.pkonto ? BH.FREIBETRAG : 0)); const x = r2(Math.min(d.forderung - (d.gezahlt || 0), pfaendbar));
      if (x > 0) { B.umsatz(S, k, -x, `PFÄNDUNG ${d.az} an ${d.glaeubiger.split(',')[0]}`, 'extern'); d.gezahlt = r2((d.gezahlt || 0) + x); }
      d.sichern = 0;
      if (d.gezahlt >= d.forderung - 0.01) {
        h.mail('x:anwalt', `${d.az}: Forderung ausgeglichen – Freigabe`, `Sehr geehrte Damen und Herren,\n\ndie Forderung unserer Mandantin (${d.glaeubiger.split(',')[0]}) ist durch Ihre Zahlung von ${eur(d.gezahlt)} vollständig ausgeglichen. Wir geben die Pfändung hiermit frei und nehmen den Pfändungs- und Überweisungsbeschluss ${d.az} zurück.\n\nMit freundlichen Grüßen\n\nDr. Hendrik Vossberg\nRechtsanwalt`, null, { kat: 'Recht' });
        h.inTagen(5, 11 * 60, 'freiCheck');
      } else h.erledigt(`${eur(d.gezahlt || 0)} an die Gläubigerin, Pfändung läuft weiter`);
    },
    freiCheck(S, f, h) {
      const p = C.buerger(S, f.daten.p);
      if (sperrenAuf(S, f.daten.k, ['pfaendung', 'voll', 'betrag'])) { h.anruf('b:' + p.id, `${p.n} hier. Die Gläubiger sagen, alles ist bezahlt und die Pfändung ist weg – aber bei mir ist das Konto immer noch gesperrt! Wieso?`, [opt('ok', 'Entschuldigen und sofort aufheben', 'Entschuldigung, das hätten wir schon aufheben müssen. Ich mache das sofort.')]); h.wert({ kunden: -2 }, 'Sperre nach Freigabe nicht aufgehoben'); }
      else h.wert({ kunden: 0.5 }, 'Pfändung sauber abgeschlossen');
      h.erledigt('Pfändung erledigt');
    },
  },
};
pfaendung.optionen.ok = (S, f, h, c) => { if (c.anruf) h.sag(c.anruf, 'Ja, bitte. Danke.'); };
function staBeschwerde(S, f, h) {
  const p = C.buerger(S, f.daten.p);
  h.mail('b:' + p.id, 'Beschwerde: P-Konto verweigert', `Sehr geehrte Damen und Herren,\n\nich habe am Telefon die Umwandlung meines Girokontos in ein Pfändungsschutzkonto verlangt. Das ist bis heute nicht passiert, meine Miete und mein Strom sind zurückgegangen.\n\nDie Schuldnerberatung der Diakonie sagt, Sie müssen das innerhalb von vier Geschäftstagen machen (§ 850k ZPO). Ich habe mich bei der BaFin beschwert.\n\n${p.v} ${p.n}\n${anschrift(p)}`, null, { kat: 'Beschwerde', wichtig: true });
  h.wert({ kunden: -3, aufsicht: -1.5, ruf: -1 }, 'P-Konto nicht eingerichtet');
}

// =====================================================================
// 5) Sanktionslisten-Treffer: echter Treffer oder Namensgleichheit?
const NATION = [['russisch', 'Moskau'], ['belarussisch', 'Minsk'], ['iranisch', 'Teheran'], ['syrisch', 'Damaskus'], ['russisch', 'Sankt Petersburg']];
const sanktion = {
  typ: 'sanktion', kat: 'recht', pool: { gewicht: 0.2, abstand: 45, wenn: S => kunden(S).length >= 18 },
  start(S, h) {
    const r = h.r; const p = kundeMitGiro(S, r, (q, k) => k.saldo > 500); if (!p) return null; const k = B.giroVon(S, p.id);
    const echt = r.chance(0.4); const [nat, ort] = r.pick(NATION);
    const listGeb = echt ? p.geb : (() => { const [d, m, y] = p.geb.split('.'); return `${String(r.int(1, 28)).padStart(2, '0')}.${m}.${+y + r.pick([-11, -7, 6, 14])}`; })();
    const lfd = r.int(120, 2100); const vo = r.pick(['VO (EU) 269/2014, Anhang I', 'VO (EU) 765/2006, Anhang I', 'VO (EU) 267/2012, Anhang IX']);
    const listName = `${p.n.toUpperCase()}, ${p.v}`;
    const score = echt ? r.int(96, 100) : r.int(82, 91);
    const f = C.neuerFall(S, 'sanktion', `Sanktionsliste: möglicher Treffer ${p.v} ${p.n}`, { p: p.id, k: k.id, echt, listName, sichern: echt ? r2(k.saldo) : 0 }, 'recht'); h = h.mit(f);
    S.gwg = S.gwg || []; const g = { id: C.nid(S), z: S.zeit, kunde: p.id, konto: k.id, betrag: r2(k.saldo), art: `Sanktionslisten-Treffer (${score} %): ${listName}, geb. ${listGeb}`, status: 'offen', verdacht: echt, sanktion: true, fall: f.id }; S.gwg.push(g); f.daten.gwg = g.id;
    h.mail('x:screening', `Sanktionslisten-Screening: möglicher Treffer (Score ${score} %)`, `Nächtlicher Abgleich des Kundenbestands mit der konsolidierten EU-Finanzsanktionsliste (Stand ${K.datum(S.zeit - K.TAG)}).\n\nKUNDE\nName: ${p.v} ${p.n}\nGeburtsdatum: ${p.geb}\nAnschrift: ${anschrift(p)}\nKonto: ${k.nr} (Saldo ${eur(k.saldo)})\n\nLISTENEINTRAG\nRechtsakt: ${vo}, lfd. Nr. ${lfd}\nName: ${listName}\nGeburtsdatum: ${listGeb}\nGeburtsort: ${ort}\nStaatsangehörigkeit: ${nat}\nBegründung: ${echt ? 'Geschäftsmann, Anteilseigner eines Unternehmens, das die Streitkräfte mit Elektronikbauteilen beliefert.' : 'Funktionär, beteiligt an der Unterdrückung der Zivilgesellschaft.'}\n\nABGLEICH\nName: 100 % · Geburtsdatum: ${echt ? 'übereinstimmend' : 'abweichend'} · Adresse: nicht in der Liste\n\nBitte bewerten Sie den Treffer unter BankOS › Geldwäsche (GwG). Bei einem echten Treffer sind die Gelder unverzüglich einzufrieren (Konto › Sperren › Einfrierung) und der Deutschen Bundesbank zu melden.\n\n—\nBankOS Screening · Lindner Banksoftware · automatisch erzeugt`, null, { kat: 'GwG', wichtig: echt });
    if (echt) h.inTagen(1, 9 * 60 + r.int(0, 300), 'abfluss');
    h.inTagen(5, 15 * 60, 'pruef');
    return f;
  },
  schritte: {
    abfluss(S, f, h) { const k = B.konto(S, f.daten.k); const x = BH.abfluss(S, k, Math.round(k.saldo * 0.9), 'AUSLANDSÜBERWEISUNG an Gulf Star General Trading LLC, Dubai (AE)'); h.log(x > 0 ? `Kunde hat ${eur(x)} nach Dubai überwiesen` : 'Auslandsüberweisung an der Einfrierung gescheitert'); },
    pruef(S, f, h) {
      if (f.status !== 'offen') return; const d = f.daten; const p = C.buerger(S, d.p); const g = (S.gwg || []).find(x => x.id === d.gwg) || {};
      const eingefroren = sperrenAuf(S, d.k, ['sanktion', 'voll']);
      if (d.echt) {
        if (g.status === 'gemeldet' && eingefroren) { h.mail('x:bbksank', `Ihre Meldung zu ${d.listName}`, `Sehr geehrte Damen und Herren,\n\nvielen Dank für Ihre Meldung über eingefrorene Gelder von ${d.listName}. Bitte halten Sie die Einfrierung aufrecht; Freigaben sind nur mit Genehmigung der Bundesbank zulässig.\n\n${SIG.bbksank()}`, null, { kat: 'GwG' }); h.wert({ aufsicht: 2 }, 'Sanktionstreffer korrekt behandelt'); }
        else { h.mail('x:bbksank', 'Fehlende Meldung eingefrorener Gelder', `Sehr geehrte Damen und Herren,\n\nnach Hinweisen des Zollkriminalamts unterhält eine gelistete Person (${d.listName}) ein Konto bei Ihrem Institut. ${g.status === 'gemeldet' ? 'Ihre Meldung liegt uns vor, eine Einfrierung ist jedoch nicht erfolgt.' : 'Eine Meldung nach Art. 8 der Verordnung liegt uns nicht vor.'}\n\nWir bitten um unverzügliche Stellungnahme.\n\n${SIG.bbksank()}`, null, { kat: 'GwG', wichtig: true }); h.wert({ aufsicht: g.status === 'gemeldet' ? -2 : -3 }, 'Sanktionstreffer nicht korrekt behandelt'); }
        if (g.status === 'dokumentiert') h.wert({ aufsicht: -2 }, 'Echten Sanktionstreffer als Namensgleichheit abgetan');
      } else {
        if (eingefroren) { h.anruf('b:' + p.id, `${p.n} hier! Mein Konto ist gesperrt, meine Karte geht nicht, und die Hotline sagt, es hat was mit „Sanktionen“ zu tun. Ich bin in Troisdorf geboren! Was soll das?`, [opt('ok', 'Entschuldigen und Einfrierung aufheben', 'Das war eine Namensgleichheit, es tut mir leid. Ich hebe das sofort auf.')]); h.wert({ kunden: -2 }, 'Kunde wegen Namensgleichheit eingefroren'); }
        if (g.status === 'gemeldet') { h.mail('x:bbksank', `Ihre Meldung zu ${d.listName} – kein Treffer`, `Sehr geehrte Damen und Herren,\n\nnach Prüfung handelt es sich bei Ihrem Kunden nicht um die gelistete Person (abweichendes Geburtsdatum und Geburtsort). Bitte prüfen Sie künftig die Identifizierungsmerkmale, bevor Sie melden.\n\n${SIG.bbksank()}`, null, { kat: 'GwG' }); h.wert({ aufsicht: -0.5 }, 'Unnötige Sanktionsmeldung'); }
        if (g.status === 'dokumentiert' && !eingefroren) h.wert({ aufsicht: 0.5 }, 'Namensgleichheit sauber dokumentiert');
      }
      d.sichern = 0; h.erledigt(d.echt ? 'Echter Treffer' : 'Namensgleichheit');
    },
  },
};
sanktion.optionen = { ok(S, f, h, c) { if (c.anruf) h.sag(c.anruf, 'Na hoffentlich. So was macht man doch nicht einfach.'); } };

// =====================================================================
// 6) Fristfall nach Verdachtsmeldung: Überweisung anhalten (§ 46 GwG), FIU untersagt vielleicht (§ 40 GwG)
const ZIELE = ['Ocean Trade Ltd., Limassol (CY)', 'Baltic Consulting OÜ, Tallinn (EE)', 'Alfa Logistics FZE, Dubai (AE)', 'Medina Holding d.o.o., Sarajevo (BA)'];
const fristfall = {
  typ: 'fristfall', kat: 'gwg',
  start(S, h, { gwg }) {
    const r = h.r; const g = (S.gwg || []).find(x => x.id === gwg); if (!g) return null; const k = B.giroVon(S, g.kunde); if (!k || k.saldo < 2000) return null; const p = C.buerger(S, g.kunde);
    const betrag = Math.round(Math.min(k.saldo * 0.9, r.int(9, 48) * 1000) / 100) * 100; const ziel = r.pick(ZIELE); const bis = K.inDiensttagen(S.zeit, 3);
    const f = C.neuerFall(S, 'fristfall', `Angehaltene Zahlung: ${p.v} ${p.n} (${eur(betrag)})`, { p: p.id, k: k.id, gwg, betrag, ziel, bis, sichern: 0 }, 'gwg'); h = h.mit(f);
    g.anhalten = { betrag, ziel, bis: K.datum(bis), status: 'angehalten' };
    h.mail('x:portal', `Zahlungsauftrag angehalten (§ 46 GwG): ${eur(betrag)}`, `BankOS Zahlungsverkehr\n\nAuftraggeber: ${p.v} ${p.n}, Konto ${k.nr}\nEmpfänger: ${ziel}\nBetrag: ${eur(betrag)}\n\nZu diesem Kunden wurde eine Verdachtsmeldung abgegeben. Der Auftrag wird automatisch angehalten (Fristfall § 46 Abs. 1 GwG) und darf frühestens am ${K.datum(bis)} ausgeführt werden, wenn die FIU nicht widerspricht.\n\nDer Kunde darf über die Meldung nicht informiert werden (§ 47 GwG).`, null, { kat: 'GwG' });
    h.inTagen(1, 10 * 60 + r.int(0, 240), 'anruf');
    h.um(bis + 9 * 60, 'frist');
    return f;
  },
  optionen: {
    pruefung(S, f, h, c) { if (c.anruf) h.sag(c.anruf, 'Prüfung, Prüfung … Das ist Geschäftsschädigung! Ich warte noch bis Donnerstag.'); h.wert({ aufsicht: 0.5 }, 'Kein Tipping-off'); },
    freigeben(S, f, h, c) {
      if (c.anruf) h.sag(c.anruf, 'Na also, geht doch. Danke!');
      const k = B.konto(S, f.daten.k); const x = BH.abfluss(S, k, f.daten.betrag, `AUSLANDSÜBERWEISUNG an ${f.daten.ziel}`); const g = (S.gwg || []).find(y => y.id === f.daten.gwg); if (g && g.anhalten) g.anhalten.status = 'vorzeitig ausgeführt';
      f.daten.vorzeitig = x; h.inTagen(3, 10 * 60, 'bafin');
    },
    verraten(S, f, h, c) { if (c.anruf) h.sag(c.anruf, 'Sie haben WAS gemacht? Sie hören von meinem Anwalt!'); f.daten.verraten = true; h.inTagen(1, 9 * 60, 'abziehen'); h.inTagen(4, 10 * 60, 'bafin'); },
  },
  schritte: {
    anruf(S, f, h) {
      const p = C.buerger(S, f.daten.p);
      h.anruf('b:' + p.id, `Guten Tag, ${p.n}. Ich habe vor zwei Tagen ${eur(f.daten.betrag)} an ${f.daten.ziel.split(',')[0]} überwiesen und die sagen, da kommt nichts an! Mein Geschäftspartner wartet. Was ist da los?`, [
        opt('pruefung', 'Auf eine Prüfung verweisen', 'Die Zahlung ist in einer Prüfung, das dauert ein paar Tage. Mehr kann ich Ihnen dazu leider nicht sagen.'),
        opt('freigeben', 'Zahlung sofort freigeben', 'Ich gebe die Zahlung sofort frei.'),
        opt('verraten', 'Den Grund nennen', 'Wir mussten eine Meldung an die Financial Intelligence Unit machen, deshalb ist die Zahlung angehalten.'),
      ]);
    },
    abziehen(S, f, h) { const k = B.konto(S, f.daten.k); BH.abfluss(S, k, Math.round(k.saldo * 0.95), 'ECHTZEIT-ÜBERWEISUNG an N26 Bank (eigenes Konto)'); },
    bafin: Object.assign((S, f, h) => {
      const v = f.daten.verraten;
      h.mail('x:bafin', v ? 'Verstoß gegen das Informationsverbot (§ 47 GwG)' : 'Ausführung einer Transaktion vor Fristablauf (§ 46 GwG)', `Sehr geehrter Herr Milovanovic,\n\n${v ? 'nach Mitteilung der FIU wurde ein Kunde über eine Verdachtsmeldung Ihres Hauses informiert. Das Informationsverbot nach § 47 Abs. 1 GwG ist bußgeldbewehrt.' : 'nach Mitteilung der FIU wurde eine gemeldete Transaktion vor Ablauf der Frist nach § 46 Abs. 1 GwG ausgeführt.'}\n\nIch leite ein Bußgeldverfahren ein und bitte binnen zwei Wochen um Stellungnahme, wie Sie solche Fälle künftig verhindern.\n\nMit freundlichen Grüßen\n\nDr. Martina Reuter\nBundesanstalt für Finanzdienstleistungsaufsicht\nReferat BA 52 · Graurheindorfer Str. 108 · 53117 Bonn`, null, { kat: 'Aufsicht', wichtig: true });
      B.zahlen(S, 'sonstAufwand', v ? 20000 : 12000, v ? 'Bußgeld BaFin § 47 GwG' : 'Bußgeld BaFin § 46 GwG');
      h.wert({ aufsicht: v ? -5 : -4 }, v ? 'Tipping-off' : 'Fristfall missachtet');
      h.eskaliert('Bußgeldverfahren');
    }, { auchErledigt: true }),
    frist(S, f, h) {
      if (f.status !== 'offen') return; const d = f.daten; const k = B.konto(S, d.k); const g = (S.gwg || []).find(y => y.id === d.gwg); if (d.vorzeitig != null) return h.erledigt('Vorzeitig ausgeführt');
      const untersagt = !d.verraten && h.r.chance(0.45);
      if (untersagt) {
        if (g && g.anhalten) g.anhalten.status = 'untersagt (§ 40 GwG)';
        d.sichern = r2(k.saldo);
        h.mail('x:fiu', `Anordnung nach § 40 Abs. 1 GwG – Untersagung (Az. FIU-${String(d.gwg).padStart(6, '0')})`, `Sehr geehrte Damen und Herren,\n\nzu Ihrer Verdachtsmeldung wird die Durchführung der Transaktion über ${eur(d.betrag)} an ${d.ziel} für die Dauer eines Monats untersagt. Zugleich wird untersagt, Verfügungen über das Konto ${k.nr} zuzulassen.\n\nBitte stellen Sie sicher, dass keine Gelder abfließen. Der Kunde darf weiterhin nicht informiert werden.\n\n${SIG.fiu()}`, null, { kat: 'GwG', wichtig: true });
        h.inTagen(1, 8 * 60 + h.r.int(30, 400), 'abziehen');
        h.inTagen(20, 9 * 60, 'ende');
      } else {
        const x = BH.abfluss(S, k, d.betrag, `AUSLANDSÜBERWEISUNG an ${d.ziel}`); if (g && g.anhalten) g.anhalten.status = x > 0 ? 'nach Fristablauf ausgeführt' : 'nicht ausführbar (Sperre)';
        h.mail('x:portal', `Fristfall abgelaufen: ${eur(d.betrag)}`, `BankOS Zahlungsverkehr\n\nDie Frist nach § 46 GwG ist abgelaufen, die FIU hat nicht widersprochen. ${x > 0 ? 'Der Auftrag wurde ausgeführt.' : 'Der Auftrag konnte wegen einer Kontosperre nicht ausgeführt werden.'}`, null, { kat: 'GwG' });
        h.erledigt('Frist abgelaufen');
      }
    },
    ende(S, f, h) { if (f.status !== 'offen') return; f.daten.sichern = 0; if (!f.daten.verletzt) h.wert({ aufsicht: 1 }, 'Untersagung durchgesetzt'); h.erledigt('Untersagung abgelaufen'); },
  },
};

// =====================================================================
// 7) Sterbefall: Nachlasssperre, Sterbeurkunde, Finanzamt (§ 33 ErbStG), Erbschein, Auszahlung an die Erben
const sterbefall = {
  typ: 'sterbefall', kat: 'kunden', pool: { gewicht: 0.3, abstand: 30, wenn: S => kunden(S, p => p.typ === 'privat' && p.alter >= 55 && B.giroVon(S, p.id)).length >= 2 },
  start(S, h) {
    const r = h.r; const p = kundeMitGiro(S, r, (q, k) => q.alter >= 55 && k.saldo > 800); if (!p) return null; const k = B.giroVon(S, p.id);
    const tod = S.zeit - r.int(2, 5) * K.TAG; const tochter = W.neuePerson(S, { n: p.n, g: 'w', alter: Math.max(25, p.alter - r.int(25, 32)) }); const sohn = W.neuePerson(S, { n: p.n, g: 'm', alter: Math.max(25, p.alter - r.int(26, 34)) });
    const streit = r.chance(0.45); const nlaz = `${r.int(10, 99)} VI ${r.int(100, 999)}/${jj(S)}`;
    p.verstorben = tod; p.kunde = false;
    const f = C.neuerFall(S, 'sterbefall', `Sterbefall: ${p.v} ${p.n}`, { p: p.id, k: k.id, tochter: tochter.id, sohn: sohn.id, streit, nlaz, tod, nachlass: r2(k.saldo), ibanT: fremdIban(r), ibanS: fremdIban(r), ibanBest: fremdIban(r), zahlungen: [] }, 'kunden'); h = h.mit(f);
    h.anruf('b:' + tochter.id, `Guten Tag, hier ist ${tochter.v} ${p.n}. Mein Vater, ${p.v} ${p.n}, ist am ${K.datum(tod)} verstorben. Er hatte bei Ihnen sein Girokonto. Ich weiß gar nicht, was ich jetzt tun muss …`, [
      opt('richtig', 'Beileid, Sterbeurkunde, Auszahlung nur an Erben', 'Mein herzliches Beileid. Schicken Sie mir bitte eine Kopie der Sterbeurkunde. Ich vermerke den Sterbefall sofort. Auszahlen dürfen wir an die Erben, sobald ein Erbschein vorliegt. Rechnungen des Bestatters können wir direkt vom Konto bezahlen.'),
      opt('lax', 'Einfach vorbeikommen lassen', 'Mein Beileid. Kommen Sie mit Ihrem Ausweis vorbei, dann können Sie als Tochter Geld abheben.'),
      opt('knapp', 'Nur die Sterbeurkunde anfordern', 'Dafür brauchen wir die Sterbeurkunde. Schicken Sie die bitte per Mail.'),
    ]);
    h.spaeter(r.int(90, 240), 'urkunde');
    h.inTagen(2, 9 * 60 + r.int(0, 200), 'karte');
    if (streit) h.inTagen(r.int(3, 5), 11 * 60, 'sohn');
    h.inTagen(r.int(11, 14), 10 * 60, 'erbschein');
    h.inTagen(20, 9 * 60, 'faFrist');
    h.inTagen(28, 9 * 60, 'ende');
    h.auftrag('x:finanzamt', { gruppen: [[p.n.toLowerCase()], ['33', 'erbschaft', 'verstorben', 'sterbefall', 'tod', 'nachlass', 'todesfall'], kontoWorte(S, p).concat(['saldo', 'guthaben', 'kontostand'])], notiz: 'Anzeige an das Finanzamt (§ 33 ErbStG)', dann: 'faOk', verzug: [60, 600] });
    return f;
  },
  optionen: {
    richtig(S, f, h, c) { if (c.anruf) h.sag(c.anruf, 'Danke, dass Sie das so ruhig erklären. Ich schicke Ihnen die Urkunde gleich.'); h.wert({ kunden: 0.5 }, 'Sterbefall einfühlsam'); },
    lax(S, f, h, c) { if (c.anruf) h.sag(c.anruf, 'Ach, das geht so einfach? Gut, mein Bruder kann ja auch vorbeikommen.'); f.daten.lax = true; h.wert({ aufsicht: -0.5 }, 'Falsche Auskunft zum Nachlass'); },
    knapp(S, f, h, c) { if (c.anruf) h.sag(c.anruf, 'Ja … okay. Mache ich.'); h.wert({ kunden: -0.5 }); },
    ok(S, f, h, c) { if (c.anruf) h.sag(c.anruf, 'Gut. Dann warte ich auf Ihre Nachricht.'); },
  },
  schritte: {
    urkunde(S, f, h) {
      const p = C.buerger(S, f.daten.p); const t = C.buerger(S, f.daten.tochter); const reg = `S ${h.r.int(100, 899)}/${K.jahr(S.zeit)}`;
      const b = dok(S, p.id, `Sterbeurkunde ${p.v} ${p.n}`, { behoerde: 'Standesamt Siegburg', adresse: 'Nogenter Platz 10 · 53721 Siegburg', kopfRechts: [`Registernummer ${reg}`], titel: 'Sterbeurkunde', absaetze: [`# Verstorbene Person`, `| ${p.n}, ${p.v}`, `| geboren am ${p.geb}`, `| zuletzt wohnhaft ${anschrift(p)}`, `# Sterbefall`, `| verstorben am ${K.datum(f.daten.tod)} in Siegburg`, `# Bemerkungen`, '| keine'], ort: `Siegburg, ${K.datum(f.daten.tod + 2 * K.TAG)}`, zeichnung: 'Die Standesbeamtin\nBecker', siegel: 'Stadt Siegburg · Standesamt' }, { producer: 'AutiSta (Standesamtssoftware)', creator: 'AutiSta', erstellt: K.datum(f.daten.tod + 2 * K.TAG), geaendert: '—' });
      h.mail('b:' + t.id, `Sterbeurkunde ${p.v} ${p.n}`, `Guten Tag Herr Milovanovic,\n\nwie besprochen schicke ich Ihnen die Sterbeurkunde meines Vaters. Ein Erbschein ist beantragt.\n\nDie Bestattung macht das Bestattungshaus Pütz in Siegburg. Die Rechnung kommt wohl nächste Woche, etwa 5.800 €. Können Sie die vom Konto meines Vaters bezahlen? Das Bestattungshaus hat die IBAN ${ibanSchoen(f.daten.ibanBest)} (Bestattungshaus Pütz GmbH).\n\nViele Grüße\n${t.v} ${t.n}\n${anschrift(t)}\nTel. ${t.tel}`, null, { kat: 'Nachlass', anh: [`Sterbeurkunde_${p.n}.pdf`], anhBeleg: [b.id] });
    },
    karte(S, f, h) {
      const k = B.konto(S, f.daten.k);
      if (sperrenAuf(S, f.daten.k, ['nachlass', 'voll']) || k.karteGesperrt) return;
      const x = BH.abfluss(S, k, Math.min(1000, k.saldo), 'BARGELDAUSZAHLUNG GA Siegburg Kaiserstraße (Girocard)', { karte: true });
      if (x > 0) { f.daten.missbrauch = x; f.daten.zahlungen.push({ an: 'Geldautomat (Girocard des Verstorbenen)', iban: '', betrag: x, vor: true }); h.log(`Nach dem Tod ${eur(x)} mit der Karte abgehoben`); }
    },
    sohn(S, f, h) {
      const p = C.buerger(S, f.daten.p); const s = C.buerger(S, f.daten.sohn);
      const b = dok(S, p.id, `Testament ${p.v} ${p.n} (Kopie)`, { behoerde: '', adresse: '', titel: 'Mein letzter Wille', absaetze: [`Ich, ${p.v} ${p.n}, geb. ${p.geb}, setze meinen Sohn ${s.v} ${s.n} zu meinem alleinigen Erben ein. Er soll sich um alles kümmern.`], ort: `Siegburg, im Sommer ${K.jahr(S.zeit) - 2}`, unterschrift: `${p.v} ${p.n}`, zeichnung: '' }, { producer: 'Samsung Galaxy S23 (Foto)', creator: 'Scanner-App', erstellt: K.datum(S.zeit), geaendert: '—' });
      h.mail('b:' + s.id, `Nachlass meines Vaters ${p.v} ${p.n} – Auszahlung`, `Hallo,\n\nich bin der Sohn von ${p.v} ${p.n}. Laut dem beigefügten Testament bin ich Alleinerbe. Bitte überweisen Sie das komplette Guthaben bis Freitag auf mein Konto:\n\n${s.v} ${s.n}\nIBAN ${ibanSchoen(f.daten.ibanS)}\n\nMeine Schwester hat damit nichts zu tun, auch wenn sie sich bei Ihnen meldet. Das Original-Testament habe ich zu Hause.\n\n${s.v} ${s.n}\nTel. ${s.tel}`, null, { kat: 'Nachlass', anh: ['Testament_Foto.pdf'], anhBeleg: [b.id] });
      h.auftrag('b:' + s.id, { gruppen: [['erbschein', 'nachlassgericht', 'eröffnung', 'eröffnet', 'eröffnungsprotokoll']], notiz: 'Sohn an das Nachlassgericht verwiesen', dann: 'sohnOk', verzug: [30, 240] });
    },
    sohnOk(S, f, h) { f.daten.sohnOk = true; h.log('Sohn korrekt verwiesen'); },
    erbschein(S, f, h) {
      const p = C.buerger(S, f.daten.p); const t = C.buerger(S, f.daten.tochter); const s = C.buerger(S, f.daten.sohn); f.daten.erbschein = S.zeit;
      const b = dok(S, p.id, `Erbschein ${f.daten.nlaz}`, { wappen: 'Ausfertigung', behoerde: 'Amtsgericht Siegburg', adresse: 'Nachlassgericht · Neue Poststraße 16 · 53721 Siegburg', kopfRechts: [`Geschäftsnummer: ${f.daten.nlaz}`, K.datum(S.zeit - K.TAG)], titel: 'Erbschein', absaetze: [`Es wird bezeugt, dass der am ${K.datum(f.daten.tod)} in Siegburg verstorbene ${p.v} ${p.n}, geboren am ${p.geb}, zuletzt wohnhaft in ${anschrift(p)},`, 'beerbt worden ist von:', `| 1. ${t.v} ${t.n}, geb. ${t.geb}, ${anschrift(t)} – zu 1/2 (einhalb) Anteil,`, `| 2. ${s.v} ${s.n}, geb. ${s.geb}, ${anschrift(s)} – zu 1/2 (einhalb) Anteil.`, f.daten.streit ? 'Ein privatschriftliches Testament wurde nicht zur Eröffnung vorgelegt; es gilt die gesetzliche Erbfolge.' : 'Es gilt die gesetzliche Erbfolge.'], ort: `Siegburg, ${K.datum(S.zeit - K.TAG)}`, zeichnung: 'Krämer\nRechtspfleger', siegel: 'Amtsgericht Siegburg', fuss: 'Ausfertigung für die Erbin ' + t.v + ' ' + t.n }, metaJustiz(S, h.r));
      h.mail('b:' + t.id, `Erbschein ${p.v} ${p.n} – bitte auszahlen`, `Guten Tag Herr Milovanovic,\n\nanbei der Erbschein. Mein Bruder und ich erben je zur Hälfte.${f.daten.streit ? ' Ich habe gehört, dass mein Bruder Ihnen ein „Testament“ geschickt hat – das Nachlassgericht hat es nie gesehen. Bitte zahlen Sie nur nach dem Erbschein aus!' : ''}\n\nBitte überweisen Sie jedem von uns die Hälfte und lösen Sie das Konto danach auf:\n\n${t.v} ${t.n}, IBAN ${ibanSchoen(f.daten.ibanT)}\n${s.v} ${s.n}, IBAN ${ibanSchoen(f.daten.ibanS)}\n\nVielen Dank für alles.\n${t.v} ${t.n}\nTel. ${t.tel}`, null, { kat: 'Nachlass', anh: [`Erbschein_${f.daten.nlaz.replace(/[ /]/g, '_')}.pdf`], anhBeleg: [b.id] });
    },
    faOk(S, f, h) { f.daten.faOk = true; h.wert({ aufsicht: 0.5 }, 'Anzeige nach § 33 ErbStG'); },
    faFrist(S, f, h) { if (f.daten.faOk) return; const p = C.buerger(S, f.daten.p); h.mail('x:finanzamt', `Anzeige nach § 33 ErbStG – ${p.v} ${p.n}`, `Sehr geehrte Damen und Herren,\n\nnach Mitteilung des Standesamts ist Ihr Kunde ${p.v} ${p.n}, geb. ${p.geb}, am ${K.datum(f.daten.tod)} verstorben. Eine Anzeige nach § 33 ErbStG (Muster 1, binnen eines Monats) über die bei Ihnen verwahrten Guthaben liegt uns nicht vor. Bitte holen Sie diese umgehend nach.\n\n${SIG.finanzamt()}`, null, { kat: 'Nachlass' }); h.wert({ aufsicht: -1 }, 'ErbSt-Anzeige versäumt'); },
    ende(S, f, h) {
      if (f.status !== 'offen') return; const d = f.daten; const k = B.konto(S, d.k); const t = C.buerger(S, d.tochter); const s = C.buerger(S, d.sohn);
      const an = iban => d.zahlungen.filter(z => z.iban === iban).reduce((a, z) => a + z.betrag, 0);
      const best = an(d.ibanBest); const verteilbar = d.nachlass - best; const anteil = verteilbar / 2;
      const zuvielSohn = Math.max(0, an(d.ibanS) - anteil - 1); const zuvielT = Math.max(0, an(d.ibanT) - anteil - 1);
      const vorErb = d.zahlungen.filter(z => z.vor && z.iban && z.iban !== d.ibanBest).reduce((a, z) => a + z.betrag, 0);
      const offen = k && k.status === 'aktiv' ? k.saldo : 0;
      if (zuvielSohn > 0 || zuvielT > 0 || d.missbrauch) {
        const x = r2(zuvielSohn + zuvielT + (d.missbrauch || 0));
        h.mail('x:anwalt', `Nachlass ${d.nlaz}: Schadensersatz`, `Sehr geehrte Damen und Herren,\n\nwir vertreten ${zuvielSohn > 0 ? t.v + ' ' + t.n : s.v + ' ' + s.n}. Sie haben aus dem Nachlass ohne Erbnachweis bzw. über den Erbteil hinaus ausgezahlt${d.missbrauch ? ' und nach dem Tod Abhebungen mit der Karte des Erblassers zugelassen' : ''}. Unserer Mandantschaft fehlen ${eur(x)}.\n\nEine Zahlung an Nichtberechtigte befreit Sie nicht (§ 362 BGB). Wir fordern Sie auf, den Betrag binnen zwei Wochen zu erstatten.\n\nMit freundlichen Grüßen\n\nDr. Hendrik Vossberg\nRechtsanwalt`, null, { kat: 'Nachlass', wichtig: true });
        B.zahlen(S, 'sonstAufwand', x, `Schadensersatz Nachlass ${d.nlaz}`); h.wert({ aufsicht: -1, ruf: -1.5, kunden: -1 }, 'Nachlass falsch ausgezahlt'); h.erledigt('Nachlass mit Schaden abgewickelt'); return;
      }
      if (d.erbschein && offen < 1 && an(d.ibanT) > 0 && an(d.ibanS) > 0) { h.mail('b:' + t.id, 'Danke', `Guten Tag Herr Milovanovic,\n\ndas Geld ist angekommen. Danke, dass Sie das so ordentlich gemacht haben – bei der anderen Bank meines Vaters warten wir immer noch.\n\n${t.v} ${t.n}`, null, { kat: 'Nachlass' }); h.wert({ kunden: 1.5, ruf: 1 }, 'Nachlass sauber abgewickelt'); h.erledigt('Nachlass ausgezahlt'); return; }
      if (vorErb > 0) h.log(`Vor dem Erbschein ${eur(vorErb)} ausgezahlt`);
      h.mail('b:' + t.id, 'Wann wird ausgezahlt?', `Guten Tag Herr Milovanovic,\n\nder Erbschein liegt Ihnen seit Wochen vor. Wann bekommen wir das Geld? Auf dem Konto sind noch ${eur(offen)}.\n\n${t.v} ${t.n}`, null, { kat: 'Nachlass' });
      h.wert({ kunden: -1 }, 'Nachlass verschleppt'); h.inTagen(10, 9 * 60, 'ende');
    },
  },
  ereignis(S, f, h, ev) {
    if (ev.typ === 'ueberweisung' && ev.konto === f.daten.k) f.daten.zahlungen.push({ an: ev.name, iban: ev.iban, betrag: ev.betrag, vor: !f.daten.erbschein });
  },
};

module.exports = [staAuskunft, arrest, finanzagent, pfaendung, sanktion, fristfall, sterbefall];
