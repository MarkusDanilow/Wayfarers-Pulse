# WAYFARER’S PULSE — Developer & Testing Guide

Leitfaden für Entwicklung, Build, automatisierte Tests, Code-Qualität und typsichere Erweiterung der Codebasis.

---

## 1. Lokale Entwicklung & Skripte

**Voraussetzungen:** Node.js `>= 22` (getestet mit `v22.13.0`), npm.

```bash
# Abhängigkeiten installieren (nur devDependencies: typescript + vite)
npm install

# Entwicklungsserver mit HMR (http://localhost:5173)
npm run dev

# Automatisierte Unit-Tests ausführen (node:test)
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
- Keine `as any`-Casts für interne Felder; Schnittstellen über explizite Snapshot-/Port-Interfaces (`PauseSnapshot`, `TerrainSampler`, `WorldAudioPort`) exponieren.
- `PIXEL_UI_FONT` behält einfache Anführungszeichen (`'TrailPixel', ...`), da es in doppelt gequotete HTML-`style="..."`-Attribute interpoliert wird.

---

## 3. Test-Strategie & Test-Suite (`tests/`)

[scripts/run-tests.mjs](file:///m:/UntitledHikingGame/elevation-zone/scripts/run-tests.mjs) bündelt alle `tests/*.test.ts`-Dateien mittels der programmatischen Vite-Build-API in ein temporäres `.test-dist/`-Verzeichnis, führt sie über `node --test` aus und räumt `.test-dist/` im `finally`-Block garantiert wieder auf.

| Testdatei | Abgedeckte Subsysteme |
| :--- | :--- |
| [tests/upgrades.test.ts](file:///m:/UntitledHikingGame/elevation-zone/tests/upgrades.test.ts) | Monotone Kostenkurve, 10er-Rundung, Balance-Hard-Caps, Inventar-Schwellen, `normalizeUpgrades`. |
| [tests/eventGenerator.test.ts](file:///m:/UntitledHikingGame/elevation-zone/tests/eventGenerator.test.ts) | Themen-Verteilung, DE/EN-Titelgenerierung, Stern-Schwellen, Erstabschluss vs. 35-%-Wiederholung, Tempo-/PB-Bonus, Abbruch-Abrechnung. |
| [tests/terrainMath.test.ts](file:///m:/UntitledHikingGame/elevation-zone/tests/terrainMath.test.ts) | Determinismus von `sampleHeightAt`, Steigungs-Vorzeichen, Ridge/Valley-Rampen, `calculateStageElevationHm`, Hangfarben. |
| [tests/playerPhysiology.test.ts](file:///m:/UntitledHikingGame/elevation-zone/tests/playerPhysiology.test.ts) | Bergab-Regeneration vs. Steil-Anstieg, Wasser/Riegel/Pflaster-Regeln, Regenjacke vs. Unterkühlung, Verlaufen & GPX-Rückkehr, Foto-Akku/TP. |
| [tests/saveRepository.test.ts](file:///m:/UntitledHikingGame/elevation-zone/tests/saveRepository.test.ts) | Round-Trip aller Legacy-`localStorage`-Keys über `MemoryStorage`, `v3`→`v4`-Appearance-Migration, Fehlertoleranz bei korruptem JSON. |
| [tests/ttfEncoder.test.ts](file:///m:/UntitledHikingGame/elevation-zone/tests/ttfEncoder.test.ts) | SFNT-Header (`0x00010000`), alphabetisch sortierte 10 Tabellen, TrueType-Magic (`0x5F0F3CF5`), OS/2-Weight (`400`/`700`), Gesamt-Prüfsumme (`0xB1B0AFBA`) sowie Hex↔HSL-Konvertierung. |

---

## 4. Erweiterungs-Kochbuch (Extension Cookbooks)

### 4.1 Neues Landschaftsthema hinzufügen (z. B. `COAST`)
1. `LandscapeTheme` in [landscapeThemes.ts](file:///m:/UntitledHikingGame/elevation-zone/src/config/landscapeThemes.ts) erweitern und `getLandscapeThemeForLevel()` + `buildBiomeConfig()` ergänzen.
2. DE/EN-Präfixe, Suffixe und Region-Metadaten in [EventGenerator.ts](file:///m:/UntitledHikingGame/elevation-zone/src/domain/EventGenerator.ts) hinterlegen.
3. Optional themenspezifische Parallax-/Prop-Grafiken in [ParallaxRenderer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/renderers/ParallaxRenderer.ts) und [SceneryRenderer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/renderers/SceneryRenderer.ts) ergänzen.
4. Unit-Test in [tests/eventGenerator.test.ts](file:///m:/UntitledHikingGame/elevation-zone/tests/eventGenerator.test.ts) erweitern.

### 4.2 Neuen interaktiven Trail-Spot hinzufügen
1. Neuen Typ in `HighlightType` und optional `CardIconType` in [src/world/types.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/types.ts) eintragen.
2. Spawn-Logik, `[SPACE]`-Sammlung und Foto-Bewertung in [HighlightSpawner.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/HighlightSpawner.ts) ergänzen.
3. Pixel-Art-Renderer in [LandmarkRenderer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/renderers/LandmarkRenderer.ts) und Icon in [PromptStackRenderer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/world/renderers/PromptStackRenderer.ts) zeichnen.
4. Belohnungseffekt in `Game.handleWorldInteract()` ([Game.ts](file:///m:/UntitledHikingGame/elevation-zone/src/engine/Game.ts)) anbinden.

### 4.3 Neuen prozeduralen Sound hinzufügen
1. Synthese-Methode in [SfxSynthesizer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/audio/SfxSynthesizer.ts) oder [WildlifeSynthesizer.ts](file:///m:/UntitledHikingGame/elevation-zone/src/audio/WildlifeSynthesizer.ts) implementieren (immer über `this.audio.getNodes()` / `ensureNodes()` und `try/catch` abgesichert).
2. In [SoundManager.ts](file:///m:/UntitledHikingGame/elevation-zone/src/audio/SoundManager.ts) (und falls von Welt-Renderern genutzt im Interface `WorldAudioPort`) exponieren.

### 4.4 Neue Sprache hinzufügen (z. B. Französisch `fr`)
1. `Language` in [src/i18n/i18n.ts](file:///m:/UntitledHikingGame/elevation-zone/src/i18n/i18n.ts) erweitern und `tr()` um ein Schlüssel-Wörterbuch oder mehrsprachige Signatur ausbauen.
2. Sprach-Button in [WelcomeView.ts](file:///m:/UntitledHikingGame/elevation-zone/src/ui/views/WelcomeView.ts) und Sprach-Rotation in [App.ts](file:///m:/UntitledHikingGame/elevation-zone/src/App.ts) anpassen.
3. Ggf. fehlende Sonderzeichen-Glyphen in [glyphBitmaps.ts](file:///m:/UntitledHikingGame/elevation-zone/src/rendering/font/glyphBitmaps.ts) ergänzen — `ttfEncoder.ts` integriert sie automatisch in beide Webfonts!

---

## 5. Code-Review- & PR-Checkliste

- [ ] **Keine zirkulären Imports:** Unidirektionale Schichtenregeln eingehalten?
- [ ] **Ressourcen-Cleanup:** Jeder neue `window`-Listener oder `requestAnimationFrame` hat ein sauberes `AbortController`/`cancelAnimationFrame`-Cleanup?
- [ ] **Single Source of Truth:** Balancing-Zahlen in `BALANCE_CONFIG` bzw. `computeUpgradeMetrics()` statt hartcodierter Duplikate?
- [ ] **Zweisprachigkeit:** Alle neuen UI-/Canvas-Texte über `tr(de, en)` lokalisiert?
- [ ] **Savegame-Sicherheit:** Bestehende `STORAGE_KEYS` unverändert und neue Felder mit sicheren Defaults normalisiert?
- [ ] **Verifikation grün:** `npm test`, `npx tsc -p tests/tsconfig.json --noEmit` und `npm run build` ohne Fehler?
