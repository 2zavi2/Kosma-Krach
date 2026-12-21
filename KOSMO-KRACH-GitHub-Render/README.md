# 🚀 KOSMO KRACH

**3D-Weltraum-Sandbox für Solo-Spieler und Crews bis 10 Spieler** – mit lustigen Astronauten, Jetpack, Waffenwand, einem Trailmakers-inspirierten Builder für Raumschiffe **und** Fahrzeuge, acht bereisbaren Planeten, Missionen, Weltraumschlachten gegen Lord Krawalls Flotte, Teleport und Crew-Chat. **Allein spielbar** (angepasste Gegner, Pause in Menüs) oder gemeinsam mit Freunden – und das HUD lässt sich per `F2` auf das Nötigste reduzieren.

Alles läuft in einer einzigen Node.js-App: Express liefert das gebaute Frontend aus, Socket.IO übernimmt Multiplayer, Chat und Gegner-Sync. Damit ist das Projekt direkt auf **GitHub + Render** deploybar.

---

## ✨ Features

- **3D-Weltraum-Sandbox** mit Three.js (Bloom, Schatten, Nebel, Wolken, Sternenhimmel, detaillierte Basen und Planeten)
- **Bis zu 10 Spieler** in einem gemeinsamen Server-Raum (Socket.IO, serverseitige Spielerzustände)
- **🧑‍🚀 Solo-Modus**: „Solo spielen“ passt Gegner-HP und Gegner-Schaden an einen Spieler an (1 Spieler = 62 %, 2 = 70 %, 3 = 78 %, 4 = 86 %, 5 = 94 %, ab 6 = 100 %) und skaliert auch Angriffs-Cooldowns und Gegner-Respawn; öffnest du allein ein Menü oder die Pause, friert die Welt ein (Solo-Pause), solange alle Spieler pausiert sind (allein: du), und niemand wird beschossen
- **🖥️ Kompaktes, ausblendbares HUD**: Fokus-Modus (`F2` oder Fokus-Knopf im Dock) blendet Profil, Missionen, Chat, Kompass und Env-Hinweise aus; Chat- und Missions-Panel lassen sich per Dreieck einklappen; alle Menüs sind kleiner und schließen per Klick auf den Rand
- **Zum Lachen lustige Charaktere**: riesige Googly-Augen mit Derp-Zittern, Schnurrbärte, Buck Teeth, animierte Zunge, Pömpel-Helm, Kronkorken-Krone & Co., Watschelgang, Emotes (`G`), individuelle Crew-Farben – auch in der **Third-Person-Ansicht** (`V`)
- **Werkstatt & Hangar**: 4 freischaltbare Preset-Schiffe (Käfer-1, Manta-X, Phantom-7, Nova-Titan) + eigenes Schiff
- **Schiffs- & Fahrzeug-Builder** im Trailmakers-Stil:
  - **20 Blocktypen**: Cockpit, Rumpfblock, Panzerplatte, Tragfläche, Stabilisator, Ionen-Düse, Turbo-Düse, Laser-Kanone, Energiekern, Schildgenerator, Stahl-Rahmen, Panorama-Kanzel, Delta-Flügel, Donner-Kanone, Raketen-Werfer, Allrad-Reifen, Schwebetriebwerk, Hochenergie-Akku, Reparatur-Droide, Neon-Leuchtstreifen – in 7 Kategorien (Basis, Struktur, Aero, Antrieb, Waffe, Fahrzeug, Spezial)
  - Umschalter **🚀 Raumschiff / 🛞 Fahrzeug** direkt im Builder (mit Standard-Rover „Wüstenfloh“)
  - **Schnellstart für Faule**: 1 fertiges Raumschiff **„Komet-1“** (4 Laser-Kanonen, 2 Donner-Kanonen, 2 Raketen-Werfer, 4 Schild-Generatoren, Reparatur-Droide, 2 Düsen + Akku) und 1 fertiger Rover **„Wüstenfloh“** (4 Allrad-Reifen, Akku, Schwebetriebwerk, Neon) – per Klick in den Builder laden oder mit **⚡ Spawnen** sofort auf Pad 01 bzw. neben dem Landeplatz spawnen
  - Blöcke rasten nur auf festen Rasterplätzen ein (bis 64 Bauteile, x/z ±8, y −3…5)
  - Linksklick setzen · Rechtsklick entfernen · `R` drehen · `Strg+Z` zurück · 7 Lackierungen
  - Live-Statistik (Hülle, Tempo, Wendigkeit, Feuerkraft, Schub, Masse, Schaden, **Schild %**, **Reparatur/s**, **Boostkapazität**, Räder, Grip, Beschleunigung) und Gültigkeitsprüfung
  - Speichern setzt das eigene Schiff als aktives Gefährt bzw. baut das Fahrzeug neben dem Landeplatz auf
