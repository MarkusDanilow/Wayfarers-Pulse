# RUSH & REST — Software Architecture & Design Document

> **Dokumenttyp:** Engineering Architecture Document (Arc42 / Google Design Doc Style)  
> **Projekt:** RUSH & REST (`elevation-zone`)  
> **Module:** `78` TypeScript-Module (`src/`) · `15` Test-Suites / `54` Unit-Tests (`tests/`)  
> **Runtime-Dependencies:** `0` (100 % Vanilla TypeScript, HTML5 Canvas 2D, Web Audio API, IndexedDB)  
> **Build-Toolchain:** TypeScript ~6.0 (strict), Vite 8, Node 22 (`node:test`)

---

## 1. Systemkontext & Architekturziele

**RUSH & REST** ist eine vollständig clientseitige, taktische **2D-Weitwander-, Flow- & Entschleunigungs-Simulation** im 16-Bit-Pixel-Art-Stil mit 100 prozeduralen Etappen, Wetterbericht & virtuellem Rucksack-Packtisch, `IM FLOW`-Rhythmus-Mechanik, wiederkehrender Trail-Familie, Holz-Rastbänken, persistenter Postkarten-Galerie inkl. Foto-Bestimmungsbuch (20 exklusive Tour-Wahrzeichen bis Level 100), Smartphone-GPX-Navigation, 18-Song-Multi-Genre-Kopfhörermusik und zweisprachiger Oberfläche (`DE`/`EN`).

### Zentrale Architektur-Treiber (Quality Attributes)

| Priorität | Qualitätsziel | Architektonische Umsetzung |
| :---: | :--- | :--- |
| **P0** | **Zero-Runtime-Dependencies** | Keine UI-Frameworks, Audio-Engines oder externen CDN-Fonts; 16-Bit-Sprites, Partikel, Web-Audio-Synthese (inkl. 18-Song-Multi-Genre-Engine) und die TrueType-Schriftart `TrailPixel` werden vollständig lokal generiert. |
| **P0** | **60 FPS Deterministic Simulation & Rendering** | Strikte Trennung von Simulation (`update(dt)`) und Canvas-Rendering (`draw()`), Offscreen-Sprite-Atlas (`SpriteAtlasCache`), Text-/Box-Caches (`PixelFont`, `HudPrimitives`) und einheitliche Weltkamera (`camX = Math.round(offset)`). |
| **P0** | **Ruhiges, überlappungsfreies Pacing** | Zentrale räumliche Schutzzonen (`EventClearance`) + zeitlicher 3,5-s-Post-Modal-Cooldown + Single-Modal-Lock + 1-Fokus-Prompt-Stack garantieren, dass Events, Wahrzeichen, Bänke, GPX-Abzweige und Dialoge niemals kollidieren. |
| **P1** | **Saubere Ressourcen-Lifecycles (Leak-Freiheit)** | Ein geteilter `SoundManager` (genau ein `AudioContext`), `AbortController` für alle Fenster-/Modal-Listener (`InputController`, `modalKeyboard`), konsequentes `cancelAnimationFrame` in allen Views. |
| **P1** | **Testbarkeit ohne Browser-DOM** | Reine Domain-, Mathematik-, Persistenz-, Deconfliction- und Binary-Encoder-Module (`src/domain/`, `src/world/TerrainMath.ts`, `src/world/EventClearance.ts`, `src/persistence/`, `src/rendering/font/ttfEncoder.ts`) laufen vollständig in Node (`node:test`). |
| **P1** | **100 % Savegame-Abwärtskompatibilität** | `SaveRepository` kapselt alle 14 `localStorage`-Keys inkl. `v3`→`v4`-Migration; `PhotoGalleryRepository` persistiert Postkarten dauerhaft in IndexedDB (mit In-Memory-Fallback). |

---

## 2. Schichtenarchitektur & Abhängigkeitsregeln

