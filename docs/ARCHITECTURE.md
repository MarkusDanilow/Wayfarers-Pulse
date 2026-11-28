# WAYFARER’S PULSE — Software Architecture & Design Document

> **Dokumenttyp:** Engineering Architecture Document (Arc42 / Google Design Doc Style)  
> **Projekt:** WAYFARER’S PULSE (`elevation-zone`)  
> **Runtime-Dependencies:** `0` (100 % Vanilla TypeScript, HTML5 Canvas 2D, Web Audio API)  
> **Build-Toolchain:** TypeScript ~6.0 (strict), Vite 8, Node 22 (`node:test`)

---

## 1. Systemkontext & Architekturziele

**WAYFARER’S PULSE** ist eine vollständig clientseitige, taktische 2D-Weitwander-Simulation im Pixel-Art-Stil mit 100 prozeduralen Etappen, dynamischem Bergwetter, physiologischer Puls-/Ausdauer-Simulation, Smartphone-GPX-Navigation, In-Game-Fotomodus und zweisprachiger Oberfläche (`DE`/`EN`).

### Zentrale Architektur-Treiber (Quality Attributes)

| Priorität | Qualitätsziel | Architektonische Umsetzung |
| :---: | :--- | :--- |
| **P0** | **Zero-External-Assets & Zero-Runtime-Deps** | Keine CDN-Fonts, PNGs, MP3s oder UI-Frameworks; Grafiken, Web-Audio-Synthese und sogar die TrueType-Schriftart `TrailPixel` werden vollständig lokal generiert. |
| **P0** | **60 FPS Deterministic Simulation & Rendering** | Strikte Trennung von Zustands-Simulation (`update(dt)`) und Canvas-Rendering (`draw()`), Offscreen-Text-/Box-Caches in `PixelFont` und `HudPrimitives`, Frame-Delta-Clamping (`dt <= 0.1 s`). |
| **P1** | **Saubere Ressourcen-Lifecycles (Leak-Freiheit)** | Ein geteilter `SoundManager` (genau ein `AudioContext`), `AbortController` für alle Fenster-Listener (`InputController`, `PhoneNaviModal`), konsequentes `cancelAnimationFrame` in allen Views. |
| **P1** | **Testbarkeit ohne Browser-DOM** | Reine Domain-, Mathematik-, Persistenz- und Binary-Encoder-Module (`src/domain/`, `src/world/TerrainMath.ts`, `src/persistence/`, `src/rendering/font/ttfEncoder.ts`) sind vollständig von `window`/`document` entkoppelt. |
| **P1** | **100 % Savegame-Abwärtskompatibilität** | `SaveRepository` kapselt alle historischen `localStorage`-Keys 1:1 inkl. automatischer Schema-Migration (`v3` → `v4`) und robuster JSON-Fehlerbehandlung. |

---

## 2. Schichtenarchitektur & Abhängigkeitsregeln

Die Codebasis folgt einer **streng unidirektionalen Schichtenarchitektur** (Clean Architecture / Dependency Inversion). Niedrigere Schichten dürfen niemals aus höheren Schichten importieren; zirkuläre Imports sind ausgeschlossen.

```mermaid
flowchart TD
    Main["src/main.ts (Bootstrap)"] --> App["src/App.ts (Composition Root & Router)"]
    Main --> Font["src/rendering/font/ (TrailPixel Engine)"]

    App --> Engine["src/engine/ (Game Loop, Input, Navi, Coach, Photo)"]
    App --> Views["src/ui/views/ & src/ui/modals/"]
    App --> Audio["src/audio/ (Web Audio Facade & Subsystems)"]
    App --> Persist["src/persistence/ (SaveRepository)"]

    Engine --> World["src/world/ (Terrain, Spawner, NPCs, Renderers)"]
    Engine --> Entities["src/entities/ (Player, Atmosphere + Renderers)"]
    Engine --> HUD["src/ui/hud/ (Canvas HUD)"]
    Engine --> Modals["src/ui/modals/"]
    Engine --> Audio
    Engine --> Persist

    World --> Entities
    World --> Font
    World --> AudioPort["WorldAudioPort Interface"]
    World --> Domain["src/domain/ (Types, Upgrades, Appearance, Events)"]

    Entities --> Domain
    Views --> Domain
    Views --> Sprite["PlayerSpriteRenderer"]
    Persist --> Domain
    Audio --> Domain
    HUD --> Entities
    HUD --> World
    HUD --> Font

    Domain --> TerrainMath["src/world/TerrainMath.ts"]
    Domain --> Config["src/config/ (Constants, Balance, Themes)"]
    TerrainMath --> Config
    Config --> Utils["src/utils/ & src/i18n/"]
    Domain --> Utils
```

