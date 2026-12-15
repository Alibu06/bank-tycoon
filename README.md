# Bank-Tycoon – MKB Milovanovic Kreditbank

Januar 2026: Du bist **Aleksandar Milovanovic**, Gründer und einziger Vorstand der **Milovanovic Kreditbank AG** in der Kaiserstraße 12 in Siegburg. 1,0 Mio € Eigenkapital, eine kleine Filiale, kein Personal. Ziel: aus der Ein-Mann-Bank einen Weltkonzern machen.

Das Spiel läuft lokal auf deinem PC im Browser. Ein kleiner Spielserver (Node.js) rechnet die Bank. Die Oberfläche sieht aus wie ein Windows-11-Desktop mit den Programmen, die eine Bank wirklich benutzt:

- **Beratungsplatz**: Kundinnen und Kunden kommen in die Filiale. Du erfährst nur, wonach du fragst. Ausweis, Gehaltsabrechnungen, Kontoauszüge, BWA landen als Belege in BankOS.
- **BankOS** (Kernbank im MKB-Look): Kunden anlegen (Legitimation), Konten eröffnen, Kasse, Kreditakte mit SCHUFA, Haushaltsrechnung, Rating und Votum, Mahnwesen, Treasury (Bundesbank, Anleihen, Refinanzierung), Meldewesen, Eigenbetrieb (Eingangsrechnungen), Produkte und Konditionen.
- **Acrobat**: Belege ansehen, Dokumenteigenschaften prüfen. Fälschungen verraten sich nur, wenn man genau hinsieht.
- **Edge**: Bundesbank ExtraNet (Meldungen selbst einreichen), BaFin MVP-Portal, Handelsregister, Zinsvergleich.
- **Outlook, Teams, Word, Excel** wie im echten Büro.

Bilanz, Zinsen, Kapitalquote (12 %), LCR, Großkreditgrenze und Mindestreserve werden wirklich gerechnet. Die Aufsicht vergleicht deine Meldungen mit deinen Zahlen. Die KI (optional, lokal über Ollama) formuliert nur Sprache. Was passiert, entscheidet die Simulation.

## Installation (Windows)

1. **Node.js** (LTS) installieren: https://nodejs.org
2. Dieses Repository einmal herunterladen und entpacken, z. B. nach `C:\Spiele\BankTycoon`.
3. **`Spiel starten.cmd`** doppelklicken. Der Browser öffnet sich mit `http://localhost:4630`.
4. Updates danach nur noch über den **Update-Knopf im Spiel** (Startmenü › Update).

Optional: [Ollama](https://ollama.com) installieren und `ollama pull qwen2.5:7b`, dann antworten die Figuren frei.

## Für Entwickler

`npm test` startet die Tests (Simulation, Bilanzidentität, Testroboter über ein Spieljahr).

Aufbau: `sim/` Simulation (Bank-Kern, Markt, Filiale, Belege, Kredit, Aufsicht, Eigenbetrieb, Personal, Ausbau, Fälle in `sim/faelle/`), `server/` Spielserver, KI und Updater, `web/` Oberfläche.
