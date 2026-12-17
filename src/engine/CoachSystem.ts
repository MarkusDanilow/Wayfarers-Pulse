import type { CoachTip, WeatherType } from '../domain/types';
import type { Player } from '../entities/Player';
import { tr } from '../i18n/i18n';
import type { SaveRepository } from '../persistence/SaveRepository';

/**
 * Evaluates contextual Wander-Coach onboarding triggers and manual [H] help tips,
 * persisting seen tip IDs through SaveRepository.
 */
export class CoachSystem {
    private readonly seenTips: Set<string>;
    private readonly saveRepo: SaveRepository;

    constructor(saveRepo: SaveRepository) {
        this.saveRepo = saveRepo;
        this.seenTips = saveRepo.loadSeenCoachTips();
    }

    public hasSeen(tipId: string): boolean {
        return this.seenTips.has(tipId);
    }

    public markSeen(tipId: string): void {
        this.seenTips.add(tipId);
        this.saveRepo.saveSeenCoachTips(this.seenTips);
    }

    public resetAll(): void {
        this.seenTips.clear();
        this.saveRepo.clearSeenCoachTips();
    }

    public getManualHelpTip(player: Player): CoachTip {
        if (player.heartRate >= 165) {
            return {
                id: 'manual_hr',
                icon: '💓',
                title: tr('PULS ZU HOCH (>168 BPM)!', 'HEART RATE TOO HIGH (>168 BPM)!'),
                bullet1: tr('Deine Muskeln übersäuern gerade stark.', 'Your leg muscles are accumulating lactate rapidly.'),
                bullet2: tr('Deine Maximal-Ausdauer (MAX %) sinkt doppelt so schnell!', 'Your maximum stamina cap (MAX %) drops twice as fast!'),
                actionRule: tr('Auf LOCKER (↓) runterschalten oder [1] Wasser trinken!', 'Shift down to EASY (↓) or press [1] to drink water!'),
                borderCol: '#ff6b5b'
            };
        }
        if (player.currentSlope >= 5) {
            return {
                id: 'manual_up',
                icon: '⛰️',
                title: tr('STEIGUNG VORAUS!', 'CLIMB AHEAD!'),
                bullet1: tr('Im RUSH-Gang am Berg verbrennst du extrem schnell Energie.', 'Pushing RUSH uphill drains stamina very rapidly.'),
                bullet2: tr('Im Gang LOCKER (↓) schonst du deine Beine und hältst den Flow!', 'Shifting down to EASY (↓) saves your legs and keeps your Flow!'),
                actionRule: tr('Am steilen Berg einfach 1× ↓ / MAUSRAD runter auf LOCKER!', 'On steep climbs just tap ↓ / wheel down to EASY!'),
                borderCol: '#ffd166'
            };
        }
        return {
            id: 'manual_general',
            icon: '🥾',
            title: tr('STEUERUNG AUF EINEN BLICK', 'CONTROLS AT A GLANCE'),
            bullet1: tr('🖱️ MAUSRAD oder ↑ / ↓ = 3 Gangarten (Locker · Wandern · Rush) • [TAB] Purer Natur-Modus', '🖱️ WHEEL or ↑ / ↓ = 3 Gaits (Easy · Trail · Rush) • [TAB] Pure Cinema Mode'),
            bullet2: tr('[1–4] Vorräte • [H] GPX-Handy • [F] Foto • [M] Musik • [N] Song • [I] Hilfe', '[1–4] Gear • [H] GPX Phone • [F] Photo • [M] Music • [N] Song • [I] Guide'),
            actionRule: tr('[SPACE] über Wurzeln/Pfützen/Felsen steigen, für Rastbänke, Spots & Gefährten!', '[SPACE] to step over roots/puddles/rocks, sit on benches & greet companions!'),
            borderCol: '#a3d977'
        };
    }