- **Fahrzeuge (Rover)**: mit `F` ein-/aussteigen, `W`/`S` Gas & Bremse, `A`/`D` lenken, `Leertaste` Handbremse, `Shift` Boost; Terrain-Neigung, drehende Räder, Staubfahnen, Hüllenschaden durch Lava, Reparatur-Droide repariert nach 4 s Ruhe; Schweißbrenner repariert Rover und Schiff
- **Waffenwand & Arsenal** in der Hauptbasis (`E` an der Wand oder `X`): 7 Waffen mit 3D-Modellen, Statistiken und Fundorten; **max. 5 Waffen im Inventar**, Plätze `1`–`5` bzw. `Q` wechseln, Einbauen/Entfernen direkt an der Wand
- **8 Welten + Hauptbasis** mit eigener Atmosphäre, Schwerkraft, Luftdruck, Temperatur, Optik und Physik
- **Freier Weltraum-Flug ohne Sektorgrenze:** Mit dem Schiff über 96 m Höhe steigen **oder** seitlich über den Planetenrand hinausfliegen (Basis 108 m, Planeten 124 m ab Mitte) → Abflug ins All. Dort schweben alle 8 Himmelskörper (inkl. Aurora-Station) als echte Planeten im Raum. Einfach hinfliegen, bis **`[F]` Landen** erscheint, und landen. Im All gilt Schwerelosigkeit mit Drift-Gefühl, `[Leertaste]`/`[C]` steuern die Höhe, `[Shift]` zündet den Nachbrenner. Wer ganz weit hinausfliegt (2400 m ab Sektormitte), taucht auf der Gegenseite wieder im Sektor auf (Sektor-Rundflug) – eine Wand oder Grenze gibt es nicht.
- **Weltraum-Optik:** Tiefschwarzes All mit ~5400 Sternen, langsam rotierendem Milchstraßen-Band und echter Sonne; jeder der 7 Planeten hat einen eigenen prozeduralen Oberflächen-Shader (Lava-Ergüsse auf Ignis, Ozeane und Wolken auf Thalassa, Dschungel mit Biolicht auf Lumen, Eis mit Bruchlinien und Polarlicht auf Cryon, Kristalladern auf Nyx, Obsidian mit Magentaadern auf Morvex, Dünen auf Ferro), dazu eigene Wolken-/Auroraschalen, Atmosphären-Rand in eigener Farbe/Dicke, Leuchthof, fein gebänderte Ringe und hochauflösende Namensschilder. 4×-MSAA und auflösungsunabhängige Shader halten die Planeten auch aus der Entfernung scharf und flimmerfrei.
- **Sternenkarte** (`M`): alle 8 Welten auf einen Blick ohne Scrollen – Reise im Raumschiff, **Teleport** auf jede Welt von überall (außer im Tod) mit Materie-Warp
- **Missionen** auf jeder Welt (Sammeln, Leuchtfeuer/Kühlventile/Frostsonden/Schrottkristalle aktivieren, Piraten abschießen, Boss besiegen)
- **Gegner & Boss**: Piraten, Wachdrohnen und Lord Krawalls Flaggschiff (1400 HP) – Gegner greifen jetzt auch **Schiffe und Rover** mit Laserbeschuss an (Schild fängt prozentual ab, Notfall-Reparatur auf 30 %)
- **Waffen & Werkzeuge**: Plasma-Puste, Donnerbüchse, Nadel-Sturm, Schweißbrenner (heilt Crew, Schiff & Rover), Grav-Hammer, Donnerlanze, Gefrierstrahl
- **PvP & Kooperation**: Schaden an anderen Spielern ist möglich (kurzer Basisschild nach dem Spawn), gemeinsames Spielen steht im Vordergrund
- **Tod & Respawn**: 2 Sekunden nach dem Tod landest du wieder in der Aurora-Hauptbasis, dein Schiff steht auf Pad 01
- **Jetpack**, Sprint, Zielen (Rechtsklick), Emotes
- **HUD**:
  - unten links: realistische Geschwindigkeit in **m/s**, Modus sowie **Weltall / Sektor**
  - unten rechts: **Gravitation (G)**, **Luftdruck (atm)**, **Atmosphäre** (atembar / Helm aktiv) und Temperatur der aktuellen Welt
  - Vitalwerte je Modus: zu Fuß Jetpack, im Schiff Schildhülle/Boost, im Fahrzeug Fahrzeughülle/Boost inkl. Schild- und Reparaturanzeige
