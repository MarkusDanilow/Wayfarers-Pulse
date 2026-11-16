<div align="center">

# 🥾 TRAILPULS

### Pixel, Puls & Blasenpflaster – Die taktische 2D-Weitwander-Simulation

[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![HTML5 Canvas](https://img.shields.io/badge/Render-HTML5_Canvas_2D-E34F26?style=for-the-badge&logo=html5&logoColor=white)](#)
[![Web Audio API](https://img.shields.io/badge/Audio-100%25_Procedural_Synth-8cb369?style=for-the-badge)](#)
[![Zero Assets](https://img.shields.io/badge/Assets-Zero_External_Files-ffd166?style=for-the-badge)](#)

_„Kilometer 38. Es schüttet aus Kübeln. Dein Puls hämmert bei 174 BPM an einer 18%-Rampe, die Cutoff-Uhr tickt unbarmherzig – und am Wegesrand bittet dich eine erschöpfte mitwandernde Person um dein allerletztes Blasenpflaster...“_

[**🕹️ Jetzt im Browser spielen (Live-Demo)**](#) · [**📖 Spielprinzip**](#-das-spielprinzip) · [**⌨️ Steuerung**](#️-steuerung) · [**🛠️ Lokales Setup**](#-installation--start)

</div>

---

## 🌲 Über das Spiel

**TRAILPULS** ist kein gemütlicher Spaziergang-Klicker, sondern eine atmosphärische, inklusive **2D-Ausdauer- und Ressourcen-Simulation** für alle, die wissen, wie sich brennende Oberschenkel, nasse Socken und das erlösende Gefühl einer heißen Brühe am Verpflegungsposten anfühlen.

Auf deinem Weg über die geschwungene Etappen-Karte von der idyllischen **11-km-Streuobstwiesen-Runde (Level 1)** bis zum hochalpinen **150-km-Gletscher-Monument (Level 100)** kämpfst du nicht gegen Monster, sondern gegen die Topografie, das Wetter, deinen eigenen Laktatwert und mentale Tiefphasen.

> 💡 **100 % Prozedural (Zero-Asset-Engine):** Kein einziges externes PNG, kein einziges MP3! Jeder Baum, jeder Steinbock, alle vielfältigen Mitwandernden, das Regenprasseln, der räumliche Wasserfall-Sound und das dumpfe Pochen deines Herzschlags werden in Echtzeit per TypeScript, HTML5 Canvas und Web Audio API berechnet.

---

## 🔥 Features & Spielmechaniken

### 💓 1. Echte Berg-Biomechanik & Puls-Steuerung

- **Das Mausrad ist deine Gangschaltung:** Reguliere deinen Krafteinsatz (`30 %` bis `200 %`) stufenlos an jedes Gefälle an.
- **Träge Herzfrequenz & Laktatschwelle:** Wer mit 100 % Krafteinsatz in einen `+16%`-Anstieg rennt, treibt den Puls über **168 BPM**. Der Bildschirmrand beginnt synchron zum dumpfen _„Lub-Dub“_-Herzschlag rot zu pochen, der Energieverbrauch explodiert und ein schwarzer Tunnelblick verengt deine Sicht.
- **Die Bergab-Glockenkurve:** Leichtes Gefälle (`-4 %` bis `-7 %`) lässt deine Beine locker rollen und regeneriert Ausdauer. Doch Vorsicht: Ab `-10 %` bis `-15 %` Gefälle kippt die Erholung in harte Bremsarbeit für die Muskulatur!
- **Muskuläre Grund-Ermüdung (`MAX %`):** Über lange Distanzen verschleißt deine Kraftreserve. Deine maximale Ausdauer-Obergrenze sinkt Kilometer für Kilometer – bis du dir an einem VP eine echte Sanitäts-Rast gönnst.

### 🌧️ 2. Dynamisches Bergwetter & Thermoregulation

- Erlebe fließende Übergänge zwischen **Morgenrot, windstillem Sonnenschein, aufkommenden Windböen, dichtem Bergnebel, Regenschauern und Alpen-Gewittern** sowie Nachtmärschen im Lichtkegel deiner **Stirnlampe**.
- **Hardshell-Management (`[3]` / `[R]`):** Zieht ein Regenschauer auf, musst du rechtzeitig deine Regenjacke überwerfen – sonst kühlst du aus (`-15 %` Tempo, `+40 %` Verbrauch) und läufst dir durch nasse Socken in Rekordzeit Blasen. Kommt die Sonne wieder raus, heißt es: Jacke aus, sonst droht der **Hitzestau**!

### 🎒 3. Gürtel-Inventar, Fußpflege & Mentale Tiefs

- **Wasser (`[1]`) & Hafer-Riegel (`[2]`):** Erfrische dich im Gehen, kühle deinen Puls herunter und überwinde plötzliche **Mentale Tiefphasen**, die dir eine dunkle Grübelwolke über den Kopf setzen.
- **Blasen & Blasenpflaster (`[4]`):** Nasse Füße, steile Abstiege und dauerhaftes Überpacen treiben den Reibungswert deiner Füße auf 100 %. Entsteht eine Blase, schmerzt jeder Schritt – außer du hast noch ein rettendes Blasenpflaster für `2,5 km` Reibungsschutz im Gürtel.

### 🤝 4. Lebendige, vielfältige Trail-Community & Dilemma-Entscheidungen

- **Inklusive Trail-Welt:** Passe deine eigene Figur im Hauptmenü individuell an und begegne unterwegs einer vielfältigen Community aus Wandernden unterschiedlichster Hauttöne, Frisuren und Laufstile.
- **Wuselige Verpflegungsposten (`VP 1`, `VP 2`, ...):** Triff an dampfenden Suppentöpfen, Bänken und Sanitätszelten eine taktische Entscheidung gegen die Cutoff-Uhr:
  - ⚡ **Express-Stopp (0 Min.):** Schnell Flaschen füllen und weiter.
  - 🍲 **Warme Brühe (+20 Min.):** Große Stärkung und Vorräte voll.
  - 🩹 **Sanitäts-Rast & Massage (+45 Min.):** Heilt offene Blasen, füllt Pflaster auf und stellt **+10 % verlorene Maximal-Ausdauer (`MAX %`)** wieder her!
- **Kameradschafts-Dilemmata unterwegs:** 80 % der Teilnehmenden ziehen still im eigenen Rhythmus an dir vorbei. Doch 20 % sitzen mit Krämpfen, Hungerast oder offener Ferse am Wegesrand. Gibst du dein **allerletztes Blasenpflaster** 14 Kilometer vor dem Ziel für einen starken **Karma-Flow-Boost (`+6 % MAX-Cap`)** ab, oder gehst du auf Nummer sicher?

---

## ⌨️ Steuerung

| Taste / Eingabe              | Aktion im Spiel                            | Taktischer Nutzen                                                            |
| :--------------------------- | :----------------------------------------- | :--------------------------------------------------------------------------- |
| **🖱️ Mausrad hoch / runter** | **Krafteinsatz regeln** (`30 %` – `200 %`) | Vor Anstiegen runterregeln, um Puls (`< 168 BPM`) & Körner zu schonen        |
| **`[1]`**                    | **Wasser trinken** (`+14 %` Ausdauer)      | Senkt den Puls sofort um 10 BPM und kühlt bei Hitzestau                      |
| **`[2]`**                    | **Hafer-Riegel essen** (`+20 %` Ausdauer)  | Gibt `550 m` Flow-Schub, wärmt innerlich & **beendet Mentales Tief sofort**  |
| **`[3]`** oder **`[R]`**     | **Regenjacke an- / ausziehen**             | Schützt bei Regen/Sturm vor Unterkühlung & Blasen; bei Sonne ausziehen!      |
| **`[4]`**                    | **Blasenpflaster kleben**                  | Heilt eine offene Blase sofort und schützt `2,50 km` vor neuer Reibung       |
| **`[LEERTASTE]`**            | **Trail-Interaktion / Hilfe**              | Gipfelkreuz- & See-Boost mitnehmen, Quelle trinken oder Mitwandernden helfen |
| **`[ESC]`**                  | **Pause-Menü**                             | Kurz durchatmen oder zurück zur Etappen-Karte                                |

---

## 🛠️ Technische Architektur (Under the Hood)

Dieses Projekt wurde komplett ohne externe Game-Engines, Bild-Sprites oder Audio-Dateien in **Vanilla TypeScript** entwickelt:

- **Custom Pixel-Art-Renderer (`Terrain.ts`, `Player.ts`, `HUD.ts`):** Mehrstufiges Parallax-Terrain, dynamischer Tag-/Nacht-Zyklus mit Stirnlampen-Lichtkegeln und einem gecachten `5x7`-Pixel-Font-System mit prozedural bemoosten Holzrahmen.
- **Prozedurale Web-Audio-Synthese (`SoundManager.ts`):**
  - Echtzeit-Synthese auf Basis von moduliertem _Pink Noise_, Biquad-Filtern, Stereo-Pannern und einem Master-`DynamicsCompressorNode`.
  - **Spatial Water Engine:** Bäche, Flüsse, Bergseen und Klippen-Wasserfälle wandern beim Vorbeigehen akustisch von rechts nach links durch das Stereo-Panorama.
  - **Dynamische Natur-Regie:** Sanftes An- und Abschwellen von Windböen in den Baumkronen, 4 FM-modulierte Waldvogel-Stimmen, Donnergrollen, Schritt-Knirschen, Trink-Gluckern und mehrstimmige Ziel-Fanfaren.
- **Interaktive Etappen-Karte (`App.ts` & `EventGenerator.ts`):** Geschwungener Level-Pfad von Level 1 bis 100 durch 4 Landschaftszonen inklusive freiem Trainingslager und Charakter-Editor.

---

## 🚀 Installation & Start

Du benötigst lediglich [Node.js](https://nodejs.org/) (und idealerweise `pnpm` oder `npm`):

```bash
# 1. Repository klonen
git clone [https://github.com/DEIN-USERNAME/trailpuls.git](https://github.com/DEIN-USERNAME/trailpuls.git)
cd trailpuls

# 2. Abhängigkeiten installieren
pnpm install

# 3. Entwicklungsserver starten (http://localhost:5173)
pnpm dev

# 4. Produktions-Build erstellen (z. B. für GitHub Pages oder itch.io)
pnpm build
```

---


## 📜 Lizenz
Veröffentlicht unter der MIT-Lizenz – viel Spaß beim Wandern, Coden und Blasenpflaster-Einteilen! 🥾⛰️