Die Codebasis folgt einer **streng unidirektionalen Schichtenarchitektur** (Clean Architecture / Dependency Inversion). Niedrigere Schichten importieren niemals aus höheren Schichten; zirkuläre Imports sind ausgeschlossen.

```mermaid
flowchart TD
    Main["src/main.ts (Bootstrap)"] --> App["src/App.ts (Composition Root & Router)"]
    Main --> Font["src/rendering/font/ (TrailPixel Engine)"]

    App --> Engine["src/engine/ (Game Loop, Input, Navi, Coach, Photo)"]
    App --> Views["src/ui/views/ & src/ui/modals/"]
    App --> Audio["src/audio/ (Web Audio Facade, 18-Song Engine & EnvBus)"]
    App --> Persist["src/persistence/ (SaveRepository & PhotoGalleryRepository)"]

    Engine --> World["src/world/ (Terrain, EventClearance, Spawner, NPCs, 8 Renderers)"]
    Engine --> Entities["src/entities/ (Player, Atmosphere + Renderers)"]
    Engine --> HUD["src/ui/hud/ (Canvas HUD)"]
    Engine --> Modals["src/ui/modals/ (VP, Fork, Navi, Coach, Pause)"]
    Engine --> Audio
    Engine --> Persist

    World --> Entities
    World --> Font
    World --> AudioPort["WorldAudioPort Interface"]
    World --> Domain["src/domain/ (FlowZone, TrailFamily, Gear, Landmarks, Guide, Advisor)"]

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
3. **`src/domain/`** kennt weder Canvas, DOM noch `AudioContext`. `EventGenerator` nutzt lediglich die reine Höhenmeter-Integration `calculateStageElevationHm` aus `TerrainMath`.
4. **Dependency Inversion in `Player` und `Terrain`:**
   - `Player` programmiert gegen das schmale Port-Interface `TerrainSampler` (`getOffset`, `getHeightAt`, `getSlopeAt`).
   - Welt-Renderer hängen vom schmalen Interface `WorldAudioPort` statt direkt von `SoundManager` ab.
5. **Single Source of Truth für Balancing:** `BALANCE_CONFIG` (`src/config/balanceConfig.ts`), `computeUpgradeMetrics()` (`src/domain/upgrades.ts`), `computeLoadoutStats()` (`src/domain/gearCatalog.ts`) und `FLOW_ZONE_CONSTANTS` (`src/domain/flowZone.ts`) werden identisch von Simulation, Pack-Editor, Basislager und Tests verwendet.

---

## 3. Dependency-Injection- & Lebenszyklus-Modell

`App` fungiert als **Composition Root** und besitzt alle langlebigen Singletons:

- **`SaveRepository`**: zentraler Zugriffspunkt für Fortschritt, Upgrades, Aussehen, Ausrüstungs-Schrank, Standard-Rucksack, Foto-Bestimmungsbuch, Trail-Familie, Coach-Tipps und Audio-Einstellungen.
- **`PhotoGalleryRepository`**: kapselt die dauerhafte IndexedDB-Speicherung aller aufgenommenen Etappen-Postkarten (gruppiert nach Etappe / Training) inkl. Fallback-Speicher.
- **`SoundManager`**: wird **einmalig** beim App-Start erzeugt und per Constructor Injection in jede `Game`-Instanz weitergereicht (exakt ein `AudioContext` pro Tab, inkl. `envBus`-Kopfhörerdämpfung und `TrailMusicEngine`).
- **`WorldMapRenderer`**: steuert den Hintergrund-Canvas im Hauptmenü und wird beim Etappenstart sauber gestoppt (`stop()`).
- **`Game`**: lebt exakt für die Dauer einer Etappe bzw. eines Freien Trainings. Beim Beenden ruft `App` `game.dispose()` auf:
  1. Stoppt den `requestAnimationFrame`-Loop (`cancelAnimationFrame`).
  2. Schließt aktive Modal-Listener (`activeModalCleanup`) und leert `onTrailTrackChanged`.
  3. Stoppt Trail-Musik (`stopTrailChillMusic()`, stellt offene Umgebungslautstärke wieder her) und Umgebungs-Loops (`stopAllAmbience()`).
  4. Entfernt alle `window`-Listener (`resize`, `wheel`, `keydown`) deterministisch via `InputController.dispose()` (`AbortController.abort()`).

---

## 4. Zentrale Laufzeit-Abläufe

### 4.1 Applikations-Start & View-Routing

```mermaid
stateDiagram-v2
    [*] --> Bootstrap: main.ts (installWebFonts + new App)
    Bootstrap --> WelcomeView: hasCreatedCharacter == false
    Bootstrap --> MainMenuView: hasCreatedCharacter == true

    WelcomeView --> WelcomeView: Sprachwechsel DE / EN
    WelcomeView --> CharacterCreator: Charakter erstellen
    CharacterCreator --> MainMenuView: Speichern (markCharacterCreated)

    MainMenuView --> CharacterCreator: Charakter anpassen
    MainMenuView --> PhotoGalleryModal: Album / Bestimmungsbuch / Freunde
    MainMenuView --> PackEditorModal: Rucksack packen & Shop (Standard / Tour)
    PackEditorModal --> ActiveGame: Tour starten (PackLoadout + StageForecast)
    MainMenuView --> ActiveGame: Schnellstart (Default-Setup) / Freies Training

    ActiveGame --> PauseModal: Taste ESC
    PauseModal --> ActiveGame: Weiterwandern (SPACE / ESC)
    PauseModal --> MainMenuView: Abbruch (+verdiente TP)

    ActiveGame --> InGameModal: VP / GPX-Handy [H] / Coach [I]
    InGameModal --> ActiveGame: Auswahl (+3,5s Event-Cooldown)

    ActiveGame --> StageSummaryModal: FINISHED / EXHAUSTED / TIMEOUT
    StageSummaryModal --> PackEditorModal: Nächste Etappe vorbereiten
    StageSummaryModal --> MainMenuView: Zur Wanderkarte