- **Multiplayer-Chat** mit Crew-Funk (`Enter`), Systemmeldungen (Missionen, Reisen, Abschüsse) und Online-Zähler
- **Sound** komplett zur Laufzeit erzeugt (WebAudio): Waffen, Jetpack, Ambient je Welt, Warp, Missionen, Emotes (`T` schaltet stumm)
- **Serverprüfung:** Treffer, Heilung, Gegnerschaden und Reisen werden serverseitig auf Welt, Reichweite, Schutzzeit und Lebendigkeit geprüft; auch Blocktypen und Rover-Baupläne werden beim Sync validiert
- **Spielstände nach Spielernamen**: Der Fortschritt (Credits, Arsenal mit max. 5 Waffen, Schiffe, Schiffs- und Fahrzeug-Bauplan, Missionen, Statistiken, entdeckte Welten) wird unter dem eingegebenen Namen auf dem Server gespeichert und beim nächsten Beitritt mit demselben Namen geladen – auch auf einem anderen Gerät. Zusätzlich liegt eine lokale Kopie im Browser (`localStorage`, Schlüssel `kosmo-krach-save-v1`).

### 🌍 Die Welten

| Welt | Typ | Gravitation | Luftdruck | Atmosphäre | Temperatur | Besonderheiten |
|---|---|---|---|---|---|---|
| **Aurora-Hauptbasis** | Orbitalstation | 1,00 G | 1,00 atm | Atembar · Atmosphärenkuppel (N₂/O₂) | +21 °C | Erdphysik, Bauwerkstatt, Hangar, Pads, Waffenwand, Schilde |
| **Lumen-9** | Dschungelwelt | 0,72 G | 1,35 atm | Atembar · Dichter Smaragdnebel | +24 °C | Riesige Leuchtpilze, sanfte Sprünge, dichter Nebel |
| **Ignis Prime** | Glut- und Aschenwelt | 1,45 G | 0,62 atm | Helm aktiv · Dünner Glutstaub | +412 °C | Schwere Sprünge, Lava-Schaden, heiße Aufwinde |
| **Cryon-7** | Polarer Eisriese | 0,38 G | 0,85 atm | Helm aktiv · Eiskristall-Dunst | −78 °C | Sehr lange Sprünge, rutschige Eisflächen, Polarlichter |
| **Morvex** | Festungswelt | 0,94 G | 1,10 atm | Helm aktiv · Giftiger Purpurnebel | +63 °C | Lord Krawalls Festung, Drohnen, Blitze, Bosskampf |
| **Ferro-4** | Rost- und Dünenwelt | 0,88 G | 0,94 atm | Atembar · Warmer Staubwind | +46 °C | Schrottfelder, Dünen, ideal für den Rover, Donnerlanze als Fundwaffe |
| **Thalassa** | Insel- und Ozeanwelt | 1,08 G | 1,55 atm | Atembar · Salzige Meeresbrise | +27 °C | Lagunen, Korallentürme, Palmen, Vögel, Gefrierstrahl als Fundwaffe |
| **Nyx** | Kristall-Nachtwelt | 0,55 G | 0,70 atm | Helm aktiv · Eisige Nachtluft | −12 °C | Ewige Nacht, Polarlicht, schwebende Kristalle, Flummi-Sprünge |

**Physik:** Gravitation skaliert Sprunghöhe, Fallgeschwindigkeit und Schiffsdrift. Gravitation und Luftdruck beeinflussen Jetpack-Schub und -Verbrauch, das Lauftempo, die Schiffslenkung sowie Höchsttempo und Steigkraft des Raumschiffs und den Grip des Rovers. Auf Ignis zieht Lava Gesundheit (und Rover-Hülle) ab, auf Cryon ist der Boden glatt, auf Morvex schlagen Blitze ein. Harte Landungen mit dem Schiff beschädigen die Hülle; der Schweißbrenner repariert sie wieder.

