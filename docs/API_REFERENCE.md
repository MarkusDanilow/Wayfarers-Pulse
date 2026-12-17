# RUSH & REST — Module & Class Reference

Vollständige technische Referenz aller **79 TypeScript-Module** unter `src/`, gegliedert nach Architektur-Schicht.

---

## 1. Entry Point & Composition Root (`2` Module)

| Modul | Klasse / Exports | Verantwortlichkeit |
| :--- | :--- | :--- |
| [src/main.ts](file:///m:/UntitledHikingGame/elevation-zone/src/main.ts) | *(Bootstrap)* | Registriert die In-Memory-Webfonts (`PixelFont.installWebFonts()`), mountet `<canvas id="gameCanvas">` + `<div id="ui-layer">` und instanziiert `new App()`. |
| [src/App.ts](file:///m:/UntitledHikingGame/elevation-zone/src/App.ts) | `App` | **Composition Root & View-Router.** Besitzt `SaveRepository`, `PhotoGalleryRepository`, den geteilten `SoundManager` und `WorldMapRenderer`. Orchestriert Welcome-Screen, Charakter-Editor, Weltkarte, Rucksack-Pack-Editor, Postkarten-Galerie/Bestimmungsbuch/Freunde, `Game`-Sessions, globale `ESC`-Pause und Etappen-Auswertung. |

---

## 2. Configuration Layer (`src/config/` — `3` Module)

| Modul | Exports | Beschreibung |
| :--- | :--- | :--- |
| [gameConfig.ts](file:///m:/UntitledHikingGame/elevation-zone/src/config/gameConfig.ts) | `PIXEL_UI_FONT`, `GAME_CONFIG` | Globale Konstanten für Terrain (`frequency`, `amplitude`, `sectorSize = 820`, `pixelSize = 8`), Player (`minEffort = 0.3`, `maxEffort = 2.0`, `baseStamina = 100`, `baseDrain = 0.0138`, `maxPhotosPerStage = 8`) und UI (`margin = 24`, `maxHudWidth = 1600`). |
| [balanceConfig.ts](file:///m:/UntitledHikingGame/elevation-zone/src/config/balanceConfig.ts) | `BALANCE_CONFIG` | Zentrale Tuning-Konstanten für alle Upgrade-Kurven/Caps (`maxLevel = 25`, `costGrowthBase = 1.12`, `costLinearStep = 80`), Etappen-Skalierung (Distanz, Cutoff-Tempo, Stern-Schwellen, TP-Prämien) und Physiologie-Parameter (`redlineBpm = 168`, `minStaminaCap = 22`). |
| [landscapeThemes.ts](file:///m:/UntitledHikingGame/elevation-zone/src/config/landscapeThemes.ts) | `LandscapeTheme`, `BiomeConfig`, `getLandscapeThemeForLevel()`, `buildBiomeConfig()` | Deterministische Zuweisung der 5 Landschaftsthemen (`FOREST`, `MEADOW`, `VILLAGE`, `CITY`, `ALPINE`) pro Etappe sowie Erzeugung der kompletten Farb-, Geometrie- und Bewuchs-Konfiguration. |

---

## 3. Utilities & Localization (`src/utils/`, `src/i18n/` — `3` Module)

| Modul | Exports | Beschreibung |
| :--- | :--- | :--- |
| [math.ts](file:///m:/UntitledHikingGame/elevation-zone/src/utils/math.ts) | `clamp()`, `deterministicHash()`, `lerpHex()`, `formatDurationHms()`, `formatHoursMinutes()` | Mathematische Basisfunktionen, deterministisches Hashing für prozedurale Platzierung, Hex-Farbinterpolation und Zeitformatierung. |
| [color.ts](file:///m:/UntitledHikingGame/elevation-zone/src/utils/color.ts) | `HslColor`, `hexToHsl()`, `hslToHex()`, `getSatSliderBg()`, `getLightSliderBg()` | Bidirektionale Hex↔HSL-Konvertierung und dynamische CSS-Gradienten für die 6×3 HSL-Schieberegler im Charakter-Editor. |
| [i18n.ts](file:///m:/UntitledHikingGame/elevation-zone/src/i18n/i18n.ts) | `Language`, `getLanguage()`, `setLanguage()`, `hasChosenLanguage()`, `tr()`, `t()` | Zweisprachiger Zustand (`de` / `en`), Persistenz unter `wayfarers_lang_v1` / `wayfarers_lang_chosen_v1` und Synchronisation von `<html lang>` & `document.title` (*RUSH & REST*). |

---

## 4. Domain Layer (`src/domain/` — `11` Module)

Reine, DOM-freie Geschäftslogik und gemeinsam genutzte Typverträge.

| Modul | Exports | Kern-API & Verantwortlichkeit |
| :--- | :--- | :--- |
| [types.ts](file:///m:/UntitledHikingGame/elevation-zone/src/domain/types.ts) | `WeatherType`, `BodyGenderStyle`, `HairOrHeadgearStyle`, `PlayerAppearance`, `PlayerUpgrades`, `CapturedPhoto`, `PlayerNotification`, `PlayerActionType`, `HikingEventConfig`, `GameOverStats`, `PauseSnapshot`, `NavStatus`, `CoachTip`, `TerrainSampler` | Zentrale Typdefinitionen und Port-Interfaces (`TerrainSampler`) für lose Kopplung zwischen Simulation, Welt und UI. |
| [appearance.ts](file:///m:/UntitledHikingGame/elevation-zone/src/domain/appearance.ts) | `DEFAULT_APPEARANCE`, `APPEARANCE_PRESETS`, `getBodyTypeLabel()`, `getHairStyleLabel()`, `normalizeAppearance()`, `createRandomAppearance()` | Charakter-Presets, übersetzte Labels, Zufallsgenerator sowie Abwärtsmigration alter Frisur-IDs. |
| [upgrades.ts](file:///m:/UntitledHikingGame/elevation-zone/src/domain/upgrades.ts) | `MAX_UPGRADE_LEVEL`, `DEFAULT_UPGRADES`, `clampUpgradeLevel()`, `normalizeUpgrades()`, `getUpgradeCost()`, `computeUpgradeMetrics()` | Upgrade-Kostenkurve und spielwirksame Upgrade-Metriken (`UpgradeMetrics`) als Single Source of Truth. |
| [EventGenerator.ts](file:///m:/UntitledHikingGame/elevation-zone/src/domain/EventGenerator.ts) | `EventGenerator`, `StageRewardBreakdown` | Generiert Etappen 1–100 (`getEventForLevel`), Themen-Namen in DE/EN, Sterne (`calculateStars`), Cutoff-Strings und die vollständige TP-Prämienrechnung (`calculateStageRewards`, inkl. Flow-Zone-TP). |
| [gearCatalog.ts](file:///m:/UntitledHikingGame/elevation-zone/src/domain/gearCatalog.ts) | `SHOE_CATALOG`, `JACKET_CATALOG`, `PACK_CATALOG`, `GADGET_CATALOG`, `OwnedGearInventory`, `PackLoadout`, `LoadoutStats`, `computeLoadoutStats()`, `normalizeOwnedGear()`, `normalizeLoadout()` | Ausrüstungs-Katalog (Schuhe, Jacken, Rucksäcke, 4 Spezial-Gadgets: Trekkingstöcke, Powerbank, Telelinse, Thermoskanne) sowie Gewichts-, Ultralight-/Überladungs- und Perk-Berechnung. |
| [stageForecast.ts](file:///m:/UntitledHikingGame/elevation-zone/src/domain/stageForecast.ts) | `StageForecast`, `generateStageForecast()` | Deterministischer Wetter-, Regenwahrscheinlichkeits-, Gelände- & Steigungsbericht vor jeder Etappe für den Rucksack-Pack-Editor. |
| [signatureLandmarks.ts](file:///m:/UntitledHikingGame/elevation-zone/src/domain/signatureLandmarks.ts) | `SIGNATURE_LANDMARKS`, `SignatureLandmarkDef`, `getSignatureLandmarkForLevel()`, `getSignatureLandmarkWorldX()`, `getSignatureLandmarkName()`, `getSignatureLandmarkTeaser()` | 20 einzigartige Tour-Sonderwahrzeichen unregelmäßig verteilt von Etappe #1 bis #100 (z. B. *Altes Forst-Viadukt* #1, *Der Eiserne Turm* #12, *Nostalgie-Riesenrad* #63, *Krone der 100 Gipfel* #100) mit Vorab-Ankündigung und deterministischer, VP-/Schild-freier Weltposition. |
| [fieldGuide.ts](file:///m:/UntitledHikingGame/elevation-zone/src/domain/fieldGuide.ts) | `FIELD_GUIDE_CATALOG`, `FieldGuideEntry`, `FieldGuideProgress`, `normalizeFieldGuideProgress()`, `recordFieldGuideDiscovery()` | 34-teiliges Foto-Bestimmungsbuch (Wildtiere, Natur, Architektur, Atmosphäre & 20 Sonder-Wahrzeichen bis Level 100) inkl. Erstentdeckungs-TP-Boni. |
| [flowZone.ts](file:///m:/UntitledHikingGame/elevation-zone/src/domain/flowZone.ts) | `FLOW_ZONE_CONSTANTS`, `EffortBand`, `FlowGuidance`, `getOptimalEffortBand()`, `evaluateFlowZone()` | Dynamischer `IM FLOW`-Sweet-Spot abhängig von Steigung, Puls und Krisenstatus inkl. Einrast-/Abkling-Parametern und 1-km-Flow-Prämien. |
| [trailFamily.ts](file:///m:/UntitledHikingGame/elevation-zone/src/domain/trailFamily.ts) | `TRAIL_FAMILY_CATALOG`, `CompanionDef`, `TrailFamilyProgress`, `pickStageCompanions()`, `getCompanionBondTier()`, `recordCompanionInteraction()` | 6 wiederkehrende Gefährten (*Hannes, Mira, Kaito, Freya, Mateo, Oma Gerda*) mit 3-Sterne-Freundschaftsstufen, individuellen Geschenken und Dialogzeilen. |
| [aidStationAdvisor.ts](file:///m:/UntitledHikingGame/elevation-zone/src/domain/aidStationAdvisor.ts) | `AidStationRecommendation`, `recommendAidStationChoice()` | Situativer Verpflegungsposten-Berater: wertet Energie, MAX-Cap, Vorräte, Blase/Pflaster, Akku und verbleibenden Zeitpuffer aus, um dynamisch `EXPRESS`, `BROTH` oder `MEDICAL` als `[SPACE]`-Tipp zu empfehlen. |

---

## 5. Persistence Layer (`src/persistence/` — `2` Module)

### [SaveRepository.ts](file:///m:/UntitledHikingGame/elevation-zone/src/persistence/SaveRepository.ts)
Kapselt den kompletten Spielstand über das injizierbare Interface `StorageLike` (`14` `localStorage`-Schlüssel + `2` i18n-Schlüssel):

| `localStorage`-Schlüssel | Datentyp | Beschreibung |
| :--- | :--- | :--- |
| `wanderer_player_level_v2` | `number` | Aktuell freigeschaltete Etappe (`1..100`). |
| `wanderer_trail_points_v2` | `number` | Kontostand Trail-Punkte (`TP`). |
| `wanderer_stage_stars_v1` | `JSON Record<number, number>` | Höchste erreichte Sterne (`1..3`) pro Etappe. |
| `wanderer_stage_best_times_v1` | `JSON Record<number, number>` | Schnellste Zielzeit (Sekunden) pro Etappe für den PB-Bonus. |
| `wanderer_char_initialized_v1` | `'true' \| 'false'` | Ob Welcome-Screen & Charakter-Editor absolviert wurden. |
| `wanderer_appearance_v4` *(Fallback: `v3`)* | `JSON PlayerAppearance` | Charakter-Aussehen (Körperform, Frisur, 6 Hex-Farben). |
| `wanderer_upgrades_v1` | `JSON PlayerUpgrades` | Ausbaustufen (`shoeLevel`, `cardioLevel`, `packLevel`, `weatherLevel`). |
| `wanderer_seen_coach_tips_v2` | `JSON string[]` | Bereits angezeigte Wander-Coach-Tipps. |
| `wanderer_music_muted` | `'true' \| 'false'` | Stummschaltung der Menümusik. |
| `wanderer_owned_gear_v1` | `JSON OwnedGearInventory` | Freigeschaltete Schuhe, Jacken, Rucksäcke & Spezial-Gadgets. |
| `wanderer_default_loadout_v1` | `JSON PackLoadout` | Gespeichertes Standard-Rucksack-Setup für Schnellstarts. |
| `wanderer_field_guide_v1` | `JSON FieldGuideProgress` | Entdeckte Bestimmungsbuch-Einträge (Erstfund & Fotocounter). |
| `wanderer_trail_family_v1` | `JSON TrailFamilyProgress` | Freundschafts-XP, Begegnungen & letzte Etappe je Gefährte. |
| `wanderer_intro_completed_v1` | `'true' \| 'false'` | Ob die spielbare 8-Schritte-Intro-Tour bereits abgeschlossen/übersprungen wurde (Legacy-Saves mit `charCreated=true` bleiben verschont). |
| `wayfarers_lang_v1` / `wayfarers_lang_chosen_v1` | `'de' \| 'en'` / `'true'` | Aktive Sprache (verwaltet in `src/i18n/i18n.ts`). |

### [PhotoGalleryRepository.ts](file:///m:/UntitledHikingGame/elevation-zone/src/persistence/PhotoGalleryRepository.ts)
Persistiert aufgenommene Postkarten (`SavedGalleryPhoto`) dauerhaft in **IndexedDB** (`rush_and_rest_gallery_v1`, mit automatischem In-Memory-Fallback für Node/Tests) inkl. Gruppierung nach Etappe (`Level 1`, `Level 2`, ..., `Training`) und Löschfunktion.

---

## 6. High-Fidelity Graphics, Lighting & Typography (`src/rendering/` — `7` Module)

| Modul | Exports | Beschreibung |
| :--- | :--- | :--- |
| [PixelArtPrimitives.ts](file:///m:/UntitledHikingGame/elevation-zone/src/rendering/PixelArtPrimitives.ts) | `shadeHex()`, `blendHex()`, `snap()`, `fillOutlinedPixelRect()`, `drawPixelEllipse()`, `drawShadedFoliagePuff()`, `drawPixelDitherStrip()`, `drawGabledPixelRoof()`, `drawPixelGlow()` | Low-Level-16-Bit-Pixel-Art-Primitive auf dem ganzzahligen Raster (`P = 3`). |
| [SpriteAtlasCache.ts](file:///m:/UntitledHikingGame/elevation-zone/src/rendering/SpriteAtlasCache.ts) | `SpriteAtlasCache`, `BakedSprite` | Offscreen-Sprite-Atlas für `P = 3`: bäckt Bäume, Totholz, Gestrüpp, Holzpolter, Hochsitze, Bildstöcke, Fachwerk-/Stadthäuser, Burgruinen, Aussichtstürme, Steinmännchen und Weidezäune einmalig vor. |
| [ParticleSystem.ts](file:///m:/UntitledHikingGame/elevation-zone/src/rendering/ParticleSystem.ts) | `ParticleSystem`, `WorldParticleKind` | Gekappter Welt-Partikel-Pool (max. 240) für Schritte, Rauch, Wasserfall-Gischt, Funken, Konfetti und Specht-Holzspäne. |
| [LightingPostFx.ts](file:///m:/UntitledHikingGame/elevation-zone/src/rendering/LightingPostFx.ts) | `LightingPostFx`, `LightSource` | Horizont-Nebel, Tiefennebel-Schleier und additiver Post-Lighting-Pass (Golden-Hour/Nacht + Lichtkegel). |
| [glyphBitmaps.ts](file:///m:/UntitledHikingGame/elevation-zone/src/rendering/font/glyphBitmaps.ts) | `GLYPH_BITMAPS`, `hasGlyphBitmap()`, `getGlyphBitmap()`, `PIXEL_FONT_5X7` | 10-Reihen-Proportional-Bitmap-Font (DE/EN) sowie 5×7-HUD-Font (inkl. `ÄÖÜ`, `↑↓`, `<>` und `★`). |
| [ttfEncoder.ts](file:///m:/UntitledHikingGame/elevation-zone/src/rendering/font/ttfEncoder.ts) | `buildTtfBuffer()`, `calcSfntChecksum()` | Reiner binärer SFNT-TrueType-Encoder (10 Tabellen, Prüfsumme `0xB1B0AFBA`). |
| [PixelFont.ts](file:///m:/UntitledHikingGame/elevation-zone/src/rendering/font/PixelFont.ts) | `PixelFont`, `PixelTextOptions` | Offscreen-gecachter Canvas-Textrenderer und `installWebFonts()` für `TrailPixel` (400 & 700). |

---

## 7. Procedural Web Audio Subsystem (`src/audio/` — `7` Module)

```mermaid
flowchart LR
    subgraph EnvSources["Umgebungs-Quellen (gedämpft bei Kopfhörern)"]
        Wind["AmbienceEngine (Wind, Blätter, Regen, Wasser)"]
        Wild["WildlifeSynthesizer (Vögel, Kauz, Specht, Tiere)"]
        EnvSfx["SfxSynthesizer (Schritte, Wanderer-Grüße)"]
    end

    subgraph DirectSources["Direkt-Quellen (glasklar in Kopfhörern)"]
        TrailMusic["TrailMusicEngine (6 Multi-Genre-Songs, Lookahead)"]
        MenuMusic["MenuMusicSequencer (Akustik-Menümusik)"]
        UiSfx["SfxSynthesizer (Vibration, Navi-Ping, Kamera, Items, Fanfaren)"]
    end

    EnvSources --> EnvBus["envBus: Lowpass (20kHz ↔ 420Hz) + Gain (1.0 ↔ 0.22)"]
    EnvBus --> Master["masterGain (1.05)"]
    DirectSources --> Master
    Master --> Comp["DynamicsCompressorNode (-18 dB, 3:1)"]
    Comp --> Dest["ctx.destination"]
```

| Modul | Klasse / Exports | Verantwortlichkeit |
| :--- | :--- | :--- |
| [AudioContextManager.ts](file:///m:/UntitledHikingGame/elevation-zone/src/audio/AudioContextManager.ts) | `AudioContextManager`, `ReadyAudioNodes` | Einziger `AudioContext`, Master-Gain, Dynamikkompressor, `envBus` mit `setHeadphonesMode()` (`420 Hz` / `0.22` Gain), Pink-Noise-Buffer, User-Gesture-Unlock (`AbortController`), Node-SSR-Guard und `dispose()`. |
| [AmbienceEngine.ts](file:///m:/UntitledHikingGame/elevation-zone/src/audio/AmbienceEngine.ts) | `AmbienceEngine`, `SpatialWaterKind` | Kontinuierliche Wind-, Blätterdach-, Regen- und räumliche Wasser-Loops über `envBus`. |
| [MenuMusicSequencer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/audio/MenuMusicSequencer.ts) | `MenuMusicSequencer` | 4-Sektionen-Akustik-Menümusik (`A -> B -> A' -> C`) plus Aufbruchs-Melodie (`playStartMarchMelody`). |
| [TrailTrackCatalog.ts](file:///m:/UntitledHikingGame/elevation-zone/src/audio/TrailTrackCatalog.ts) | `TRAIL_TRACK_DEFS`, `TrailTrackDef`, `BarChord`, `SongSection`, `TrailMusicMood`, `TrailMusicStyle` | 18 vollständige Multi-Sektionen-Songs (`24–36` Takte, je ca. 52–85 Sek.) über 9 Stimmungen (`CALM`, `SAD`, `CHILL`, `MELODIC`, `HAPPY`, `UPBEAT`, `ROCK`, `ENERGY`, `METAL`) und 15 Genre-Stile. |
| [TrailMusicEngine.ts](file:///m:/UntitledHikingGame/elevation-zone/src/audio/TrailMusicEngine.ts) | `TrailMusicEngine`, `TRAIL_TRACK_DEFS`, `TrailTrackInfo`, `TrailMusicMood`, `TrailMusicStyle`, `TrailMusicContext` | 18-Song-Multi-Genre-Synthesizer-Workstation (15 Genre-Arranger) mit Lookahead-Sequencer (`25 ms` / `130 ms`), Sektions-Dynamik & Übergangs-Fills, Konzertflügel, Streicher/Cello, Clean-E-Gitarre, FM-Rhodes, Overdrive-Rock- & High-Gain-Metal-Gitarren (`WaveShaperNode` + Scooped-Mid-EQ), Synths und Drum-Kit inkl. Ride & Toms. |
| [SfxSynthesizer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/audio/SfxSynthesizer.ts) | `SfxSynthesizer` | Schritte & Grüße (über `envBus`), Herzschlag, Trinken, Essen, Pflaster, Jacke, Kamera, Navi-Ping, **Handy-Taschenvibration (`playPhoneVibration` + Web Vibration API)**, Flow-Zone-Chime und Fanfaren. |
| [WildlifeSynthesizer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/audio/WildlifeSynthesizer.ts) | `WildlifeSynthesizer` | Alle Tierstimmen & Naturgeräusche (über `envBus`): 4 Vogelarten, Grillen, Donner, Laubrascheln, Waldkauz, Buntspecht, Eichhörnchen, Hase, Reh/Steinbock. |
| [SoundManager.ts](file:///m:/UntitledHikingGame/elevation-zone/src/audio/SoundManager.ts) | `SoundManager`, `WorldAudioPort` | Einheitliche DI-Fassade über alle 6 Audio-Subsysteme inkl. `toggleTrailChillMusic()`, `nextTrailTrack()`, `getCurrentTrailTrackInfo()` und `setOnTrailTrackChanged()`. |

---

## 8. Entities Layer (`src/entities/` — `4` Module)

| Modul | Klasse / Exports | Verantwortlichkeit |
| :--- | :--- | :--- |
| [Player.ts](file:///m:/UntitledHikingGame/elevation-zone/src/entities/Player.ts) | `Player` | Reine Simulations-Entität: Loadout-Gewicht & Gadget-Perks (`applyPackLoadout`), Geschwindigkeit, Marschuhr, Höhenmeter, Herzfrequenz & Laktat, Ausdauer & MAX-Cap, `IM FLOW`-Ladung & 1-km-Bonus, Bank-Erholung (`restOnBench`), Thermobalance, Blasenrisiko, Mental-Tief, Vorräte (`[1]`–`[4]`), Akku, Umweg und Fotoalbum. |
| [PlayerSpriteRenderer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/entities/PlayerSpriteRenderer.ts) | `drawCharacterSprite()`, `drawPlayerEntity()`, `PLAYER_SPRITE_P` | 16-Bit-Charakter-Renderer inkl. **Sitzpose auf der Holzbank**, schwebender **Musiknoten bei Kopfhörern**, Flow-Aura, Tief-Wolke, Atemwölkchen, Aktionspartikel und Stirnlampe. |
| [Atmosphere.ts](file:///m:/UntitledHikingGame/elevation-zone/src/entities/Atmosphere.ts) | `Atmosphere` | 24-Stunden-Uhr, Sonnenhöhe, Nachtfaktor, Forecast-Synchronisation (`configureFromForecast`), Wetter-Zustandsautomat, Windböen, Regenbogen und Partikel-Pools. |
| [AtmosphereRenderer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/entities/AtmosphereRenderer.ts) | `AtmosphereRenderer`, `AtmosphereVisualState` | 18-Band-Himmel, Sterne, God-Rays, Pixel-Regenbogen, Wolken, Vögel, Schmetterlinge, Nebel, Regen und Herzschlag-Vignette. |

---

## 9. World & Terrain Layer (`src/world/` — `16` Module)

| Modul | Exports | Verantwortlichkeit |
| :--- | :--- | :--- |
| [types.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/types.ts) | `HighlightType`, `SectorHighlight`, `WildlifeState`, `HikerNeedType`, `HikerNPC`, `CardIconType`, `ForegroundCardData`, `FloatingTextItem`, `WorldInteractionResult` | Welt-Datenmodelle inkl. `REST_BENCH`, `SIGNATURE_LANDMARK` und `COMPANION_GREET`. |
| [EventClearance.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/EventClearance.ts) | `ReservedZone`, `ReservedZoneKind`, `isWorldXClear()`, `findClearWorldXInRange()`, `planStageForkKms()` | Zentrale räumliche Entflechtung & Weggabelungs-Planung, damit niemals zwei Events/Wahrzeichen/Bänke/VPs/Gefährten überlappen. |
| [TerrainMath.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/TerrainMath.ts) | `RouteOverrideType`, `RouteOverrideState`, `sampleTerrainNoise()`, `getSpatialRouteFactorAt()`, `sampleHeightAt()`, `samplePixelHeightAt()`, `sampleSlopeAt()`, `getSlopeSurfaceColor()`, `calculateStageElevationHm()` | Reine Höhen-, Steigungs- und Farb-Mathematik inkl. `350 m` Grat-/Talweg-Rampe und gecachter Höhenmeter-Integration. |
| [HighlightSpawner.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/HighlightSpawner.ts) | `HighlightSpawner` | Platziert Holz-Rastbänke, Beeren, Stempel, Quellen, Gipfel, Seen, Burgen, Türme und passive Natur streng außerhalb aller `ReservedZone`-Radien (niemals benachbarte interaktive Sektoren) und liefert Foto-Motiverkennung. |
| [NpcSystem.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/NpcSystem.ts) | `NpcSystem` | Plant & spawnt wiederkehrende Trail-Familie-Gefährten (mit Side-by-Side-Mitgehen) sowie reguläre Mitwandernde/Überholer; stuft Hilfesuchende in blockierten Zonen automatisch auf `NONE` herab. |
| [TrailObstacleSystem.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/TrailObstacleSystem.ts) | `TrailObstacleSystem`, `TrailObstacle`, `TrailObstacleKind` | Spawnt taktile Boden-Passagen (`ROOTS`, `PUDDLE`, `BOULDERS`) ausschließlich auf freien Rush-Abschnitten (außerhalb aller Schutzzonen/Bänke/Abzweige) mit großzügigem `[SPACE]`-Trittfenster. |
| [Terrain.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/Terrain.ts) | `Terrain` | Welt-Koordinator (`TerrainSampler`): orchestriert `configureStageEvents()`, `TrailObstacleSystem`, `hasInteractiveEventNear()`, `SceneryClearingZone`, `tryInteractAtPlayer()`, Foto-Analyse und die 9 spezialisierten Welt-Renderer. |

### World Renderers (`src/world/renderers/` — `9` Module)
| Modul | Exports | Verantwortlichkeit |
| :--- | :--- | :--- |
| [ParallaxRenderer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/renderers/ParallaxRenderer.ts) | `drawParallaxLayers()`, `drawForegroundGrassSilhouette()` | 3-stufiges Panorama, Tiefennebel, Windräder & Vordergrund-Gras. |
| [SceneryRenderer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/renderers/SceneryRenderer.ts) | `SceneryClearingZone`, `drawSceneryProps()`, `drawGroundProfile()`, `getAlignedGroundStartX()` | Mittelgrund-Props mit strikten **Lichtungs-/Platz-Schutzzonen (`SceneryClearingZone`)** um Wahrzeichen & VPs sowie welt-gelocktes Bodenprofil (kein Scroll-Ruckeln). |
| [TrailGritRenderer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/renderers/TrailGritRenderer.ts) | `getTrailGritFactor()`, `drawTrailSurfaceGrit()` | Pfützen, Wurzeln, Pflasterrisse, Unkraut, Poller & Mikro-Zonen-Rauheit. |
| [TrailObstacleRenderer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/renderers/TrailObstacleRenderer.ts) | `drawTrailObstacles()` | Rendert 16-Bit-Wurzeln, schimmernde Pfützen und Felsstufen direkt auf dem Pfad inkl. dezentem goldenen Timing-Pfeil (und `[SPACE]`-Keycap nur bei den ersten 3 Hindernissen). |
| [LandmarkRenderer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/renderers/LandmarkRenderer.ts) | `drawPixelStartArch()`, `drawPixelFinishArena()`, `drawBustlingVP()`, `drawStandardKmSign()`, `drawRestBench()`, `drawSpringFountain()`, `drawSummitVista()`, `drawMountainLake()`, `drawBerryPatch()`, `drawTrailShrine()`, `drawCastleRuin()`, `drawLookoutTower()`, `drawWideRiver()`, `drawStreamWithBridge()`, `drawCliffWaterfall()` | Alle großen Wegmarken, Holz-Rastbänke, Verpflegungsposten, 5-km-Wegweiser, Gewässer und interaktive Spots. |
| [SignatureLandmarkRenderer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/renderers/SignatureLandmarkRenderer.ts) | `drawSignatureLandmark()` | Individuell gepixelte 16-Bit-Wahrzeichen für alle 20 Sonder-Sehenswürdigkeiten von Etappe #1 bis #100 (u. a. Viadukt, Windmühle, Märchenschloss, Eiserner Turm, Bergpagode, Riesenrad, Kristallgrotte, Dampflok-Viadukt, Polarlicht-Glaskuppel & Krone der 100 Gipfel). |
| [WildlifeRenderer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/renderers/WildlifeRenderer.ts) | `drawFleeingWildlife()`, `drawOwlTree()`, `drawSquirrelTree()`, `drawWoodpeckerTree()`, `drawRustlingBush()` | Animierte Wildtiere inkl. räumlicher Auslösung ihrer Stimmen. |
| [NpcRenderer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/renderers/NpcRenderer.ts) | `drawDynamicHikers()` | Mitwandernde, Trail-Familie-Gefährten (mit Namens-/Stern-Badge & Begleit-Sprechblase), Stirnlampen und Ziel-Jubel. |
| [PromptStackRenderer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/renderers/PromptStackRenderer.ts) | `drawForegroundPrompts()` | Strikter **1-Fokus-Prompt-Stack**: max. 1 Aktionskarte, max. 1 Micro-Toast, 0 Ambient-Callouts bei aktiver Karte/Abzweig/Bankpause/Modal. |

---

## 10. Game Engine Layer (`src/engine/` — `7` Module)

| Modul | Klasse / Exports | Verantwortlichkeit |
| :--- | :--- | :--- |
| [Game.ts](file:///m:/UntitledHikingGame/elevation-zone/src/engine/Game.ts) | `Game`, `GameDependencies` | Zentraler Game-Loop-Orchestrator inkl. spielbarem Intro-Modus (mit Blur-Briefing-Modals), `EventDirector`-Anbindung, Bank-Pausenmodus, 18-Song-Playlist-Steuerung (`[M]`/`[N]`), Single-Modal-Lock und Endbedingungen. |
| [EventDirector.ts](file:///m:/UntitledHikingGame/elevation-zone/src/engine/EventDirector.ts) | `EventDirector`, `QueuedTrailEventKind`, `EventDirectorOptions` | Zentrale FIFO-Event-Queue: garantiert maximal 1 aktives dynamisches Event (Regenfront oder GPX-Abzweigung), hält ruhige Abstände (~10 s) zwischen Ereignissen ein und wartet bei nahen Buddys, Highlights, VPs oder Modals. |
| [IntroTutorialDirector.ts](file:///m:/UntitledHikingGame/elevation-zone/src/engine/IntroTutorialDirector.ts) | `IntroTutorialDirector`, `IntroStepId`, `IntroDirectorCallbacks` | Choreografiert die spielbare 11-Schritte-Intro-Tour live auf dem Trail (Gangarten → Wurzeln → voller Regen- & Sonnen-Zyklus → Vorräte → Pflaster → Foto → Musik → GPX-Abzweig → Rastbank → VP1 → Zielbogen) inkl. pausierter Briefings, Auto-Retry und natürlicher Horizont-Annäherung. |
| [InputController.ts](file:///m:/UntitledHikingGame/elevation-zone/src/engine/InputController.ts) | `InputController`, `GameInputCallbacks` | Verwaltet `resize`, `wheel` und `keydown` via `AbortController` inkl. OS-Key-Repeat-Schutz für alle diskreten Tasten (`[1–4]`, `[H]`, `[F]`, `[M]`, `[N]`, `[I]`, `[SPACE]`). |
| [NavigationSystem.ts](file:///m:/UntitledHikingGame/elevation-zone/src/engine/NavigationSystem.ts) | `NavigationSystem` | Plant GPX-Abzweigungen (`380 m` Reaktionsraum + doppelte Taschenvibration bei Kopfhörern, `320 m` ohne) und übergibt fällige Abzweige geordnet an den `EventDirector`. |
| [CoachSystem.ts](file:///m:/UntitledHikingGame/elevation-zone/src/engine/CoachSystem.ts) | `CoachSystem` | On-Demand-Situationshilfe via `[I]`/`[?]` (automatische Tutorial-Popups sind ab Etappe 1 durch die Intro-Tour ersetzt). |
| [PhotoCaptureService.ts](file:///m:/UntitledHikingGame/elevation-zone/src/engine/PhotoCaptureService.ts) | `captureTrailPostcard()` | Schneidet vor Prompts & HUD eine scharfe `640×360`-Pixel-Postkarte motivzentriert aus, nutzt 2× Tele-Zoom + goldenen Autofokus-Sucherrahmen (`AF`) für Wildtiere/Gefährten und speichert das Foto im Album & Bestimmungsbuch. |

---

## 11. UI Layer (`src/ui/` — `17` Module)

### Canvas HUD (`src/ui/hud/` — `4` Module)
| Modul | Exports | Beschreibung |
| :--- | :--- | :--- |
| [HudPrimitives.ts](file:///m:/UntitledHikingGame/elevation-zone/src/ui/hud/HudPrimitives.ts) | `HudPrimitives` | Gecachter 5×7-Pixeltext (optional schattenfrei für helle Karten/Pergament), moosige Holzrahmen (`drawNatureBox`) und animiertes Pixel-Herz. |
| [HotbarRenderer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/ui/hud/HotbarRenderer.ts) | `drawStardewHotbar()`, `HotbarRenderParams` | Handgefertigte Stardew-Valley-inspirierte 8-Slot-Eichenholz-Inventarleiste (`[1–4]` | `[H/F/M/N]`) mit Pergament-Kacheln, 16-Bit-Item-Sprites, Dringlichkeits-/Intro-Markierung und Song-Banner. |
| [TrailNaviMapRenderer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/ui/hud/TrailNaviMapRenderer.ts) | `drawTrailNaviMap()`, `NAVI_PHONE_W`, `NAVI_PHONE_H`, `MiniMapMarker` | Outdoor-Navigations-Smartphone oben rechts: Live-Uhr & Akku, topografische Karte mit blauer GPX-Route, Abzweig-Pfeilen, VP-/Wahrzeichen-/Highlight-/Bank-Pins, 1:1-Höhenprofil, Steigung, Zeitlimit (`MAX`), Ziel-Prognose (`CA.`) & Zeitpuffer (`LUFT`). |
| [HUD.ts](file:///m:/UntitledHikingGame/elevation-zone/src/ui/hud/HUD.ts) | `HUD`, `HudGameSnapshot`, `IntroHudBanner` | Ultra-minimalistischer Canvas-HUD-Koordinator: kompakte Vital-Pille oben links (inkl. `SCHUH %` Reibungs-Anzeige), `TrailNaviMapRenderer` oben rechts, `HotbarRenderer` unten, Top-Center Aktions-Alert, Bank-Pausenleiste, `[TAB]`-Pur-Modus und Kamera-Sucherblitz. |

### In-Game Modals (`src/ui/modals/` — `7` Module)
| Modul | Exports | Beschreibung |
| :--- | :--- | :--- |
| [modalKeyboard.ts](file:///m:/UntitledHikingGame/elevation-zone/src/ui/modals/modalKeyboard.ts) | `bindModalKeys()`, `renderModalKeyFooter()`, `ModalKeyboardOptions` | Einheitliche Capture-Phase-Tastatursteuerung (`[SPACE]`/`Enter` = Weiter, `[ESC]` = Schließen) mit Open-Debounce. |
| [IntroFlowModals.ts](file:///m:/UntitledHikingGame/elevation-zone/src/ui/modals/IntroFlowModals.ts) | `renderIntroWelcomeModal()`, `renderIntroCompleteModal()` | Einladender Intro-Willkommens-Screen direkt am Startbogen sowie feierlicher „Glückwunsch – Intro geschafft!“-Abschluss-Screen (inkl. `+50 TP`-Starthilfe-Badge). |
| [CoachModal.ts](file:///m:/UntitledHikingGame/elevation-zone/src/ui/modals/CoachModal.ts) | `renderCoachModal()` | Pergament-Wander-Coach-Popup (`[I]` / `[?]`) mit Tipp-Reset. |
| [AidStationModal.ts](file:///m:/UntitledHikingGame/elevation-zone/src/ui/modals/AidStationModal.ts) | `renderAidStationModal()`, `AidStationChoice` | Diegetische **VP-Hütten-Tafel** (rot-weißes Markisendach, 3 visuelle Rast-Karten, dynamische `[SPACE]`-Tipp-Empfehlung aus `aidStationAdvisor`). |
| [TrailForkModal.ts](file:///m:/UntitledHikingGame/elevation-zone/src/ui/modals/TrailForkModal.ts) | `renderTrailForkModal()`, `TrailForkChoice` | Holz-Wegweiser-Schilder: Felsgrat-Abkürzung (`-0,8 km bis Ziel`, `[1]`) vs. Flacher Uferweg (`[2]` / `[SPACE]` / `[ESC]`). |
| [PhoneNaviModal.ts](file:///m:/UntitledHikingGame/elevation-zone/src/ui/modals/PhoneNaviModal.ts) | `renderPhoneNaviModal()`, `NavDirection` | Pixel-Smartphone (`[H]`) mit GPX-Track-Karte, `[1]`/`[2]`- & Pfeiltasten, `[SPACE]` GPX folgen und `[ESC]` Wegstecken. |
| [PauseModal.ts](file:///m:/UntitledHikingGame/elevation-zone/src/ui/modals/PauseModal.ts) | `renderPauseModal()` | Pergament-Wanderpass mit adaptiver Etappen-/VP-Leiste (überlappungsfrei auch auf 150-km-Ultras mit 15+ VPs) und sauber ausgerichtetem 2×4-Shortcut-Raster. |

### Menu & Overlay Views (`src/ui/views/` — `7` Module)
| Modul | Exports | Beschreibung |
| :--- | :--- | :--- |
| [WelcomeView.ts](file:///m:/UntitledHikingGame/elevation-zone/src/ui/views/WelcomeView.ts) | `renderWelcomeView()` | Erststart-Screen mit *Rush & Rest*-Wappen, DE/EN-Sprachwahl und Lagerfeuer-Diorama. |
| [WorldMapRenderer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/ui/views/WorldMapRenderer.ts) | `WorldMapRenderer`, `MapNodeCoord` | Animierte Pixel-Art-Weltkarte mit Etappenpfad, Basislager, Wasserfall und Spieler-Marker. |
| [MainMenuView.ts](file:///m:/UntitledHikingGame/elevation-zone/src/ui/views/MainMenuView.ts) | `renderMainMenuView()` | Hauptmenü mit *Rush & Rest*-Logo, Kopfleiste (TP, Album/Freunde, Musik, Sprache, Charakter), 2×2-Basislager-Upgrades, Tour-Vorschau (inkl. Sonder-Wahrzeichen-Ankündigung) sowie Schnellstart vs. Packtisch. |
| [PackEditorModal.ts](file:///m:/UntitledHikingGame/elevation-zone/src/ui/views/PackEditorModal.ts) | `renderPackEditorModal()` | Diegetischer **Hütten-Packtisch** mit 2 Reitern (`Rucksack packen & Gadgets` / `Ausrüstungs-Schrank & Shop`), Wetter-/Geländebericht, Sonder-Wahrzeichen-Hinweis, Live-Gewichtsbalken (Ultralight bis Überladen) und Default-Setup-Speicher. |
| [PhotoGalleryModal.ts](file:///m:/UntitledHikingGame/elevation-zone/src/ui/views/PhotoGalleryModal.ts) | `renderPhotoGalleryModal()` | 3-Tab-Wander-Tagebuch: **Meine Fotos** (nach Etappen gefilterte Postkarten-Galerie), **Bestimmungsbuch** (24 Motive inkl. 10 Wahrzeichen) und **Freunde** (aufgeräumte 6-Karten-Trail-Familie). |
| [CharacterCreatorModal.ts](file:///m:/UntitledHikingGame/elevation-zone/src/ui/views/CharacterCreatorModal.ts) | `renderCharacterCreatorModal()` | Charakter-Editor mit 6×3 HSL-Slidern, Presets, Körperform, Frisuren und Live-Canvas. |
| [StageSummaryModal.ts](file:///m:/UntitledHikingGame/elevation-zone/src/ui/views/StageSummaryModal.ts) | `renderStageSummaryModal()` | Abschluss- & Abbruch-Auswertung mit transparenter TP-Aufschlüsselung (inkl. Flow-Zone-TP, Gefährten-Begegnungen, Wahrzeichen) und Etappen-Postkarten-Album. |
