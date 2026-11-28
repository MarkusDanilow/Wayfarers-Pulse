# WAYFARER’S PULSE — Module & Class Reference

Vollständige technische Referenz aller **60 TypeScript-Module** unter `src/`, gegliedert nach Architektur-Schicht.

---

## 1. Entry Point & Composition Root

| Modul | Klasse / Exports | Verantwortlichkeit |
| :--- | :--- | :--- |
| [src/main.ts](file:///m:/UntitledHikingGame/elevation-zone/src/main.ts) | *(Bootstrap)* | Registriert die In-Memory-Webfonts (`PixelFont.installWebFonts()`), mountet `<canvas id="gameCanvas">` + `<div id="ui-layer">` und instanziiert `new App()`. |
| [src/App.ts](file:///m:/UntitledHikingGame/elevation-zone/src/App.ts) | `App` | **Composition Root & View-Router.** Besitzt `SaveRepository`, den geteilten `SoundManager` und `WorldMapRenderer`. Orchestriert Welcome-Screen, Charakter-Editor, Weltkarte/Basislager, Start/Ende von `Game`-Sessions, globale `ESC`-Pause und Etappen-Auswertung. |

---

## 2. Configuration Layer (`src/config/`)

| Modul | Exports | Beschreibung |
| :--- | :--- | :--- |
| [gameConfig.ts](file:///m:/UntitledHikingGame/elevation-zone/src/config/gameConfig.ts) | `PIXEL_UI_FONT`, `GAME_CONFIG` | Globale Konstanten für Terrain (`frequency`, `amplitude`, `sectorSize = 820`, `pixelSize = 8`), Player (`minEffort = 0.3`, `maxEffort = 2.0`, `baseStamina = 100`, `baseDrain = 0.0138`, `maxPhotosPerStage = 8`) und UI (`margin = 24`, `maxHudWidth = 1600`). |
| [balanceConfig.ts](file:///m:/UntitledHikingGame/elevation-zone/src/config/balanceConfig.ts) | `BALANCE_CONFIG` | Zentrale Tuning-Konstanten für alle Upgrade-Stufen/Caps, Etappen-Skalierung (Distanz, Cutoff-Tempo, Stern-Schwellen, TP-Prämien) und Physiologie-Parameter (`redlineBpm = 168`, `minStaminaCap = 22`). |
| [landscapeThemes.ts](file:///m:/UntitledHikingGame/elevation-zone/src/config/landscapeThemes.ts) | `LandscapeTheme`, `BiomeConfig`, `getLandscapeThemeForLevel()`, `buildBiomeConfig()` | Deterministische Zuweisung der 5 Landschaftsthemen (`FOREST`, `MEADOW`, `VILLAGE`, `CITY`, `ALPINE`) pro Etappe sowie Erzeugung der kompletten Farb-, Geometrie- und Bewuchs-Konfiguration. |

---

## 3. Utilities & Localization (`src/utils/`, `src/i18n/`)

| Modul | Exports | Beschreibung |
| :--- | :--- | :--- |
| [math.ts](file:///m:/UntitledHikingGame/elevation-zone/src/utils/math.ts) | `clamp()`, `deterministicHash()`, `lerpHex()`, `formatDurationHms()`, `formatHoursMinutes()` | Mathematische Basisfunktionen, deterministisches Sinus-Hashing für prozedurale Weltplatzierung, Hex-Farbinterpolation und Zeitformatierung. |
| [color.ts](file:///m:/UntitledHikingGame/elevation-zone/src/utils/color.ts) | `HslColor`, `hexToHsl()`, `hslToHex()`, `getSatSliderBg()`, `getLightSliderBg()` | Bidirektionale Hex↔HSL-Konvertierung und dynamische CSS-Gradienten für die 6×3 HSL-Schieberegler im Charakter-Editor. |
| [i18n.ts](file:///m:/UntitledHikingGame/elevation-zone/src/i18n/i18n.ts) | `Language`, `getLanguage()`, `setLanguage()`, `hasChosenLanguage()`, `tr()`, `t()` | Zweisprachiger Zustand (`de` / `en`), Persistenz unter `wayfarers_lang_v1` / `wayfarers_lang_chosen_v1` und Live-Synchronisation von `<html lang>` und `document.title`. |

---

## 4. Domain Layer (`src/domain/`)

Reine, DOM-freie Geschäftslogik und gemeinsam genutzte Typverträge.

| Modul | Exports | Kern-API & Verantwortlichkeit |
| :--- | :--- | :--- |
| [types.ts](file:///m:/UntitledHikingGame/elevation-zone/src/domain/types.ts) | `WeatherType`, `BodyGenderStyle`, `HairOrHeadgearStyle`, `PlayerAppearance`, `PlayerUpgrades`, `CapturedPhoto`, `PlayerNotification`, `PlayerActionType`, `HikingEventConfig`, `GameOverStats`, `PauseSnapshot`, `NavStatus`, `CoachTip`, `TerrainSampler` | Zentrale Typdefinitionen und Port-Interfaces (`TerrainSampler`) für lose Kopplung zwischen Simulation, Welt und UI. |
| [appearance.ts](file:///m:/UntitledHikingGame/elevation-zone/src/domain/appearance.ts) | `DEFAULT_APPEARANCE`, `APPEARANCE_PRESETS`, `getBodyTypeLabel()`, `getHairStyleLabel()`, `normalizeAppearance()`, `createRandomAppearance()` | Definiert alle Charakter-Presets, übersetzte Labels, Zufallsgenerator sowie Abwärtsmigration alter Frisur-IDs (`BRAIDS` → `LONG`, `HIJAB` → `HEADBAND`). |
| [upgrades.ts](file:///m:/UntitledHikingGame/elevation-zone/src/domain/upgrades.ts) | `MAX_UPGRADE_LEVEL`, `DEFAULT_UPGRADES`, `clampUpgradeLevel()`, `normalizeUpgrades()`, `getUpgradeCost()`, `computeUpgradeMetrics()` | Berechnet steile Upgrade-Kosten und sämtliche spielwirksamen Upgrade-Metriken (`UpgradeMetrics`) als Single Source of Truth für `Player` und `MainMenuView`. |
| [EventGenerator.ts](file:///m:/UntitledHikingGame/elevation-zone/src/domain/EventGenerator.ts) | `EventGenerator`, `StageRewardBreakdown` | Generiert Etappen 1–100 (`getEventForLevel`), Themen-Namen in DE/EN (`getBiomeInfoForLevel`), Sterne (`calculateStars`), Cutoff-Strings (`formatCutoffHours`) und die vollständige Ziel-/Abbruch-Prämienrechnung (`calculateStageRewards`). |

---

## 5. Persistence Layer (`src/persistence/`)

### [SaveRepository.ts](file:///m:/UntitledHikingGame/elevation-zone/src/persistence/SaveRepository.ts)
Kapselt den kompletten Spielstand über das injizierbare Interface `StorageLike` (`getItem`, `setItem`, `removeItem`).

| `localStorage`-Schlüssel | Datentyp | Beschreibung |
| :--- | :--- | :--- |
| `wanderer_player_level_v2` | `number` (String) | Aktuell freigeschaltete Etappe (`1..100`). |
| `wanderer_trail_points_v2` | `number` (String) | Kontostand Trail-Punkte (`TP`). |
| `wanderer_stage_stars_v1` | `JSON Record<number, number>` | Höchste erreichte Sterne (`1..3`) pro Etappe. |
| `wanderer_stage_best_times_v1` | `JSON Record<number, number>` | Schnellste Zielzeit (Sekunden) pro Etappe für den PB-Bonus. |
| `wanderer_char_initialized_v1` | `'true' \| 'false'` | Ob der Erststart-Flow (Welcome + Charakter-Editor) absolviert wurde. |
| `wanderer_appearance_v4` *(Fallback: `v3`)* | `JSON PlayerAppearance` | Charakter-Aussehen (Körperform, Frisur, 6 Hex-Farben). |
| `wanderer_upgrades_v1` | `JSON PlayerUpgrades` | Ausbaustufen (`shoeLevel`, `cardioLevel`, `packLevel`, `weatherLevel`). |
| `wanderer_seen_coach_tips_v2` | `JSON string[]` | Bereits angezeigte Wander-Coach-Tipps. |
| `wanderer_music_muted` | `'true' \| 'false'` | Stummschaltung der prozeduralen Menümusik. |
| `wayfarers_lang_v1` / `wayfarers_lang_chosen_v1` | `'de' \| 'en'` / `'true'` | Aktive Sprache (verwaltet in `src/i18n/i18n.ts`). |

---

## 6. High-Fidelity Graphics, Lighting & Typography (`src/rendering/`)

### Core Graphics Pipeline (`src/rendering/`)
| Modul | Exports | Beschreibung |
| :--- | :--- | :--- |
| [PixelArtPrimitives.ts](file:///m:/UntitledHikingGame/elevation-zone/src/rendering/PixelArtPrimitives.ts) | `shadeHex()`, `blendHex()`, `snap()`, `fillOutlinedPixelRect()`, `drawPixelEllipse()`, `drawShadedFoliagePuff()`, `drawPixelDitherStrip()`, `drawGabledPixelRoof()`, `drawPixelGlow()` | Low-Level-16-Bit-Pixel-Art-Primitive auf dem ganzzahligen Raster (`P = 3`): Outlined-Rechtecke, 3-Ton-Laubkronen, Bayer-Dither-Übergänge, Schindel-Giebeldächer und gestufte radiale Lichthöfe. |
| [SpriteAtlasCache.ts](file:///m:/UntitledHikingGame/elevation-zone/src/rendering/SpriteAtlasCache.ts) | `SpriteAtlasCache`, `BakedSprite` | Prozeduraler Offscreen-Sprite-Atlas für `P = 3`: bäckt Nadel-/Laub-/Birkenbäume, Totholz/Stümpfe (`getDeadwoodOrStump`), Unkraut-/Brombeer-Gestrüpp (`getOvergrownThicket`), Holzpolter (`getTimberLogPile`), Hochsitz (`getHuntingStand`), Bildstock (`getWaysideShrine`), restaurierte & verfallene Fachwerkhäuser (`getVillageHouse`), gepflegte & heruntergekommene Altbau-Stadthäuser mit Graffiti/Mülltonnen (`getCityBuilding`), Burgruine (`getCastleRuin`), Aussichtsturm (`getLookoutTower`), Steinmännchen und Weidezäune einmalig pro Variante. |
| [ParticleSystem.ts](file:///m:/UntitledHikingGame/elevation-zone/src/rendering/ParticleSystem.ts) | `ParticleSystem`, `WorldParticleKind` | Gekappter Welt-Partikel-Pool (max. 240) für Schrittstaub/Regenspritzer (`spawnFootstep`), Schornsteinrauch (`spawnChimneySmoke`), Wasserfall-Gischt (`spawnWaterfallMist`), Entdeckungs-Funken (`spawnDiscoveryBurst`), Ziel-Konfetti (`spawnFinishConfetti`) und Specht-Holzspäne (`spawnWoodchip`). |
| [LightingPostFx.ts](file:///m:/UntitledHikingGame/elevation-zone/src/rendering/LightingPostFx.ts) | `LightingPostFx`, `LightSource` | Berechnet atmosphärische Horizont-Nebelfarben (`getHorizonHazeColor`), rendert Tiefennebel-Schleier zwischen Parallax-Ebenen (`drawDepthHazeVeil`) und führt den Post-Lighting-Pass (`renderLightingPass`) mit Golden-Hour-/Nacht-Color-Grading und additiven Lichtkegeln (`lighter`) aus. |

### Typography & Font Rendering (`src/rendering/font/`)
| Modul | Exports | Beschreibung |
| :--- | :--- | :--- |
| [glyphBitmaps.ts](file:///m:/UntitledHikingGame/elevation-zone/src/rendering/font/glyphBitmaps.ts) | `GLYPH_BITMAPS`, `hasGlyphBitmap()`, `getGlyphBitmap()`, `PIXEL_FONT_5X7` | 10-Reihen-Proportional-Bitmap-Font (inkl. `ÄÖÜäöüß`, Pfeile, Sterne, Satzzeichen und algorithmischer Bold-Expansion) sowie kompakter 5×7-Font für das HUD. |
| [ttfEncoder.ts](file:///m:/UntitledHikingGame/elevation-zone/src/rendering/font/ttfEncoder.ts) | `buildTtfBuffer()`, `calcSfntChecksum()` | Reiner binärer SFNT-TrueType-Encoder: baut 10 alphabetisch sortierte Tabellen (`OS/2`, `cmap` Format 4, `glyf`, `head`, `hhea`, `hmtx`, `loca`, `maxp`, `name`, `post`) inklusive `head`-Prüfsummen-Justierung (`0xB1B0AFBA`). |
| [PixelFont.ts](file:///m:/UntitledHikingGame/elevation-zone/src/rendering/font/PixelFont.ts) | `PixelFont`, `PixelTextOptions` | Offscreen-gecachter Canvas-Textrenderer (inkl. Graphem-Tokenizer für Emojis & Schatten) sowie `installWebFonts()` zur einmaligen Registrierung von `TrailPixel` (400 & 700) in `document.fonts`. |

---

## 7. Procedural Web Audio Subsystem (`src/audio/`)

```mermaid
flowchart LR
    subgraph Sources["Audio-Quellen"]
        Music["MenuMusicSequencer (Plucked + Pad)"]
        Wind["AmbienceEngine (Wind + Canopy)"]
        Water["AmbienceEngine (Water + LFO + Pan)"]
        Rain["AmbienceEngine (Rain Bandpass)"]
        SFX["SfxSynthesizer (Steps, BPM, Items, Camera, Navi)"]
        Wild["WildlifeSynthesizer (Owl, Woodpecker, Squirrel, Rabbit, Deer, Birds)"]
    end

    Sources --> Master["masterGain (gain: 1.05)"]
    Master --> Comp["DynamicsCompressorNode (-18 dB, 3:1)"]
    Comp --> Dest["ctx.destination"]
```

| Modul | Klasse / Exports | Verantwortlichkeit |
| :--- | :--- | :--- |
| [AudioContextManager.ts](file:///m:/UntitledHikingGame/elevation-zone/src/audio/AudioContextManager.ts) | `AudioContextManager`, `ReadyAudioNodes` | Verwaltet den einzigen `AudioContext`, Master-Gain, Dynamikkompressor, 6-Sekunden-Pink-Noise-Buffer, User-Gesture-Unlock (`AbortController`), Mute-Flags und `dispose()`. |
| [AmbienceEngine.ts](file:///m:/UntitledHikingGame/elevation-zone/src/audio/AmbienceEngine.ts) | `AmbienceEngine`, `SpatialWaterKind` | Kontinuierliche Pink-Noise-Loops für Wind, Blätterdach, Regen und räumliches Wasser (Bach, Fluss, Wasserfall, See mit LFO-Plätschern & Stereo-Panning) sowie periodische Natur-Timer. |
| [MenuMusicSequencer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/audio/MenuMusicSequencer.ts) | `MenuMusicSequencer` | 16-taktige 4-Sektionen-Akustikmusik (`A -> B -> A' -> C`, 128 Schritte à 355 ms) plus Aufbruchs-Melodie (`playStartMarchMelody`). |
| [SfxSynthesizer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/audio/SfxSynthesizer.ts) | `SfxSynthesizer` | Schritte (Links/Rechts-Variation), Herzschlag-Doppelimpuls, Trinken, Riegel-Knuspern, Pflaster-Abreißgeräusch, Jacken-Reißverschluss, Kamera-Doppelklick, Smartphone-Navi-Ping, Fanfaren & Grüße. |
| [WildlifeSynthesizer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/audio/WildlifeSynthesizer.ts) | `WildlifeSynthesizer` | 4 Vogelgesang-Arten (FM-Modulation), Grillen, Donner, Laubrascheln, Waldkauz (`playOwlHoot`), Buntspecht (`playWoodpeckerTap`), Eichhörnchen (`playSquirrelChatter`), Hase (`playRabbitHop`), Reh/Steinbock (`playDeerAlert`). |
| [SoundManager.ts](file:///m:/UntitledHikingGame/elevation-zone/src/audio/SoundManager.ts) | `SoundManager`, `WorldAudioPort` | Einheitliche DI-Fassade über alle 5 Subsysteme; exportiert das schmale Interface `WorldAudioPort` für den World-Layer. |

---

## 8. Entities Layer (`src/entities/`)

| Modul | Klasse / Exports | Verantwortlichkeit |
| :--- | :--- | :--- |
| [Player.ts](file:///m:/UntitledHikingGame/elevation-zone/src/entities/Player.ts) | `Player` | Reine Simulations-Entität: Geschwindigkeit, Marschuhr, Höhenmeter, Herzfrequenz & Laktat, Ausdauer & MAX-Cap-Erosion, Thermobalance (Unterkühlung/Hitzestau), Blasen-Reibungsrisiko, Mental-Tief, Inventar (`[1]`–`[4]`), Smartphone-Akku, Umweg-Status, Fotoalbum und Benachrichtigungs-Queue. |
| [PlayerSpriteRenderer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/entities/PlayerSpriteRenderer.ts) | `drawCharacterSprite()`, `drawPlayerEntity()`, `PLAYER_SPRITE_P` | Wiederverwendbarer Pixel-Art-Charakter-Renderer (genutzt in-game, Welcome-Diorama, Weltkarte und Charakter-Editor) inkl. Flow-Aura, Tief-Wolke, Atemwölkchen, Aktionspartikeln und Nacht-Stirnlampe. |
| [Atmosphere.ts](file:///m:/UntitledHikingGame/elevation-zone/src/entities/Atmosphere.ts) | `Atmosphere` | Simuliert die 24-Stunden-Uhr (Start 06:00 Uhr), Sonnenhöhe, Nachtfaktor, Wetter-Zustandsautomat (`CLEAR`, `MIST`, `RAIN`, `STORM`), Windböen, Post-Regen-Regenbogen, Sternschnuppen sowie Partikel-Pools. |
| [AtmosphereRenderer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/entities/AtmosphereRenderer.ts) | `AtmosphereRenderer`, `AtmosphereVisualState` | Rendert 14-Band-Himmel, blinkende Sterne, God-Rays, Pixel-Regenbogen, Wolken, Vögel, Blätter/Glühwürmchen, Schmetterlinge, Nebel, Regen sowie die dynamische Herzschlag-/Tunnelblick-Vignette. |

---

## 9. World & Terrain Layer (`src/world/`)

| Modul | Exports | Verantwortlichkeit |
| :--- | :--- | :--- |
| [types.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/types.ts) | `HighlightType`, `SectorHighlight`, `WildlifeState`, `HikerNeedType`, `HikerNPC`, `CardIconType`, `ForegroundCardData`, `FloatingTextItem`, `WorldInteractionResult` | Welt-Datenmodelle für Sektor-Highlights, Wildtiere, Mitwandernde und Vordergrund-Karten. |
| [TerrainMath.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/TerrainMath.ts) | `RouteOverrideType`, `RouteOverrideState`, `sampleTerrainNoise()`, `getSpatialRouteFactorAt()`, `sampleHeightAt()`, `samplePixelHeightAt()`, `sampleSlopeAt()`, `getSlopeSurfaceColor()`, `calculateStageElevationHm()` | Reine Höhen-, Steigungs- und Farb-Mathematik inklusive weicher Grat-/Talweg-Übergangsrampe (`350 m`) und gecachter Etappen-Höhenmeter-Integration. |
| [HighlightSpawner.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/HighlightSpawner.ts) | `HighlightSpawner` | Verteilt Beerensträucher und Wanderstempel per Fisher-Yates-Shuffle zufällig (`0..N`) je Lauf, erkennt Gipfel/Täler je 820-m-Sektor, verhindert Spawns hinter der Ziellinie, verwaltet `[SPACE]`-Sammlungen und bewertet Fotomotive (`inspectPhotoSubject`). |
| [NpcSystem.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/NpcSystem.ts) | `NpcSystem` | Spawnt reguläre Mitwandernde, schnelle Überholer und Hilfesuchende (Pflaster, Riegel, Wasser, Wegweisung), steuert deren Geh-/Rast-KI, stoppt und feiert im Ziel und verarbeitet `[SPACE]`-Karma-Hilfe. |
| [Terrain.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/Terrain.ts) | `Terrain` | Schlanker Welt-Koordinator (implementiert `TerrainSampler`), der `TerrainMath`, `HighlightSpawner`, `NpcSystem` und die 6 spezialisierten Renderer zusammenführt. |

### World Renderers (`src/world/renderers/`)
| Modul | Exports | Verantwortlichkeit |
| :--- | :--- | :--- |
| [ParallaxRenderer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/renderers/ParallaxRenderer.ts) | `drawParallaxLayers()`, `drawForegroundGrassSilhouette()` | 3-stufiges Panorama mit atmosphärischem Horizont-Blending, Tiefennebel-Schleiern, fernen Höhenburgen, drehenden Windrädern sowie Vordergrund-Grashalmen & Farnen. |
| [SceneryRenderer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/renderers/SceneryRenderer.ts) | `drawSceneryProps()`, `drawGroundProfile()` | Pre-baked Bäume, Totholz, Unkraut-Gestrüpp, Holzpolter, Hochsitze, Bildstöcke, restaurierte & verwitterte Fachwerk-/Stadthäuser, weidende Alm-Kühe, Erdprofil & abgenutzte/gepflegte Wege je Mikro-Zone. |
| [TrailGritRenderer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/renderers/TrailGritRenderer.ts) | `getTrailGritFactor()`, `drawTrailSurfaceGrit()` | Organische Mikro-Zonen-Rauheit (`0..1`) sowie Boden-Details: Matschpfützen mit Regenringen, freiliegende Wurzeln, Straßenrisse, Unkraut in Pflasterfugen, Straßenpoller & urbaner Dreck. |
| [LandmarkRenderer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/renderers/LandmarkRenderer.ts) | `drawPixelStartArch()`, `drawPixelFinishArena()`, `drawBustlingVP()`, `drawStandardKmSign()`, `drawSpringFountain()`, `drawSummitVista()`, `drawMountainLake()`, `drawBerryPatch()`, `drawTrailShrine()`, `drawCastleRuin()`, `drawLookoutTower()`, `drawWideRiver()`, `drawStreamWithBridge()`, `drawCliffWaterfall()` | Alle großen Wegmarken, Burgruinen mit kreisenden Dohlen, Aussichtstürme, Verpflegungsposten (inkl. wedelndem Hütten-Hund), gelbe 5-km-Wanderwegweiser, Gewässer und interaktive Spots. |
| [WildlifeRenderer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/renderers/WildlifeRenderer.ts) | `drawFleeingWildlife()`, `drawOwlTree()`, `drawSquirrelTree()`, `drawWoodpeckerTree()`, `drawRustlingBush()` | Animierte Tiere (Hase, Reh, Steinbock, Waldkauz, Eichhörnchen, Buntspecht, raschelnder Busch) samt räumlicher Auslösung ihrer Tierstimmen. |
| [NpcRenderer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/renderers/NpcRenderer.ts) | `drawDynamicHikers()` | Rendert Mitwandernde, Stirnlampen, Ziel-Jubelsprünge und erzeugt dynamische Vorrats-Interaktionskarten. |
| [PromptStackRenderer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/renderers/PromptStackRenderer.ts) | `drawForegroundPrompts()` | 2D-Kollisionsauflösung (Aufwärts-Stacking, HUD-Aussparung) für Interaktionskarten, Spieler-Meldungen, schwebende Welt-Zurufe und Pixel-Icons. |

---

## 10. Game Engine Layer (`src/engine/`)

| Modul | Klasse / Exports | Verantwortlichkeit |
| :--- | :--- | :--- |
| [Game.ts](file:///m:/UntitledHikingGame/elevation-zone/src/engine/Game.ts) | `Game`, `GameDependencies` | Zentraler Game-Loop-Orchestrator: verbindet Simulation, Audio, HUD, Modals und Endbedingungen (`EXHAUSTED`, `TIMEOUT`, `FINISHED`); bietet typisiertes `getPauseSnapshot()` und vollständiges `dispose()`. |
| [InputController.ts](file:///m:/UntitledHikingGame/elevation-zone/src/engine/InputController.ts) | `InputController`, `GameInputCallbacks` | Verwaltet `resize`, `wheel` und `keydown` über einen einzigen `AbortController` — garantierte Listener-Bereinigung bei `dispose()`. |
| [NavigationSystem.ts](file:///m:/UntitledHikingGame/elevation-zone/src/engine/NavigationSystem.ts) | `NavigationSystem` | Plant GPX-Abzweigungen (häufiger in `CITY`/`VILLAGE`), zählt die 230-m-Reaktionsstrecke herunter und löst bei Versäumnis den Verlaufen-Umweg aus. |
| [CoachSystem.ts](file:///m:/UntitledHikingGame/elevation-zone/src/engine/CoachSystem.ts) | `CoachSystem` | Bewertet situative Onboarding-Trigger (Mausrad, Steigung, Rot-Puls, Bergab-Erholung, Regenjacke, Blasenreibung) sowie manuelle `[H]`-Hilfe und persistiert gesehene Tipps über `SaveRepository`. |
| [PhotoCaptureService.ts](file:///m:/UntitledHikingGame/elevation-zone/src/engine/PhotoCaptureService.ts) | `captureTrailPostcard()` | Schneidet vor dem HUD-Pass einen `220×124`-Pixel-Ausschnitt um den Spieler aus dem Haupt-Canvas, fragt das wertvollste Motiv über `Terrain.inspectPhotoSubject()` ab und spielt das Kamera-Auslöser-Geräusch. |

---

## 11. UI Layer (`src/ui/`)

### Canvas HUD (`src/ui/hud/`)
| Modul | Exports | Beschreibung |
| :--- | :--- | :--- |
| [HudPrimitives.ts](file:///m:/UntitledHikingGame/elevation-zone/src/ui/hud/HudPrimitives.ts) | `HudPrimitives` | Gecachter 5×7-Pixeltext, moosige Holzrahmen (`drawNatureBox`) und animiertes Pixel-Herz (`drawBeatingHeart`). |
| [HUD.ts](file:///m:/UntitledHikingGame/elevation-zone/src/ui/hud/HUD.ts) | `HUD`, `HudGameSnapshot` | Control Center (Ausdauer-Balken + MAX-Cap, Krafteinsatz, BPM, Uhr/Wetter, Navi/Foto-Status, ruhige Buff-Pills), zentrierter Top-Center Action Alert (`drawTopActionAlert`), Dashboard inkl. 2-km-Höhenprofil-Sparkline (`drawElevationSparkline`, Distanz, Marschzeit, Tempo, Höhenmeter, Fortschritt, ETA-Prognose), 5-Slot-Bottom-Bar und Kamera-Sucherblitz. |

### In-Game Modals (`src/ui/modals/`)
| Modul | Exports | Beschreibung |
| :--- | :--- | :--- |
| [modalKeyboard.ts](file:///m:/UntitledHikingGame/elevation-zone/src/ui/modals/modalKeyboard.ts) | `bindModalKeys()`, `renderModalKeyFooter()`, `ModalKeyboardOptions` | Einheitliche Capture-Phase-Tastatursteuerung für alle Dialoge und Overlays (`[SPACE]`/`Enter` = Weiter/Bestätigen, `[ESC]` = Schließen/Abbrechen) inkl. Open-Debounce und einheitlicher Tastatur-Fußzeile. |
| [CoachModal.ts](file:///m:/UntitledHikingGame/elevation-zone/src/ui/modals/CoachModal.ts) | `renderCoachModal()` | Kontraststarkes Wander-Coach-Popup (`[I]` / `[?]`) mit optionalem Reset aller Tipps sowie `[SPACE]`/`[ESC]`. |
| [AidStationModal.ts](file:///m:/UntitledHikingGame/elevation-zone/src/ui/modals/AidStationModal.ts) | `renderAidStationModal()`, `AidStationChoice` | Verpflegungsposten-Menü mit dynamisch empfohlener Standard-Rast (`[SPACE]`), `[1]`/`[2]`/`[3]` Schnellwahl und `[ESC]` Express-Weiterlauf. |
| [TrailForkModal.ts](file:///m:/UntitledHikingGame/elevation-zone/src/ui/modals/TrailForkModal.ts) | `renderTrailForkModal()`, `TrailForkChoice` | Weggabelung: Felsgrat-Abkürzung (`[1]`) vs. Flacher Uferweg (`[2]` / `[SPACE]` / `[ESC]`). |
| [PhoneNaviModal.ts](file:///m:/UntitledHikingGame/elevation-zone/src/ui/modals/PhoneNaviModal.ts) | `renderPhoneNaviModal()`, `NavDirection` | Pixel-Smartphone (`[H]`) mit GPX-Track-Anzeige, `[1]`/`[2]`- & Pfeiltasten, `[SPACE]` GPX folgen und `[ESC]` Wegstecken. |
| [PauseModal.ts](file:///m:/UntitledHikingGame/elevation-zone/src/ui/modals/PauseModal.ts) | `renderPauseModal()` | Pause-Dialog inkl. komplettem Etappen- & VP-Plan, Kurz-Steuerung und `[SPACE]`/`[ESC]` Weiterwandern. |

### Menu & Overlay Views (`src/ui/views/`)
| Modul | Exports | Beschreibung |
| :--- | :--- | :--- |
| [WelcomeView.ts](file:///m:/UntitledHikingGame/elevation-zone/src/ui/views/WelcomeView.ts) | `renderWelcomeView()` | Erststart-Willkommensscreen mit DE/EN-Sprachwahl und animiertem Lagerfeuer-Diorama (gibt Cleanup-Handle zurück). |
| [WorldMapRenderer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/ui/views/WorldMapRenderer.ts) | `WorldMapRenderer`, `MapNodeCoord` | Lebendige Pixel-Art-Weltkarte mit Sternenhimmel, Schneegipfeln, Wasserfall/Fluss, P=4-Wanderpfad, Basislager, Steinbock-Klippe und aktuellem Spieler-Marker. |
| [MainMenuView.ts](file:///m:/UntitledHikingGame/elevation-zone/src/ui/views/MainMenuView.ts) | `renderMainMenuView()` | Kopfleiste (TP, Musik-Toggle, Sprach-Toggle, Charakter-Button), klickbare Etappen-Wegweiser, 2×2-Basislager-Upgrades und Etappen-Start-Panel. |
| [CharacterCreatorModal.ts](file:///m:/UntitledHikingGame/elevation-zone/src/ui/views/CharacterCreatorModal.ts) | `renderCharacterCreatorModal()` | Stardew-Valley-inspirierter Editor mit 6×3 Echtzeit-HSL-Slidern (ohne DOM-Reload beim Ziehen), Quick-Presets, Körperform, Frisuren-Karussell, Zufalls-Look und Live-Vorschau-Canvas. |
| [StageSummaryModal.ts](file:///m:/UntitledHikingGame/elevation-zone/src/ui/views/StageSummaryModal.ts) | `renderStageSummaryModal()` | Abschluss- & Abbruch-Auswertung mit transparenter TP-Aufschlüsselung (Strecke, Ziel, Tempo, Bestzeit, Karma, Entdeckungen, Fotos) und horizontal scrollbarem Pixel-Postkarten-Album. |