### Architektur-Invarianten (Dependency Rules)
1. **`src/utils/` und `src/i18n/`** sind blattförmige Basis-Module ohne Imports aus anderen Anwendungsschichten.
2. **`src/config/`** enthält ausschließlich statische Spiel- und Balancing-Konstanten sowie Biome-Definitionen.
3. **`src/domain/`** kennt weder Canvas, DOM noch `AudioContext`. `EventGenerator` nutzt lediglich die reine Höhenmeter-Berechnung `calculateStageElevationHm` aus `TerrainMath`.
4. **Dependency Inversion in `Player` und `Terrain`:**
   - `Player` importiert nicht `Terrain`, sondern programmiert gegen das minimale Interface `TerrainSampler` (`getOffset`, `getHeightAt`, `getSlopeAt`).
   - Die Welt-Renderer hängen nicht von der konkreten `SoundManager`-Implementierung ab, sondern vom schmalen Port-Interface `WorldAudioPort`.
5. **Single Source of Truth für Balancing:** `BALANCE_CONFIG` (`src/config/balanceConfig.ts`) und `computeUpgradeMetrics()` (`src/domain/upgrades.ts`) werden identisch von der `Player`-Physik und der `MainMenuView`-Anzeige genutzt — Drift zwischen UI-Texten und Spielmechanik ist ausgeschlossen.

---

## 3. Dependency-Injection- & Lebenszyklus-Modell

`App` fungiert als **Composition Root** und besitzt alle langlebigen Singletons:

- **`SaveRepository`**: zentraler Zugriffspunkt für Fortschritt, Upgrades, Aussehen, Coach-Tipps und Audio-Einstellungen.
- **`SoundManager`**: wird **einmalig** beim App-Start erzeugt und per Constructor Injection in jede neue `Game`-Instanz weitergereicht. Dadurch entsteht nie mehr als ein `AudioContext` pro Tab (Browser limitieren gleichzeitige `AudioContext`-Instanzen häufig auf ~6).
- **`WorldMapRenderer`**: steuert den Hintergrund-Canvas im Menü und wird beim Etappenstart sauber gestoppt (`stop()`).
- **`Game`**: lebt exakt für die Dauer einer Etappe bzw. eines Freien Trainings. Beim Beenden (Ziel, Erschöpfung, Timeout oder Pause-Abbruch) ruft `App` `game.dispose()` auf:
  1. Stoppt den `requestAnimationFrame`-Loop (`cancelAnimationFrame`).
  2. Schließt ggf. aktive Modal-Listener (`activeModalCleanup`).
  3. Fährt Umgebungs-Audio herunter (`soundManager.stopAllAmbience()`).
  4. Entfernt **alle** `window`-Event-Listener (`resize`, `wheel`, `keydown`) deterministisch via `InputController.dispose()` (`AbortController.abort()`).

---

## 4. Zentrale Laufzeit-Abläufe

### 4.1 Applikations-Start & View-Routing