```

### 4.2 60-FPS High-Fidelity Frame-Pipeline (`Game.loop`)

Jeder Frame durchläuft eine streng geordnete **10-Schichten-Compositing-Pipeline** mit einheitlichem integer-gelocktem Kamera-Offset (`camX = Math.round(offset)`) und `P = 3`-Raster; der Foto-Modus (`[F]`) erfasst die Szene vor Prompts & HUD als saubere **Postkarte**:

```mermaid
sequenceDiagram
    participant Loop as Game.loop (rAF)
    participant Sim as Simulation (Atmosphere, Player, Terrain, Nav, Coach)
    participant Canvas as 2D Canvas Pipeline
    participant FX as ParticleSystem & LightingPostFx
    participant Photo as PhotoCaptureService
    participant HUD as Canvas HUD

    Loop->>Sim: update(dt) [clamped <= 0.1s]
    Note over Sim: Bankpause oder Marsch, IM FLOW, Wetter, Puls, Stamina, NPCs, Nav (Event-Deconfliction), VP/Fork/Coach
    Loop->>Canvas: 1. Atmosphere.draw (18-Band-Himmel, Sonne/Mond, Wolken, Adler/Ballon)
    Loop->>Canvas: 2. ParallaxRenderer (3 Ebenen + Horizont-Blending + Tiefennebel)
    Loop->>Canvas: 3. SceneryRenderer (SpriteAtlasCache Props mit SceneryClearingZones, 6px-Boden & TrailGrit)
    Loop->>Canvas: 4. Highlights, SignatureLandmarkRenderer, VPs/Schilder, Wildlife & NPCs (inkl. Trail-Familie)
    Loop->>FX: 5. ParticleSystem.draw + Foreground-Silhouetten
    Loop->>Canvas: 6. Player.draw (P=3 Hiker, Bank-Sitzpose, Musiknoten, Flow-Aura, Stirnlampe)
    Loop->>FX: 7. LightingPostFx.renderLightingPass (Golden-Hour/Nacht-Grade + Lichtkegel)
    Loop->>Canvas: 8. Atmosphere.drawWeatherOverlay (Nebel, Regen, Herzschlag-Vignette)
    opt pendingPhotoCapture == true
        Loop->>Photo: captureTrailPostcard() [vor Prompts & HUD -> reine Welt-Postkarte!]
    end
    Loop->>Canvas: 9. PromptStackRenderer (max 1 Aktionskarte, max 1 Micro-Toast, 0 Callouts bei Karte/Abzweig/Modal)
    Loop->>HUD: 10. HUD.draw (Control Center inkl. IM FLOW & [H]/[F]/[M]/[N], Top-Alert mit Vibrations-Shake, Dashboard + VP-Leiste, Bottom/Bench-Bar)
