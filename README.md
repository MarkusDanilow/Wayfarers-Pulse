<div align="center">

# 🥾 WAYFARER’S PULSE

### Pixels, Pulse & Blister Plasters – The Tactical 2D Thru-Hiking Simulation / Das taktische 2D-Weitwander-Abenteuer

[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![HTML5 Canvas](https://img.shields.io/badge/Render-HTML5_Canvas_2D-E34F26?style=for-the-badge&logo=html5&logoColor=white)](#)
[![Web Audio API](https://img.shields.io/badge/Audio-100%25_Procedural_Synth-8cb369?style=for-the-badge)](#)
[![Zero External Assets](https://img.shields.io/badge/Assets-Zero_External_Resources-ffd166?style=for-the-badge)](#)
[![Languages](https://img.shields.io/badge/i18n-DE_%7C_EN-7cd1ff?style=for-the-badge)](#)

_„Kilometer 38. Es schüttet aus Kübeln. Dein Puls hämmert bei 174 BPM an einer 18%-Rampe, die Handy-Abzweigung blinkt, die Cutoff-Uhr tickt – und am Wegesrand bittet dich eine erschöpfte mitwandernde Person um dein allerletztes Blasenpflaster…“_

</div>

---

## 🌲 Über das Spiel / About the Game

**WAYFARER’S PULSE** ist eine atmosphärische, taktische **2D-Weitwander-, Ausdauer- und Ressourcen-Simulation** im einheitlichen Pixel-Art-Stil – komplett spielbar auf **Deutsch (`DE`) und Englisch (`EN`)**.

Über **100 handgekurvte Etappen** (von der 12-km-Einsteigertour bis zum 150-km-Gletschermarsch) sowie im **Freien Training** stellst du dich wechselnden Landschaften, unberechenbarem Wetter, deinem Laktatwert, orientierungslosen Abzweigungen und echten Kameradschafts-Dilemmata.

> 💡 **100 % Self-Contained / Zero-Dependency Runtime:** Keine Laufzeit-Abhängigkeiten, keine externen PNGs, keine MP3s, keine externen Webfonts oder CDN-Requests! Terrain, Animationen, Wetter, Tierlaute, Menü-Musik und sogar die **eigene Pixel-Art-TrueType-Schriftart (`TrailPixel`)** werden vollständig im Client generiert.

---

## 🔥 Features & Spielmechaniken

### 💓 1. Echte Berg-Biomechanik, Puls-Steuerung & Tempo-Prämie
- **Mausrad / Tastatur als Gangschaltung:** Reguliere deinen Krafteinsatz (`30 %` bis `200 %`) stufenlos per Mausrad oder `↑`/`↓` (`W`/`S`).
- **Träge Herzfrequenz & Laktatschwelle:** Hoher Einsatz an steilen Anstiegen treibt den Puls über **168 BPM**. Der Bildschirmrand pulsiert im Takt zum Herzschlag, ein Tunnelblick entsteht und deine maximale Ausdauer-Obergrenze (`MAX %`) erodiert doppelt so schnell.
- **Bergab-Glockenkurve:** Leichtes Gefälle (`-3 %` bis `-9 %`) regeneriert moderat Energie; steile Abstiege (`<= -10 %`, *BREMSEN! / BRAKE!*) belasten Beine und Füße erneut.
- **Tempo- & Bestzeit-Prämie:** Schneller als das Zeitlimit ins Ziel zu kommen zahlt sich durch eine dynamische **Tempo-Prämie** sowie einen **Bestzeit-Bonus** aus (`Trail-Punkte / TP`).

### 🗺️ 2. Abwechslungsreiche Landschaften (`5` Themen)
Jede Etappe besitzt ein eigenes Landschafts-Thema samt passendem Etappen-Namen:
- 🌲 **Tiefe Wälder & Forst (`FOREST`):** Dichte Tannen, Birken, Laubwälder, Eulen, Spechte und Eichhörnchen.
- 🌿 **Wiesen- & Almland (`MEADOW`):** Weite offene Grashänge, Weidezäune und Wildblumen-Teppiche.
- 🏘️ **Dörfer & Fachwerk-Idylle (`VILLAGE`):** Fachwerkhäuser, Schornsteine, beleuchtete Fenster und Dorfpflaster.
- 🏙️ **Altstadt & Stadt-Etappen (`CITY`):** Stadtskyline im Parallax-Hintergrund, mehrstöckige Gebäude, Ladenmarkisen, Straßenlaternen und Kopfsteinpflaster (mit häufigeren Navi-Abzweigungen).
- ⛰️ **Alpen & Gletscher (`ALPINE`):** Schroffe Felsgrate, Schneegipfel, Bergseen, Wasserfälle und Steinböcke.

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
| **Mausrad** oder **`↑`/`↓`** (`W`/`S`) | Krafteinsatz regeln (`30 %` – `200 %`) |
| **`[1]`** | Wasser trinken (`+11 %` Ausdauer, `-8 BPM`, kühlt) |
| **`[2]`** | Hafer-Riegel essen (`+15 %` Ausdauer, `400 m` Flow, beendet Mental-Tief) |
| **`[3]`** oder **`[R]`** | Regenjacke an-/ausziehen (Regen/Sturm vs. Hitzestau) |
| **`[4]`** | Blasenpflaster kleben (heilt Blase, `2,5 km` Reibungsschutz) |
| **`[H]`** | Handy-GPX-Navi checken / zurück auf den Track finden |
| **`[F]`** | Kamera auslösen (Pixel-Postkarte & Motiv-Bonus) |
| **`[LEERTASTE / SPACE]`** | Interaktion (Quellen, Gipfel, Seen, Beeren, Stempel, Burgruine, Turm, Mitwandernde) & **Weiter / Bestätigen** in allen Popups |
| **`[I]`** / **`[?]`** | Situativer Wander-Coach & Trail-Tipps |
| **`[ESC]`** | Pause-Menü & **Schließen / Abbrechen** in allen Popups |

---

## 📚 Technische Dokumentation / Engineering Docs

Ausführliche Architektur-, API- und Balancing-Dokumentation findest du im Ordner `docs/`:

| Dokument | Inhalt |
| :--- | :--- |
| **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** | Schichtenarchitektur, Abhängigkeitsregeln, Laufzeit-Sequenzen, Performance-Caching & Architecture Decision Records (ADRs) |
| **[docs/API_REFERENCE.md](docs/API_REFERENCE.md)** | Vollständige Modul-, Klassen-, Interface- und `localStorage`-Schema-Referenz aller 60 Module |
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