```mermaid
stateDiagram-v2
    [*] --> Bootstrap: main.ts (installWebFonts + new App)
    Bootstrap --> WelcomeView: hasCreatedCharacter == false
    Bootstrap --> MainMenuView: hasCreatedCharacter == true

    WelcomeView --> WelcomeView: Sprachwechsel DE / EN
    WelcomeView --> CharacterCreator: Klick "Charakter erstellen"
    CharacterCreator --> MainMenuView: Speichern (markCharacterCreated)

    MainMenuView --> CharacterCreator: Charakter anpassen
    MainMenuView --> ActiveGame: Etappe starten / Freies Training
    ActiveGame --> PauseModal: Taste ESC
    PauseModal --> ActiveGame: Weiterwandern
    PauseModal --> MainMenuView: Abbruch (+verdiente TP)

    ActiveGame --> InGameModal: VP / Weggabelung / Navi [N] / Coach [H]
    InGameModal --> ActiveGame: Auswahl / Bestätigung

    ActiveGame --> StageSummaryModal: FINISHED / EXHAUSTED / TIMEOUT
    StageSummaryModal --> ActiveGame: Nächste Etappe starten
    StageSummaryModal --> MainMenuView: Zur Wanderkarte
```

### 4.2 60-FPS High-Fidelity Frame-Pipeline (`Game.loop`)

Jeder gerenderte Frame durchläuft eine streng geordnete **10-Schichten-Compositing-Pipeline** auf dem 2D-Canvas (einheitliches `P = 3` 16-Bit-Pixelraster, vorgerenderter Offscreen-Sprite-Atlas, Tiefennebel-Schleier und additives Post-Lighting), damit Figuren, Hintergrund und Architektur optisch glasklar getrennt bleiben und der Foto-Modus (`[F]`) exakt eine **HUD-freie Pixel-Postkarte** erfasst:

```mermaid
sequenceDiagram
    participant Loop as Game.loop (rAF)
    participant Sim as Simulation (Atmosphere, Player, Terrain, Nav, Coach)
    participant Canvas as 2D Canvas Pipeline
    participant FX as ParticleSystem & LightingPostFx
    participant Photo as PhotoCaptureService
    participant HUD as Canvas HUD

    Loop->>Sim: update(dt) [clamped <= 0.1s]
    Note over Sim: Wetter, Herzfrequenz, Stamina, NPCs, Partikel, Splits, VP/Fork/Coach-Checks
    Loop->>Canvas: 1. Atmosphere.draw (18-Band-Bayer-Himmel, Sonne/Mond, 3-Ton-Wolken, Adler/Heißluftballon)
    Loop->>Canvas: 2. ParallaxRenderer (3 Ebenen + Horizon-Color-Blending + Tiefennebel-Schleier)
    Loop->>Canvas: 3. SceneryRenderer (SpriteAtlasCache Bäume/Fachwerk/Stadthäuser, Kühe, Wegmarken, 4px-Pfad)
    Loop->>Canvas: 4. Landmarks, Wildlife & NPCs (Start/Ziel, VP, Wanderwegweiser, Tiere, Mitwanderer)
    Loop->>FX: 5. ParticleSystem.draw + Foreground-Silhouetten (Schritte, Rauch, Gischt, Konfetti)
    Loop->>Canvas: 6. Player.draw (P=3 Outlined Hiker, Flow-Aura, Atemwölkchen, Stirnlampe)
    Loop->>FX: 7. LightingPostFx.renderLightingPass (Golden-Hour/Nacht-Grade + additive Lichtkegel)
    Loop->>Canvas: 8. Atmosphere.drawWeatherOverlay (Nebel, Regen, Herzschlag-/Tunnelblick-Vignette)
    Loop->>Canvas: 9. PromptStackRenderer (Fokus-Aktionskarte mit [SPACE]-Keycap, max. 2 Micro-Toasts)
    opt pendingPhotoCapture == true
        Loop->>Photo: captureTrailPostcard() [Crop vor HUD!]
    end
    Loop->>HUD: 10. HUD.draw (Control Center, Top-Center Action Alert, Dashboard + 2km-Höhenprofil, Bottom Bar)
```

---

## 5. Querschnittsthemen (Cross-Cutting Concerns)