---

## 🎮 Steuerung

| Taste | Funktion |
|---|---|
| `W A S D` oder `Pfeiltasten` | Laufen / Schiffssteuerung (Schub) / Rover: Gas, Bremse, Lenken |
| Maus | Umsehen (Pointer Lock; ein Linksklick ins Spielfeld holt die Sperre zurück). Ohne Sperre (z. B. Touchpad): **Zwei-Finger-Wischen**, **Rechtsklick + Ziehen** oder **Finger-Ziehen** (Touchscreen) = Umsehen, Linksklick/Tippen = Feuern; Doppelklick versucht die Maus-Sperre erneut |
| `Mausrad` | Mit aktiver Maus-Sperre zu Fuß: Waffe durchwechseln (ohne Sperre schaut Zwei-Finger-Wischen um) |
| `Leertaste` | Springen · in der Luft: Jetpack · im Schiff: steigen (über 96 m Höhe oder seitlich über den Planetenrand: Abflug ins All) · im Rover: Handbremse |
| `C` | Im Schiff: sinken |
| `Shift` | Sprinten · im Schiff/Rover: Boost bzw. Nachbrenner |
| `Linksklick` | Schießen (zu Fuß Waffe, im Schiff Laserkanonen) |
| `Rechtsklick` | Zielen (Zoom) |
| `E` | Interagieren (Baumeister-Terminal, Leuchtfeuer, Kühlventil, Sonde, Schildgenerator, Waffenwand) |
| `F` | Ins Schiff oder Fahrzeug ein- / aussteigen (Rover hat Vorrang, wenn du näher dran bist) · im Weltraum: auf dem nächsten Planeten landen |
| `V` | Third-Person-Ansicht umschalten |
| `X` | Waffenwand / Arsenal öffnen |
| `Q` / `1`–`5` | Waffe im Inventar wechseln |
| `G` | Emote |
| `M` | Sternenkarte (Reisen & Teleport) |
| `H` | Hangar (Schiffe freischalten & ausrüsten) |
| `B` | Builder (Raumschiff oder Fahrzeug) |
| `Enter` | Crew-Funk (Chat) |
| `T` | Ton an / aus |
| `F2` | Fokus-Modus: HUD verkleinern / einblenden |
| `?` oder `F1` | Hilfe |
| `Esc` | Pause / Menü schließen |

**Builder:** Linksklick = Block auf grünen Rasterplatz setzen · Rechtsklick = Block entfernen · `R` = Block drehen · `Strg+Z` = zurück · Mausrad = zoomen · Ziehen = Kamera drehen.

---

## 🧑‍🚀 Solo spielen

- Auf der Startseite gibt es neben **🚀 Crew beitreten** den Knopf **🧑‍🚀 Solo spielen** (gleicher Server, gleicher Spielstand).
- Der Server skaliert für die Crewgröße: `crewScale = 0,62 + 0,08 × (Spieler − 1)`, gedeckelt auf 62 %–100 %. Das gilt für Gegner- und Boss-HP (auch bei späterem Join/Leave), Gegner-Schaden, Angriffs-Cooldowns und Gegner-Respawn.
- **Solo-Pause:** Öffnest du allein ein Menü (Karte, Hangar, Builder, Hilfe, Waffenwand) oder die Pause (`Esc`), friert die Welt ein: Gegner, Gegnerangriffe und Regeneration stehen still. Im Pause-Menü erscheint der Hinweis „Solo-Pause“.
- Der Rollen-Chip oben links zeigt **SOLO** (1 Spieler online) bzw. **CREW** (ab 2).
- Mit mehreren Spielern bleibt alles wie bisher: Die Welt läuft weiter, solange mindestens ein Spieler nicht pausiert. Pause schützt dann nicht vor Treffern – Immunität gilt nur, wenn die Welt tatsächlich steht (alle Spieler pausiert).

## 💾 Spielstände nach Namen