    public evaluateContextualTip(currentDistKm: number, player: Player, weather: WeatherType): CoachTip | null {
        if (currentDistKm >= 0.12 && currentDistKm < 0.35 && !this.hasSeen('tip_welcome_wheel')) {
            return {
                id: 'tip_welcome_wheel',
                icon: '🥾',
                title: tr('3 GANGARTEN & AKTIVES WEG-LESEN', '3 GAITS & ACTIVE TRAIL READING'),
                bullet1: tr('Wechsle per MAUSRAD oder ↑ / ↓ intuitiv zwischen LOCKER, WANDERN und RUSH – du siehst es direkt an deiner Haltung!', 'Shift cleanly between EASY, TRAIL, and RUSH with wheel or ↑ / ↓ — read it straight from your hiker!'),
                bullet2: tr('Achte auf den Pfad: Drücke [SPACE] über Wurzeln, Pfützen & Steinen für sauberen Tritt-Flow – und [TAB] für pure Natur ohne HUD!', 'Watch the path: press [SPACE] over roots, puddles & rocks for clean Flow strides — and [TAB] to hide the HUD!'),
                actionRule: tr('Ebene: WANDERN • Berg: LOCKER • Zeitdruck/Kuppe: RUSH!', 'Flat: TRAIL • Climb: EASY • Push/Crest: RUSH!'),
                borderCol: '#a3d977'
            };
        }

        if (player.currentSlope >= 7.5 && player.targetEffort > 0.75 && !this.hasSeen('tip_uphill_pacing')) {
            return {
                id: 'tip_uphill_pacing',
                icon: '⛰️',
                title: tr('STEILER BERG: AUF LOCKER SCHALTEN!', 'STEEP CLIMB: SHIFT TO EASY!'),
                bullet1: tr('Bergauf zu pushen treibt deinen Puls sofort hoch und kostet viel Kraft.', 'Pushing hard uphill spikes your pulse and drains stamina fast.'),
                bullet2: tr('Ein kurzer Dreh nach unten (LOCKER) schont die Beine und hält dich im Flow.', 'One flick down to EASY saves energy and keeps your golden Flow ring alive.'),
                actionRule: tr('Drehe das MAUSRAD oder drücke ↓ auf LOCKER!', 'Scroll down or tap ↓ to shift into EASY!'),
                borderCol: '#ffd166'
            };
        }

        if (player.heartRate >= 166 && !this.hasSeen('tip_redline_pulse')) {
            return {
                id: 'tip_redline_pulse',
                icon: '💓',
                title: tr('PULS IM ROTEN BEREICH (>168 BPM)!', 'HEART RATE REDLINE (>168 BPM)!'),
                bullet1: tr('Der Bildschirmrand pocht rot – deine Beine übersäuern!', 'Your screen pulses red — lactate is building up fast!'),
                bullet2: tr('Im roten Bereich verschleißt deine MAX-Ausdauer doppelt so schnell.', 'In the redline zone your MAX stamina cap erodes twice as fast.'),
                actionRule: tr('Auf LOCKER (↓) schalten oder [1] Wasser trinken (-8 BPM)!', 'Shift down to EASY (↓) or press [1] to drink water (-8 BPM)!'),
                borderCol: '#ff6b5b'
            };
        }

        if (player.currentSlope <= -4.0 && player.currentSlope >= -9.0 && currentDistKm > 0.35 && !this.hasSeen('tip_downhill_recovery')) {
            return {
                id: 'tip_downhill_recovery',
                icon: '📉',
                title: tr('LEICHT BERGAB = GRATIS-ERHOLUNG!', 'GENTLE DESCENT = FREE RECOVERY!'),
                bullet1: tr('Zwischen -3% und -9% Gefälle rollen deine Beine locker.', 'On -3% to -9% descents your legs roll smoothly and recover stamina.'),
                bullet2: tr('Ab -10% Steilabstieg („BREMSEN!“) kostet es wieder Muskelkraft.', 'Steeper drops beyond -10% ("BRAKE!") require heavy braking effort.'),
                actionRule: tr('Lass es bei leichtem Gefälle entspannt rollen!', 'Relax and cruise on gentle downhills!'),
                borderCol: '#8cb369'
            };
        }

        if ((weather === 'RAIN' || weather === 'STORM') && !player.isWearingRainJacket && !this.hasSeen('tip_rain_jacket')) {
            return {
                id: 'tip_rain_jacket',
                icon: '🌧️',
                title: tr('ES REGNET: JACKE ANZIEHEN!', 'RAIN STARTING: PUT ON JACKET!'),
                bullet1: tr('Ohne Jacke kühlst du aus und nasse Socken erzeugen schnell Blasen.', 'Without a shell you get chilled and wet socks cause rapid blisters.'),
                bullet2: tr('Wichtig: Bei Sonne wieder ausziehen, sonst droht Hitzestau!', 'Remember to take it off in sunshine to avoid overheating!'),
                actionRule: tr('Drücke jetzt Taste [3] für deine Regenjacke!', 'Press [3] now to put on your rain jacket!'),
                borderCol: '#7cd1ff'
            };
        }

        if (player.blisterRisk >= 48 && !this.hasSeen('tip_blister_prevention')) {
            return {
                id: 'tip_blister_prevention',
                icon: '🩹',
                title: tr('REIBUNG IM SCHUH STEIGT!', 'SHOE FRICTION RISING!'),
                bullet1: tr('Bei 100% Reibung entsteht eine schmerzhafte Blase am Fuß.', 'At 100% friction a painful foot blister slows you down.'),
                bullet2: tr('Ein Pflaster heilt sofort und schützt dich für 2,5 KM vor Reibung.', 'A blister plaster heals instantly and shields you for 2.5 KM.'),
                actionRule: tr('Drücke [4], um vorsorglich ein Pflaster zu kleben!', 'Press [4] to apply a preventive plaster!'),
                borderCol: '#ffd166'
            };
        }

        return null;
    }
}