### 5.1 Performance & Caching
- **Offscreen-Sprite-Atlas (`SpriteAtlasCache`):** Hochdetaillierte `P = 3`-Mittelgrund-Props (190–290 px Nadel-/Laub-/Birkenbäume, 204 px Fachwerkhäuser, 250–306 px Altbau-Stadthäuser, Steinmännchen, Weidezäune) werden einmalig pro Variante auf Offscreen-Canvases vorgebacken und zur Laufzeit mit einem einzigen `ctx.drawImage()` gezeichnet — konstante 60 FPS trotz hoher Pixeldichte.
- **Welt-Partikel-Pool (`ParticleSystem`):** Begrenzter Ring-Pool (max. 240 aktive Weltpartikel) für Schrittstaub/Regenspritzer, Schornsteinrauch, Wasserfall-Gischt, Specht-Holzspäne, Entdeckungs-Funken und Ziel-Konfetti.
- **Canvas-Text-Cache (`PixelFont.textCache`):** Vorgerenderte Text-Bitmaps werden in einer begrenzten `Map` (Limit 450 Einträge) gecacht; im Spielverlauf werden Texte per `ctx.drawImage` statt teurer Pixel-Schleifen gezeichnet.
- **HUD-Primitive-Cache (`HudPrimitives`):** Moosige Holzrahmen (`boxCache`) und 5×7-HUD-Texte (`textCache`, Limit 350) werden einmalig auf Offscreen-Canvases gerastert.
- **Höhenmeter-Cache (`TerrainMath`):** `calculateStageElevationHm` integriert das Höhenprofil pro `(level, distanceKm, startX)` einmalig und cacht das Ergebnis in `stageElevationHmCache`.
- **Sektor-Highlight-Cache (`HighlightSpawner`):** Sektor-Abfragen (`getSectorHighlight`) werden pro Lauf gecacht, damit Peak-/Valley-Scans nur einmal pro betretenem 820-m-Sektor laufen.
- **HUD-Telemetrie-Throttling:** Distanz-, Tempo-, Steigungs- und Zeitanzeigen werden in `HUD` mit 250 ms Takt aktualisiert; die ETA-Prognose glättet die reine Marschgeschwindigkeit im 2-Sekunden-Intervall.

### 5.2 Ruhiges, kollisionsfreies Vordergrund- & Alert-Layout (`PromptStackRenderer` & `HUD`)
- **Top-Center Action Alert (`HUD.drawTopActionAlert`):** Priorisiert akute Situationen (Verlaufen → Abzweigung → Blase → Unterkühlung/Hitzestau → Mental-Tief → Regen-Empfehlung) auf **ein einzelnes** zentriertes Banner mit klarer Tastenkappe (`[N]`, `[4]`, `[3]`, `[2]`), statt die linke Bildschirmhälfte zuzustapeln.
- **Fokus-Aktionskarte (`PromptStackRenderer`):** Zeigt immer nur die nächste interaktive Quelle/Quest mit pulsierender `[SPACE]`-Keycap, Pixel-Icon und kompakter `Gib ➔ Bekomme`- bzw. Bonus-Zeile.
- **Micro-Toasts & Welt-Zurufe:** Maximal 2 gleichzeitig sichtbare, nach oben weggleitende Micro-Toasts und maximal 2 dezente Welt-Sprechblasen mit 2D-Aufwärts-Stacking rund um die HUD-Zonen.

### 5.3 Robustheit & Fehlerbehandlung
- **Web Audio Autoplay-Richtlinien:** `AudioContextManager` erzeugt den `AudioContext` erst nach echter Nutzerinteraktion (`pointerdown`/`click`/`keydown`/`wheel`). Die Menümusik prüft explizit `ctx.state === 'running'`, sodass keinerlei Browser-Autoplay-Warnungen entstehen.
- **Speicher-Resilienz:** Alle `localStorage`-Operationen sind in `try/catch` gekapselt (Private Mode, Quota, korruptes JSON); im Fehlerfall greift ein sauberer Default-Zustand ohne Absturz.

---

## 6. Architecture Decision Records (ADRs)