```

---

## 5. Querschnittsthemen (Cross-Cutting Concerns)

### 5.1 Räumliche & Zeitliche Event-Entflechtung (Zero-Overlap-Architektur)
- **Räumliche Prioritäts-Schutzzonen (`EventClearance.ts` + `Terrain.configureStageEvents`):**
  1. Start/Ziel (`±900 m`)
  2. Verpflegungsposten (`±640 m`)
  3. Exklusives Tour-Wahrzeichen (`±620 m` + `SceneryClearingZone` von `±265 px` gegen Häuser/Bäume)
  4. Vorgeplante Weggabelungen (`planStageForkKms`, mindestens `1,6 km` von VPs und `1,15 km` von Wahrzeichen entfernt, Schutzzone `±580 m`)
  5. Trail-Familie-Gefährten (`±560 m` Schutzzone, mindestens `1,1 km` Abstand zueinander)
  6. Bänke & interaktive Highlights (`HighlightSpawner`: niemals innerhalb einer Schutzzone, niemals zwei interaktive Spots in benachbarten 820-m-Sektoren)
  7. Zufällige Hilfesuchende (`NpcSystem`: werden bei Blockierung zu ruhigen Ambient-Wanderern `NONE` herabgestuft).
- **Zeitlicher Schutz:** `Game` erzwingt einen Single-Modal-Lock, löst offene GPX-Abzweige beim Öffnen von VP/Gabelung sauber auf und setzt nach jedem Modal bzw. Bank-Aufstehen `eventCooldownUntilMs` (`3,0–3,5 s`). `NavigationSystem` verschiebt Abzweige (`+0,45 km`), solange Events, Wahrzeichen, Bänke oder Cooldowns aktiv sind.

### 5.2 Kopfhörer-Audio-Routing & Multi-Genre-Musik (`AudioContextManager` + `TrailMusicEngine`)
- **Dual-Bus-Architektur:** Alle Natur-/Umgebungsgeräusche (Wind, Blätterdach, Regen, Wasser, Tierstimmen, Schritte, Wanderer-Grüße) laufen über `envBus` (`BiquadFilterNode` + `GainNode`). Bei aktivierter Trail-Musik (`[M]`) blendet `setHeadphonesMode(true)` den `envBus` weich auf `420 Hz` Lowpass & `0.22` Gain ab — als trüge man Kopfhörer — während `TrailMusicEngine` und UI-/Vibrations-SFX glasklar über `masterGain` laufen.
- **Lookahead-Sequencer (`TrailMusicEngine`):** Plant 16tel-Noten über ein `25 ms`-Intervall `130 ms` im Voraus gegen `ctx.currentTime` (inkl. Swing-Support für Lo-Fi) und beherrscht 6 stilistisch eigenständige Tracks (`Morgenlicht` → `Nebel im Tal` → `Sonnenpfad` → `Gipfelglück` → `Felsgrat-Rock` → `Gipfelsturm!`) mit `WaveShaperNode`-Overdrive-Gitarre, FM-Rhodes, Akustik-Strums und komplettem Drum-Kit.

### 5.3 Performance & Caching
- **Offscreen-Sprite-Atlas (`SpriteAtlasCache`), Partikel-Pool (max. 240), `PixelFont.textCache` (max. 450), `HudPrimitives`-Cache (max. 350), `TerrainMath`-Höhenmeter-Cache und `HighlightSpawner`-Sektor-Cache** halten konstante 60 FPS ohne Garbage-Collection-Spitzen.
- **Einheitliches Tastatur-System (`modalKeyboard.ts`):** Alle Overlays unterstützen einheitlich `[SPACE]`/`Enter` (Weiter/Bestätigen) und `[ESC]` (Schließen/Abbrechen) mit Open-Debounce und Capture-Phase-Listenern.

---

## 6. Architecture Decision Records (ADRs)

### ADR-001: Zero-Dependency Vanilla TypeScript + Canvas 2D
Kein UI-Framework und keine externe Game-Engine; 0 Runtime-Dependencies, ~137 kB gzipped Gesamt-Bundle, direkte Kontrolle über Frame-Timing, Audio und Listener-Lifecycles.

### ADR-002: Laufzeit-generierte TrueType-Pixel-Schriftart (`TrailPixel`)
Ein 10-Reihen-Bitmap-Glyphsatz (`glyphBitmaps.ts`) wird sowohl direkt für Canvas-Texte als auch durch einen reinen SFNT-Binary-Encoder (`ttfEncoder.ts`) für `TrailPixel` Regular (`400`) & Bold (`700`) via `FontFace` genutzt — 100 % Offline-Konsistenz zwischen Canvas und HTML-DOM.

### ADR-003: Zentraler `SoundManager` mit Kopfhörer-`envBus` & Lookahead-`TrailMusicEngine`
`SoundManager` komponiert 6 spezialisierte Audio-Module (`AudioContextManager`, `AmbienceEngine`, `MenuMusicSequencer`, `TrailMusicEngine`, `SfxSynthesizer`, `WildlifeSynthesizer`) als App-Singleton — kein `AudioContext`-Leak über Etappenwechsel, realistische Kopfhörer-Dämpfung und jitterfreie 148-BPM-Rock-Synthese.

### ADR-004: Einheitliches Balancing-Modell (`BALANCE_CONFIG` + `gearCatalog` + `flowZone`)
Alle Upgrade-Kosten, Caps, Rucksack-Gewichtsmodifikatoren, Gadget-Effekte und Flow-Zone-Parameter liegen zentral in `src/config/balanceConfig.ts` und `src/domain/` und werden identisch von Simulation, UI und Tests genutzt.

### ADR-005: Rückwärtskompatible Dual-Persistenz (`SaveRepository` + `PhotoGalleryRepository`)
Alle 14 `localStorage`-Keys werden abwärtskompatibel über `StorageLike` gekapselt (inkl. `v3`→`v4`-Migration); größere Postkarten-Daten-URLs lagern performant in IndexedDB (`PhotoGalleryRepository`), damit `localStorage`-Quotas nie überschritten werden.

### ADR-006: Zero-Dependency Unit-Testing (`node:test` + Vite Programmatic Build)
`scripts/run-tests.mjs` bündelt alle 13 Test-Suites (`tests/*.test.ts`) per Vite-API nach `.test-dist/` und führt 46 Tests in < 0,5 s über den eingebauten Node-22-Runner (`node --test`) aus.

### ADR-007: Zentrale Event-Entflechtung (`EventClearance`)
Alle räumlichen und zeitlichen Event-Quellen koordinieren sich über `EventClearance` (`ReservedZone`) und `Game`-Cooldowns, sodass Spieler auch auf 150-km-Ultra-Etappen niemals von sich überlagernden Quests, Wahrzeichen, Bänken oder Dialogen überfordert werden.
