# WAYFARER’S PULSE — Game Systems, Formulas & Balancing Reference

Technische Spezifikation der mathematischen Modelle, Simulations-Regeln und Ökonomie-Kurven. Alle Werte sind unmittelbar aus [balanceConfig.ts](file:///m:/UntitledHikingGame/elevation-zone/src/config/balanceConfig.ts), [gameConfig.ts](file:///m:/UntitledHikingGame/elevation-zone/src/config/gameConfig.ts), [upgrades.ts](file:///m:/UntitledHikingGame/elevation-zone/src/domain/upgrades.ts), [EventGenerator.ts](file:///m:/UntitledHikingGame/elevation-zone/src/domain/EventGenerator.ts) und [Player.ts](file:///m:/UntitledHikingGame/elevation-zone/src/entities/Player.ts) abgeleitet.

---

## 1. Etappen- & Landschafts-Generierung

### 1.1 Landschaftsthemen (`getLandscapeThemeForLevel`)
- **Etappen 1–4 (feste Einführung):** `1 = FOREST`, `2 = MEADOW`, `3 = VILLAGE`, `4 = CITY`
- **Etappen 5–29:** 30 % `FOREST`, 26 % `MEADOW`, 24 % `VILLAGE`, 20 % `CITY`
- **Etappen 30–59:** 34 % `ALPINE`, 20 % `FOREST`, 18 % `MEADOW`, 15 % `VILLAGE`, 13 % `CITY`
- **Etappen 60–100:** 56 % `ALPINE`, 18 % `VILLAGE`, 14 % `MEADOW`, 12 % `CITY`

### 1.2 Etappen-Parameter (`EventGenerator.getEventForLevel`)
- **Distanz:** `round(12 + (level - 1) * 1.39)` km (Etappe 1 = `12 km`, Etappe 100 = `150 km`)
- **Höhenmeter (HM):** Numerische Integration aller positiven Anstiege von `startX` bis `startX + distanceKm * 1000` in 10-m-Schritten (`calculateStageElevationHm`).
- **Zeitlimit (Cutoff):**
  - Basis-Marschzeit bei `3.95 km/h` plus VP-Puffer `floor(distanceKm / 10) * 0.25 + 0.25` Stunden, aufgerundet auf volle Viertelstunden (`15 Min.`).
- **Basis-Zielprämie:** `round(55 + level * 12)` TP.

### 1.3 Terrain-Profil (`TerrainMath`)
Das Höhenprofil kombiniert drei harmonische Wellen mit einer niederfrequenten Amplituden-Modulation:

```text
noise(x) = (sin(0.85x) * 0.58 + sin(1.95x + 1.3) * 0.30 * jaggedness + cos(3.3x) * 0.12 * jaggedness)
           * (0.70 + 0.40 * ((sin(0.28x) + 1) / 2))
```

Weggabelungen (`RIDGE` / `VALLEY`) modulieren die Amplitude über eine weiche `350 m` Ein-/Auslauf-Rampe (`+35 %` Amplitude auf dem Felsgrat, `-62 %` im flachen Ufertal).

---

## 2. Hiker-Physiologie (`Player.update`)

### 2.1 Geschwindigkeit & Marschzeit
- **Konditions-Multiplikator:** Flow `×1.12`, Blase `×0.84`, Mental-Tief `×0.89`, Unterkühlung `×0.86`, Hitzestau `×0.90`.
- **Schuh-Tempo-Bonus:** `1 + min(0.07, (shoeLevel - 1) * 0.004)` (max. `+7 %`).
- **Effektive Geschwindigkeit:** `max(0.32, (0.58 + targetEffort * 0.46) * conditionMult * shoeMult - max(-0.22, slope * 0.015))`.
- **Anzeige-Pace:** `max(1.4, currentSpeed * 5.35 * shoeMult)` km/h.

### 2.2 Herzfrequenz & Laktat-Schwelle (`168 BPM`)
- **Ziel-BPM:**
  - Basis: `62 + targetEffort^1.35 * 68 - fitnessDiscount` (`fitnessDiscount` = Etappen-Fitness bis `-5 BPM` + Cardio-Upgrade bis `-9 BPM`)
  - Bergauf (`slope > 0`): `+ slope * 2.6 * (0.55 + targetEffort * 0.65)`
  - Bergab (`slope < 0`): bis `-10 %` Gefälle `- d * 1.8`, steiler als `-10 %` wieder `+ (d - 10) * 1.2`
  - Krisen / Flow: Hitzestau `+16`, Blase `+8`, Ausdauer `< 30 %` `+(30 - stamina) * 0.45`, Flow `-12`
  - Geklemmt auf `[56, 196] BPM` mit träger Anpassung (`0.24` steigend, `0.20` fallend).
- **Redline-Überlast (`BPM > 168`):**
  - Verbrauchs-Multiplikator: `1 + ((BPM - 168) / 14)^1.5`
  - Verschleiß der maximalen Ausdauer (`maxStaminaCap`): zusätzlich `+((BPM - 168) / 15) * 1.5`

### 2.3 Ausdauer-Drain & Bergab-Glockenkurve
- **Basis-Drain (Ebene):** `0.0138 * targetEffort^1.85`
- **Bergauf-Zusatzdrain:** `(min(24, slope) * 0.00175) * targetEffort^2.35`
- **Flach-Erholung:** bei `targetEffort <= 0.50`, `slope <= 1.5 %`, keiner Krise und `BPM < 135`.
- **Bergab-Glockenkurve (`-0.5 % > slope > -10 %`):**
  - `recoveryBell = (d * (10 - d)) / 25` (Maximum bei `-5 %` Gefälle).
  - Ohne Krise bei `targetEffort <= 0.90` und `BPM < 155`: aktive Regeneration skaliert mit `weatherLevel`.
  - Ab `-10 %` Gefälle (*BREMSEN!*): steigender Brems-Drain bis `100 %` des Basis-Drains bei `-15 %`.
- **Gesamt-Effizienz:** `max(0.74, 1 - stageDiscount(max 12%) - packDiscount(max 16%))`, zusätzlich `×0.62` im Flow.

### 2.4 Krisen & Gegenmaßnahmen

| Krise | Auslöser | Auswirkung | Gegenmaßnahme |
| :--- | :--- | :--- | :--- |
| **Blase** | `blisterRisk >= 100` (ab 1,2 km; verstärkt durch Regen ohne Jacke `×3.2`, hohes Tempo `×1.85`, steiles Gefälle `×1.9`) | Tempo `×0.84`, Drain `×1.32`, `+8 BPM`, Cap-Verschleiß `×1.35` | `[4]` Blasenpflaster (heilt + `2,5 km + 200 m/Schuh-Stufe` Schutz) oder VP Sanitäts-Rast |
| **Unterkühlung** | `thermalBalance <= -45` (Regen/Sturm ohne Jacke) | Tempo `×0.86`, Drain `×1.40`, Cap-Verschleiß `×1.30` | `[3]` Regenjacke anziehen |
| **Hitzestau** | `thermalBalance >= +45` (Sonne mit angezogener Jacke) | Tempo `×0.90`, Drain `×1.48`, `+16 BPM`, Cap-Verschleiß `×1.30` | `[3]` Regenjacke ausziehen, `[1]` Wasser kühlt (`-35` Thermobalance) |
| **Mental-Tief** | Periodischer Zufallscheck ab 3 km (höher bei Ausdauer `< 65 %` & Regen; blockiert im Flow) | `1000 m` Dauer, Tempo `×0.89`, Drain `×1.22` | `[2]` Hafer-Riegel (beendet sofort) oder geringes Tempo (`<= 55 %` beschleunigt Abbau `×2.5`) |
| **Verlaufen** | Verpasste oder falsch gewählte GPX-Abzweigung | `+320..520 m` Umweg, Vortrieb auf `15 %` reduziert, Drain `×1.15` | `[N]` Handy-Navi (`-4 %` Akku) oder Umweg ablaufen |

---

## 3. Smartphone-Navigation (`[N]`) & Kamera-Modus (`[F]`)

### 3.1 GPX-Navigation (`NavigationSystem`)
- **Abstand zwischen Abzweigungen:** `2.5–4.3 km` in `CITY`/`VILLAGE`, `3.6–5.8 km` in Natur-Etappen.
- **Reaktionsfenster:** `230 m` ab Warnung; korrekte Richtung kostet `-3 % Akku` und bringt `+10 TP` Entdecker-Bonus.
- **Akku-Aufladung am VP:** Express `+15 %`, Warme Brühe `+50 %`, Sanitäts-Rast `100 %`.

### 3.2 Foto-Motive & Punkte (`HighlightSpawner.inspectPhotoSubject`)
Maximal `8` Fotos pro Etappe (`-2 % Akku` je Foto); jedes Motiv/Sektor zählt einmalig:

| Motiv | TP-Bonus |
| :--- | :---: |
| Waldkauz, Buntspecht, Wildtier (Hase/Reh/Steinbock), Regenbogen | `+20 TP` |
| Eichhörnchen, Ziel-Panorama | `+18 TP` |
| Wasserfall, Bergsee, Gipfelkreuz | `+15 TP` |
| Bergquelle, Wanderstempel, Flussbrücke, Sternenhimmel | `+12 TP` |
| Waldbeeren, Mystischer Nebel, Altstadt-/Fachwerk-Kulisse | `+10 TP` |
| Allgemeine Trail-Erinnerung | `+3 TP` |

---

## 4. Basislager-Ökonomie & Belohnungen

### 4.1 Upgrade-Kostenkurve (`getUpgradeCost`)
```text
cost(level) = round((280 * 1.30^(level - 1) + (level - 1) * 115) / 10) * 10
```
Beispiele: St. 1→2: `280 TP` · St. 2→3: `480 TP` · St. 3→4: `700 TP` · St. 4→5: `960 TP` · St. 5→6: `1.260 TP`.

### 4.2 Upgrade-Caps (`MAX_UPGRADE_LEVEL = 25`)

| Upgrade | Effekt pro Stufe | Hard Cap | Zusatz-Freischaltungen |
| :--- | :--- | :--- | :--- |
| **Trail-Schuhe** | `-2,5 %` Blasenreibung, `+0,4 %` Tempo, `+200 m` Pflasterschutz | `-40 %` Reibung, `+7 %` Tempo | St. 6: Start mit `2` Blasenpflastern |
| **VO2max / Puls** | `-0,6 BPM` Puls, `+1,8 km` trainierte Reichweite | `-9 BPM` (Reichweite unbegrenzt bis St. 25) | Reduziert `maxStaminaCap`-Verschleiß |
| **Rucksack** | `-1,1 %` Energieverbrauch | `-16 %` Drain | St. 5: `2` Riegel · St. 7: `3` Wasser · St. 10: `3` Riegel |
| **Wetterschutz** | `+2,5 %` Kälte-/Hitze-/Tief-Resistenz, `+1,5 %` Bergab-Erholung | `+40 %` Resistenz | Stabilisiert Wetter- und Mental-Phasen |

### 4.3 Sterne & Trail-Punkte im Ziel (`EventGenerator.calculateStageRewards`)
- **Sterne:** `★★★` bei `<= 72 %` des Zeitlimits · `★★☆` bei `<= 86 %` · `★☆☆` bei `<= 100 %`.
- **Strecken-TP:** `max(5, round(distanceKm * 5))` (auch bei Abbruch/Erschöpfung).
- **Ziel-Prämie:** `round(baseRewardTp * starMult)` (`1.0` / `1.15` / `1.35`); bei Wiederholung ohne Sterne-Verbesserung `35 %`.
- **Tempo-Prämie:** `round(baseRewardTp * (1 - elapsed / maxTime) * 0.85)`.
- **Bestzeit-Prämie:** `+15 TP` bei Unterbietung der bisherigen persönlichen Bestzeit auf derselben Etappe.
- **Zusatz-TP:** Trail-Karma (`+15 TP` je Hilfe), Entdeckungen (`+5..10 TP`), Foto-Album (`+3..20 TP` je Foto).
