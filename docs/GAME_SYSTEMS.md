# RUSH & REST — Game Systems, Formulas & Balancing Reference

Technische Spezifikation aller mathematischen Modelle, Simulations-Regeln und Ökonomie-Kurven. Alle Werte sind unmittelbar aus [balanceConfig.ts](file:///m:/UntitledHikingGame/elevation-zone/src/config/balanceConfig.ts), [gameConfig.ts](file:///m:/UntitledHikingGame/elevation-zone/src/config/gameConfig.ts), [upgrades.ts](file:///m:/UntitledHikingGame/elevation-zone/src/domain/upgrades.ts), [gearCatalog.ts](file:///m:/UntitledHikingGame/elevation-zone/src/domain/gearCatalog.ts), [flowZone.ts](file:///m:/UntitledHikingGame/elevation-zone/src/domain/flowZone.ts), [EventGenerator.ts](file:///m:/UntitledHikingGame/elevation-zone/src/domain/EventGenerator.ts) und [Player.ts](file:///m:/UntitledHikingGame/elevation-zone/src/entities/Player.ts) abgeleitet.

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
- **Zeitlimit (Cutoff):** Basis-Marschzeit bei `3.95 km/h` plus VP-Puffer `floor(distanceKm / 10) * 0.25 + 0.25` Stunden, aufgerundet auf volle Viertelstunden (`15 Min.`).
- **Basis-Zielprämie:** `round(55 + level * 12)` TP.

### 1.3 Terrain-Profil (`TerrainMath`)
```text
noise(x) = (sin(0.85x) * 0.58 + sin(1.95x + 1.3) * 0.30 * jaggedness + cos(3.3x) * 0.12 * jaggedness)
           * (0.70 + 0.40 * ((sin(0.28x) + 1) / 2))
```
Weggabelungen (`RIDGE` / `VALLEY`) modulieren die Amplitude über eine weiche `350 m`-Rampe (`+35 %` Amplitude auf dem Felsgrat + `-0,8 km` Ziel-Abkürzung, `-62 %` im flachen Ufertal).

---

## 2. Hiker-Physiologie & „IM FLOW“-Rhythmus (`Player.update` & `flowZone.ts`)

### 2.1 Geschwindigkeit & Marschzeit
- **Konditions-Multiplikator:** Flow-Boost `×1.12`, **`IM FLOW`-Rhythmus `×1.05`**, Blase `×0.84`, Mental-Tief `×0.89`, Unterkühlung `×0.86`, Hitzestau `×0.90`.
- **Ausrüstungs- & Upgrade-Tempo:** Schuh-Upgrade (`1 + min(0.07, (shoeLevel - 1) * 0.003)`) × Loadout-Gewichts-/Schuh-Multiplikator (`computeLoadoutStats().speedMult`).
- **Effektive Geschwindigkeit:** `max(0.32, (0.58 + targetEffort * 0.46) * conditionMult * speedMult - max(-0.22, slope * 0.015))`.
- **Anzeige-Pace:** `max(1.4, currentSpeed * 5.35)` km/h (`speedMult` wird genau einmal in `currentSpeed` angewendet).

### 2.2 3 Gangarten, „IM FLOW“ (`flowZone.ts`), Weg-Lesen & Kuppen-Gleit-Schwung
- **3 fühlbare Gangarten (`REST / TRAIL / RUSH`):** `REST = 0.56` (ruhige Erholung auf Ebene & Schonung am Berg), `TRAIL = 0.84` (natürlicher Marsch-Rhythmus), `RUSH = 1.24` (nach vorn gelehntes Tempo mit Windlinien für knappe Zeitlimits & starke Kuppen-Sprünge).
- **Taktiles Weg-Lesen (`TrailObstacleSystem`):** Auf freien Rush-Strecken erscheinen alle `310–460 m` Wurzeln, Pfützen oder Felsstufen. Ein sauberer `[SPACE]`-Tritt (`-36..+128 m`) löst einen Sprung-Schritt aus (`+14 %` Flow-Ladung, `+1,2..2,2 %` Ausdauer, `+5 TP` je 3er-Serie); Verpassen führt zu kurzem Stolpern (`0,38 s`, `-12 %` Flow-Ladung falls nicht eingefroren).
- **Kuppen-Gleit-Schwung (`Crest-Glide`):** Beim Übergang über eine Kuppe (`>= +3,2 %` → `<= -1,2 %`) gleitet der Wanderer `5,2 s` (`6,8 s` aus `RUSH`) mit `+14 %` Tempo, `-10 BPM` und aktiver Erholung bergab.
- **5-s-Flow-Freeze & 10-s-Wetter-Telegraphing:** Jede Interaktion (Vorräte, Jacke, Foto, Navi, Spot/Gefährte) friert den Flow-Balken für `5 s` ein; Regen- und Gewitterfronten kündigen sich `10 s` vorher per Wind & ruhigem Hinweis an.

Der dynamische Sweet-Spot verschiebt sich mit der aktuellen Steigung:

| Steigung | Optimaler Krafteinsatz (`targetEffort`) |
| :--- | :---: |
| Steil bergauf (`>= +12 %`) | `42 % – 72 %` |
| Anstieg (`+5 % .. +12 %`) | `56 % – 86 %` |
| Ebene (`-3 % .. +5 %`) | `68 % – 100 %` |
| Leichtes Gefälle (`-10 % .. -3 %`) | `58 % – 90 %` |
| Steilabstieg (`<= -10 %`) | `40 % – 68 %` |

- **Aufladen & Einrasten:** Im Sweet-Spot (ohne Krise und `< 164 BPM`) lädt `zoneCharge` mit `+10 %/s` bis `100 %` (`★ IM FLOW!`). Außerhalb greift eine `2,4 s`-Gnadenzeit; danach sinkt die Ladung mit `-16 %/s` und verlässt den Flow unter `62 %`.
- **Aktive Flow-Boni:** `+5 %` Tempo, `-14 %` Ausdauer-Drain, `-22 %` MAX-Cap-Verschleiß, `-25 %` Blasenreibung, `-5 BPM` Puls sowie **`+15 TP` pro vollem Flow-Kilometer**.

### 2.3 Herzfrequenz, Laktat (`168 BPM`) & Bergab-Glockenkurve
- **Ziel-BPM:** `62 + targetEffort^1.35 * 68 - fitnessDiscount` (Etappen-Fitness bis `-5 BPM` + Cardio-Upgrade bis `-9 BPM`) plus Steigungs-/Krisen-Terme (`[56, 196] BPM`).
- **Redline-Überlast (`BPM > 168`):** Verbrauchs-Multiplikator `1 + ((BPM - 168) / 14)^1.5` und beschleunigter `maxStaminaCap`-Verschleiß.
- **Bergab-Glockenkurve (`-0.5 % > slope > -10 %`):** `recoveryBell = (d * (10 - d)) / 25` (Maximum bei `-5 %`); ab `-10 %` Gefälle (*BREMSEN!*) steigt der Brems-Drain (durch Carbon-Trekkingstöcke um `-30 %` reduzierbar).
- **Holz-Rastbänke (`restOnBench`):** Live-Pause in der Spielwelt senkt den Puls rasch ab, regeneriert Ausdauer, vertreibt Mental-Tiefs und gewährt nach `4 s` einmalig pro Bank `+2 % MAX-Cap` & `+4 %` Ausdauer.

### 2.4 Krisen & Gegenmaßnahmen

| Krise | Auslöser | Auswirkung | Gegenmaßnahme |
| :--- | :--- | :--- | :--- |
| **Blase** | `blisterRisk >= 100` (ab 1,2 km; Regen ohne Jacke `×3.2`, hohes Tempo `×1.85`, steiles Gefälle `×1.9`) | Tempo `×0.84`, Drain `×1.32`, `+8 BPM`, Cap-Verschleiß `×1.35` | `[4]` Blasenpflaster (heilt + `2,5 km + 200 m/Schuh-Stufe` Schutz) oder VP Sanitäts-Rast |
| **Unterkühlung** | `thermalBalance <= -45` (Regen/Sturm ohne Jacke) | Tempo `×0.86`, Drain `×1.40`, Cap-Verschleiß `×1.30` | `[3]` Regenjacke anziehen, Berg-Thermoskanne wärmt beim Trinken |
| **Hitzestau** | `thermalBalance >= +45` (Sonne mit angezogener Jacke) | Tempo `×0.90`, Drain `×1.48`, `+16 BPM`, Cap-Verschleiß `×1.30` | `[3]` Regenjacke ausziehen, `[1]` Wasser kühlt (`-35`) |
| **Mental-Tief** | Periodischer Check ab 3 km (blockiert im Flow) | `1000 m` Dauer, Tempo `×0.89`, Drain `×1.22` | `[2]` Hafer-Riegel oder Bank-Pause |
| **Verlaufen** | Verpasste oder falsch gewählte GPX-Abzweigung | `+320..520 m` Umweg, Vortrieb `15 %`, Drain `×1.15` | **`[H]` Handy-Navi** (`-4 %` Akku) oder Umweg ablaufen |

---

## 3. Rucksack-Pack-System, Gadgets & VP-Berater

### 3.1 Virtueller Packtisch (`gearCatalog.ts`)
- **Gewichtsgrenze:** Rucksack-Basislimit (`6,0–10,5 kg`) + `+0,1 kg` je Pack-Upgrade-Stufe.
- **Ultralight-Bonus (`<= 55 %` Auslastung):** `+6 %` Tempo & `-8 %` Ausdauer-Drain.
- **Überladung (`> 100 %` Auslastung):** Tempo-Malus & erhöhter Drain proportional zum Übergewicht.
- **4 Spezial-Gadgets:** Carbon-Trekkingstöcke (`-30 %` Steilabstieg-Drain, `-22 %` Blasen), Outdoor-Powerbank (`-50 %` Handy-Akkuverbrauch, `+2` Foto-Slots), Tele-Aufstecklinse (`+85 %` Foto-Reichweite, `+50 %` Foto-TP), Berg-Thermoskanne (Wasser wärmt bei Kälte, `-20 %` Unterkühlung).

### 3.2 Situativer VP-Berater (`aidStationAdvisor.ts`)
`recommendAidStationChoice()` schlägt am Verpflegungsposten dynamisch die sinnvollste Rast als **`[SPACE]`-Tipp** vor:
1. **Knapper Zeitpuffer** (`slack < 50 Min.` für Brühe / `< 90 Min.` für Sanität): priorisiert zeitsparendes Weiterlaufen (`EXPRESS` / `BROTH`).
2. **Ungeheilte Blase ohne Pflaster** oder sehr niedriges `maxStaminaCap` (`< 72 %`) bei ausreichend Puffer → **`MEDICAL` (`+45 Min.`)**.
3. **Niedrige Ausdauer (`< 62 %`)**, leere Vorräte oder schwacher Akku (`< 45 %`) → **`BROTH` (`+20 Min.`)**.
4. **Frisch & gut versorgt** → **`EXPRESS` (`0 Min.`)**.

---

## 4. Navigation (`[H]`), Kamera (`[F]`), Musik (`[M]`/`[N]`) & Trail-Familie

### 4.1 GPX-Navigation & Kopfhörer-Vibration (`NavigationSystem`)
- **Abstand zwischen Abzweigungen:** `3,6–5,6 km` in `CITY`/`VILLAGE`, `5,2–7,6 km` in Natur-Etappen; verschiebt sich automatisch um `+0,45 km`, wenn ein anderes Event/Wahrzeichen/Bank nahe ist.
- **Reaktionsfenster:** `320 m` ohne Musik, **`380 m` mit aufgesetzten Kopfhörern (`[M]`)** inkl. fühlbarer Taschenvibration (`playPhoneVibration` + HUD-Shake + zweite Erinnerung bei `170 m`). Korrekte Wahl kostet `-3 %` Akku (halb mit Powerbank) und bringt `+10 TP`.

### 4.2 Kamera-Modus (`[F]`), Bestimmungsbuch & Sonder-Wahrzeichen
Maximal `8` Fotos pro Etappe (`10` mit Powerbank, `-2 %` Akku je Foto):
- **20 exklusive Tour-Sonderwahrzeichen (Etappe #1 bis #100):** `+50` bis `+250 TP` Foto-Bonus + `+25` bis `+100 TP` Besuchs-Bonus (z. B. *Der Eiserne Turm* auf Tour #12: `+75 TP`, *Nostalgie-Riesenrad* auf #63: `+125 TP`, *Krone der 100 Gipfel* auf #100: `+250 TP`).
- **HD-Motiv-Fokus (`640×360`):** Die Kamera zentriert automatisch auf das fotografierte Motiv; Wildtiere & Gefährten erhalten einen gestochen scharfen 2× Tele-Zoom samt goldenem Autofokus-Sucherrahmen (`AF`).
- **Trail-Familie-Foto:** `+25 TP`.
- **Klassische Motive:** Burgruine `+22 TP`, Aussichtsturm/Kauz/Specht/Wildtier/Regenbogen `+20 TP`, Eichhörnchen/Busch-Tier/Ziel `+18 TP`, Wasserfall/Bergsee/Gipfel `+15 TP`, Quelle/Stempel/Brücke/Nacht `+12 TP`, Beeren/Bank/Nebel/Stadt `+10 TP`, Trail-Erinnerung `+3 TP`.
- **Tele-Aufstecklinse:** `+85 %` Erkennungsreichweite & `+50 %` Foto-TP.

### 4.3 18-Song-Multi-Genre-Musik (`TrailTrackCatalog` & `TrailMusicEngine`)
18 mehrteilige Kompositionen (`24–36` Takte = ca. `52–85 s` pro Song mit `INTRO → VERSE → CHORUS → BRIDGE/SOLO → CHORUS → OUTRO`) über **15 Genres & 9 Stimmungen**:
- **Ruhig, Traurig & Chill:** `Morgenlicht` (Akustik, 78 BPM) · `Regentropfen` (Traurige Klavierballade, 68 BPM) · `Nebel im Tal` (Lo-Fi, 86 BPM) · `Abendrot-Elegie` (Melancholische Streicher, 74 BPM) · `Hütten-Jazz` (Cozy Jazz, 94 BPM) · `Sternenpfad` (Cinematic Instrumental, 92 BPM).
- **Fröhlich, Melodisch & Pop:** `Sonnenpfad` (Happy Folk, 116 BPM) · `Sommerbrise` (Indie-Pop, 118 BPM) · `Gipfelglück` (Synth-Pop, 124 BPM) · `Nachtlicht-Drive` (80s Synthwave, 112 BPM) · `Tanz der Winde` (Celtic Folk, 128 BPM) · `Herzschlag` (Dance-Pop, 126 BPM).
- **Rock, Energie & Metal:** `Wolkenbruch` (Emo-Rock, 108 BPM) · `Felsgrat-Rock` (Indie-Rock, 136 BPM) · `Donnerpass` (Hard-Rock, 142 BPM) · `Gipfelsturm!` (Electro-Rock, 148 BPM) · `Eisengrat` (Heavy Metal, 156 BPM) · `Sturmkrone` (Symphonic Power Metal, 166 BPM).  
Startet kontextsensitiv (Bank → ruhige/melancholische/chillige Tracks ≤ 96 BPM, Flow → Rock/Energy/Metal, Trail → volle 18-Song-Vielfalt), wechselt nach vollständigem Durchlauf automatisch weiter oder sofort per **`[N]`**.

---

## 5. Basislager-Ökonomie & Belohnungen (100-Level-Balanced)

### 5.1 Upgrade-Kostenkurve (`getUpgradeCost`)
```text
cost(level) = round((280 * 1.12^(level - 1) + (level - 1) * 80) / 10) * 10
```
Beispiele: St. 1→2: `280 TP` · St. 2→3: `390 TP` · St. 3→4: `510 TP` · St. 5→6: `760 TP` · St. 10→11: `1.500 TP`.

### 5.2 Upgrade-Caps (`MAX_UPGRADE_LEVEL = 25`)

| Upgrade | Effekt pro Stufe | Hard Cap | Zusatz-Freischaltungen |
| :--- | :--- | :--- | :--- |
| **Trail-Schuhe** | `-1,7 %` Blasenreibung, `+0,3 %` Tempo, `+200 m` Pflasterschutz | `-40 %` Reibung, `+7 %` Tempo | St. 6: Start mit `2` Blasenpflastern |
| **VO2max / Puls** | `-0,38 BPM` Puls, `+1,8 km` trainierte Reichweite | `-9 BPM` (Reichweite bis St. 25) | Reduziert `maxStaminaCap`-Verschleiß |
| **Rucksack** | `-0,67 %` Energieverbrauch, `+0,1 kg` Traglast | `-16 %` Drain, `+2,4 kg` | St. 5: `2` Riegel · St. 7: `3` Wasser · St. 10: `3` Riegel |
| **Wetterschutz** | `+1,7 %` Kälte-/Hitze-/Tief-Resistenz, `+1,5 %` Bergab-Erholung | `+40 %` Resistenz | Stabilisiert Wetter- und Mental-Phasen |

### 5.3 Sterne & Trail-Punkte im Ziel (`EventGenerator.calculateStageRewards`)
- **Sterne:** `★★★` bei `<= 72 %` des Zeitlimits · `★★☆` bei `<= 86 %` · `★☆☆` bei `<= 100 %`.
- **Strecken-TP:** `max(5, round(distanceKm * 5))` (auch bei Abbruch/Erschöpfung).
- **Ziel-Prämie:** `round(baseRewardTp * starMult)` (`1.0` / `1.15` / `1.35`); bei Wiederholung ohne Sterne-Verbesserung `35 %`.
- **Tempo-Prämie:** `round(baseRewardTp * (1 - elapsed / maxTime) * 0.85)` · **Bestzeit-Bonus:** `+15 TP`.
- **Zusatz-TP:** `IM FLOW` (`+15 TP/km`), Trail-Familie & Karma (`+12..24 TP`), Entdeckungen & Wahrzeichen (`+5..100 TP`), Foto-Album & Bestimmungsbuch (`+3..250 TP`).
