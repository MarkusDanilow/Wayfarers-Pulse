# RUSH & REST — Developer & Testing Guide

Leitfaden für Entwicklung, Build, automatisierte Tests, Code-Qualität und typsichere Erweiterung der Codebasis (`78` Module in `src/`, `15` Test-Suites / `54` Unit-Tests in `tests/`).

---

## 1. Lokale Entwicklung & Skripte

**Voraussetzungen:** Node.js `>= 22`, npm.

```bash
# Abhängigkeiten installieren (nur devDependencies: typescript + vite)
npm install

# Entwicklungsserver mit HMR (http://localhost:5173)
npm run dev

# Alle 54 automatisierten Unit-Tests ausführen (node:test)
npm test

# TypeScript-Prüfung speziell für die Test-Suite
npx tsc -p tests/tsconfig.json --noEmit

# Vollständiger TypeScript-Check (src/) & Produktions-Build (dist/)
npm run build

# Produktions-Build lokal testen
npm run preview
```

---

## 2. TypeScript-Konfiguration & Striktheitsregeln

Das Projekt verwendet zwei sauber getrennte `tsconfig`-Dateien:

| Datei | Scope | Zweck |
| :--- | :--- | :--- |
| [tsconfig.json](file:///m:/UntitledHikingGame/elevation-zone/tsconfig.json) | `src/**` | Strikter Browser-Build (`DOM`, `DOM.Iterable`, `vite/client`, `verbatimModuleSyntax: true`, `noUnusedLocals: true`, `noUnusedParameters: true`). |
| [tests/tsconfig.json](file:///m:/UntitledHikingGame/elevation-zone/tests/tsconfig.json) | `tests/**` | Erbt von `../tsconfig.json` und bindet [tests/node-test.d.ts](file:///m:/UntitledHikingGame/elevation-zone/tests/node-test.d.ts) ein, sodass `node:test` und `node:assert/strict` ohne `@types/node` vollständig getypt sind. |

**Wichtige TypeScript-Konventionen im Repo:**
- Wegen `verbatimModuleSyntax: true` müssen reine Typ-Imports immer `import type { ... }` verwenden.
- Keine `as any`-Casts; Schnittstellen über explizite Snapshot-/Port-Interfaces (`PauseSnapshot`, `TerrainSampler`, `WorldAudioPort`) exponieren.
- `PIXEL_UI_FONT` behält einfache Anführungszeichen (`'TrailPixel', ...`), da es in doppelt gequotete HTML-`style="..."`-Attribute interpoliert wird.
- HUD-Canvas-Texte (`HudPrimitives.drawPixelText`) nutzen `PIXEL_FONT_5X7` (ASCII + `ÄÖÜ` + `↑↓<>★`, keine Farb-Emojis); Emojis sind ausschließlich in DOM-Modals und `PromptStackRenderer` (`PixelFont`) erlaubt.

---

## 3. Test-Strategie & Test-Suite (`tests/` — `15` Suites / `54` Tests)

[scripts/run-tests.mjs](file:///m:/UntitledHikingGame/elevation-zone/scripts/run-tests.mjs) bündelt alle `tests/*.test.ts`-Dateien mittels der programmatischen Vite-Build-API in ein temporäres `.test-dist/`-Verzeichnis, führt sie über `node --test` aus und räumt `.test-dist/` im `finally`-Block garantiert wieder auf.

| Testdatei | Abgedeckte Subsysteme |
| :--- | :--- |
| [tests/AidStationAdvisor.test.ts](file:///m:/UntitledHikingGame/elevation-zone/tests/AidStationAdvisor.test.ts) | Dynamische VP-Empfehlung (`EXPRESS`, `BROTH`, `MEDICAL`), Blasen-/Pflaster-Logik, Zeitpuffer-Override, Pack-Kapazität & einfache `speedMult`-Anwendung. |
| [tests/EventDeconflictionAndMusic.test.ts](file:///m:/UntitledHikingGame/elevation-zone/tests/EventDeconflictionAndMusic.test.ts) | Null-Überlappung über 20 Etappen (VPs, Wahrzeichen, Gabelungen, Gefährten, Bänke, Highlights, NPCs), GPX-Deferring (`canTriggerJunction`), 18-Song-`TrailMusicEngine`, smarte Kontext-Wahl & `SoundManager`-Kopfhörer-Routing. |
| [tests/FlowZoneAndTrailFamily.test.ts](file:///m:/UntitledHikingGame/elevation-zone/tests/FlowZoneAndTrailFamily.test.ts) | `IM FLOW`-Sweet-Spots, Aufladen/Gnadenzeit/1-km-Bonus, Trail-Familie-Bonding & Mitgehen, Holz-Rastbank-Erholung, `SceneryClearingZone` & Kopfhörer-Abzweig-Vibration. |
| [tests/GearAndFieldGuide.test.ts](file:///m:/UntitledHikingGame/elevation-zone/tests/GearAndFieldGuide.test.ts) | Rucksack-Gewichtsstatistik (Ultralight/Überladung), Gadget-Perks (Thermos, Powerbank, Telelinse, Stöcke), Wetterbericht, 10 Sonder-Wahrzeichen & Bestimmungsbuch. |
| [tests/InputAndSync.test.ts](file:///m:/UntitledHikingGame/elevation-zone/tests/InputAndSync.test.ts) | `InputController`-Tasten-Isolation (kein Overlap mit `[1–4]`/`[H]`/`[SPACE]`), OS-Key-Repeat-Filter und welt-gelocktes `getAlignedGroundStartX` ohne Scroll-Drift. |
| [tests/InteractionPriority.test.ts](file:///m:/UntitledHikingGame/elevation-zone/tests/InteractionPriority.test.ts) | `[SPACE]`-Priorität: fehlendes Pflaster bei NPC blockiert niemals danebenliegende Beeren/Spots; helfbarer NPC hat Vorrang, danach bleibt Spot sammelbar. |
| [tests/IntroAndMiniMap.test.ts](file:///m:/UntitledHikingGame/elevation-zone/tests/IntroAndMiniMap.test.ts) | Alle 8 Live-Schritte des `IntroTutorialDirector` (inkl. Callbacks, Auto-Retry & Hotbar-Highlights), `Terrain.getUpcomingMapMarkers()` sowie `SaveRepository.hasCompletedIntro()` (inkl. Legacy-Save-Schutz). |
| [tests/PhotoGalleryRepository.test.ts](file:///m:/UntitledHikingGame/elevation-zone/tests/PhotoGalleryRepository.test.ts) | Speichern, Etappen-Gruppierung (`Level 1`, `Level 2`, ..., `Training`) und Löschen von Postkarten im Fallback-Storage. |
| [tests/TactileTrailAndGaits.test.ts](file:///m:/UntitledHikingGame/elevation-zone/tests/TactileTrailAndGaits.test.ts) | 3 Gangarten (`REST`/`TRAIL`/`RUSH`), 5-s-Flow-Freeze, Kuppen-Gleit-Schwung (`Crest-Glide`), `TrailObstacleSystem` (Schutzzonen & 3× Kombo) sowie 10-s-Wetter-Vorankündigung. |
| [tests/eventGenerator.test.ts](file:///m:/UntitledHikingGame/elevation-zone/tests/eventGenerator.test.ts) | Themen-Verteilung, DE/EN-Titel, Stern-Schwellen, Erstabschluss vs. 35-%-Wiederholung, Tempo-/PB-Bonus, Abbruch-Abrechnung. |
| [tests/playerPhysiology.test.ts](file:///m:/UntitledHikingGame/elevation-zone/tests/playerPhysiology.test.ts) | Bergab-Regeneration vs. Steil-Anstieg, Vorräte, Regenjacke vs. Unterkühlung, Verlaufen & GPX-Rückkehr, Foto-Akku/TP. |
| [tests/saveRepository.test.ts](file:///m:/UntitledHikingGame/elevation-zone/tests/saveRepository.test.ts) | Round-Trip aller `localStorage`-Keys über `MemoryStorage`, `v3`→`v4`-Migration, Fehlertoleranz bei korruptem JSON. |
| [tests/terrainMath.test.ts](file:///m:/UntitledHikingGame/elevation-zone/tests/terrainMath.test.ts) | Determinismus von `sampleHeightAt`, Steigungs-Vorzeichen, Ridge/Valley-Rampen, `calculateStageElevationHm`, Hangfarben. |
| [tests/ttfEncoder.test.ts](file:///m:/UntitledHikingGame/elevation-zone/tests/ttfEncoder.test.ts) | SFNT-Header (`0x00010000`), 10 sortierte Tabellen, TrueType-Magic (`0x5F0F3CF5`), OS/2-Weight (`400`/`700`), Prüfsumme (`0xB1B0AFBA`), Hex↔HSL. |
| [tests/upgrades.test.ts](file:///m:/UntitledHikingGame/elevation-zone/tests/upgrades.test.ts) | Monotone Kostenkurve (`1.12` + `80`), 10er-Rundung, Hard-Caps, Inventar-Schwellen, `normalizeUpgrades`. |

---

## 4. Erweiterungs-Kochbuch (Extension Cookbooks)

### 4.1 Neues Landschaftsthema hinzufügen (z. B. `COAST`)
1. `LandscapeTheme` in [landscapeThemes.ts](file:///m:/UntitledHikingGame/elevation-zone/src/config/landscapeThemes.ts) erweitern (`getLandscapeThemeForLevel()` + `buildBiomeConfig()`).
2. DE/EN-Präfixe, Suffixe und Region-Metadaten in [EventGenerator.ts](file:///m:/UntitledHikingGame/elevation-zone/src/domain/EventGenerator.ts) und [stageForecast.ts](file:///m:/UntitledHikingGame/elevation-zone/src/domain/stageForecast.ts) hinterlegen.
3. Optional themenspezifische Grafiken in [ParallaxRenderer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/renderers/ParallaxRenderer.ts) & [SceneryRenderer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/renderers/SceneryRenderer.ts) ergänzen.
4. Unit-Test in [tests/eventGenerator.test.ts](file:///m:/UntitledHikingGame/elevation-zone/tests/eventGenerator.test.ts) erweitern.

### 4.2 Neuen interaktiven Trail-Spot hinzufügen
1. Typ in `HighlightType` und optional `CardIconType` in [src/world/types.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/types.ts) eintragen.
2. In [HighlightSpawner.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/HighlightSpawner.ts) in `isInteractiveHighlight()` aufnehmen (damit `EventClearance`-Schutzzonen & Null-Überlappung automatisch greifen!), Spawn-Logik und Foto-Bewertung ergänzen.
3. Pixel-Art-Renderer in [LandmarkRenderer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/renderers/LandmarkRenderer.ts) + Clearing-Zone in `Terrain.collectClearingZones()` ([Terrain.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/Terrain.ts)) + Icon in [PromptStackRenderer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/renderers/PromptStackRenderer.ts) ergänzen.
4. Belohnungseffekt in `Game.handleWorldInteract()` ([Game.ts](file:///m:/UntitledHikingGame/elevation-zone/src/engine/Game.ts)) anbinden.

### 4.3 Neuen Song zur Trail-Musik hinzufügen
1. Neuen `TrailTrackDef`-Eintrag (8 Takte à 16 Schritte, Stimmung, BPM, Swing, Style) in `TRAIL_TRACK_DEFS` in [TrailMusicEngine.ts](file:///m:/UntitledHikingGame/elevation-zone/src/audio/TrailMusicEngine.ts) ergänzen.
2. Optional neuen Stil-Arranger in `scheduleTrackStep()` implementieren; `[M]`/`[N]`-HUD, Bank-Leiste und Auto-Cycling skalieren automatisch mit `TRAIL_TRACK_DEFS.length`.
3. Test in [tests/EventDeconflictionAndMusic.test.ts](file:///m:/UntitledHikingGame/elevation-zone/tests/EventDeconflictionAndMusic.test.ts) aktualisieren.

### 4.4 Neuen Dialog / neues Modal erstellen
1. Immer `bindModalKeys()` aus [modalKeyboard.ts](file:///m:/UntitledHikingGame/elevation-zone/src/ui/modals/modalKeyboard.ts) nutzen (`[SPACE]`/`Enter` = Bestätigen, `[ESC]` = Schließen).
2. In [Game.ts](file:///m:/UntitledHikingGame/elevation-zone/src/engine/Game.ts) den Single-Modal-Lock (`this.uiLayer.childElementCount > 0`) respektieren und Cleanup in `this.activeModalCleanup` speichern.

---

## 5. Code-Review- & PR-Checkliste

- [ ] **Keine zirkulären Imports:** Unidirektionale Schichtenregeln eingehalten?
- [ ] **Zero-Overlap-Garantie:** Neue Welt-Events nutzen `EventClearance` / `ReservedZone` und `SceneryClearingZone`?
- [ ] **Ressourcen-Cleanup:** Jeder neue `window`-Listener oder `requestAnimationFrame` hat ein sauberes `AbortController`/`cancelAnimationFrame`-Cleanup?
- [ ] **Single Source of Truth:** Balancing-Zahlen in `BALANCE_CONFIG`, `gearCatalog` oder `flowZone` statt Duplikaten?
- [ ] **Zweisprachigkeit:** Alle neuen UI-/Canvas-Texte über `tr(de, en)` lokalisiert?
- [ ] **Savegame-Sicherheit:** Bestehende `STORAGE_KEYS` unverändert und neue Felder mit sicheren Defaults normalisiert?
- [ ] **Verifikation grün:** `npm test`, `npx tsc -p tests/tsconfig.json --noEmit` und `npm run build` ohne Fehler?