- Beim Beitreten schickt der Client seinen Namen mit. Der Server sucht den Spielstand unter dem **normalisierten Namen** (Kleinbuchstaben, Leerzeichen zusammengefasst) und liefert ihn direkt in der Join-Antwort mit.
- **Serverstand vorhanden:** Er wird geladen und ist maßgeblich (auch wenn lokal ein anderer Stand liegt). Beim Beitritt erscheint ein Hinweis mit Credits, Waffen und Welten.
- **Kein Serverstand:** Hat der lokale Stand denselben Namen (oder noch keinen), wird er übernommen und unter dem Namen auf dem Server angelegt. Gehört der lokale Stand zu einem anderen Namen, startet der neue Name frisch – so landet kein fremder Fortschritt im neuen Konto.
- Jede Änderung (Mission, Kauf, Waffe, Bauplan, Rover, Credits) schreibt sofort lokal und nach ~0,9 s entprellt auf den Server (`save:store`). Der Server akzeptiert Spielstände nur für den eigenen, beigetretenen Namen und bereinigt alle Felder (Wertebereiche, erlaubte Waffen/Schiffe/Blöcke, max. 64 Bauteile, 96 KB Limit, max. 500 gespeicherte Namen).
- **Kein Datenverlust bei Abbruch:** Der Client merkt sich lokal (`kosmo-krach-save-sync-v1`), ob ein Stand noch nicht auf dem Server angekommen ist. Bei `throttled` wird nach ~0,3 s wiederholt; beim Verlassen wartet der Client kurz auf das Ack (max. 0,7 s) und lädt beim Verbergen/Schließen der Seite (`visibilitychange`/`pagehide`) sofort hoch. Kommt der Upload nicht mehr an, gewinnt beim nächsten Beitritt mit demselben Namen der lokale, noch nicht hochgeladene Stand – sonst der Serverstand.
- Gespeichert wird in `data/saves.json` (Pfad per Umgebungsvariable `SAVE_FILE` änderbar), atomar über eine temporäre Datei. Beim Beenden (SIGINT/SIGTERM) wird ausstehendes Schreiben sofort ausgeführt.
- **Hinweis Render:** Ohne Persistent Disk ist das Dateisystem ephemer – Spielstände überleben dort Neustarts/Deploys nur, wenn du eine Render Disk mountest und `SAVE_FILE` z. B. auf `/var/data/saves.json` setzt. Lokal und mit Disk bleiben sie dauerhaft.
- Namen sind der Schlüssel: Wer denselben Namen eingibt, bekommt denselben Spielstand (kein Passwort). Spielen zwei Personen gleichzeitig unter demselben Namen, gewinnt der letzte gespeicherte Stand.

## 🖥️ UI & Fokus-Modus

- **Fokus-Modus (`F2` oder Knopf „Fokus“ im Dock):** blendet Profil, Missionen, Chat, Kompass und Env-Hinweise aus – es bleiben Vitalwerte, Hotbar, Geschwindigkeit und Telemetrie. Ein Knopf oben rechts („HUD einblenden“, erreichbar ohne Pointer-Lock), der Knopf „Fokus-HUD“ im Pause-Menü oder erneutes `F2` holt alles zurück.
- **Einklappbare Panels:** Chat und Missionen haben ein kleines Dreieck im Kopf und lassen sich platzsparend zuklappen.
- **Kompaktere HUD-Panels und Menüs:** kleinere Karten, Abstände und Schriften; Modals (Karte, Hangar, Builder, Hilfe, Waffenwand) belegen deutlich weniger Bildschirm und schließen per Klick auf den dunklen Rand.
- Die Layout-Vorlieben (Fokus, Chat zu, Missionen zu) werden in `localStorage` unter `kosmo-krach-ui-v1` gemerkt.

---

## 🚀 Lokal starten

Voraussetzung: **Node.js ≥ 20** und npm.

```bash
npm install
npm run dev
```

- Spiel: <http://localhost:5173> (Vite-Devserver mit Proxy auf den Spielserver)
- Spielserver: Port `3001` (überschreibbar mit `PORT`)

**Produktionsmodus** (so läuft es auch auf Render):

```bash
npm install
npm run build
npm start
```

Danach läuft alles gemeinsam auf <http://localhost:3001> – Express liefert `dist/` aus, Socket.IO läuft auf demselben Port.

Nützliche Skripte:

| Befehl | Beschreibung |
|---|---|
| `npm run dev` | Server + Vite-Devserver parallel |
| `npm run build` | Frontend nach `dist/` bauen |
| `npm start` | Produktionsserver starten (`PORT`, Standard `3001`) |
| `npm run check` | Datenprüfung (Blueprints, Builder-Regeln, Welten, Physik, Missionen, Waffen, Rover) |

---

## 🌐 Auf GitHub stellen und mit Render verbinden

1. **GitHub-Repository anlegen**, `KOSMO-KRACH-GitHub-Render.zip` entpacken und den entpackten Ordner `kosmo-krach` per Git hochladen (nicht die ZIP-Datei selbst). Das ZIP enthält alle nötigen Dateien: Quellcode, `dist/` (fertig gebaut), `render.yaml`, `package.json`, `package-lock.json` und diese README – aber kein `node_modules`, keine Spielstände (`data/`), keine Screenshots (`shots/`) und keine weiteren ZIPs. Also:

   ```bash
   unzip KOSMO-KRACH-GitHub-Render.zip -d kosmo-krach
   cd kosmo-krach
   git init
   git add .
   git commit -m "KOSMO KRACH – 3D-Weltraum-Sandbox"
   git branch -M main
   git remote add origin https://github.com/DEIN-NAME/kosmo-krach.git
   git push -u origin main
   ```

   `.gitignore` hält `dist/`, `node_modules`, `data/`, `shots/` und `*.zip` aus dem Commit heraus. Render baut `dist/` beim Deploy selbst neu (`npm install && npm run build`). Wer `dist/` mit ins Repository nehmen will, entfernt einfach die Zeile `dist` aus `.gitignore`.

2. **Render verbinden**
   - <https://dashboard.render.com> → **New → Blueprint** → GitHub-Repo auswählen.
   - Render liest `render.yaml` automatisch: Build `npm install && npm run build`, Start `npm start`, Healthcheck `/health`, Node 22.
   - Alternativ manuell als **New → Web Service**: Build Command `npm install && npm run build`, Start Command `npm start`, Health Check Path `/health`.
3. Nach dem Deploy liefert Render eine öffentliche URL (`https://…onrender.com`). Diese URL können bis zu 10 Spieler gleichzeitig öffnen und im gemeinsamen Orbit spielen.

**Hinweise für Render**
- Keine Pflicht-Umgebungsvariablen. `PORT` setzt Render automatisch; lokal gilt `PORT || 3001`.
- Als **eine** Instanz laufen lassen (der Free-Tarif tut das): Spielzustände, Chatverlauf und Gegner liegen im Speicher des Servers. Mehrere Instanzen würden getrennte Spielwelten bedeuten.
- Free-Instanzen schlafen nach Inaktivität ein; der erste Aufruf weckt den Server (dauert einige Sekunden).
- Der Healthcheck `/health` liefert `{ "ok": true, "players": …, "maxPlayers": 10 }`; `/api/status` zeigt die Online-Namen.
- Spielstände liegen in `data/saves.json` (Standard) bzw. unter `SAVE_FILE`. Für dauerhafte Speicherung über Deploys hinweg eine **Render Disk** (z. B. gemountet auf `/var/data`) anhängen und `SAVE_FILE=/var/data/saves.json` setzen.

---

## 🗂 Projektstruktur