### ADR-001: Zero-Dependency Vanilla TypeScript + Canvas 2D
- **Kontext:** Die Anwendung benötigt pixelgenaues 2D-Rendering, geringe Bundle-Größe und volle Kontrolle über Animationen und Event-Lifecycles.
- **Entscheidung:** Kein externes UI-Framework (React/Vue/Preact) und keine Game-Engine-Runtime; klare modulare Views/Modals in striktem TypeScript.
- **Konsequenz:** 0 Runtime-Dependencies, ~72 kB gzipped Gesamt-Bundle, sofortige Ladezeit; DOM-Modals werden als reine View-Funktionen mit expliziten Callbacks und Cleanup-Handles realisiert.

### ADR-002: Laufzeit-generierte TrueType-Pixel-Schriftart (`TrailPixel`)
- **Kontext:** Einheitliche Pixel-Art-Typografie sowohl im 2D-Canvas als auch in HTML-Overlays ohne externe Webfont-Requests oder Lizenzrisiken.
- **Entscheidung:** Ein 10-Reihen-Bitmap-Glyphsatz (`glyphBitmaps.ts`) wird sowohl direkt für Canvas-Texte genutzt als auch beim Start von einem reinen SFNT-Binary-Encoder (`ttfEncoder.ts`) in zwei vollständige TrueType-Webfonts (`400` Regular, `700` Bold) kompiliert und über `FontFace` registriert.
- **Konsequenz:** 100 % visuelle Einheitlichkeit offline und ohne externe Ressourcen; vollständige Validierung der SFNT-Struktur und Prüfsumme (`0xB1B0AFBA`) per Unit-Test.

### ADR-003: Zentraler `SoundManager` via Dependency Injection
- **Kontext:** Zuvor erzeugte jede `Game`-Instanz einen eigenen `SoundManager` samt neuem `AudioContext` und Fenster-Listenern.
- **Entscheidung:** `SoundManager` wird als Komposition aus 5 spezialisierten Modulen (`AudioContextManager`, `AmbienceEngine`, `MenuMusicSequencer`, `SfxSynthesizer`, `WildlifeSynthesizer`) einmalig in `App` instanziiert und in `Game` injiziert.
- **Konsequenz:** Kein `AudioContext`-Leak über beliebig viele Etappenwechsel; klare Trennung von Menümusik, Umwelt-Loops, Gameplay-SFX und Tierstimmen.

### ADR-004: Einheitliches Balancing-Modell (`BALANCE_CONFIG` + `computeUpgradeMetrics`)
- **Kontext:** Upgrade-Formeln waren zuvor zwischen `Player.ts` und der Basecamp-UI in `App.ts` dupliziert.
- **Entscheidung:** Alle Kostenkurven, Caps und Effekte leben zentral in `src/config/balanceConfig.ts` und `src/domain/upgrades.ts`.
- **Konsequenz:** UI-Anzeigen und Simulations-Physik können niemals auseinanderlaufen; Balancing-Änderungen erfolgen an einer einzigen Stelle.

### ADR-005: Rückwärtskompatibles `SaveRepository` mit `StorageLike`
- **Kontext:** Vorhandene Spielstände der Spieler dürfen durch das Refactoring keinesfalls verloren gehen; gleichzeitig muss Persistenz isoliert testbar sein.
- **Entscheidung:** Alle 11 bisherigen `localStorage`-Keys werden unverändert weiterverwendet, gekapselt in `SaveRepository` mit injizierbarem `StorageLike`.
- **Konsequenz:** Nahtlose Übernahme bestehender Spielstände inkl. `v3`-Appearance-Migration und vollständige Unit-Test-Abdeckung mit `MemoryStorage`.

### ADR-006: Zero-Dependency Unit-Testing (`node:test` + Vite Programmatic Build)
- **Kontext:** Automatisierte Regressionstests für Domain-Logik ohne Aufblähung von `package.json` um externe Test-Frameworks.
- **Entscheidung:** `scripts/run-tests.mjs` bündelt `tests/*.test.ts` über die bereits installierte Vite-API nach `.test-dist/` und führt sie mit dem eingebauten Node-22-Runner (`node --test`) aus; `tests/tsconfig.json` + `tests/node-test.d.ts` stellen volle IDE-Typisierung ohne `@types/node` bereit.
- **Konsequenz:** 19 Tests in < 0,4 s ohne einzige zusätzliche Abhängigkeit.
