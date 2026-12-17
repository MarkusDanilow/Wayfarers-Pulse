<div align="center">

<img src="docs/rush-and-rest-logo.png" alt="Rush & Rest" width="760" />

# 🏔️ RUSH & REST

### Zwischen Gipfel-Flow & Pausenbank – Das taktische 2D-Weitwander-Abenteuer / Between Trail Flow & Park Benches – The Tactical 2D Thru-Hiking Simulation

[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![HTML5 Canvas](https://img.shields.io/badge/Render-HTML5_Canvas_2D-E34F26?style=for-the-badge&logo=html5&logoColor=white)](#)
[![Web Audio API](https://img.shields.io/badge/Audio-100%25_Procedural_Synth-8cb369?style=for-the-badge)](#)
[![Languages](https://img.shields.io/badge/i18n-DE_%7C_EN-7cd1ff?style=for-the-badge)](#)

_„Kilometer 38. Dein Puls arbeitet am Anstieg, der Wind rauscht durch die Tannen — gleich oben wartet eine sonnige Holzbank zum Durchatmen, Musik anmachen und Kraft tanken, bevor es im Flow weiter Richtung Ziel geht…“_

</div>

---

## 🌲 Über das Spiel / About the Game

**RUSH & REST** ist eine atmosphärische, taktische **2D-Weitwander-, Ausdauer- und Entschleunigungs-Simulation** im 16-Bit-Pixel-Art-Stil – komplett spielbar auf **Deutsch (`DE`) und Englisch (`EN`)**.

Über **100 Etappen** (von der 12-km-Waldrunde bis zum 150-km-Gletschermarsch) sowie im **Freien Training** wechselst du bewusst zwischen **Tempo & Flow** (`Rush`) und **bewussten Pausen auf Holz-Rastbänken, am Verpflegungsposten oder bei Begegnungen mit deiner Trail-Familie** (`Rest`).

> 💡 **Zero-Dependency Runtime:** Keine Laufzeit-Abhängigkeiten, keine externen Webfonts oder CDN-Requests! Terrain, Animationen, Wetter, Tierlaute, Akustik-Chill-Musik und die **eigene Pixel-Art-TrueType-Schriftart (`TrailPixel`)** werden vollständig im Client generiert.

---

## 🔥 Features & Spielmechaniken

### 💓 1. 3 Gangarten, Aktives Weg-Lesen (`[SPACE]`), „IM FLOW“ & Multi-Genre-Musik (`[M]` / `[N]`)
- **3 fühlbare Gangarten (`Locker · Wandern · Rush`):** Per Mausrad oder `↑`/`↓` (`W`/`S`) schaltest du intuitiv zwischen entspanntem **Locker (`REST >`)**, natürlichem **Wandern (`TRAIL >>`)** und vorwärts gelehntem **Gas (`RUSH >>>`)** — direkt an Haltung, Schritt, Windlinien und dem farbcodierten Gangart-Badge direkt an deinem Wanderer erkennbar.
- **Spielbare 8-Schritte-Intro-Tour:** Direkt nach der Charakter-Erstellung (und jederzeit wiederholbar über `🎓 INTRO` im Hauptmenü) spielst du eine kurze interaktive Einstiegs-Runde live auf dem Trail und probierst alle Mechaniken direkt aus (`+50 TP` Abschlussbonus).
- **Outdoor-Navigation & Holz-Inventarleiste:** Oben rechts zeigt ein Outdoor-Smartphone live Karte, geschwungene blaue GPX-Route, Abzweige, VPs, Highlights, Bänke, synchronisiertes Höhenprofil, Uhrzeit, Zeitlimit (`MAX`), Ziel-Prognose (`CA.`) & Zeitpuffer (`LUFT`); oben links sitzen Energie, Puls, Flow & Schuh-Reibung (`SCHUH %`); unten liegt dein Rucksack als handgefertigte 8-Slot-Holz-Hotbar (`[1–4]` | `[H/F/M/N]`).
- **Aktives Weg-Lesen & Kuppen-Gleit-Schwung:** Steige auf offenen Passagen per sauber getimtem **`[SPACE]`** über Wurzeln, Pfützen und Felsstufen für Flow-Schwung & Kombo-TP — und nimm beim Überqueren von Bergkuppen automatisch einen **Gleit-Schwung (`Glide`)** mit bergab!
- **Diegetische Signale & Pur-Modus (`[TAB]`):** Flow-Bodenring, Gangart-Badge, Schweiß, Atem, Erschöpfung und Wetter-Reaktionen erscheinen direkt am Wanderer; das gesamte HUD lässt sich per **`[TAB]`** für den puren Natur-Modus ausblenden.
- **Kein Stress-Overlap (`EventDirector`):** Zentrale FIFO-Event-Queue mit ruhigen Puffer-Sekunden zwischen Regenfronten, Abzweigungen, Buddys & Highlights, 5 Sekunden **Flow-Freeze** bei jeder Aktion und **Holz-Rastbänke** live am Wegesrand.
- **18-Song-Kopfhörer-Playlist (`[M]` / `[N]`):** Lange, mehrteilige Kompositionen (`Intro → Strophe → Refrain → Bridge/Solo → Finale → Outro`, je ca. 55–85 Sek.) über **15 Genres & Stimmungen** — von ruhiger Akustik, trauriger Klavierballade, Lo-Fi, Cello-Streichern, Jazz & Cinematic-Instrumental über Folk, Indie-/Dance-Pop & 80s-Synthwave bis zu Emo-/Indie-Rock, Hard-Rock, Electro-Rock, Heavy Metal & Symphonic Power Metal. Mit Kopfhörern wird die Umgebung realistisch dumpf & leiser, während GPX-Abzweigungen per fühlbarer Handy-Vibration auffallen.
- **Träge Herzfrequenz & Bergab-Glockenkurve:** Hoher Einsatz an steilen Anstiegen treibt den Puls über **168 BPM**; leichtes Gefälle regeneriert moderat Energie, steile Abstiege (`<= -10 %`, *BREMSEN!*) fordern Beine und Füße.
- **Hütten-Packtisch & Wetterbericht:** Packe vor jeder Tour virtuell Wasser, Riegel, Pflaster, Jacke, Schuhe, Rucksack und Gadgets passend zum Wetter- und Geländebericht.

### 🤝 2. Freunde & Trail-Familie + Foto-Bestimmungsbuch
- **6 wiederkehrende Gefährten** (Hannes, Mira, Kaito, Freya, Mateo & Oma Gerda) begegnen dir immer wieder auf den 100 Etappen, gehen ein Stück Seite an Seite mit dir und vertiefen eure Freundschaft.
- **Persistente HD-Postkarten-Galerie & Bestimmungsbuch:** Alle `[F]`-Schnappschüsse (`640×360` mit Motiv-Fokus & Tele-Autofokus auf Wildtiere; 34 Motive inkl. **20 exklusiver Tour-Sonderwahrzeichen bis Level 100**) bleiben dauerhaft nach Etappen sortiert gespeichert.

### 🗺️ 2. Abwechslungsreiche Landschaften (`5` Themen)
Jede Etappe besitzt ein eigenes Landschafts-Thema samt passendem Etappen-Namen:
- 🌲 **Tiefe Wälder & Forst (`FOREST`):** Dichte Tannen, Birken, Laubwälder, Eulen, Spechte und Eichhörnchen.
- 🌿 **Wiesen- & Almland (`MEADOW`):** Weite offene Grashänge, Weidezäune und Wildblumen-Teppiche.
- 🏘️ **Dörfer & Fachwerk-Idylle (`VILLAGE`):** Fachwerkhäuser, Schornsteine, beleuchtete Fenster und Dorfpflaster.
- 🏙️ **Altstadt & Stadt-Etappen (`CITY`):** Stadtskyline im Parallax-Hintergrund, mehrstöckige Gebäude, Ladenmarkisen, Straßenlaternen und Kopfsteinpflaster (mit häufigeren Navi-Abzweigungen).
- ⛰️ **Berge & Gletscher (`ALPINE`):** Schroffe Felsgrate, Schneegipfel, Bergseen, Wasserfälle und Steinböcke.

### 📱 3. Smartphone-GPX-Navigation (`[H]`) & Verlaufen-Mechanik
- An unklaren Kreuzungen warnt die HUD-Leiste (`ABZWEIGUNG: [H] HANDY`).
- Ein Druck auf `[H]` öffnet das Pixel-Smartphone (`TRAIL-NAVI GPX`) und zeigt gegen `-3 % Akku` die grüne GPX-Linie (`LINKS [1]` / `RECHTS [2]`, `SPACE` folgt dem GPX-Track, `ESC` steckt das Handy weg).
- Wer die Warnung verpasst oder falsch abbiegt, **verläuft sich (`VERLAUFEN: +320..520 M UMWEG`)** und verliert massiv Vortrieb, bis der Umweg abgelaufen ist oder `[H]` zurück auf die Spur führt (`-4 % Akku`). Am VP lädt dein Akku wieder auf.

### 📸 4. Kamera-Modus & Etappen-Fotoalbum (`[F]`)
- Schieße bis zu **8 HUD-freie Pixel-Schnappschüsse** pro Etappe (`-2 % Akku`, mechanischer Auslöser-Sound & Sucher-Blitz).
- Intelligente Motiv-Erkennung belohnt **Wildtiere, Waldkauz, Buntspecht, Eichhörnchen, Wasserfälle, Bergseen, Gipfelkreuze, Regenbögen oder Stadt-/Dorf-Kulissen** mit bis zu `+20 TP` einmalig pro Motiv.
- Alle Fotos werden im Ziel als **Pixel-Postkarten-Galerie** im **Etappen-Album** präsentiert.

### 🌧️ 5. Dynamisches Bergwetter, Verpflegung & Natur-Details
- **Wetter & Tag/Nacht:** Sonnenaufgang, Windböen, Nebel, Regen, Gewitter, Post-Regen-Regenbögen, Tagfalter, Nachtmärsche mit Stirnlampe und zufällige (`0..N`) Beerensträucher & Wanderstempel.
- **Verpflegungsposten (`VP` / `AID STATION`):** Wähle taktisch zwischen **Express-Stopp (0 Min.)**, **Warmer Brühe (+20 Min.)** oder **Sanitäts-Rast (+45 Min.)** – Pausen fließen exakt in die Echtzeit-ETA-Prognose ein.
- **Schilder & Splits:** Kilometerschilder und Zwischenzeit-Einblendungen halten den Trail sauber und erscheinen alle **5 KM** (sowie an Start, VPs und Ziel); im Ziel feiern beendende NPCs gemeinsam.
- **Basislager-Progression & Charakter-Editor:** Frei anpassbare Spielfigur (6× HSL-Farbschieberegler) und ausbalancierte Basislager-Upgrades (`Trail-Schuhe`, `VO2max/Puls`, `Rucksack`, `Wetterschutz`).

---

## ⌨️ Steuerung / Controls

| Taste / Input | Aktion |
| :--- | :--- |
| **Mausrad** oder **`↑`/`↓`** (`W`/`S`) | 3 Gangarten wechseln (`Locker` · `Wandern` · `Rush`) |
| **`[1]`** | Wasser trinken (`+11 %` Ausdauer, `-8 BPM`, kühlt, `5 s` Flow-Freeze) |
| **`[2]`** | Hafer-Riegel essen (`+15 %` Ausdauer, `400 m` Flow, beendet Mental-Tief) |
| **`[3]`** oder **`[R]`** | Regenjacke an-/ausziehen (mit `10 s` Regenfront-Vorankündigung) |
| **`[4]`** | Blasenpflaster kleben (heilt Blase, `2,5 km` Reibungsschutz) |
| **`[H]`** | Handy-GPX-Navi checken / zurück auf den Track finden |
| **`[F]`** | Kamera auslösen (Pixel-Postkarte & Motiv-Bonus) |
| **`[M]`** | Kopfhörer-Musik an-/ausschalten (dämpft Umgebung & aktiviert Abzweig-Vibration) |
| **`[N]`** | Nächster Song in der 18-Track-Playlist (Akustik · Ballade · Lo-Fi · Streicher · Jazz · Instrumental · Folk · Pop · Synthwave · Rock · Hard-Rock · Electro-Rock · Heavy & Power Metal) |
| **`[TAB]`** | Ultra-Minimal-HUD komplett aus-/einblenden (Purer Natur-Modus) |
| **`[LEERTASTE / SPACE]`** | Über Wurzeln/Pfützen/Steine steigen, Rastbänke, Highlights, Gefährten & **Weiter** |
| **`[I]`** / **`[?]`** | Situativer Wander-Coach & Trail-Tipps |
| **`[ESC]`** | Pause-Menü & **Schließen / Abbrechen** in allen Popups |

---

## 📚 Technische Dokumentation / Engineering Docs

Ausführliche Architektur-, API- und Balancing-Dokumentation findest du im Ordner `docs/`:

| Dokument | Inhalt |
| :--- | :--- |
| **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** | Schichtenarchitektur, Abhängigkeitsregeln, Laufzeit-Sequenzen, Performance-Caching & Architecture Decision Records (ADRs) |
| **[docs/API_REFERENCE.md](docs/API_REFERENCE.md)** | Vollständige Modul-, Klassen-, Interface- und `localStorage`/IndexedDB-Schema-Referenz aller 75 Module |
| **[docs/GAME_SYSTEMS.md](docs/GAME_SYSTEMS.md)** | Mathematische Modelle (Terrain, Puls/Laktat, Bergab-Glockenkurve, Krisen, GPX-Navi, Foto-Scoring & Upgrade-Ökonomie) |
| **[docs/DEVELOPER_GUIDE.md](docs/DEVELOPER_GUIDE.md)** | Lokales Setup, Test-Architektur, TypeScript-Konventionen, Erweiterungs-Kochbuch & PR-Checkliste |

---

## 🏗️ Modulare Architektur / Architecture

Die Codebasis folgt klaren SOLID-Prinzipien mit unidirektionalem Abhängigkeitsgraphen, Dependency Injection und strikter Trennung von Simulation, Persistenz, Audio und Rendering:

```text
src/
├── main.ts                      # App-Bootstrap & Webfont-Registrierung
├── App.ts                       # Schlanker Root-Controller (DI-Owner & View-Routing)
├── config/                      # Spielkonstanten, Balance-Single-Source-of-Truth & Biome
├── domain/                      # Reine Domain-Modelle, Upgrades, Appearance & EventGenerator
├── persistence/                 # Typisiertes SaveRepository (abwärtskompatible Storage-Keys)
├── i18n/                        # Zweisprachige DE/EN-Lokalisierung
├── utils/                       # Deterministischer Hash, Zeitformatierung & HSL-Farbmathematik
├── rendering/                   # Pixel-Art-Primitives, SpriteAtlasCache, Partikel, Post-FX & Font
├── audio/                       # AudioContextManager, Ambience, MenuMusic, SFX, Wildlife & Facade
├── entities/                    # Player & Atmosphere getrennt in Simulation + Renderer
├── world/                       # TerrainMath, HighlightSpawner, NpcSystem, Terrain & 7 Renderer
├── engine/                      # Game-Loop, InputController (AbortController), Navi, Coach & Foto
└── ui/                          # HUD (+ Primitives), In-Game-Modals (modalKeyboard) & Menü-Views
tests/                           # Automatisierte Unit-Tests (node:test, zero runtime deps)
```

---

## 🛠️ Technische Besonderheiten (Under the Hood)

- **Eigener In-Memory TrueType- & Canvas-Font (`src/rendering/font/`):**
  - Proportionales `10`-Reihen-Bitmap-Glyphsystem (`glyphBitmaps.ts`) plus reiner binärer SFNT-TrueType-Encoder (`ttfEncoder.ts`) für `TrailPixel` Regular (`400`) & Bold (`700`) via `FontFace` – identische Pixel-Typografie in Canvas und HTML-DOM ohne externe Dateien.
- **100 % Prozedurale Web-Audio-Synthese (`src/audio/`):**
  - Ein einziger geteilter `AudioContext` (kein Leak bei Etappenwechseln), kontinuierliche Pink-Noise-Wind-/Regen-/Wasser-Engines mit Stereo-Panning & Biquad-Filtern, 4-teilige Akustik-Menümusik und spezifische Tierstimmen (Waldkauz, Buntspecht, Eichhörnchen, Hase, Reh/Steinbock).
- **Saubere Ressourcen-Lifecycles:**
  - `InputController` und Modals nutzen `AbortController` zum lückenlosen Aufräumen aller Event-Listener bei Etappenende oder View-Wechsel.

---

## 🚀 Installation, Tests & Build

```bash
# Abhängigkeiten installieren
npm install

# Entwicklungsserver starten (http://localhost:5173)
npm run dev

# Automatisierte Unit-Tests ausführen
npm test

# TypeScript-Check & Produktions-Build erstellen
npm run build
```

## 📜 Lizenz
MIT License