```text
kosmo-krach/
├─ index.html                 HTML-Grundgerüst (Start, HUD, Modals)
├─ package.json               Scripts & Abhängigkeiten
├─ render.yaml                Render-Blueprint (Web Service, Healthcheck)
├─ vite.config.js             Vite-Konfiguration inkl. Dev-Proxy
├─ server/index.js            Express + Socket.IO: Spieler, Chat, Gegner, Fahrzeug-Angriffe, Respawn, Spielstände nach Namen
├─ data/saves.json            (zur Laufzeit erzeugt) serverseitige Spielstände nach Spielername
├─ shared/gameData.js         Welten, Physik-Faktoren, Schiffe, Blöcke, Waffen, Gegner, Missionen
├─ scripts/check-game-data.mjs  Automatische Datenprüfung (npm run check)
├─ public/images/hero.jpg     Startbild
└─ src/
   ├─ main.js                 Einstiegspunkt (Fonts, CSS, Spielstart)
   ├─ net.js                  Socket.IO-Client
   ├─ styles/                 CSS (Start, HUD, Overlays, Menüs, Builder)
   ├─ ui/                     HUD, Sternenkarte, Hangar, Arsenal, Icons
   └─ game/
      ├─ game.js              Spielschleife, Physik, Rover, Kampf, Teleport, Missionen, Modi
      ├─ worldBase.js         Aurora-Hauptbasis inkl. Waffenwand
      ├─ worldLumen.js        Lumen-9
      ├─ worldIgnis.js        Ignis Prime
      ├─ worldCryon.js        Cryon-7
      ├─ worldMorvex.js       Morvex (Festung & Boss)
      ├─ worldFrontier.js     Ferro-4, Thalassa & Nyx
      ├─ worldSpace.js        Weltraum-Ebene: alle 8 Himmelskörper als 3D-Planeten, freier Flug & Landung
      ├─ worldCommon.js       Gemeinsame Weltbausteine (Leuchtfeuer, Schilder, Effekte)
      ├─ planetCommon.js      Planeten-Gelände, Atmosphäre, Vegetation
      ├─ terrain.js / sky.js  Prozedurale Gelände & Himmel
      ├─ builder.js           Raumschiff- & Fahrzeug-Builder (Three.js + UI)
      ├─ hangar.js            3D-Vorschau im Hangar
      ├─ shipMesh.js / shipData.js  Schiffs-/Fahrzeugmodelle & Blueprint-Logik
      ├─ character.js         Spielerfigur (First-Person-Arme, Waffen-Viewmodel, Remotes, Accessoires)
      ├─ enemyRenderer.js     Gegner- & Bossmodelle
      ├─ effects.js           Partikel, Explosionen, Geschosse
      ├─ bloomGuard.js        NaN-/Inf-Schutz für den Bloom-Pass (verhindert schwarze Rechtecke)
      ├─ textures.js / utils.js / config.js
      └─ audio.js             Prozedurale Sounds (WebAudio)
```

---

## 🧪 Datenprüfung

```bash
npm run check
```

Prüft u. a. Schiffs- und Rover-Blueprints (inkl. der fertigen Builder-Gefährte „Komet-1“ und „Wüstenfloh“), 20 Blocktypen, Builder-Regeln (Raster, Verbindung, Limits), 8 Welten inkl. Gravitation/Luftdruck/Atmosphäre/Missionen, 7 Waffen, Gegner, die Inventarregeln und den NaN-Schutz des Bloom-Passes.

---

## 📝 Technik & Hinweise

- **Stack:** Vite 6, Three.js 0.170, Express 4, Socket.IO 4, Node ≥ 20
- **Grafik:** WebGL2; Bloom-Postprocessing, Schatten, prozedurale Texturen, Nebel- und Atmosphären-Shader, Sternenfelder, Wolken, Lichteffekte
- **Bloom-Schutz (keine schwarzen Rechtecke):** Der `UnrealBloomPass` von Three.js reicht NaN/Inf-Werte aus dem HDR-Puffer ungefiltert durch seine Blur-Kette weiter – ein einziges fehlerhaftes Pixel (z. B. `pow()` mit minimal negativer Basis auf Apple-GPUs) wächst dadurch zu einem großen schwarzen Rechteck auf. `src/game/bloomGuard.js` impft alle Bloom-Shader mit einem NaN-/Inf-Filter; zusätzlich clampen die eigenen Shader (Atmosphärenkuppel, Himmel, Planeten) ihre `pow()`-Basen und sichern `atan()` am Pol ab. `npm run check` prüft, dass der Schutz aktiv ist.
- **Fonts:** Orbitron & Outfit über `@fontsource` (SIL Open Font License), lokal gebündelt – keine externen CDN-Aufrufe nötig
- **Sound:** vollständig per WebAudio synthetisiert, keine Audiodateien
- **Startbild:** `public/images/hero.jpg` wurde für dieses Projekt erstellt
- **Seiten-Hinweis:** Fehlende Dateien unter `/assets/` oder mit Dateiendung beantwortet der Server mit HTTP 404; nur echte Seitenrouten liefern `index.html`
- **Empfohlene Anzeige:** Desktop-Browser mit Maus und Tastatur (Chrome, Edge, Firefox, Safari); das HUD passt sich auch an schmalere Fenster an
- **Chat-Regeln:** maximal 200 Zeichen, 400 ms Abklingzeit pro Spieler, Flut-/XSS-geschützt
